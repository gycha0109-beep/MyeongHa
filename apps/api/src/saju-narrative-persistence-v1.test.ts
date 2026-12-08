import { describe, expect, it } from 'vitest';
import {
  PostgresSajuNarrativeArtifactRepositoryV1,
  type SajuNarrativeArtifactMetadataV1,
  type SajuNarrativeSqlClientV1,
} from './saju-narrative-persistence-v1.js';
import type { SajuNarrativeArtifactDraft } from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';

const ids = {
  subjectId: '11111111-1111-4111-8111-111111111111',
  readingId: '22222222-2222-4222-8222-222222222222',
  grantId: '33333333-3333-4333-8333-333333333333',
  jobId: '44444444-4444-4444-8444-444444444444',
  artifactId: '55555555-5555-4555-8555-555555555555',
};

const metadata: SajuNarrativeArtifactMetadataV1 = {
  provider: 'approved-provider',
  model: 'approved-model',
  promptVersion: 'prompt-v1',
  validatorVersion: 'validator-v1',
  narratorPolicyRef: 'yeoul-career-v1',
  proofRef: 'sha256:v1:' + 'a'.repeat(64),
  evidenceUnitIds: ['unit-1'],
  usage: { inputTokens: 1, outputTokens: 2, cachedInputTokens: 0 },
  cost: { currency: 'KRW', amountMinor: 0, priceVersion: 'price-v1' },
  validationOutcome: 'passed',
  createdAt: '2026-12-01T03:00:00.000Z',
};

function jobInput() {
  return {
    jobId: ids.jobId,
    subjectId: ids.subjectId,
    reportId: ids.readingId,
    sourceReadingId: ids.readingId,
    originatingGrantId: ids.grantId,
    target: { kind: 'base' as const },
    sourcePayloadHash: 'source-hash-v1',
    editionRef: 'career-edition-v1',
    narratorPolicyRef: 'yeoul-career-v1',
    promptVersion: 'prompt-v1',
    validatorVersion: 'validator-v1',
    idempotencyKey: 'subject:reading:base:source:edition:prompt',
    budgetReservationRef: 'reservation-v1',
  };
}

function artifact(): SajuNarrativeArtifactDraft {
  return {
    artifactId: ids.artifactId,
    reportId: ids.readingId,
    sourceReadingId: ids.readingId,
    target: { kind: 'base' },
    generationRevision: 1,
    editionRef: 'career-edition-v1',
    sourcePayloadHash: 'source-hash-v1',
    narrativeContentHash: 'content-hash-v1',
    validatedSections: [],
    evidenceUnitIds: ['unit-1'],
    proofRef: metadata.proofRef,
    narratorPolicyRef: metadata.narratorPolicyRef,
    provider: metadata.provider,
    model: metadata.model,
    promptVersion: metadata.promptVersion,
    validatorVersion: metadata.validatorVersion,
    usage: { inputTokens: 1, outputTokens: 2, cachedInputTokens: 0 },
    cost: { currency: 'KRW', amountMinor: 0, priceVersion: 'price-v1' },
    validationOutcome: 'passed',
    createdAt: metadata.createdAt,
  } as unknown as SajuNarrativeArtifactDraft;
}

