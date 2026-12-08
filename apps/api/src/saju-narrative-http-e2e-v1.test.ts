import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V0,
  SAJU_NARRATIVE_OUTPUT_DRAFT_SCHEMA_V0,
  type SajuNarrativeGenerationRequestDraft,
  type SajuNarrativeTargetDraft,
} from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import {
  SAJU_NARRATIVE_BASE_SECTIONS_V1,
  SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1,
  getSajuNarrativeEditionRefV1,
  getSajuNarrativeNarratorPolicyRefV1,
  SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1,
  type SajuNarrativeSpecialtyIdV1,
} from '../../../packages/domain/src/index.js';
import {
  encryptSajuNarrativeArtifactBodyV1,
  type EncryptedSajuNarrativeArtifactBodyV1,
  type SajuNarrativeArtifactKeyProviderV1,
} from './saju-narrative-artifact-crypto-v1.js';
import { generateSajuNarrativePreviewV1, InMemorySajuNarrativePreviewStoreV1 } from './saju-narrative-generation-v1.js';
import { createSajuNarrativeIdempotencyKeyV1, generateSajuNarrativeSyntheticArtifactV1, SajuNarrativeProviderFailureV1, type SajuNarrativeJobRepositoryV1 } from './saju-narrative-official-generation-v1.js';
import { SyntheticNarrativeCostLedgerV1 } from './saju-narrative-synthetic-cost-v1.js';
import type { SajuNarrativeArtifactMetadataV1, SajuNarrativeCreateJobInputV1, SajuNarrativeEncryptedArtifactRecordV1 } from './saju-narrative-persistence-v1.js';
import { SAJU_NARRATIVE_VALIDATOR_VERSION_V1 } from './saju-narrative-validator-v1.js';
import { createHeldDeepSeekNarrativeWriterV1, createSyntheticDeepSeekNarrativeWriterV1, type DeepSeekNarrativeObservationV1, DEEPSEEK_NARRATIVE_PRICE_VERSION_V1 } from './saju-narrative-deepseek-v1.js';
import { readSajuNarrativeArtifactV1 } from './saju-narrative-reader-v1.js';
import { SAJU_NARRATIVE_PROMPT_VERSION_V1 } from './saju-narrative-prompt-v1.js';
import {
  handleSajuNarrativeServiceHttpV1,
  type SajuNarrativeServiceHttpDependenciesV1,
} from './saju-narrative-service-http-v1.js';

const subjectId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const readingId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const sourcePayloadHash = 'sha256:v1:' + 'b'.repeat(64);
const proofRef = 'sha256:v1:' + 'a'.repeat(64);
const requestIdempotencyKey = 'integration-flow-idempotency-0001';
const target = Object.freeze({ kind: 'base' as const });

