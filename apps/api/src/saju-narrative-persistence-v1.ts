import type {
  SajuNarrativeArtifactDraft,
  SajuNarrativeTargetDraft,
  VerifiedEngineSourceRefDraft,
} from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import type { EncryptedSajuNarrativeArtifactBodyV1 } from './saju-narrative-artifact-crypto-v1.js';

export interface SajuNarrativeSqlClientV1 {
  query<Row extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    values?: readonly unknown[],
  ): Promise<Readonly<{ rows: readonly Row[]; rowCount?: number | null }>>;
}

export interface SajuNarrativeArtifactMetadataV1 {
  readonly provider: string;
  readonly model: string;
  readonly promptVersion: string;
  readonly validatorVersion: string;
  readonly narratorPolicyRef: string;
  readonly proofRef: string;
  readonly sourceProvenance?: VerifiedEngineSourceRefDraft;
  readonly evidenceUnitIds: readonly string[];
  readonly usage: Readonly<{
    inputTokens: number;
    outputTokens: number;
    cachedInputTokens: number;
  }>;
  readonly cost: Readonly<{
    currency: string;
    amountMinor: number;
    priceVersion: string;
  }>;
  readonly validationOutcome: 'passed';
  readonly createdAt: string;
}

export interface SajuNarrativeEncryptedArtifactRecordV1 {
  readonly artifactId: string;
  readonly subjectId: string;
  readonly reportId: string;
  readonly readingId: string;
  readonly originatingGrantId: string;
  readonly target: SajuNarrativeTargetDraft;
  readonly generationRevision: number;
  readonly editionRef: string;
  readonly sourcePayloadHash: string;
  readonly narrativeContentHash: string;
  readonly encryptedBody: EncryptedSajuNarrativeArtifactBodyV1;
  readonly metadata: SajuNarrativeArtifactMetadataV1;
  readonly status: 'ready' | 'revoked' | 'deleted';
}

export interface SajuNarrativeCreateJobInputV1 {
  readonly jobId: string;
  readonly subjectId: string;
  readonly reportId: string;
  readonly sourceReadingId: string;
  readonly originatingGrantId: string;
  readonly target: SajuNarrativeTargetDraft;
  readonly sourcePayloadHash: string;
  readonly editionRef: string;
  readonly narratorPolicyRef: string;
  readonly promptVersion: string;
  readonly validatorVersion: string;
  readonly idempotencyKey: string;
  readonly budgetReservationRef: string;
}

export interface SajuNarrativeCreateJobResultV1 {
  readonly jobId: string;
  readonly status: string;
  readonly attempt: number;
  readonly reused: boolean;
}

export class PostgresSajuNarrativeArtifactRepositoryV1 {
  constructor(private readonly client: SajuNarrativeSqlClientV1, private readonly durableCostRecovery = false) {}

  async createOrGetJob(input: SajuNarrativeCreateJobInputV1): Promise<SajuNarrativeCreateJobResultV1> {
    const target = targetColumns(input.target);
    const inserted = await this.client.query<{
      job_id: string; status: string; attempt: number;
    }>(
      `insert into public.saju_narrative_generation_jobs_v1 (
        job_id, subject_id, report_id, source_reading_id, originating_entitlement_grant_id,
        target_kind, chapter_id, source_payload_hash, edition_ref, narrator_policy_ref,
        prompt_version, validator_version, idempotency_key, status, budget_reservation_ref
      ) values (
        $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
        $6, $7, $8, $9, $10, $11, $12, $13, 'queued', $14
      )
      on conflict (subject_id, idempotency_key) do nothing
      returning job_id::text, status, attempt`,
      [
        input.jobId, input.subjectId, input.reportId, input.sourceReadingId,
        input.originatingGrantId, target.kind, target.chapterId, input.sourcePayloadHash,
        input.editionRef, input.narratorPolicyRef, input.promptVersion,
        input.validatorVersion, input.idempotencyKey, input.budgetReservationRef,
      ],
    );
    if (inserted.rows[0] !== undefined) {
      const row = inserted.rows[0];
      return Object.freeze({
        jobId: row.job_id, status: row.status, attempt: row.attempt, reused: false,
      });
    }
    const existing = await this.client.query<{
      job_id: string; status: string; attempt: number;
    }>(
      `select job_id::text, status, attempt
       from public.saju_narrative_generation_jobs_v1
       where subject_id = $1::uuid and idempotency_key = $2
       limit 1`,
      [input.subjectId, input.idempotencyKey],
    );
    const row = existing.rows[0];
    if (row === undefined) throw new Error('NARRATIVE_JOB_IDEMPOTENCY_LOOKUP_FAILED');
    return Object.freeze({
      jobId: row.job_id, status: row.status, attempt: row.attempt, reused: true,
    });
  }

