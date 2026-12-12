import { randomUUID } from 'node:crypto';
import {v3CapacityTrialSlots,v3CapacityTrialJobSlots,v3CapacityPipelineTrial} from './saju-expert-v11-capacity-policy.js';
import type { Pool, PoolClient } from 'pg';
import { EXPERT_V11_DELIVERY_VERSION, expertV11Digest, expertV11RequestFor,
  type ExpertV11Binding, type VerifiedPerson } from './saju-expert-v11-service-adapter.js';
import { admitExpertV11Period, admitExpertV11Product, requireExpertV11,
  type ExpertV11Product } from './saju-expert-v11-consumption.js';
import type { ExpertV11Purchase } from './saju-expert-v11-issuance.js';

const schema = 'expert_v11_foundation_private';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
export type ExpertV11Spec = Omit<ExpertV11Binding, 'attemptId' | 'subjectId'> & { consentId?: string; editorialProductId?:string };
export type ExpertV11Job = {
  id: string; user_id: string; subject_id: string; spec: ExpertV11Spec; lease: string | null;
  state: 'queued' | 'running' | 'ready' | 'held' | 'denied';
};
export function expertV11Product(spec: ExpertV11Spec): ExpertV11Product {
  const chapter = spec.target.kind === 'chapter' ? spec.target.chapterId : null;
  const product = { domain: spec.specialtyId, chapterId: chapter } as ExpertV11Product;
  requireExpertV11(spec.target.kind === 'base' || spec.target.kind === 'chapter', 'EXPERT_V11_PRODUCT_INVALID');
  admitExpertV11Product(product, spec.relationshipContext);
  return product;
}
export function admitExpertV11Spec(spec: ExpertV11Spec) {
  requireExpertV11(spec && typeof spec === 'object'
    && Object.keys(spec).every(key => ['readingId', 'grantId', 'specialtyId', 'target', 'birthRevisionId',
      'referenceDateTime', 'period', 'counterpartRevisionId', 'relationshipContext', 'consentId'].includes(key))
    && spec.target && Object.keys(spec.target).every(key =>
      key === 'kind' || (spec.target.kind === 'chapter' && key === 'chapterId'))
    && [spec.readingId, spec.grantId, spec.birthRevisionId].every(value => typeof value === 'string' && uuid.test(value)),
  'EXPERT_V11_SPEC_INVALID');
  expertV11Product(spec);
  admitExpertV11Period(EXPERT_V11_DELIVERY_VERSION, spec.period);
  requireExpertV11(typeof spec.referenceDateTime === 'string' && Number.isFinite(Date.parse(spec.referenceDateTime))
    && new Date(spec.referenceDateTime).toISOString() === spec.referenceDateTime, 'EXPERT_V11_REFERENCE');
  requireExpertV11(spec.counterpartRevisionId === undefined
    ? spec.relationshipContext === undefined && spec.consentId === undefined
    : spec.counterpartRevisionId !== spec.birthRevisionId && uuid.test(spec.counterpartRevisionId)
      && typeof spec.consentId === 'string' && uuid.test(spec.consentId) && typeof spec.relationshipContext === 'string',
  'EXPERT_V11_PAIR_CONSENT_REQUIRED');
}

/** Only constructed by an isolated runner. Credentials are supplied by that runner. */
export class ExpertV11FoundationPostgres {
  constructor(private readonly pool: Pool, private readonly role: 'admin_fixture' | 'api' | 'worker' = 'admin_fixture') {
    requireExpertV11(pool.options.host === '127.0.0.1' && !pool.options.connectionString
      && pool.options.database === 'myeongha_saju_sandbox_v1', 'EXPERT_V11_LOOPBACK_POOL_REQUIRED');
  }

  async transaction<T>(operation: (client: PoolClient) => Promise<T>) {
    requireExpertV11(process.env.NODE_ENV !== 'production'
      && process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE === 'explicit-local-only'
      && process.env.MYEONGHA_EXPERT_V11_DB === 'explicit-local-only', 'EXPERT_V11_ISOLATED_DB_ONLY');
    const c = await this.pool.connect();
    try {
      await c.query('begin');
      const { rows: [guard] } = await c.query(`select current_database() db,
        current_setting('server_version_num')::integer version, inet_server_addr()::text address, session_user role`);
      requireExpertV11(guard?.db === 'myeongha_saju_sandbox_v1' && guard.version === 170011 && guard.address,
      'EXPERT_V11_ISOLATED_PG1711_REQUIRED');
      requireExpertV11(this.role === 'admin_fixture' ? guard.role === 'postgres' : guard.role === 'expert_v11_fixture_' + this.role, 'EXPERT_V11_RUNTIME_ROLE_MISMATCH');
      const result = await operation(c);
      await c.query('commit');
      return result;
    } catch (error) {
      await c.query('rollback');
      throw error;
    } finally { c.release(); }
  }