function jobIdForSpecialty(specialtyId: string): string {
  const hash = createHash('sha256').update(specialtyId, 'utf8').digest('hex').slice(0, 32);
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

const keyProvider: SajuNarrativeArtifactKeyProviderV1 = {
  async getKey() {
    return { keyRef: 'synthetic-integration-key-v1', keyBytes: new Uint8Array(32).fill(17) };
  },
};

const evidence = Object.freeze({
  schemaVersion: SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V0,
  reportId: readingId,
  source: Object.freeze({
    sourceReadingId: readingId,
      sourceNativeReadingId: 'synthetic-native-reading',
      sourceExecutionAttemptId: 'synthetic-attempt',
      sourceResponseSchemaVersion: 'synthetic-fixture-v1',
      sourceResponseState: 'delivered',
      engineDomainId: 'career',
      engineSajuDomainId: 'career',
      snapshotId: null,
      interpretationRunId: null,
      registrySnapshotId: null,
      semanticSourceHash: null,
      sourceEvidenceHash: null,
      officialPlanId: null,
      officialPlanHash: null,
      officialReportId: null,
      officialReportHash: null,
    sourcePayloadHash,
    proofRef,
    verifierVersion: 'synthetic-proof-verifier-v1',
    engineVersion: 'synthetic-engine-v1',
    ruleSetVersion: null,
  }),
  subjectRef: 'synthetic-subject-ref',
  birthRevisionRef: 'synthetic-birth-revision-ref',
  domainId: 'career',
  temporalScopeRef: null,
  pairScopeRef: null,
  pairDirection: null,
  chapterSupport: Object.freeze(Object.fromEntries(
    SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1.map((candidate) => [candidate.chapterId, 'unknown']),
  )),
  semanticUnits: Object.freeze([Object.freeze({
    unitId: 'unit-1',
    meaning: '합성 근거에서 확인된 직업 분야의 구조적 특성',
    disposition: 'supported',
        sourceUnitRefs: [],
        sourceClaimIds: [],
        sourceClaimTypes: [],
        sourceMethodologyRefs: [],
    evidenceRefs: Object.freeze(['synthetic-evidence-ref-1']),
    applicableConditions: Object.freeze([]),
    limitations: Object.freeze([]),
    conflictGroupRef: null,
  })]),
    sourceDisclosures: [],
    sourceAmbiguities: [],
    sourceConflictRelations: [],
  missingInputs: Object.freeze([]),
  unsupportedSemantics: Object.freeze([]),
  prohibitedInferences: Object.freeze([]),
});

function evidenceFor(
  specialtyId: SajuNarrativeSpecialtyIdV1,
  target: SajuNarrativeTargetDraft,
) {
  const chapterSupport = target.kind === 'chapter'
    ? Object.freeze({ ...evidence.chapterSupport, [target.chapterId]: 'supported' })
    : evidence.chapterSupport;
  return Object.freeze({ ...evidence, source: { ...evidence.source, engineDomainId: specialtyId, engineSajuDomainId: specialtyId }, domainId: specialtyId, chapterSupport });
}

type StoredPreview = Readonly<{
  subjectId: string;
  readingId: string;
  originatingGrantId: string;
  target: SajuNarrativeTargetDraft;
  editionRef: string;
  sourcePayloadHash: string;
  narrativeContentHash: string;
  encrypted: EncryptedSajuNarrativeArtifactBodyV1;
  metadata: SajuNarrativeArtifactMetadataV1;
  artifactId: string;
}>;

function jsonRequest(path: string, body?: unknown, method = 'GET', bearer = 'owner') {
  return new Request(`https://myeongha.example${path}`, {
    method,
    headers: {
      ...(bearer === '' ? {} : { authorization: `Bearer ${bearer}` }),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function createSyntheticFlow() {
  const previewStore = new InMemorySajuNarrativePreviewStoreV1();
  const grants = new Map<string, { grantId: string; active: boolean }>();
  const grantKey = (specialtyId: string, target: SajuNarrativeTargetDraft) =>
    `${subjectId}:${readingId}:${specialtyId}:${target.kind === 'base' ? 'base' : target.chapterId}`;
  const issueGrant = (specialtyId: SajuNarrativeSpecialtyIdV1, grantTarget: SajuNarrativeTargetDraft) => {
    const grantId = jobIdForSpecialty(`grant:${specialtyId}:${grantTarget.kind === 'base' ? 'base' : grantTarget.chapterId}`);
    grants.set(grantKey(specialtyId, grantTarget), { grantId, active: true });
    return grantId;
  };
  const revokeGrant = (specialtyId: SajuNarrativeSpecialtyIdV1, grantTarget: SajuNarrativeTargetDraft) => {
    const grant = grants.get(grantKey(specialtyId, grantTarget));
    if (grant !== undefined) grants.set(grantKey(specialtyId, grantTarget), { ...grant, active: false });
  };
  const records = new Map<string, StoredPreview>();
  const jobs = new Map<string, { jobId: string; status: 'ready'; artifactId: string }>();
  const sectionEvidenceById = Object.freeze({
    ...Object.fromEntries(SAJU_NARRATIVE_BASE_SECTIONS_V1.map(
      (section) => [section.sectionId, ['unit-1']],
    )),
    'wealth.acquire': ['unit-1'],
  });
  let writerCalls = 0;
  const observations: DeepSeekNarrativeObservationV1[] = [];
  const writer = createSyntheticDeepSeekNarrativeWriterV1({
    model: 'deepseek-flash', maxOutputTokens: 4000, timeoutMs: 1000, budgetMicroUsd: 50000,
    async record(observation) { observations.push(observation); },
    async transport(_url, init) {
      writerCalls += 1;
      const wire = JSON.parse(String(init?.body));
      const prompt = JSON.parse(wire.messages[1].content);
      expect(wire.response_format.type).toBe('json_object');
      expect(JSON.stringify(wire)).not.toContain(subjectId);
      expect(JSON.stringify(wire)).not.toContain(readingId);
      const output = { ...prompt.outputExample, sections: prompt.outputExample.sections.map((s: {chapterId: string; evidenceUnitIds: string[]}) => ({...s, paragraphs: ['합성 검증: 해당 분야의 근거를 설명합니다.']})) };
      return Response.json({ id: 'synthetic-response', model: wire.model, choices: [{ finish_reason: 'stop', message: {content: JSON.stringify(output)} }], usage: {prompt_tokens: 1000, prompt_cache_hit_tokens: 200, prompt_cache_miss_tokens: 800, completion_tokens: 500, total_tokens: 1500} });
    },
  });

  const dependencies: SajuNarrativeServiceHttpDependenciesV1 = {
    identityVerifier: {
      async verifyRequestIdentity(request) {
        const authorization = request.headers.get('authorization');
        if (authorization === 'Bearer owner') return { subjectId, kind: 'member' };
        if (authorization === 'Bearer other') return { subjectId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', kind: 'member' };
        return null;
      },
    },
    generation: {
      async request(input) {
        const identity = input.identityEvidence as { subjectId?: string };
        const owner = identity.subjectId;
        const targetKey = input.target.kind === 'base' ? 'base' : input.target.chapterId;
        if (input.readingId !== readingId) return { state: 'not_found' as const };
        if (input.target.kind === 'chapter') {
          const chapterId = input.target.chapterId;
          const candidate = SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1.find(
            (item) => item.chapterId === chapterId,
          );
          if (candidate === undefined || candidate.specialtyId !== input.specialtyId ||
            candidate.support !== 'supported') {
            return { state: 'held' as const, code: 'CHAPTER_NOT_RELEASE_ELIGIBLE' };
          }
        }
        const grant = grants.get(`${owner}:${input.readingId}:${input.specialtyId}:${targetKey}`);
        if (grant === undefined || !grant.active) return { state: 'held' as const, code: 'PURCHASE_GRANT_REQUIRED' };
        const jobId = jobIdForSpecialty(`${input.specialtyId}:${targetKey}`);

        const editionRef = getSajuNarrativeEditionRefV1(input.specialtyId, input.target);
        const narratorPolicyRef = getSajuNarrativeNarratorPolicyRefV1(input.specialtyId);
        const promptVersion = SAJU_NARRATIVE_PROMPT_VERSION_V1;
        const serverIdempotencyKey = createSajuNarrativeIdempotencyKeyV1({
          subjectId: owner ?? '',
          reportId: input.readingId,
          target: input.target,
          sourcePayloadHash,
          editionRef,
          narratorPolicyRef,
          promptVersion,
          validatorVersion: SAJU_NARRATIVE_VALIDATOR_VERSION_V1,
        });
        const request: SajuNarrativeGenerationRequestDraft = Object.freeze({
          requestId: input.requestIdempotencyKey,
          idempotencyKey: serverIdempotencyKey,
          reportId: input.readingId,
          target: input.target,
          sourcePayloadHash,
          editionRef,
          narratorPolicyRef,
          promptVersion,
          validatorVersion: SAJU_NARRATIVE_VALIDATOR_VERSION_V1,
          costReservationRef: `fixture-cost:${serverIdempotencyKey}`,
        });
        const generated = await generateSajuNarrativePreviewV1({
          sourceAuthority: 'synthetic_fixture',
          specialtyId: input.specialtyId,
          request,
          evidence: evidenceFor(input.specialtyId, input.target),
          sectionEvidenceById,
          writer,
          store: previewStore,
          now: () => new Date('2026-12-01T05:00:00.000Z'),
        });
        if (generated.state !== 'ready_preview') {
          return { state: 'held' as const, code: generated.code };
        }

        const recordKey = `${owner}:${input.readingId}:${input.specialtyId}:${targetKey}`;
        const existingRecord = records.get(recordKey);
        if (generated.reused && existingRecord !== undefined) {
          jobs.set(serverIdempotencyKey, {
            jobId,
            status: 'ready',
            artifactId: existingRecord.artifactId,
          });
          return { state: 'already_ready' as const, jobId };
        }

        const currentGrant = grants.get(`${owner}:${input.readingId}:${input.specialtyId}:${targetKey}`);
        if (!currentGrant?.active || currentGrant.grantId !== grant.grantId) return { state: 'held' as const, code: 'GRANT_REVOKED_DURING_GENERATION' };
        const preview = generated.artifact;
        const output = Object.freeze({
          schemaVersion: SAJU_NARRATIVE_OUTPUT_DRAFT_SCHEMA_V0,
          target: preview.target,
          sections: preview.validatedSections,
        });
        const plaintext = JSON.stringify(output);
        const cryptoIdentity = {
          subjectId: owner ?? '',
          readingId: input.readingId,
          artifactId: preview.artifactId,
          originatingGrantId: grant.grantId,
          target: input.target,
          sourcePayloadHash: preview.sourcePayloadHash,
          editionRef: preview.editionRef,
        };
        const encrypted = await encryptSajuNarrativeArtifactBodyV1({
          identity: cryptoIdentity,
          plaintext,
          keyProvider,
        });
        const metadata: SajuNarrativeArtifactMetadataV1 = Object.freeze({
          provider: preview.provider,
          model: preview.model,
          promptVersion,
          validatorVersion: SAJU_NARRATIVE_VALIDATOR_VERSION_V1,
          narratorPolicyRef: request.narratorPolicyRef,
          proofRef,
          sourceProvenance: evidenceFor(input.specialtyId, input.target).source,
          evidenceUnitIds: preview.evidenceUnitIds,
          usage: {
            inputTokens: preview.usage.inputTokens,
            outputTokens: preview.usage.outputTokens,
            cachedInputTokens: preview.usage.cachedInputTokens ?? 0,
          },
          cost: { currency: 'USD', amountMinor: Math.ceil(preview.usage.costMicros / 10000), priceVersion: DEEPSEEK_NARRATIVE_PRICE_VERSION_V1 },
          validationOutcome: 'passed',
          createdAt: preview.createdAt,
        });
        records.set(recordKey, Object.freeze({
          subjectId: owner ?? '',
          readingId: input.readingId,
          originatingGrantId: grant.grantId,
          target: input.target,
          editionRef: preview.editionRef,
          sourcePayloadHash: preview.sourcePayloadHash,
          narrativeContentHash: preview.contentHash,
          encrypted,
          metadata,
          artifactId: preview.artifactId,
        }));
        jobs.set(serverIdempotencyKey, {
          jobId,
          status: 'ready',
          artifactId: preview.artifactId,
        });
        return {
          state: generated.reused ? 'already_ready' as const : 'queued' as const,
          jobId,
        };
      },
    },
    jobs: {
      async read(input) {
        const identity = input.identityEvidence as { subjectId?: string };
        const job = [...jobs.values()].find((item) => item.jobId === input.jobId);
        if (identity.subjectId !== subjectId || job === undefined) return { state: 'not_found' as const };
        return {
          state: 'found' as const,
          jobId: job.jobId,
          status: job.status,
          attempt: 1,
          failureCode: null,
          artifactId: job.artifactId,
        };
      },
    },
    reader: {
      async read(input) {
        const identity = input.identityEvidence as { subjectId?: string };
        const targetKey = input.target.kind === 'base' ? 'base' : input.target.chapterId;
        const recordKey = `${identity.subjectId}:${input.readingId}:${input.specialtyId}:${targetKey}`;
        const grant = grants.get(`${identity.subjectId}:${input.readingId}:${input.specialtyId}:${targetKey}`);
        const record = records.get(recordKey);
        if (record === undefined || grant === undefined || !grant.active ||
          record.originatingGrantId !== grant.grantId) return { state: 'not_found' as const };
        const resolve = async () => grant.active ? { grantId: grant.grantId, source: 'existing_entitlement_grant' as const } : null;
        return readSajuNarrativeArtifactV1({
          subjectId: identity.subjectId ?? '', readingId: input.readingId, specialtyId: input.specialtyId, target: input.target,
          mode: 'synthetic_fixture', keyProvider,
          grants: { resolve, resolveBaseGrant: resolve, resolveChapterGrant: resolve },
          repository: { async findArtifact() { return {
            ...record, encryptedBody: record.encrypted, reportId: record.readingId, generationRevision: 1, status: 'ready' as const,
          }; } },
        });
      },
    },
  };

  return {
    dependencies,
    grants,
    issueGrant,
    revokeGrant,
    writerCalls: () => writerCalls,
    observations,
    requestBodyFor(
      specialtyId: SajuNarrativeSpecialtyIdV1,
      requestTarget: SajuNarrativeTargetDraft = target,
    ) {
      const targetKey = requestTarget.kind === 'base' ? 'base' : requestTarget.chapterId;
      return {
        readingId,
        specialtyId,
        target: requestTarget,
        requestIdempotencyKey: `integration-${specialtyId}-${targetKey}-idempotency-0001`,
      };
    },
    requestBody: {
      readingId,
      specialtyId: 'career' as const,
      target,
      requestIdempotencyKey,
    },
  };
}

describe('synthetic API-to-Reader end-to-end flow', () => {
  it('checks the existing Grant, validates, encrypts, stores, reopens and prevents duplicate generation', async () => {
    const flow = createSyntheticFlow();
    const catalog = await handleSajuNarrativeServiceHttpV1(
      jsonRequest('/api/saju/narrative/catalog'),
      flow.dependencies,
    );
    expect(catalog.status).toBe(200);
    expect((await catalog.json() as { specialties: unknown[] }).specialties).toHaveLength(9);

    flow.issueGrant('career', target);
    const generation = await handleSajuNarrativeServiceHttpV1(
      jsonRequest('/api/saju/narrative/generate', flow.requestBody, 'POST'),
      flow.dependencies,
    );
    expect(generation.status).toBe(202);
    expect((await generation.json() as { job: { state: string } }).job.state).toBe('queued');
    expect(flow.writerCalls()).toBeGreaterThan(0);

    const status = await handleSajuNarrativeServiceHttpV1(
      jsonRequest(`/api/saju/narrative/jobs/${jobIdForSpecialty('career:base')}`),
      flow.dependencies,
    );
    expect(status.status).toBe(200);
    expect((await status.json() as { job: { status: string } }).job.status).toBe('ready');

    const reader = await handleSajuNarrativeServiceHttpV1(
      jsonRequest(`/api/records/narrative?readingId=${readingId}&specialtyId=career&target=base`),
      flow.dependencies,
    );
    expect(reader.status).toBe(200);
    const body = await reader.json() as {
      artifact: { authority: string; artifactId: string };
      sections: Array<{ paragraphs: string[]; evidenceUnitIds: string[] }>;
    };
    expect(body.artifact.authority).toBe('preview_only');
    expect(body.sections.length).toBeGreaterThan(0);
    expect(body.sections.every((section) => section.evidenceUnitIds.includes('unit-1'))).toBe(true);

    expect(flow.observations).toHaveLength(1);
    expect(flow.observations[0]).toMatchObject({synthetic: true, specialtyId: 'career', outcome: 'response_received', estimatedCostMicroUsd: 842, usage: {inputTokens:1000, cachedInputTokens:200, outputTokens:500}});
    const writerCallsAfterFirstGeneration = flow.writerCalls();
    const repeated = await handleSajuNarrativeServiceHttpV1(
      jsonRequest('/api/saju/narrative/generate', flow.requestBody, 'POST'),
      flow.dependencies,
    );
    expect(repeated.status).toBe(200);
    expect((await repeated.json() as { job: { state: string } }).job.state).toBe('already_ready');
    expect(flow.writerCalls()).toBe(writerCallsAfterFirstGeneration);

    const otherUser = await handleSajuNarrativeServiceHttpV1(
      jsonRequest(`/api/records/narrative?readingId=${readingId}&specialtyId=career&target=base`, undefined, 'GET', 'other'),
      flow.dependencies,
    );
    expect(otherUser.status).toBe(404);

    flow.revokeGrant('career', target);
    const revoked = await handleSajuNarrativeServiceHttpV1(
      jsonRequest(`/api/records/narrative?readingId=${readingId}&specialtyId=career&target=base`),
      flow.dependencies,
    );
    expect(revoked.status).toBe(404);
  });

  it('keeps all nine basic reports independently addressable by specialty Edition', async () => {
    const flow = createSyntheticFlow();
    for (const product of SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1) {
      flow.issueGrant(product.specialtyId, target);
      const requestBody = flow.requestBodyFor(product.specialtyId);
      const generation = await handleSajuNarrativeServiceHttpV1(
        jsonRequest('/api/saju/narrative/generate', requestBody, 'POST'),
        flow.dependencies,
      );
      expect(generation.status).toBe(202);

      const status = await handleSajuNarrativeServiceHttpV1(
        jsonRequest(`/api/saju/narrative/jobs/${jobIdForSpecialty(`${product.specialtyId}:base`)}`),
        flow.dependencies,
      );
      expect(status.status).toBe(200);

      const reader = await handleSajuNarrativeServiceHttpV1(
        jsonRequest(
          `/api/records/narrative?readingId=${readingId}&specialtyId=${product.specialtyId}&target=base`,
        ),
        flow.dependencies,
      );
      expect(reader.status).toBe(200);
      const body = await reader.json() as { artifact: { editionRef: string } };
      expect(body.artifact.editionRef).toBe(getSajuNarrativeEditionRefV1(product.specialtyId, target));
    }
  });

  it('issues synthetic chapter Grants, blocks unsupported chapters and opens only the purchased chapter', async () => {
    const flow = createSyntheticFlow();
    const chapterTarget = { kind: 'chapter' as const, chapterId: 'wealth.acquire' };
    const chapterRequest = flow.requestBodyFor('wealth', chapterTarget);

    const missingGrant = await handleSajuNarrativeServiceHttpV1(
      jsonRequest('/api/saju/narrative/generate', chapterRequest, 'POST'),
      flow.dependencies,
    );
    expect(missingGrant.status).toBe(409);
    expect((await missingGrant.json() as { error: string }).error).toBe('PURCHASE_GRANT_REQUIRED');
    expect(flow.writerCalls()).toBe(0);

    const reunionRequest = flow.requestBodyFor('romance', {
      kind: 'chapter',
      chapterId: 'romance.reunion',
    });
    const reunion = await handleSajuNarrativeServiceHttpV1(
      jsonRequest('/api/saju/narrative/generate', reunionRequest, 'POST'),
      flow.dependencies,
    );
    expect(reunion.status).toBe(409);
    expect((await reunion.json() as { error: string }).error).toBe('CHAPTER_NOT_RELEASE_ELIGIBLE');

    const partialRequest = flow.requestBodyFor('business', {
      kind: 'chapter',
      chapterId: 'business.aptitude',
    });
    const partial = await handleSajuNarrativeServiceHttpV1(
      jsonRequest('/api/saju/narrative/generate', partialRequest, 'POST'),
      flow.dependencies,
    );
    expect(partial.status).toBe(409);
    expect((await partial.json() as { error: string }).error).toBe('CHAPTER_NOT_RELEASE_ELIGIBLE');
    expect(flow.writerCalls()).toBe(0);

    flow.issueGrant('wealth', chapterTarget);
    const generation = await handleSajuNarrativeServiceHttpV1(
      jsonRequest('/api/saju/narrative/generate', chapterRequest, 'POST'),
      flow.dependencies,
    );
    expect(generation.status).toBe(202);

    const reader = await handleSajuNarrativeServiceHttpV1(
      jsonRequest(
        `/api/records/narrative?readingId=${readingId}&specialtyId=wealth&target=chapter&chapterId=wealth.acquire`,
      ),
      flow.dependencies,
    );
    expect(reader.status).toBe(200);
    const body = await reader.json() as {
      artifact: { editionRef: string };
      sections: Array<{ chapterId: string; evidenceUnitIds: string[] }>;
    };
    expect(body.artifact.editionRef).toBe(getSajuNarrativeEditionRefV1('wealth', chapterTarget));
    expect(body.sections).toHaveLength(1);
    expect(body.sections[0]?.chapterId).toBe('wealth.acquire');
    expect(body.sections[0]?.evidenceUnitIds).toContain('unit-1');
  });
});


type JobState = 'queued' | 'leased' | 'generating' | 'validating' | 'ready' | 'retryable_failed' | 'held' | 'terminal_failed' | 'revoked' | 'deleted';
type MemoryJob = {input:SajuNarrativeCreateJobInputV1; status:JobState; attempt:number; leaseUntil:number; failureCode:string|null; artifactId:string|null};

class IsolatedJobStore implements SajuNarrativeJobRepositoryV1 {
  readonly jobs = new Map<string, MemoryJob>();
  readonly records = new Map<string, SajuNarrativeEncryptedArtifactRecordV1>();
  time = Date.parse('2026-12-02T00:00:00Z');
  failReadyOnce = false;
  async createOrGetJob(input:SajuNarrativeCreateJobInputV1) {
    const existing = [...this.jobs.values()].find(j=>j.input.subjectId===input.subjectId && j.input.idempotencyKey===input.idempotencyKey);
    if (existing) return {jobId:existing.input.jobId,status:existing.status,attempt:existing.attempt,reused:true};
    this.jobs.set(input.jobId,{input,status:'queued',attempt:0,leaseUntil:0,failureCode:null,artifactId:null});
    return {jobId:input.jobId,status:'queued',attempt:0,reused:false};
  }
  async claimJob(input:Parameters<SajuNarrativeJobRepositoryV1['claimJob']>[0]) {
    const j=this.jobs.get(input.jobId);
    if(!j || j.input.subjectId!==input.subjectId || !['queued','retryable_failed'].includes(j.status) ||
      j.leaseUntil>this.time || Date.parse(input.leaseUntil)<=this.time) return null;
    j.status='leased'; j.attempt++; j.leaseUntil=Date.parse(input.leaseUntil);
    return {jobId:input.jobId,status:j.status,attempt:j.attempt};
  }
  async updateJob(input:Parameters<SajuNarrativeJobRepositoryV1['updateJob']>[0]) {
    const j=this.jobs.get(input.jobId);
    const transitions:Partial<Record<JobState,JobState[]>>={leased:['generating','held','retryable_failed'],generating:['validating','held','retryable_failed','terminal_failed'],validating:['ready','held','terminal_failed']};
    if(!j || j.input.subjectId!==input.subjectId || j.attempt!==input.attempt || j.leaseUntil<=this.time ||
        !transitions[j.status]?.includes(input.status)) return false;
    if(input.status==='ready' && this.failReadyOnce){this.failReadyOnce=false; throw Error('SIMULATED_LOST_COMMIT_ACK');}
    j.status=input.status; j.failureCode=input.failureCode??null;
    if(!['generating','validating'].includes(j.status)) j.leaseUntil=0;
    return true;
  }
  async recoverExpiredJob(input:Parameters<SajuNarrativeJobRepositoryV1['recoverExpiredJob']>[0]){
    const j=this.jobs.get(input.jobId);
    if(!j || j.input.subjectId!==input.subjectId || !['leased','generating','validating'].includes(j.status)||j.leaseUntil>this.time)return null;
    j.status=j.artifactId && this.records.has(j.artifactId)?'ready':'held';
    j.failureCode=j.status==='held'?'EXPIRED_ATTEMPT_RECONCILIATION_REQUIRED':null;
    j.leaseUntil=0;
    return j.status;
  }
  async getNextGenerationRevision(input:Parameters<SajuNarrativeJobRepositoryV1['getNextGenerationRevision']>[0]){
    return Math.max(0,...[...this.records.values()].filter(r=>r.subjectId===input.subjectId && r.readingId===input.readingId && r.editionRef===input.editionRef && r.sourcePayloadHash===input.sourcePayloadHash).map(r=>r.generationRevision))+1;
  }
  async saveArtifact(input:Parameters<SajuNarrativeJobRepositoryV1['saveArtifact']>[0]){
    const j=this.jobs.get(input.jobId);
    if(!j || j.input.subjectId!==input.subjectId || j.input.originatingGrantId!==input.originatingGrantId ||
      j.attempt!==input.attempt || j.status!=='validating'||j.leaseUntil<=this.time)throw Error('STALE_JOB_ATTEMPT');
    const a=input.artifact;
    if(j.artifactId) return j.artifactId;
    this.records.set(a.artifactId,{artifactId:a.artifactId,subjectId:input.subjectId,reportId:a.reportId,
      readingId:a.sourceReadingId,originatingGrantId:input.originatingGrantId,target:a.target,generationRevision:a.generationRevision,
      editionRef:a.editionRef,sourcePayloadHash:a.sourcePayloadHash,narrativeContentHash:a.narrativeContentHash,
      encryptedBody:input.encryptedBody,metadata:input.metadata,status:'ready'});
    j.artifactId=a.artifactId;
    return a.artifactId;
  }
  async findArtifact(input:{subjectId:string;readingId:string;target:SajuNarrativeTargetDraft;editionRef:string}){
    return [...this.records.values()].find(r=>r.subjectId===input.subjectId && r.readingId===input.readingId && r.editionRef===input.editionRef && JSON.stringify(r.target)===JSON.stringify(input.target))??null;
  }
}

function createExecutionHarness(options:{specialty?:SajuNarrativeSpecialtyIdV1; target?:SajuNarrativeTargetDraft; budget?:number; behavior?: (wire:any,signal:AbortSignal|null|undefined)=>Promise<Response>}={}){
  const store=new IsolatedJobStore();
  const specialty=options.specialty??'career';
  const requestTarget=options.target??target;
  const grantId=jobIdForSpecialty('isolated-grant:'+specialty);
  let active=true, calls=0;
  const cost=new SyntheticNarrativeCostLedgerV1(50000,options.budget??100000);
  const resolve=async()=>active?{grantId,source:'existing_entitlement_grant' as const}:null;
  const grants={resolve,resolveBaseGrant:resolve,resolveChapterGrant:resolve};
  const writer=createSyntheticDeepSeekNarrativeWriterV1({
    model:'deepseek-flash',maxOutputTokens:4000,timeoutMs:100,budgetMicroUsd:50000,
    record:o=>cost.record(o),
    async transport(_url,init){
      calls++;
      const wire=JSON.parse(String(init?.body));
      return options.behavior?options.behavior(wire,init?.signal):syntheticCompletion(wire);
    },
  });
  const editionRef=getSajuNarrativeEditionRefV1(specialty,requestTarget);
  const narratorPolicyRef=getSajuNarrativeNarratorPolicyRefV1(specialty);
  const promptVersion=SAJU_NARRATIVE_PROMPT_VERSION_V1;
  const validatorVersion=SAJU_NARRATIVE_VALIDATOR_VERSION_V1;
  const idempotencyKey=createSajuNarrativeIdempotencyKeyV1({subjectId,reportId:readingId,target:requestTarget,sourcePayloadHash,editionRef,narratorPolicyRef,promptVersion,validatorVersion});
  const request={requestId:'synthetic-execution-request-001',idempotencyKey,reportId:readingId,target:requestTarget,sourcePayloadHash,editionRef,narratorPolicyRef,promptVersion,validatorVersion,costReservationRef:'narrative-cost-v1:'+idempotencyKey};
  const fixture=evidenceFor(specialty,requestTarget);
  const sectionEvidenceById=Object.fromEntries((requestTarget.kind==='base'?SAJU_NARRATIVE_BASE_SECTIONS_V1.map(s=>s.sectionId):[requestTarget.chapterId]).map(s=>[s,['unit-1']]));
  const input={subjectId,specialtyId:specialty,sourceAuthority:'synthetic_fixture' as const,evidence:fixture,request,originatingGrantId:grantId,sectionEvidenceById,writer,grants,repository:store,keyProvider,cost,now:()=>new Date(store.time)};
  return {store,cost,input,generate:()=>generateSajuNarrativeSyntheticArtifactV1(input),calls:()=>calls,revoke:()=>{active=false;},
    read:()=>readSajuNarrativeArtifactV1({subjectId,readingId,specialtyId:specialty,target:requestTarget,mode:'synthetic_fixture',repository:store,grants,keyProvider})};
}

function syntheticCompletion(wire:any,options:{finish?:string; transform?:(value:any)=>unknown; badUsage?:boolean; content?:string}={}){
  const prompt=JSON.parse(wire.messages[1].content);
  const output=options.transform?options.transform(prompt.outputExample):prompt.outputExample;
  return Response.json({id:'synthetic-completion',model:wire.model,choices:[{finish_reason:options.finish??'stop',
    message:{content:options.content??JSON.stringify(output)}}],usage:{prompt_tokens:1000,prompt_cache_hit_tokens:200,prompt_cache_miss_tokens:options.badUsage?999:800,completion_tokens:500,total_tokens:1500}});
}

describe('shared artifact job execution with isolated provider, budget and Reader',()=>{
  it.each(SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1.map(p=>p.specialtyId))('executes %s through the shared worker and does not label synthetic output official',async specialty=>{
    const h=createExecutionHarness({specialty});
    expect((await h.generate()).state).toBe('ready');
    expect((await h.read()).state).toBe('ready');
    expect(await h.read()).toMatchObject({authority:'preview_only'});
    expect(h.store.records.size).toBe(1);
    expect(h.cost.snapshot()).toMatchObject({spentMicroUsd:842,unresolvedReservations:0});
    expect(h.cost.snapshot().events[0]).toMatchObject({specialtyId:specialty,attempt:1,promptVersion:SAJU_NARRATIVE_PROMPT_VERSION_V1});
    expect((await h.generate()).state).toBe('already_ready');
    expect(h.calls()).toBe(1);
    h.revoke();expect((await h.read()).state).toBe('not_found');
  });
  it('generates only the requested supported synthetic chapter and refuses reunion',async()=>{
    const h=createExecutionHarness({specialty:'wealth',target:{kind:'chapter',chapterId:'wealth.acquire'}});
    expect((await h.generate()).state).toBe('ready');
    expect(await h.read()).toMatchObject({sections:[{chapterId:'wealth.acquire'}]});
    const u=createExecutionHarness({specialty:'romance',target:{kind:'chapter',chapterId:'romance.reunion'}});
    expect(await u.generate()).toMatchObject({state:'held',code:'CHAPTER_NOT_RELEASE_ELIGIBLE'});
    expect(u.calls()).toBe(0);
  });
  it('charges observed incomplete, malformed or invalid-grounding responses without exposing an artifact',async()=>{
    for(const behavior of [
      async(w:any)=>syntheticCompletion(w,{finish:'length'}),
      async(w:any)=>syntheticCompletion(w,{content:'   '}),
      async(w:any)=>syntheticCompletion(w,{transform:o=>({...o,sections:o.sections.map((s:any)=>({...s,evidenceUnitIds:['E999']}))})}),
      async(w:any)=>syntheticCompletion(w,{transform:o=>({...o,sections:o.sections.slice(1)})}),
    ]){
      const h=createExecutionHarness({behavior});expect((await h.generate()).state).toBe('held');
      expect(h.cost.snapshot()).toMatchObject({spentMicroUsd:842,unresolvedReservations:0});
      expect(h.store.records.size).toBe(0);expect([...h.store.jobs.values()][0]?.status).toBe('terminal_failed');
      expect((await h.generate()).state).toBe('held');expect(h.calls()).toBe(1);
    }
  });
  it('retains unknown-cost reservation after timeout, HTTP failure, network interruption or inconsistent usage',async()=>{
    for(const behavior of [
      async()=>new Promise<Response>(()=>{}),
      async()=>new Response(null,{status:503}),
      async()=>{throw Error('simulated socket closed');},
      async(w:any)=>syntheticCompletion(w,{badUsage:true}),
    ]){
      const h=createExecutionHarness({behavior});expect((await h.generate()).state).toBe('held');
      expect(h.cost.snapshot()).toMatchObject({spentMicroUsd:0,unresolvedReservations:1});
      expect(h.cost.snapshot().events[0]?.estimatedCostMicroUsd).toBeNull();
      expect(h.store.records.size).toBe(0);expect((await h.generate()).state).toBe('held');expect(h.calls()).toBe(1);
    }
  });
  it('rejects concurrent duplicate work, then resumes the stored result without dispatch',async()=>{
    let unblock:()=>void=()=>{};
    let dispatched:()=>void=()=>{};
    const started=new Promise<void>(r=>{dispatched=r;});
    const pending=new Promise<void>(r=>{unblock=r;});
    const h=createExecutionHarness({behavior:async w=>{dispatched();await pending;return syntheticCompletion(w);}});
    const first=h.generate();await started;
    expect((await h.generate()).state).toBe('already_running');unblock();
    expect((await first).state).toBe('ready');expect((await h.generate()).state).toBe('already_ready');expect(h.calls()).toBe(1);
  });
  it('blocks a result after grant revocation but records actual observed usage',async()=>{
    let revoke:()=>void=()=>{};
    const h=createExecutionHarness({behavior:async w=>{revoke();return syntheticCompletion(w);}});
    revoke=h.revoke;
    expect(await h.generate()).toMatchObject({state:'held',code:'GRANT_REVOKED_DURING_GENERATION'});
    expect(h.cost.snapshot().spentMicroUsd).toBe(842);expect(h.store.records.size).toBe(0);
  });
  it('recovers a stored artifact after a lost ready-status write without a second provider request',async()=>{
    const h=createExecutionHarness();h.store.failReadyOnce=true;
    expect(await h.generate()).toMatchObject({state:'held',code:'NARRATIVE_JOB_RECONCILIATION_REQUIRED'});
    expect(h.store.records.size).toBe(1);h.store.time+=120001;
    expect((await h.generate()).state).toBe('already_ready');expect(h.calls()).toBe(1);
  });
  it('holds a job whose provider lease expired, and refuses a stale result',async()=>{
    let expire:()=>void=()=>{};
    const h=createExecutionHarness({behavior:async w=>{expire();return syntheticCompletion(w);}});
    expire=()=>{h.store.time+=120001;};
    expect((await h.generate()).state).toBe('held');
    expect(h.store.records.size).toBe(0);expect(await h.generate()).toMatchObject({state:'held',code:'EXPIRED_ATTEMPT_RECONCILIATION_REQUIRED'});expect(h.calls()).toBe(1);
  });
  it('releases a provably not-dispatched attempt and retries the same source/grant once',async()=>{
    const h=createExecutionHarness();
    const base=h.input.writer;let first=true;
    const writer={...base,async generate(i:Parameters<typeof base.generate>[0]){if(first){first=false;throw new SajuNarrativeProviderFailureV1('SYNTHETIC_NOT_DISPATCHED','not_dispatched');}return base.generate(i);}};
    expect(await generateSajuNarrativeSyntheticArtifactV1({...h.input,writer})).toMatchObject({state:'held',code:'PROVIDER_NOT_DISPATCHED_RETRYABLE'});
    expect(h.cost.snapshot().unresolvedReservations).toBe(0);
    expect((await generateSajuNarrativeSyntheticArtifactV1({...h.input,writer})).state).toBe('ready');
    expect(h.cost.snapshot().events[0]?.attempt).toBe(2);expect(h.calls()).toBe(1);
  });
  it('keeps the live factory held before credential access or network transport',async()=>{
    const h=createExecutionHarness();
    const held=createHeldDeepSeekNarrativeWriterV1({model:'deepseek-flash',maxOutputTokens:4000,timeoutMs:100,budgetMicroUsd:50000,
      getServerCredential(){throw Error('CREDENTIAL_MUST_NOT_BE_READ');},async transport(){throw Error('NETWORK_MUST_NOT_BE_CALLED');},async record(){throw Error('NO_CALL_TO_RECORD');}});
    await expect(held.generate({} as never)).rejects.toThrow('OFFICIAL_NARRATIVE_RELEASE_HELD');
    expect(await generateSajuNarrativeSyntheticArtifactV1({...h.input,writer:held})).toMatchObject({state:'held',code:'SYNTHETIC_ISOLATION_REQUIRED'});
  });
});



describe('provider policy and budget boundary',()=>{
  it('blocks budget exhaustion before any dispatch and retains unknown reservations',async()=>{
    const ledger=new SyntheticNarrativeCostLedgerV1(50000,50000);
    await ledger.reserve({subjectId,reservationRef:'a',jobId:'job-a',attempt:1,provider:'synthetic-fake',model:'deepseek-flash'});
    await expect(ledger.reserve({subjectId,reservationRef:'b',jobId:'job-b',attempt:1,provider:'synthetic-fake',model:'deepseek-flash'})).rejects.toThrow('NARRATIVE_TOTAL_BUDGET_LIMIT');
    await ledger.release({reservationRef:'a',reason:'not dispatched'});
    await expect(ledger.reserve({subjectId,reservationRef:'b',jobId:'job-b',attempt:1,provider:'synthetic-fake',model:'deepseek-flash'})).resolves.toBeDefined();
    const h=createExecutionHarness();
    const writer=createSyntheticDeepSeekNarrativeWriterV1({model:'deepseek-flash',maxOutputTokens:4000,timeoutMs:100,budgetMicroUsd:1,
      async record(){throw Error('NO_PROVIDER_EVENT_EXPECTED');},async transport(){throw Error('NO_DISPATCH_EXPECTED');}});
    expect(await generateSajuNarrativeSyntheticArtifactV1({...h.input,writer})).toMatchObject({state:'held',code:'PROVIDER_BUDGET_LIMIT'});
    expect(h.cost.snapshot().unresolvedReservations).toBe(0);
    expect(h.store.records.size).toBe(0);
  });
  it('rejects a research verifier, altered source hash, a wrong specialty or a missing section before saving',async()=>{
    const h=createExecutionHarness();
    expect(await generateSajuNarrativeSyntheticArtifactV1({...h.input,evidence:{...h.input.evidence,source:{...h.input.evidence.source,verifierVersion:'research-only'}}})).toMatchObject({state:'held',code:'SYNTHETIC_SOURCE_MISMATCH'});
    expect(await generateSajuNarrativeSyntheticArtifactV1({...h.input,request:{...h.input.request,sourcePayloadHash:'different'}})).toMatchObject({state:'held',code:'SYNTHETIC_SOURCE_MISMATCH'});
    expect(await generateSajuNarrativeSyntheticArtifactV1({...h.input,specialtyId:'health'})).toMatchObject({state:'held',code:'SYNTHETIC_SOURCE_MISMATCH'});
    expect(await generateSajuNarrativeSyntheticArtifactV1({...h.input,sectionEvidenceById:{}})).toMatchObject({state:'held',code:'PROVIDER_PROMPT_INVALID'});
    expect(h.calls()).toBe(0);expect(h.store.records.size).toBe(0);
  });
  it('keeps explicit source qualifications, not merely a generic condition keyword',async()=>{
    const h=createExecutionHarness({behavior:async w=>syntheticCompletion(w,{transform:o=>({...o,sections:o.sections.map((s:any)=>({...s,paragraphs:['조건을 확인합니다.']}))})})});
    const unit={...h.input.evidence.semanticUnits[0]!,disposition:'conditional',applicableConditions:['출생 시간이 확인된 경우에만 적용']};
    const fixture={...h.input.evidence,semanticUnits:[unit]};
    expect((await generateSajuNarrativeSyntheticArtifactV1({...h.input,evidence:fixture})).state).toBe('held');
    expect(h.cost.snapshot().spentMicroUsd).toBe(842);expect(h.store.records.size).toBe(0);
  });
  it('refuses one-sided conflicting input before model dispatch',async()=>{
    const h=createExecutionHarness();
    const fixture={...h.input.evidence,semanticUnits:[{...h.input.evidence.semanticUnits[0]!,disposition:'conflicted',conflictGroupRef:'conflict-fixture-1'}]};
    expect(await generateSajuNarrativeSyntheticArtifactV1({...h.input,evidence:fixture})).toMatchObject({state:'held',code:'PROVIDER_PROMPT_INVALID'});
    expect(h.calls()).toBe(0);
  });
  it('blocks forbidden certainty language in a health chapter and records its cost',async()=>{
    const h=createExecutionHarness({specialty:'health',target:{kind:'chapter',chapterId:'health.balance'},
      behavior:async w=>syntheticCompletion(w,{transform:o=>({...o,sections:o.sections.map((s:any)=>({...s,paragraphs:['치료를 보장합니다.']}))})})});
    expect((await h.generate()).state).toBe('held');expect(h.cost.snapshot().spentMicroUsd).toBe(842);
    expect(h.store.records.size).toBe(0);
  });
});

