import { describe, expect, it } from 'vitest';
import {
  SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V1,
} from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import {
  getSajuNarrativeEditionRefV1,
  getSajuNarrativeNarratorPolicyRefV1,
  SAJU_NARRATIVE_BASE_SECTIONS_V1,
  SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1,
} from '../../../packages/domain/src/index.js';
import { FakeSajuNarrativeWriterV1 } from './saju-narrative-writer-port-v1.js';
import { SAJU_NARRATIVE_VALIDATOR_VERSION_V1 } from './saju-narrative-validator-v1.js';
import {
  createSajuNarrativeIdempotencyKeyV1,
  generateSajuNarrativeOfficialArtifactV1,
} from './saju-narrative-official-generation-v1.js';
import type { SajuNarrativeSourceAdapterResultV1 } from './saju-narrative-source-adapter-v1.js';
import type { PostgresSajuNarrativeArtifactRepositoryV1 } from './saju-narrative-persistence-v1.js';

const subjectId = '11111111-1111-4111-8111-111111111111';
const readingId = '22222222-2222-4222-8222-222222222222';
const sourcePayloadHash = 'sha256:v1:' + 'b'.repeat(64);
const target = { kind: 'base' } as const;
const editionRef = getSajuNarrativeEditionRefV1('career', target);
const narratorPolicyRef = getSajuNarrativeNarratorPolicyRefV1('career');
const promptVersion = 'career-prompt-v1';
const idempotencyKey = createSajuNarrativeIdempotencyKeyV1({
  subjectId, reportId: readingId, target, sourcePayloadHash, editionRef,
  narratorPolicyRef, promptVersion, validatorVersion: SAJU_NARRATIVE_VALIDATOR_VERSION_V1,
});

const requiredSectionIds = SAJU_NARRATIVE_BASE_SECTIONS_V1.map((section) => section.sectionId);
const sectionEvidenceById = Object.freeze(Object.fromEntries(
  requiredSectionIds.map((sectionId) => [sectionId, ['unit-1']]),
));

const source: Extract<SajuNarrativeSourceAdapterResultV1, { state: 'ready' }> = {
  state: 'ready',
  authority: 'verified_official',
  evidence: {
    schemaVersion: SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V1,
    reportId: readingId,
    source: {
      sourceReadingId: readingId,
      sourceNativeReadingId: 'native-reading-001',
      sourceExecutionAttemptId: '44444444-4444-4444-8444-444444444444',
      sourcePayloadHash,
      proofRef: 'sha256:v1:' + 'a'.repeat(64),
      verifierVersion: 'myeonghwa-production-reading-issue-proof-v1',
      sourceResponseSchemaVersion: 'myeonghwa-product-reading-response-v2',
      sourceResponseState: 'delivered',
      engineDomainId: 'career',
      engineSajuDomainId: 'career',
      engineVersion: 'engine-v1',
      ruleSetVersion: null,
      snapshotId: 'snapshot-001',
      interpretationRunId: 'run-001',
      registrySnapshotId: 'registry-snapshot-001',
      semanticSourceHash: 'c'.repeat(64),
      sourceEvidenceHash: 'd'.repeat(64),
      officialPlanId: 'official-plan-001',
      officialPlanHash: 'e'.repeat(64),
      officialReportId: 'official-report-001',
      officialReportHash: 'f'.repeat(64),
    },
    subjectRef: 'subject-ref',
    birthRevisionRef: 'birth-revision-ref',
    domainId: 'career',
    temporalScopeRef: null,
    pairScopeRef: null,
    pairDirection: null,
    chapterSupport: Object.fromEntries(
      SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1.map((candidate) => [candidate.chapterId, 'unknown']),
    ),
    semanticUnits: [{
      unitId: 'unit-1',
      meaning: '공식 근거에 연결된 합성 검증 의미',
      disposition: 'supported',
      sourceUnitRefs: ['canonical-unit-1'],
      sourceClaimIds: ['claim-1'],
      sourceClaimTypes: ['career.aptitude'],
      sourceMethodologyRefs: [{ methodologyId: 'method-career', version: '1.0.0' }],
      evidenceRefs: ['source-ref-1'],
      applicableConditions: [],
      limitations: [],
      conflictGroupRef: null,
    }],
    sourceDisclosures: [],
    sourceAmbiguities: [],
    sourceConflictRelations: [],
    missingInputs: [],
    unsupportedSemantics: [],
    prohibitedInferences: [],
  },
  sectionEvidenceById,
  baseEligibility: {
    state: 'eligible',
    requiredSectionIds,
    supportedSectionIds: requiredSectionIds,
    missingSectionIds: [],
    withheldUnitIds: [],
    conditionalUnitIds: [],
    conflictedUnitIds: [],
    sourceAmbiguityRefs: [],
    conflictRelationCoverage: 'available',
  },
  originatingGrantId: '33333333-3333-4333-8333-333333333333',
  issueIdentity: {
    sourceProofFingerprint: 'sha256:v1:' + 'a'.repeat(64),
    nativeSourceResponseHash: sourcePayloadHash,
    executionAttemptId: '44444444-4444-4444-8444-444444444444',
  },
};