describe('Postgres narrative artifact repository', () => {
  it('creates idempotent jobs and reuses an existing job key', async () => {
    const calls: string[] = [];
    let insertCount = 0;
    const sql: SajuNarrativeSqlClientV1 = {
      async query<Row extends Record<string, unknown>>(query: string) {
        calls.push(query);
        if (query.includes('insert into public.saju_narrative_generation_jobs_v1')) {
          insertCount += 1;
          return insertCount === 1
            ? { rows: [{ job_id: ids.jobId, status: 'queued', attempt: 0 }] as unknown as readonly Row[] }
            : { rows: [] as readonly Row[] };
        }
        return { rows: [{ job_id: ids.jobId, status: 'queued', attempt: 0 }] as unknown as readonly Row[] };
      },
    };
    const repository = new PostgresSajuNarrativeArtifactRepositoryV1(sql);
    const first = await repository.createOrGetJob(jobInput());
    const second = await repository.createOrGetJob(jobInput());
    expect(first).toEqual({ jobId: ids.jobId, status: 'queued', attempt: 0, reused: false });
    expect(second).toEqual({ jobId: ids.jobId, status: 'queued', attempt: 0, reused: true });
    expect(calls[0]).toContain('on conflict (subject_id, idempotency_key) do nothing');
  });

  it('claims jobs only from queued or safely retryable states', async () => {
    const sql: SajuNarrativeSqlClientV1 = {
      async query<Row extends Record<string, unknown>>(query: string) {
        expect(query).toContain("status in ('queued', 'retryable_failed')");
        return { rows: [{ job_id: ids.jobId, status: 'leased', attempt: 1 }] as unknown as readonly Row[] };
      },
    };
    const result = await new PostgresSajuNarrativeArtifactRepositoryV1(sql).claimJob({
      subjectId: ids.subjectId,
      jobId: ids.jobId,
      leaseUntil: '2026-12-01T03:05:00.000Z',
    });
    expect(result).toEqual({ jobId: ids.jobId, status: 'leased', attempt: 1 });
  });

  it('increments artifact revisions within the same subject, reading, target, source, and edition', async () => {
    const sql: SajuNarrativeSqlClientV1 = {
      async query<Row extends Record<string, unknown>>(query: string) {
        expect(query).toContain('max(generation_revision)');
        expect(query).toContain('source_payload_hash');
        return { rows: [{ next_revision: 3 }] as unknown as readonly Row[] };
      },
    };
    const revision = await new PostgresSajuNarrativeArtifactRepositoryV1(sql)
      .getNextGenerationRevision({
        subjectId: ids.subjectId,
        readingId: ids.readingId,
        target: { kind: 'base' },
        sourcePayloadHash: 'source-hash-v1',
        editionRef: 'career-edition-v1',
      });
    expect(revision).toBe(3);
  });

  it('stores only encrypted body bytes and non-body provenance metadata', async () => {
    let values: readonly unknown[] = [];
    const sql: SajuNarrativeSqlClientV1 = {
      async query<Row extends Record<string, unknown>>(query: string, inputValues?: readonly unknown[]) {
        expect(query).toContain('insert into public.saju_narrative_artifacts_v1');
        expect(query).toContain("decode($15, 'base64')");
        values = inputValues ?? [];
        return { rows: [{ artifact_id: ids.artifactId }] as unknown as readonly Row[] };
      },
    };
    const repository = new PostgresSajuNarrativeArtifactRepositoryV1(sql);
    const artifactId = await repository.saveArtifact({
      subjectId: ids.subjectId,
      originatingGrantId: ids.grantId,
      jobId: ids.jobId,
      attempt: 1,
      artifact: artifact(),
      encryptedBody: {
        cryptoVersion: 'aes-256-gcm-v1',
        keyRef: 'narrative-key-v1',
        nonceBase64: 'AAAAAAAAAAAAAAAA',
        authTagBase64: 'AAAAAAAAAAAAAAAAAAAAAA==',
        ciphertextBase64: 'Y2lwaGVydGV4dA==',
      },
      metadata,
    });
    expect(artifactId).toBe(ids.artifactId);
    const metadataJson = String(values[17]);
    expect(metadataJson).toContain('approved-provider');
    expect(metadataJson).not.toContain('validatedSections');
    expect(metadataJson).not.toContain('paragraphs');
  });

  it('revokes access or deletes ciphertext without deleting purchase Grant history', async () => {
    const queries: string[] = [];
    const sql: SajuNarrativeSqlClientV1 = {
      async query<Row extends Record<string, unknown>>(query: string) {
        queries.push(query);
        return { rows: [] as readonly Row[], rowCount: 1 };
      },
    };
    const repository = new PostgresSajuNarrativeArtifactRepositoryV1(sql);
    await expect(repository.revokeArtifact({
      subjectId: ids.subjectId, artifactId: ids.artifactId,
    })).resolves.toBe(true);
    await expect(repository.deleteArtifact({
      subjectId: ids.subjectId, artifactId: ids.artifactId,
    })).resolves.toBe(true);
    expect(queries[0]).toContain("status = 'revoked'");
    expect(queries[1]).toContain("status = 'revoked'");
    expect(queries[2]).toContain("status = 'deleted'");
    expect(queries[3]).toContain("status = 'deleted'");
    expect(queries[3]).toContain('body_ciphertext = null');
    expect(queries[3]).toContain("metadata_jsonb = '{}'::jsonb");
    expect(queries[3]).not.toContain('delete from public.entitlement_grants');
  });
});


describe('fenced narrative execution persistence',()=>{
  it('rejects stale attempts and does not clear live leases when entering generation or validation',async()=>{
    let seen=false;
    const sql:SajuNarrativeSqlClientV1={async query<Row extends Record<string,unknown>>(q:string,values?:readonly unknown[]){
      seen=true;expect(q).toContain('attempt = $13');expect(q).toContain('lease_until > pg_catalog.clock_timestamp()');
      expect(q).toContain("when $3 in ('generating', 'validating') then lease_until");
      expect(values?.[12]).toBe(2);return {rows:[] as Row[],rowCount:0};
    }};
    const repo=new PostgresSajuNarrativeArtifactRepositoryV1(sql);
    expect(await repo.updateJob({subjectId:ids.subjectId,jobId:ids.jobId,attempt:2,status:'validating'})).toBe(false);expect(seen).toBe(true);
  });
  it('reconciles expired work to stored-ready or held, never blindly queues another provider call',async()=>{
    const sql:SajuNarrativeSqlClientV1={async query<Row extends Record<string,unknown>>(q:string){
      expect(q).toContain("then 'ready'");expect(q).toContain("else 'held'");expect(q).toContain('EXPIRED_ATTEMPT_RECONCILIATION_REQUIRED');expect(q).toContain('lease_until <= pg_catalog.clock_timestamp()');
      return {rows:[{status:'held'}] as unknown as Row[]};
    }};
    expect(await new PostgresSajuNarrativeArtifactRepositoryV1(sql).recoverExpiredJob({subjectId:ids.subjectId,jobId:ids.jobId})).toBe('held');
  });
});