  async claimJob(input: Readonly<{
    subjectId: string;
    jobId: string;
    leaseUntil: string;
  }>): Promise<Readonly<{ jobId: string; status: string; attempt: number }> | null> {
    const result = await this.client.query<{
      job_id: string; status: string; attempt: number;
    }>(
      `update public.saju_narrative_generation_jobs_v1
       set status = 'leased', attempt = attempt + 1,
           lease_until = $3::timestamptz,
           updated_at = pg_catalog.transaction_timestamp()
       where subject_id = $1::uuid and job_id = $2::uuid
         and status in ('queued', 'retryable_failed')
         and $3::timestamptz > pg_catalog.clock_timestamp()
         and (lease_until is null or lease_until < pg_catalog.clock_timestamp())
       returning job_id::text, status, attempt`,
      [input.subjectId, input.jobId, input.leaseUntil],
    );
    const row = result.rows[0];
    return row === undefined ? null : Object.freeze({
      jobId: row.job_id, status: row.status, attempt: row.attempt,
    });
  }

  async updateJob(input: Readonly<{
    subjectId: string;
    jobId: string;
    attempt: number;
    status: 'generating' | 'validating' | 'ready' | 'retryable_failed' | 'held' | 'terminal_failed' | 'revoked' | 'deleted';
    provider?: string;
    model?: string;
    inputTokens?: number;
    outputTokens?: number;
    cachedInputTokens?: number;
    costCurrency?: string;
    costAmountMinor?: number;
    costPriceVersion?: string;
    failureCode?: string | null;
  }>): Promise<boolean> {
    const result = await this.client.query(
      `update public.saju_narrative_generation_jobs_v1
       set status = $3,
           provider = coalesce($4, provider),
           model = coalesce($5, model),
           input_tokens = coalesce($6, input_tokens),
           output_tokens = coalesce($7, output_tokens),
           cached_input_tokens = coalesce($8, cached_input_tokens),
           cost_currency = coalesce($9, cost_currency),
           cost_amount_minor = coalesce($10, cost_amount_minor),
           cost_price_version = coalesce($11, cost_price_version),
           failure_code = $12,
           lease_until = case when $3 in ('generating', 'validating') then lease_until else null end,
           updated_at = pg_catalog.transaction_timestamp()
       where subject_id = $1::uuid and job_id = $2::uuid and attempt = $13
         and lease_until > pg_catalog.clock_timestamp()
         and ((status = 'leased' and $3 in ('generating','held','retryable_failed'))
           or (status = 'generating' and $3 in ('validating','held','retryable_failed','terminal_failed'))
           or (status = 'validating' and $3 in ('ready','held','terminal_failed')))`, 
      [
        input.subjectId, input.jobId, input.status, input.provider ?? null,
        input.model ?? null, input.inputTokens ?? null, input.outputTokens ?? null,
        input.cachedInputTokens ?? null, input.costCurrency ?? null,
        input.costAmountMinor ?? null, input.costPriceVersion ?? null,
        input.failureCode ?? null, input.attempt,
      ],
    );
    return (result.rowCount ?? 0) === 1;
  }

  async recoverExpiredJob(input: Readonly<{ subjectId: string; jobId: string }>): Promise<string | null> {
    if (this.durableCostRecovery) {
      const result=await this.client.query<{status:string|null}>('select public.cmd_recover_saju_narrative_job_v1($1::uuid,$2::uuid) as status',[input.subjectId,input.jobId]);
      return result.rows[0]?.status??null;
    }
    const result = await this.client.query<{ status: string }>(
      `update public.saju_narrative_generation_jobs_v1 j
       set status = case when exists (select 1 from public.saju_narrative_artifacts_v1 a
         where a.job_id = j.job_id and a.subject_id = j.subject_id and a.status = 'ready') then 'ready'
         else 'held' end,
         failure_code = case when exists (select 1 from public.saju_narrative_artifacts_v1 a
         where a.job_id = j.job_id and a.subject_id = j.subject_id and a.status = 'ready') then null
         else 'EXPIRED_ATTEMPT_RECONCILIATION_REQUIRED' end,
         lease_until = null, updated_at = pg_catalog.clock_timestamp()
       where j.subject_id = $1::uuid and j.job_id = $2::uuid
         and j.status in ('leased','generating','validating')
         and j.lease_until <= pg_catalog.clock_timestamp()
       returning j.status`, [input.subjectId, input.jobId]);
    return result.rows[0]?.status ?? null;
  }