  private async bindActor(c: PoolClient, identity: { userId: string; subjectId: string }) {
    if (this.role === 'api') {
      requireExpertV11(uuid.test(identity.userId) && uuid.test(identity.subjectId), 'EXPERT_V11_AUTH_REQUIRED');
      await c.query("select set_config('myeongha.expert_v11_user',$1,true),set_config('myeongha.expert_v11_subject',$2,true)",
        [identity.userId, identity.subjectId]);
    }
  }

  private personFromRow(p: Record<string, any>, subjectId: string): VerifiedPerson {
    return { subjectId, profile: { birthProfileId: p.id, profileKind: p.profile_kind, label: null, archivedAt: null,
      currentRevision: { revisionId: p.revision_id, revisionNo: p.revision_no, input: {
        calendarType: p.calendar_type, birthDate: p.birth_date, birthTime: p.birth_time,
        timeKnown: p.time_known, isLeapMonth: p.is_leap_month, sex: p.sex,
      } }, revisions: [] } };
  }

  private async person(c: PoolClient, subjectId: string, revisionId: string, kind: 'self' | 'target'): Promise<VerifiedPerson> {
    const { rows: [p] } = await c.query(`select p.id, p.profile_kind, r.id revision_id, r.revision_no,
      r.calendar_type, r.birth_date::text, r.birth_time::text, r.time_known, r.is_leap_month, r.sex
      from public.birth_profile_revisions r join public.birth_profiles p
        on p.id=r.birth_profile_id and p.subject_id=r.subject_id
      where r.id=$1 and r.subject_id=$2 and p.profile_kind=$3 and p.archived_at is null
      for share of p,r`, [revisionId, subjectId, kind]);
    requireExpertV11(p, 'EXPERT_V11_BIRTH_REVISION_UNAVAILABLE');
    return this.personFromRow(p, subjectId);
  }

  async authority(c: PoolClient, job: Pick<ExpertV11Job, 'id' | 'user_id' | 'subject_id' | 'spec'>) {
    const { id, user_id: userId, subject_id: subjectId, spec } = job;
    admitExpertV11Spec(spec);
    const product = expertV11Product(spec);
    if (this.role !== 'admin_fixture') {
      const { rows: [result] } = await c.query("select expert_v11_foundation_private.resolve_scope($1,$2,$3,$4::jsonb) scope",
        [id, userId, subjectId, JSON.stringify(spec)]);
      const { purchase: row, person, counterpart } = result.scope;
      const { consentId, ...plain } = spec;
      const binding: ExpertV11Binding = { ...plain, attemptId: id, subjectId };
      const purchase: ExpertV11Purchase = { userId, recordId: row.record_id, intentId: row.purchase_intent_id,
        receiptId: row.receipt_id, editionRef: row.edition_ref, counterpartConsentId: consentId ?? null };
      return { binding, purchase, product, request: expertV11RequestFor(binding, this.personFromRow(person, subjectId),
        counterpart ? this.personFromRow(counterpart, subjectId) : undefined) };
    }
    const { rows: [row] } = await c.query(`select r.id record_id, r.birth_revision_id, s.purchase_intent_id,
      cr.id receipt_id,s.edition_ref
      from commerce_saju_private.narrative_purchase_scope_v1 s
      join public.subjects u on u.id=s.subject_id
      join public.commerce_saju_records_v1 r on r.id=s.record_id and r.subject_id=s.subject_id
      join public.commerce_receipts cr on cr.purchase_intent_id=s.purchase_intent_id and cr.subject_id=s.subject_id
      join public.entitlement_grants g on g.source_receipt_id=cr.id and g.subject_id=s.subject_id
        and g.entitlement_key=s.entitlement_key and g.scope_key_norm=s.scope_key
      join public.entitlements e on e.subject_id=g.subject_id and e.entitlement_key=g.entitlement_key
        and e.scope_key_norm=g.scope_key_norm
      where u.auth_user_id=$1 and u.id=$2 and u.kind='member' and u.status='active'
        and s.reading_id=$3 and g.id=$4 and s.specialty=$5 and s.chapter_id is not distinct from $6
        and r.birth_revision_id=$7 and cr.verification_status='verified'
        and g.grant_source_type='purchase' and g.status='active'
        and g.valid_from<=statement_timestamp() and (g.valid_until is null or g.valid_until>statement_timestamp())
        and e.status='active' and (e.effective_valid_until is null or e.effective_valid_until>statement_timestamp())
      for share of u,g,e,r,cr`, [userId, subjectId, spec.readingId, spec.grantId,
      spec.specialtyId, product.chapterId, spec.birthRevisionId]);
    requireExpertV11(row, 'EXPERT_V11_CURRENT_PURCHASE_REQUIRED');
    const person = await this.person(c, subjectId, row.birth_revision_id, 'self');
    let counterpart: VerifiedPerson | undefined;
    if (spec.counterpartRevisionId) {
      const consent = await c.query(`select p.id from ${schema}.pair_consent p
        join public.subjects u on u.id=p.counterpart_subject_id
        join public.birth_profile_revisions owned
          on owned.id=p.counterpart_owner_revision_id and owned.subject_id=u.id
        join public.birth_profiles owner_profile
          on owner_profile.id=owned.birth_profile_id and owner_profile.subject_id=u.id
        join public.birth_profile_revisions copied
          on copied.id=p.counterpart_revision_id and copied.subject_id=p.subject_id
        where p.id=$1 and p.subject_id=$2 and p.birth_revision_id=$3
          and p.counterpart_revision_id=$4 and p.relationship_context=$5 and p.revoked_at is null
          and u.status='active' and u.kind='member' and u.auth_user_id<>$6
          and owner_profile.profile_kind='self' and owner_profile.archived_at is null
          and (owned.calendar_type,owned.birth_date,owned.birth_time,owned.time_known,owned.is_leap_month,owned.sex)
            is not distinct from (copied.calendar_type,copied.birth_date,copied.birth_time,copied.time_known,copied.is_leap_month,copied.sex)
        for share of p,u,owned,owner_profile,copied`, [spec.consentId, subjectId, spec.birthRevisionId,
        spec.counterpartRevisionId, spec.relationshipContext, userId]);
      requireExpertV11(consent.rowCount === 1, 'EXPERT_V11_PAIR_CONSENT_REQUIRED');
      counterpart = await this.person(c, subjectId, spec.counterpartRevisionId, 'target');
    }
    const { consentId, ...plain } = spec;
    const binding: ExpertV11Binding = { ...plain, attemptId: id, subjectId };
    const purchase: ExpertV11Purchase = { userId, recordId: row.record_id, intentId: row.purchase_intent_id,
      receiptId: row.receipt_id, editionRef: row.edition_ref, counterpartConsentId: consentId ?? null };
    return { binding, purchase, product, request: expertV11RequestFor(binding, person, counterpart) };
  }

