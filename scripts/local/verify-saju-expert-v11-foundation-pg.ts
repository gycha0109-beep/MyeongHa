import { spawn } from 'node:child_process';
import { generateKeyPairSync, randomBytes, randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { Pool } from 'pg';
import { SAJU_EXPERT_V11_COMMIT } from '../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import { loadPinnedExpertV11, pinnedExpertV11Root } from '../../apps/api/src/saju-expert-v11-service-adapter.js';
import { ExpertV11FoundationPostgres, type ExpertV11Spec } from '../../apps/api/src/saju-expert-v11-foundation-postgres.js';
import { ExpertV11FoundationWorker } from '../../apps/api/src/saju-expert-v11-foundation-worker.js';
import { createExpertV11FoundationHttp } from '../../apps/api/src/saju-expert-v11-foundation-http.js';
import { createSajuNarrativeEnvironmentKeyProviderV1, SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1 as keyEnv }
  from '../../apps/api/src/saju-narrative-keyring-v1.js';

type Actor = { userId: string; subjectId: string };
type Fixture = { readingId: string; grantId: string; specialty: ExpertV11Spec['specialtyId']; target: ExpertV11Spec['target'] };
type Purchase = { f: Fixture; cancel(): Promise<void> };
const endpoint = 'http://127.0.0.1/isolated/expert-v11/jobs';

export async function verifyExpertV11FoundationPg(input: {
  admin: Pool; owner: Actor; other: Actor; birthRevisionId: string; basePurchase: Purchase; pairPurchase: Purchase;
  singlePurchase: Purchase; purchaseOther: (revisionId: string) => Promise<Purchase>;
  restart: () => Promise<void>;
}) {
  const { admin, owner, other, basePurchase, pairPurchase, birthRevisionId } = input;
  const restricted=process.env.MYEONGHA_EXPERT_V11_ROLES==='explicit-local-only';
  const workerPassword=randomBytes(24).toString('hex');
  const apiPassword=randomBytes(24).toString('hex');
  let apiPool: Pool | undefined;
  let workerPool: Pool | undefined;
  if(restricted){
    await admin.query("alter role expert_v11_fixture_api password '"+apiPassword+"'");
    await admin.query("alter role expert_v11_fixture_worker password '"+workerPassword+"'");
    const poolOptions={host:admin.options.host,database:admin.options.database,port:admin.options.port,max:4,connectionTimeoutMillis:5000};
    apiPool=new Pool({...poolOptions,user:'expert_v11_fixture_api',password:apiPassword});
    workerPool=new Pool({...poolOptions,user:'expert_v11_fixture_worker',password:workerPassword});
    for(const pool of [apiPool,workerPool])pool.on('error',()=>{});
    for(const pool of [apiPool,workerPool]){
      const role=await pool.query("select rolname,rolsuper,rolcreaterole,rolbypassrls from pg_roles where rolname=session_user");
      expect(role.rows[0]).toMatchObject({rolsuper:false,rolcreaterole:false,rolbypassrls:false});
      await expect(pool.query('select * from public.birth_profile_revisions')).rejects.toThrow(/permission denied/i);
      await expect(pool.query('delete from expert_v11_foundation_private.job where false')).rejects.toThrow(/permission denied/i);
    }
    await expect(apiPool.query('select * from expert_v11_foundation_private.raw_part')).rejects.toThrow(/permission denied/i);
    await expect(apiPool.query("update expert_v11_foundation_private.job set state='ready' where false")).rejects.toThrow(/permission denied/i);
    await expect(workerPool.query("update expert_v11_foundation_private.artifact set encrypted='{}'::jsonb where false")).rejects.toThrow(/permission denied/i);
    expect((await apiPool.query('select count(*)::int n from expert_v11_foundation_private.job')).rows[0].n).toBe(0);
  }
  const db = new ExpertV11FoundationPostgres(apiPool??admin,restricted?'api':'admin_fixture');
  const adminDb = new ExpertV11FoundationPostgres(admin);
  const runnerDb = new ExpertV11FoundationPostgres(workerPool??admin,restricted?'worker':'admin_fixture');
  try {
  const targetRevision = randomUUID();
  const ownerRevision = randomUUID();
  for (const [member, kind, revision] of [[owner, 'target', targetRevision], [other, 'self', ownerRevision]] as const) {
    const profileId = randomUUID();
    await admin.query(`insert into public.birth_profiles(id,subject_id,profile_kind,created_at,updated_at)
      values($1,$2,$3,now(),now())`, [profileId, member.subjectId, kind]);
    await admin.query(`insert into public.birth_profile_revisions(id,birth_profile_id,subject_id,revision_no,calendar_type,
      birth_date,birth_time,time_known,is_leap_month,sex,input_hash,created_at)
      values($1,$2,$3,1,'solar','1987-05-29','22:30',true,false,'female',$4,now())`,
    [revision, profileId, member.subjectId, 'synthetic-' + revision]);
    await admin.query("update public.birth_profiles set current_revision_id=$1 where id=$2", [revision, profileId]);
  }
  const consentId = randomUUID();
  await admin.query(`insert into expert_v11_foundation_private.pair_consent(id,subject_id,counterpart_subject_id,
    birth_revision_id,counterpart_revision_id,counterpart_owner_revision_id,relationship_context)
    values($1,$2,$3,$4,$5,$6,'romantic_partner')`,
  [consentId, owner.subjectId, other.subjectId, birthRevisionId, targetRevision, ownerRevision]);
  const makeSpec = ({ f }: Purchase): ExpertV11Spec => ({ readingId: f.readingId, grantId: f.grantId,
    target: f.target, specialtyId: f.specialty, birthRevisionId, referenceDateTime: '2026-12-01T00:00:00.000Z',
    period: { startMonth: { year: 1986, month: 2 }, monthCount: 1 } });
  const spec = { ...makeSpec(pairPurchase), counterpartRevisionId: targetRevision,
    relationshipContext: 'romantic_partner', consentId };
  const source = generateKeyPairSync('ed25519');
  const issuer = generateKeyPairSync('ed25519');
  const oldKey = randomBytes(32).toString('base64');
  const newKey = randomBytes(32).toString('base64');
  const keyring = { 'synthetic-old': oldKey, 'synthetic-new': newKey };
  const worker = (activeKey: string, materials: Record<string, string> = keyring) => new ExpertV11FoundationWorker(adminDb, {
    engine: loadPinnedExpertV11(pinnedExpertV11Root()), engineSigningKey: source.privateKey,
    trust: { issuer: 'saju-engine-synthetic', audience: 'myeongha-adapter-synthetic', keyId: 'synthetic-foundation-db',
      engineCommit: SAJU_EXPERT_V11_COMMIT, verificationKey: source.publicKey },
    issuer: { id: 'isolated-foundation-db', signingKey: issuer.privateKey, verificationKey: issuer.publicKey },
    keys: createSajuNarrativeEnvironmentKeyProviderV1({
      [keyEnv.activeKeyRef]: activeKey, [keyEnv.keyringJson]: JSON.stringify(materials),
    }),
  });
  const reader = worker('synthetic-old');
  const apiReader=restricted?new ExpertV11FoundationWorker(db,{engine:loadPinnedExpertV11(pinnedExpertV11Root()),engineSigningKey:source.privateKey,trust:{issuer:'saju-engine-synthetic',audience:'myeongha-adapter-synthetic',keyId:'synthetic-foundation-db',engineCommit:SAJU_EXPERT_V11_COMMIT,verificationKey:source.publicKey},issuer:{id:'isolated-foundation-db',signingKey:issuer.privateKey,verificationKey:issuer.publicKey},keys:createSajuNarrativeEnvironmentKeyProviderV1({[keyEnv.activeKeyRef]:'synthetic-old',[keyEnv.keyringJson]:JSON.stringify(keyring)})}):reader;
  const http = createExpertV11FoundationHttp({ db, reader:apiReader, authenticate: async request =>
    request.headers.get('authorization') === 'Bearer synthetic-owner' ? owner
      : request.headers.get('authorization') === 'Bearer synthetic-other' ? other : null });
  const post = (value: unknown, who = 'owner') => http(new Request(endpoint, {
    method: 'POST', headers: { authorization: 'Bearer synthetic-' + who }, body: JSON.stringify(value),
  }));
  const get = (id: string, who = 'owner', suffix = '') => http(new Request(endpoint + '/' + id + suffix,
    { headers: { authorization: 'Bearer synthetic-' + who } }));
  expect((await post(spec, 'other')).status).toBe(404);
  expect((await post({ ...spec, consentId: randomUUID() })).status).toBe(404);
  expect((await post({ ...spec, period: { ...spec.period, monthCount: 12 } })).status).toBe(400);
  const submitted = await Promise.all([post(spec), post(spec)]);
  expect(submitted.map(response => response.status)).toEqual([202, 202]);
  const bodies = await Promise.all(submitted.map(response => response.json()));
  expect(bodies[1]).toEqual(bodies[0]);
  const pairJob = String(bodies[0].jobId);
  if(restricted){
    expect((await apiPool!.query('select count(*)::int n from expert_v11_foundation_private.job')).rows[0].n).toBe(0);
    const connection=await apiPool!.connect();
    try{await connection.query('begin');await connection.query("select set_config('myeongha.expert_v11_user',$1,true),set_config('myeongha.expert_v11_subject',$2,true)",[other.userId,other.subjectId]);
      expect((await connection.query('select id from expert_v11_foundation_private.job where id=$1',[pairJob])).rowCount).toBe(0);
      await connection.query('rollback');
    }finally{connection.release()}
  }
  expect((await get(pairJob, 'other')).status).toBe(404);
  expect((await get(pairJob, 'owner', '/reader')).status).toBe(409);

  const run = (pauseAt?: string, activeKey = 'synthetic-old') => new Promise<string>((resolve, reject) => {
    const child = spawn(process.execPath, ['--max-old-space-size=8192',
      'scripts/local/run-saju-expert-v11-foundation-worker.mjs'], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let reached = false;
    let output = '';
    const timeout = setTimeout(() => { child.kill('SIGKILL'); reject(Error('EXPERT_V11_CHILD_TIMEOUT')); }, 150_000);
    child.stdout.on('data', chunk => {
      output += chunk.toString();
      if (pauseAt && output.includes('EXPERT_V11_CHECKPOINT=' + pauseAt + '\n')) {
        reached = true;
        child.kill('SIGKILL');
      }
    });
    let stderr = '';
    child.stderr.on('data', chunk => { stderr += chunk.toString(); });
    child.on('error', error => { clearTimeout(timeout); reject(error); });
    child.on('close', (code, signal) => {
      clearTimeout(timeout);
      if (pauseAt ? reached && signal === 'SIGKILL' : code === 0) {
        const metrics = output.split(/\r?\n/u).find(line => line.startsWith('EXPERT_V11_WORKER_METRICS='));
        if (metrics) console.log(metrics);
        resolve(output);
      }
      else reject(Error('EXPERT_V11_CHILD_FAILED ' + (stderr.match(/^Error: [A-Z0-9_]+/mu)?.[0] ?? 'unknown')));
    });
    child.stdin.end(JSON.stringify({ pauseAt, activeKey, keyring, ...(restricted?{workerPassword}:{}),
      engine: source.privateKey.export({ format: 'pem', type: 'pkcs8' }),
      service: issuer.privateKey.export({ format: 'pem', type: 'pkcs8' }) }));
  });
  const expire = (id: string) => admin.query(`update expert_v11_foundation_private.job
    set lease_until=clock_timestamp()-interval '1 second' where id=$1 and state='running'`, [id]);
  const count = async (table: 'archive' | 'packet' | 'raw_part' | 'artifact' | 'dispatch', id: string) =>
    (await admin.query(`select count(*)::integer n from expert_v11_foundation_private.${table} where job_id=$1`, [id])).rows[0].n;
  await run('claimed');
  expect(await runnerDb.claim(180000)).toBeUndefined();
  await expire(pairJob);
  await run('archive-partial');
  for (const table of ['archive', 'packet', 'raw_part'] as const) expect(await count(table, pairJob)).toBe(0);
  await expire(pairJob);
  await run('archive-committed');
  expect(await count('archive', pairJob)).toBe(1);
  expect(await count('packet', pairJob)).toBeGreaterThan(0);
  expect(await count('dispatch', pairJob)).toBe(0);
  await input.restart();
  await expire(pairJob);
  await run('before-dispatch');
  expect(await count('dispatch', pairJob)).toBe(0);
  await expire(pairJob);
  await run('artifact-committed');
  expect(await count('artifact', pairJob)).toBe(1);
  await expire(pairJob);
  await run('cost-settled');
  await expire(pairJob);
  expect(await run()).toContain('EXPERT_V11_WORKER=ready');
  expect(await run()).toContain('EXPERT_V11_WORKER=idle');
  expect(await count('dispatch', pairJob)).toBe(1);
  const readerStart = performance.now();
  const pairReport = await reader.read(owner, pairJob);
  if(restricted)expect(await apiReader.read(owner,pairJob)).toEqual(pairReport);
  const readerMs = performance.now() - readerStart;
  expect(pairReport.sections.map(section => section.perspective)).toEqual(expect.arrayContaining(['subject_to_target', 'target_to_subject']));
  const field = pairReport.sections.flatMap(section => section.evidenceIds)[0]!;
  const fieldStart = performance.now();
  expect((await reader.evidence(owner, pairJob, field)).evidence.ref.tokenHash).toMatch(/^[a-f0-9]{64}$/u);
  const fieldMs = performance.now() - fieldStart;
  const replayStart = performance.now();
  expect((await reader.replayArchive(owner, pairJob)).packetCount).toBeGreaterThan(0);
  const replayMs = performance.now() - replayStart;
  const packetBytes = Number((await admin.query('select sum(octet_length(encrypted::text)) bytes from expert_v11_foundation_private.packet where job_id=$1', [pairJob])).rows[0].bytes);
  const rawBytes = Number((await admin.query('select sum(octet_length(encrypted::text)) bytes from expert_v11_foundation_private.raw_part where job_id=$1', [pairJob])).rows[0].bytes);
  console.log('EXPERT_V11_PG_PAIR_METRICS=' + JSON.stringify({ readerMs, fieldMs, replayMs, packetBytes, rawBytes, packets: await count('packet', pairJob) }));
  for (const table of ['archive', 'packet', 'raw_part', 'artifact'] as const) {
    await expect(admin.query('update expert_v11_foundation_private.' + table + ' set encrypted=encrypted where job_id=$1', [pairJob]))
      .rejects.toThrow('EXPERT_V11_CONTENT_IMMUTABLE');
  }
  await expect(reader.evidence(other, pairJob, field)).rejects.toThrow();
  await expect(reader.evidence(owner, pairJob, 'd'.repeat(64))).rejects.toThrow();
  expect(await worker('synthetic-new').read(owner, pairJob)).toEqual(pairReport);
  expect((await worker('synthetic-new').evidence(owner, pairJob, field)).evidence.ref.tokenHash).toMatch(/^[a-f0-9]{64}$/u);
  await expect(worker('synthetic-new', { 'synthetic-new': newKey }).read(owner, pairJob)).rejects.toThrow('NARRATIVE_ARTIFACT_KEY_NOT_AVAILABLE');
  await expect(worker('synthetic-old', { 'synthetic-old': newKey }).read(owner, pairJob)).rejects.toThrow();
  const pending = await (await post(makeSpec(basePurchase))).json();
  const baseJob = String(pending.jobId);
  await run('during-dispatch', 'synthetic-new');
  await expire(baseJob);
  expect(await run(undefined, 'synthetic-new')).toContain('EXPERT_V11_WORKER=held');
  expect(await count('artifact', baseJob)).toBe(0);
  expect(await count('dispatch', baseJob)).toBe(1);
  expect((await admin.query(`select encrypted->>'keyRef' key_ref from expert_v11_foundation_private.archive where job_id=$1`, [baseJob])).rows[0].key_ref)
    .toBe('synthetic-new');
  expect((await get(pairJob, 'owner', '/reader')).status).toBe(200);
  const single = await (await post(makeSpec(input.singlePurchase))).json();
  expect(await run(undefined, 'synthetic-new')).toContain('EXPERT_V11_WORKER=ready');
  const singleReport = await worker('synthetic-new').read(owner, String(single.jobId));
  expect(singleReport.scope).toBe('single');
  expect(singleReport.sections).toHaveLength(7);
  await admin.query("update expert_v11_foundation_private.pair_consent set revoked_at=clock_timestamp() where id=$1", [consentId]);
  expect((await get(pairJob, 'owner', '/reader')).status).toBe(404);
  await pairPurchase.cancel();
  expect(await worker('synthetic-new').read(owner, String(single.jobId))).toEqual(singleReport);
  await input.singlePurchase.cancel();
  expect((await get(String(single.jobId), 'owner', '/reader')).status).toBe(404);
  await expect(reader.replayArchive(owner, String(single.jobId))).rejects.toThrow('EXPERT_V11_CURRENT_PURCHASE_REQUIRED');
  const otherPurchase = await input.purchaseOther(ownerRevision);
  const otherResponse = await post({ ...makeSpec(otherPurchase), birthRevisionId: ownerRevision }, 'other');
  expect(otherResponse.status).toBe(202);
  const otherJobId = String((await otherResponse.json()).jobId);
  expect(await run(undefined, 'synthetic-new')).toContain('EXPERT_V11_WORKER=ready');
  const otherReport = await worker('synthetic-new').read(other, otherJobId);
  const preservedTables = ['archive', 'packet', 'raw_part', 'artifact', 'dispatch'] as const;
  const preservedCounts = await Promise.all(preservedTables.map(table => count(table, otherJobId)));
  expect(preservedCounts.every(n => n > 0)).toBe(true);
  expect((await get(otherJobId, 'owner', '/reader')).status).toBe(404);
  if(restricted)console.log('EXPERT_V11_RESTRICTED_API_WORKER_PASS');
  console.log('EXPERT_V11_FOUNDATION_PG_PAIR_AND_RECOVERY_PASS');
  return { otherJobId, async assertPreserved() {
    expect(await Promise.all(preservedTables.map(table => count(table, otherJobId)))).toEqual(preservedCounts);
    expect(await worker('synthetic-new').read(other, otherJobId)).toEqual(otherReport);
    console.log('EXPERT_V11_FOUNDATION_PG_OTHER_MEMBER_PRESERVED');
  }};
  } finally { await apiPool?.end(); await workerPool?.end(); }
}