  async getNextGenerationRevision(input: Readonly<{
    subjectId: string;
    readingId: string;
    target: SajuNarrativeTargetDraft;
    sourcePayloadHash: string;
    editionRef: string;
  }>): Promise<number> {
    const target = targetColumns(input.target);
    const result = await this.client.query<{ next_revision: number }>(
      `select coalesce(max(generation_revision), 0) + 1 as next_revision
       from public.saju_narrative_artifacts_v1
       where subject_id = $1::uuid and source_reading_id = $2::uuid
         and target_kind = $3 and coalesce(chapter_id, '__BASE__') = coalesce($4, '__BASE__')
         and source_payload_hash = $5 and edition_ref = $6`,
      [
        input.subjectId, input.readingId, target.kind, target.chapterId,
        input.sourcePayloadHash, input.editionRef,
      ],
    );
    const revision = Number(result.rows[0]?.next_revision ?? 1);
    if (!Number.isSafeInteger(revision) || revision < 1) {
      throw new Error('NARRATIVE_GENERATION_REVISION_INVALID');
    }
    return revision;
  }

  async saveArtifact(input: Readonly<{
    subjectId: string;
    originatingGrantId: string;
    jobId: string;
    attempt: number;
    artifact: SajuNarrativeArtifactDraft;
    encryptedBody: EncryptedSajuNarrativeArtifactBodyV1;
    metadata: SajuNarrativeArtifactMetadataV1;
  }>): Promise<string> {
    const artifact = input.artifact;
    const target = targetColumns(artifact.target);
    const encrypted = input.encryptedBody;
    const metadata = input.metadata;
    const result = await this.client.query<{ artifact_id: string }>(
      `insert into public.saju_narrative_artifacts_v1 (
        artifact_id, job_id, subject_id, report_id, source_reading_id,
        originating_entitlement_grant_id, target_kind, chapter_id, generation_revision,
        edition_ref, source_payload_hash, narrative_content_hash, crypto_version, key_ref,
        body_nonce, body_auth_tag, body_ciphertext, metadata_jsonb, status, created_at
      ) select
        $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
        $6::uuid, $7, $8, $9, $10, $11, $12, $13, $14,
        decode($15, 'base64'), decode($16, 'base64'), decode($17, 'base64'),
        $18::jsonb, 'ready', $19::timestamptz
      from public.saju_narrative_generation_jobs_v1 j
      where j.job_id = $2::uuid and j.subject_id = $3::uuid and j.attempt = $20
        and j.status = 'validating' and j.lease_until > pg_catalog.clock_timestamp()
        and j.originating_entitlement_grant_id = $6::uuid
        and j.report_id = $4::uuid and j.source_reading_id = $5::uuid and j.target_kind = $7
        and coalesce(j.chapter_id,'__BASE__') = coalesce($8,'__BASE__')
        and j.edition_ref = $10 and j.source_payload_hash = $11
      for update of j
      on conflict do nothing
      returning artifact_id::text`,
      [
        artifact.artifactId, input.jobId, input.subjectId, artifact.reportId,
        artifact.sourceReadingId, input.originatingGrantId, target.kind, target.chapterId,
        artifact.generationRevision, artifact.editionRef, artifact.sourcePayloadHash,
        artifact.narrativeContentHash, encrypted.cryptoVersion, encrypted.keyRef,
        encrypted.nonceBase64, encrypted.authTagBase64, encrypted.ciphertextBase64,
        JSON.stringify(metadata), artifact.createdAt, input.attempt,
      ],
    );
    if (result.rows[0]?.artifact_id) return result.rows[0].artifact_id;
    const existing = await this.client.query<{ artifact_id: string }>(
      `select artifact_id::text
       from public.saju_narrative_artifacts_v1
       where subject_id = $1::uuid and job_id = $2::uuid and status = 'ready'
         and originating_entitlement_grant_id = $3::uuid and edition_ref = $4
         and source_payload_hash = $5 and narrative_content_hash = $6
       limit 1`,
      [input.subjectId, input.jobId, input.originatingGrantId, artifact.editionRef, artifact.sourcePayloadHash, artifact.narrativeContentHash],
    );
    if (existing.rows[0] === undefined) throw new Error('NARRATIVE_ARTIFACT_PERSIST_FAILED');
    return existing.rows[0].artifact_id;
  }