  async enqueue(identity: { userId: string; subjectId: string }, spec: ExpertV11Spec) {
    admitExpertV11Spec(spec);
    requireExpertV11(uuid.test(identity.userId) && uuid.test(identity.subjectId), 'EXPERT_V11_AUTH_REQUIRED');
    return this.transaction(async c => {
      await this.bindActor(c, identity);
      const job = { id: randomUUID(), user_id: identity.userId, subject_id: identity.subjectId, spec };
      await this.authority(c, job);
      await c.query("select pg_advisory_xact_lock(hashtext('myeongha-expert-v11-queue-v1'))");
      const dedupeHash = expertV11Digest({ identity, spec });
      const replay = await c.query(`select id, state, dedupe_hash from ${schema}.job
        where subject_id=$1 and reading_id=$2 and grant_id=$3`, [identity.subjectId, spec.readingId, spec.grantId]);
      if (replay.rows[0]) {
        requireExpertV11(replay.rows[0].dedupe_hash === dedupeHash, 'EXPERT_V11_REQUEST_ALREADY_BOUND');
        return { jobId: replay.rows[0].id as string, state: replay.rows[0].state as ExpertV11Job['state'] };
      }
      const capacity = await c.query(`select count(*)::integer n from ${schema}.job where state in ('queued','running')`);
      requireExpertV11(capacity.rows[0].n < 32, 'EXPERT_V11_QUEUE_FULL');
      await c.query(`insert into ${schema}.job(id,user_id,subject_id,reading_id,grant_id,consent_id,spec,dedupe_hash)
        values($1,$2,$3,$4,$5,$6,$7,$8)`, [job.id, identity.userId, identity.subjectId, spec.readingId,
        spec.grantId, spec.consentId ?? null, JSON.stringify(spec), dedupeHash]);
      return { jobId: job.id, state: 'queued' as const };
    });
  }

  async claim(leaseMs: number): Promise<ExpertV11Job | undefined> {
    requireExpertV11(Number.isSafeInteger(leaseMs) && leaseMs >= 100 && leaseMs <= 600_000, 'EXPERT_V11_LEASE_INVALID');
    return this.transaction(async c => {
      await c.query("select pg_advisory_xact_lock(hashtext('myeongha-expert-v11-queue-v1'))");
      const result = await c.query<ExpertV11Job>(`update ${schema}.job set state='running',lease=$1,
        lease_until=clock_timestamp()+($2::integer * interval '1 millisecond')
        where id=(select id from ${schema}.job where
          (state='queued' or (state='running' and lease_until<=clock_timestamp()))
          and not (spec ? 'deliveryVersion')
          and not exists(select 1 from ${schema}.job where state='running' and lease_until>clock_timestamp())
          order by created_at,id limit 1 for update skip locked) returning id,user_id,subject_id,spec,lease,state`,
      [randomUUID(), leaseMs]);
      return result.rows[0];
    });
  }