function neverCalled(): never {
  throw new Error('DEPENDENCY_MUST_NOT_BE_CALLED_WHILE_RELEASE_IS_HELD');
}

const request = {
  requestId: '55555555-5555-4555-8555-555555555555',
  idempotencyKey,
  reportId: readingId,
  target,
  sourcePayloadHash,
  editionRef,
  narratorPolicyRef,
  promptVersion,
  validatorVersion: SAJU_NARRATIVE_VALIDATOR_VERSION_V1,
  costReservationRef: 'narrative-cost-v1:' + idempotencyKey,
};

describe('official narrative generation gate', () => {
  it('keeps official generation and every external side effect disabled while HOLD is active', async () => {
    const result = await generateSajuNarrativeOfficialArtifactV1({
      subjectId,
      specialtyId: 'career',
      source,
      request,
      writer: new FakeSajuNarrativeWriterV1(),
      grants: {
        resolve: async () => neverCalled(),
        resolveBaseGrant: async () => neverCalled(),
        resolveChapterGrant: async () => neverCalled(),
      },
      repository: {} as PostgresSajuNarrativeArtifactRepositoryV1,
      keyProvider: { async getKey() { return neverCalled(); } },
      cost: {
        async reserve() { return neverCalled(); },
        async settle() { return neverCalled(); },
        async release() { return neverCalled(); },
      },
    });
    expect(result).toEqual({ state: 'held', code: 'OFFICIAL_NARRATIVE_RELEASE_HELD' });
  });

  it('blocks an incomplete base report before grant lookup, job creation, cost reservation or model dispatch', async () => {
    const partialSource: Extract<SajuNarrativeSourceAdapterResultV1, { state: 'ready' }> = {
      ...source,
      baseEligibility: {
        ...source.baseEligibility,
        state: 'partial',
        missingSectionIds: ['dayun-changes'],
        supportedSectionIds: requiredSectionIds.filter((id) => id !== 'dayun-changes'),
      },
    };
    const result = await generateSajuNarrativeOfficialArtifactV1({
      subjectId,
      specialtyId: 'career',
      source: partialSource,
      request,
      writer: new FakeSajuNarrativeWriterV1(),
      grants: {
        resolve: async () => neverCalled(),
        resolveBaseGrant: async () => neverCalled(),
        resolveChapterGrant: async () => neverCalled(),
      },
      repository: {} as PostgresSajuNarrativeArtifactRepositoryV1,
      keyProvider: { async getKey() { return neverCalled(); } },
      cost: {
        async reserve() { return neverCalled(); },
        async settle() { return neverCalled(); },
        async release() { return neverCalled(); },
      },
    });
    expect(result).toEqual({ state: 'held', code: 'BASE_NARRATIVE_EVIDENCE_INCOMPLETE' });
  });

  it('requires the verified official source adapter and does not accept research-only output', async () => {
    const result = await generateSajuNarrativeOfficialArtifactV1({
      subjectId,
      specialtyId: 'career',
      source: {
        state: 'held',
        authority: 'none',
        code: 'SIGNED_CANONICAL_SOURCE_UNAVAILABLE',
      },
      request: {},
      writer: new FakeSajuNarrativeWriterV1(),
      grants: {
        resolve: async () => neverCalled(),
        resolveBaseGrant: async () => neverCalled(),
        resolveChapterGrant: async () => neverCalled(),
      },
      repository: {} as PostgresSajuNarrativeArtifactRepositoryV1,
      keyProvider: { async getKey() { return neverCalled(); } },
      cost: {
        async reserve() { return neverCalled(); },
        async settle() { return neverCalled(); },
        async release() { return neverCalled(); },
      },
    });
    expect(result).toEqual({ state: 'held', code: 'SIGNED_ENGINE_SOURCE_REQUIRED' });
  });

  it('changes idempotency when prompt or source version changes', () => {
    const changed = createSajuNarrativeIdempotencyKeyV1({
      subjectId, reportId: readingId, target, sourcePayloadHash: 'another-source-hash',
      editionRef, narratorPolicyRef, promptVersion,
      validatorVersion: SAJU_NARRATIVE_VALIDATOR_VERSION_V1,
    });
    expect(changed).not.toBe(idempotencyKey);
  });
});