  async findArtifact(input: Readonly<{
    subjectId: string;
    readingId: string;
    target: SajuNarrativeTargetDraft;
    editionRef: string;
  }>): Promise<SajuNarrativeEncryptedArtifactRecordV1 | null> {
    const target = targetColumns(input.target);
    const result = await this.client.query<Record<string, unknown>>(
      `select artifact_id::text, subject_id::text, report_id::text,
              source_reading_id::text, originating_entitlement_grant_id::text,
              target_kind, chapter_id, generation_revision, edition_ref,
              source_payload_hash, narrative_content_hash, crypto_version, key_ref,
              encode(body_nonce, 'base64') as nonce_base64,
              encode(body_auth_tag, 'base64') as auth_tag_base64,
              encode(body_ciphertext, 'base64') as ciphertext_base64,
              metadata_jsonb, status
       from public.saju_narrative_artifacts_v1
       where subject_id = $1::uuid and source_reading_id = $2::uuid
         and target_kind = $3 and coalesce(chapter_id, '__BASE__') = coalesce($4, '__BASE__')
         and edition_ref = $5
         and status = 'ready'
         and exists (select 1 from public.saju_narrative_generation_jobs_v1 j where j.job_id=saju_narrative_artifacts_v1.job_id and j.subject_id=saju_narrative_artifacts_v1.subject_id and j.status='ready')
       order by generation_revision desc, created_at desc
       limit 1`,
      [input.subjectId, input.readingId, target.kind, target.chapterId, input.editionRef],
    );
    const row = result.rows[0];
    if (row === undefined) return null;
    const metadata = row.metadata_jsonb as SajuNarrativeArtifactMetadataV1;
    const targetValue: SajuNarrativeTargetDraft = row.target_kind === 'base'
      ? { kind: 'base' }
      : { kind: 'chapter', chapterId: String(row.chapter_id) };
    return Object.freeze({
      artifactId: String(row.artifact_id),
      subjectId: String(row.subject_id),
      reportId: String(row.report_id),
      readingId: String(row.source_reading_id),
      originatingGrantId: String(row.originating_entitlement_grant_id),
      target: targetValue,
      generationRevision: Number(row.generation_revision),
      editionRef: String(row.edition_ref),
      sourcePayloadHash: String(row.source_payload_hash),
      narrativeContentHash: String(row.narrative_content_hash),
      encryptedBody: Object.freeze({
        cryptoVersion: String(row.crypto_version) as EncryptedSajuNarrativeArtifactBodyV1['cryptoVersion'],
        keyRef: String(row.key_ref),
        nonceBase64: String(row.nonce_base64),
        authTagBase64: String(row.auth_tag_base64),
        ciphertextBase64: String(row.ciphertext_base64),
      }),
      metadata,
      status: row.status as 'ready',
    });
  }

  async revokeArtifact(input: Readonly<{ subjectId: string; artifactId: string }>): Promise<boolean> {
    await this.client.query(
      `update public.saju_narrative_generation_jobs_v1
       set status = 'revoked', failure_code = 'GRANT_REVOKED',
           lease_until = null, updated_at = pg_catalog.transaction_timestamp()
       where subject_id = $1::uuid
         and job_id in (
           select job_id from public.saju_narrative_artifacts_v1
           where subject_id = $1::uuid and artifact_id = $2::uuid
         )`,
      [input.subjectId, input.artifactId],
    );
    const result = await this.client.query(
      `update public.saju_narrative_artifacts_v1
       set status = 'revoked', revoked_at = pg_catalog.transaction_timestamp()
       where subject_id = $1::uuid and artifact_id = $2::uuid and status = 'ready'`,
      [input.subjectId, input.artifactId],
    );
    return (result.rowCount ?? 0) === 1;
  }

  async deleteArtifact(input: Readonly<{ subjectId: string; artifactId: string }>): Promise<boolean> {
    await this.client.query(
      `update public.saju_narrative_generation_jobs_v1
       set status = 'deleted', failure_code = 'SUBJECT_DATA_DELETED',
           lease_until = null, provider = null, model = null,
           input_tokens = 0, output_tokens = 0, cached_input_tokens = 0,
           cost_currency = null, cost_amount_minor = null, cost_price_version = null,
           budget_reservation_ref = 'deleted',
           updated_at = pg_catalog.transaction_timestamp()
       where subject_id = $1::uuid
         and job_id in (
           select job_id from public.saju_narrative_artifacts_v1
           where subject_id = $1::uuid and artifact_id = $2::uuid
         )`,
      [input.subjectId, input.artifactId],
    );
    const result = await this.client.query(
      `update public.saju_narrative_artifacts_v1
       set status = 'deleted', deleted_at = pg_catalog.transaction_timestamp(),
           key_ref = null, body_nonce = null, body_auth_tag = null, body_ciphertext = null,
           metadata_jsonb = '{}'::jsonb
       where subject_id = $1::uuid and artifact_id = $2::uuid and status <> 'deleted'`,
      [input.subjectId, input.artifactId],
    );
    return (result.rowCount ?? 0) === 1;
  }
}

function targetColumns(target: SajuNarrativeTargetDraft): Readonly<{
  kind: 'base' | 'chapter';
  chapterId: string | null;
}> {
  return target.kind === 'base'
    ? { kind: 'base', chapterId: null }
    : { kind: 'chapter', chapterId: target.chapterId };
}
