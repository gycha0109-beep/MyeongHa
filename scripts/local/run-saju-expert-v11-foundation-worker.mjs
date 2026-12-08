import { createPrivateKey, createPublicKey } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Pool } from 'pg';
import { ExpertV11FoundationPostgres } from '../../dist/apps/api/src/saju-expert-v11-foundation-postgres.js';
import { ExpertV11FoundationWorker } from '../../dist/apps/api/src/saju-expert-v11-foundation-worker.js';
import { loadPinnedExpertV11, pinnedExpertV11Root } from '../../dist/apps/api/src/saju-expert-v11-service-adapter.js';
import { createSajuNarrativeEnvironmentKeyProviderV1, SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1 }
  from '../../dist/apps/api/src/saju-narrative-keyring-v1.js';
import { SAJU_EXPERT_V11_COMMIT } from '../../dist/packages/domain/src/saju-expert-v11-product-registry.generated.js';

if (process.env.NODE_ENV === 'production'
  || process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE !== 'explicit-local-only'
  || process.env.MYEONGHA_EXPERT_V11_DB !== 'explicit-local-only') throw Error('EXPERT_V11_ISOLATED_DB_ONLY');
const fixture = JSON.parse(readFileSync(process.env.MYEONGHA_NARRATIVE_FIXTURE_FILE, 'utf8'));
if (fixture.database !== 'myeongha_saju_sandbox_v1' || !/^myeongha-narrative-fixture-[a-f0-9]{12}$/u.test(fixture.name)
  || !Number.isSafeInteger(fixture.port) || fixture.port < 1024 || fixture.port > 65535
  || !/^[a-f0-9]{48}$/u.test(fixture.password)) throw Error('EXPERT_V11_INVALID_FIXTURE');
// Ephemeral test materials are sent over the child pipe. No key material is persisted.
const local = JSON.parse(readFileSync(0, 'utf8'));
const engineSigningKey = createPrivateKey(local.engine);
const signingKey = createPrivateKey(local.service);
const keys = createSajuNarrativeEnvironmentKeyProviderV1({
  [SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1.activeKeyRef]: local.activeKey,
  [SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1.keyringJson]: JSON.stringify(local.keyring),
});
const restricted=process.env.MYEONGHA_EXPERT_V11_ROLES==='explicit-local-only';
if(restricted&& !/^[a-f0-9]{48}$/u.test(local.workerPassword??''))throw Error('EXPERT_V11_WORKER_CREDENTIAL_REQUIRED');
const pool = new Pool({ host: '127.0.0.1', database: fixture.database, port: fixture.port,
  password: restricted?local.workerPassword:fixture.password, user: restricted?'expert_v11_fixture_worker':'postgres', max: 4, connectionTimeoutMillis: 5000 });
try {
  const worker = new ExpertV11FoundationWorker(new ExpertV11FoundationPostgres(pool,restricted?'worker':'admin_fixture'), {
    engine: loadPinnedExpertV11(pinnedExpertV11Root()), engineSigningKey, keys,
    trust: { issuer: 'saju-engine-synthetic', audience: 'myeongha-adapter-synthetic', keyId: 'synthetic-foundation-db',
      engineCommit: SAJU_EXPERT_V11_COMMIT, verificationKey: createPublicKey(engineSigningKey) },
    issuer: { id: 'isolated-foundation-db', signingKey, verificationKey: createPublicKey(signingKey) },
    async checkpoint(boundary) {
      if (local.pauseAt === boundary) {
        process.stdout.write('EXPERT_V11_CHECKPOINT=' + boundary + '\n');
        await new Promise(resolve => setTimeout(resolve, 210_000));
      }
    },
  });
  const state = await worker.runOnce();
  console.log('EXPERT_V11_WORKER=' + state);
  if (worker.lastRunMetrics) console.log('EXPERT_V11_WORKER_METRICS=' + JSON.stringify(worker.lastRunMetrics));
} finally {
  await pool.end();
}