  async withWorkerSlot<T>(operation: () => Promise<T>) {
    return this.transaction(async c => {
      const { rows: [lock] } = await c.query(
        "select pg_try_advisory_xact_lock(hashtext('myeongha-expert-v11-engine-slot-v1')) acquired");
      if (!lock?.acquired) return 'idle' as const;
      return operation();
    });
  }

  /** Bounded workers may run in the same disposable database; legacy workers
   * take the original exclusive lock and cannot overlap either slot. */
  async withBoundedWorkerSlot<T>(operation: () => Promise<T>) {
    requireExpertV11(this.role==='worker'&&process.env.MYEONGHA_V3_PARALLEL_TRIAL==='explicit-local-only'
      &&process.env.MYEONGHA_V3_BOUNDED_RESOURCE_TRIAL==='explicit-local-only','EXPERT_V11_PARALLEL_TRIAL_ONLY');
    return this.transaction(async c=>{
      const {rows:[gate]}=await c.query("select pg_try_advisory_xact_lock_shared(hashtext('myeongha-expert-v11-engine-slot-v1')) acquired");
      if(!gate?.acquired)return 'idle' as const;
      for(let slot=1;slot<=v3CapacityTrialJobSlots();slot++){
        const {rows:[lock]}=await c.query("select pg_try_advisory_xact_lock(hashtext('myeongha-expert-v11-bounded-slot-v1'),$1::integer) acquired",[slot]);
        if(lock?.acquired)return operation();
      }
      return 'idle' as const;
    });
  }

  /** Separate computation lock; releases as soon as the verified child exits.
   * The outer job slot and shared legacy gate remain held during archive storage.
   * Both locks are database-wide, not in-process counters. */
  async withBoundedComputeSlot<T>(operation:()=>Promise<T>){
    requireExpertV11(this.role==='worker'&&v3CapacityPipelineTrial(),'EXPERT_V11_PIPELINE_TRIAL_ONLY');
    return this.transaction(async c=>{
      for(let slot=1;slot<=v3CapacityTrialSlots();slot++){
        const {rows:[lock]}=await c.query("select pg_try_advisory_xact_lock(hashtext('myeongha-expert-v11-compute-slot-v1'),$1::integer) acquired",[slot]);
        if(lock?.acquired)return operation();
      }
      return 'idle' as const;
    });
  }

  /** Independent bounded storage admission. The job/lease and legacy gate
   * remain held by the caller; no computation lock is held during storage. */
  async withBoundedArchiveSlot<T>(operation:()=>Promise<T>){
    requireExpertV11(this.role==='worker'&&v3CapacityPipelineTrial(),'EXPERT_V11_PIPELINE_TRIAL_ONLY');
    return this.transaction(async c=>{
      for(const slot of [1,2]){
        const {rows:[lock]}=await c.query("select pg_try_advisory_xact_lock(hashtext('myeongha-expert-v11-archive-slot-v1'),$1::integer) acquired",[slot]);
        if(lock?.acquired)return operation();
      }
      return 'idle' as const;
    });
  }

  async fence(c: PoolClient, job: Pick<ExpertV11Job,'id'|'lease'>) {
    const result = await c.query(`select id from ${schema}.job
      where id=$1 and lease=$2 and state='running' and lease_until>clock_timestamp() for update`, [job.id, job.lease]);
    requireExpertV11(result.rowCount === 1, 'EXPERT_V11_LEASE_LOST');
  }

  async finish(c: PoolClient, job: Pick<ExpertV11Job,'id'|'lease'>, state: 'ready' | 'held' | 'denied') {
    await this.fence(c, job);
    await c.query(`update ${schema}.job set state=$2,lease=null,lease_until=null where id=$1`, [job.id, state]);
  }

  async owned(c: PoolClient, identity: { userId: string; subjectId: string }, id: string) {
    requireExpertV11(uuid.test(id), 'EXPERT_V11_JOB_UNAVAILABLE');
    await this.bindActor(c, identity);
    const { rows: [job] } = await c.query<ExpertV11Job>(`select id,user_id,subject_id,spec,lease,state from ${schema}.job
      where id=$1 and user_id=$2 and subject_id=$3`, [id, identity.userId, identity.subjectId]);
    requireExpertV11(job, 'EXPERT_V11_JOB_UNAVAILABLE');
    return { job, scope: await this.authority(c, job) };
  }
}

export const expertV11FoundationSchema = schema;
