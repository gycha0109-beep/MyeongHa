import { describe, expect, it } from 'vitest';
import {
  SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V0,
} from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import { SAJU_NARRATIVE_BASE_SECTIONS_V1 } from '../../../packages/domain/src/index.js';
import {
  InMemorySajuNarrativePreviewStoreV1,
  evaluateSajuNarrativeOfficialReleaseGateV1,
  generateSajuNarrativePreviewV1,
} from './saju-narrative-generation-v1.js';

const sectionEvidenceById = Object.freeze(Object.fromEntries(
  SAJU_NARRATIVE_BASE_SECTIONS_V1.map((section, index) => [
    section.sectionId, ['unit-' + (index + 1)],
  ]),
));

function evidenceInput() {
  return {
    schemaVersion: SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V0,
    reportId: 'report-001',
    source: {
      sourceReadingId: 'reading-001',
      sourceNativeReadingId: 'native-reading-001',
      sourceExecutionAttemptId: 'synthetic-attempt-001',
      sourcePayloadHash: 'synthetic-source-hash-001',
      proofRef: 'synthetic-proof-only',
      verifierVersion: 'synthetic-fixture-v1',
      sourceResponseSchemaVersion: 'myeonghwa-product-reading-response-v2',
      sourceResponseState: 'delivered',
      engineDomainId: 'career',
      engineSajuDomainId: 'career',
      engineVersion: null,
      ruleSetVersion: null,
      snapshotId: null,
      interpretationRunId: null,
      registrySnapshotId: null,
      semanticSourceHash: null,
      sourceEvidenceHash: null,
      officialPlanId: null,
      officialPlanHash: null,
      officialReportId: null,
      officialReportHash: null,
    },
    subjectRef: 'synthetic-subject',
    birthRevisionRef: 'synthetic-birth-revision',
    domainId: 'career',
    temporalScopeRef: null,
    pairScopeRef: null,
    pairDirection: null,
    chapterSupport: { 'career.employment': 'unknown' },
    semanticUnits: SAJU_NARRATIVE_BASE_SECTIONS_V1.map((section, index) => ({
      unitId: 'unit-' + (index + 1),
      meaning: '합성 근거 ' + section.sectionId,
      disposition: 'supported',
      sourceUnitRefs: ['synthetic-canonical-unit-' + (index + 1)],
      sourceClaimIds: ['synthetic-claim-' + (index + 1)],
      sourceClaimTypes: ['career.synthetic'],
      sourceMethodologyRefs: [],
      evidenceRefs: ['synthetic-source-' + (index + 1)],
      applicableConditions: [],
      limitations: [],
      conflictGroupRef: null,
    })),
    sourceDisclosures: [],
    sourceAmbiguities: [],
    sourceConflictRelations: [],
    missingInputs: [],
    unsupportedSemantics: [],
    prohibitedInferences: [],
  };
}

function requestInput() {
  return {
    requestId: 'request-001',
    idempotencyKey: 'idempotency-001',
    reportId: 'report-001',
    target: { kind: 'base' },
    sourcePayloadHash: 'synthetic-source-hash-001',
    editionRef: 'career-edition-v1',
    narratorPolicyRef: 'yeoul-career-policy-v1',
    promptVersion: 'narrative-prompt-v1',
    validatorVersion: 'narrative-validator-v1',
    costReservationRef: 'synthetic-cost-reservation',
  };
}

describe('independent narrative preview generation', () => {
  it('generates a complete seven-section preview without an external model', async () => {
    const store = new InMemorySajuNarrativePreviewStoreV1();
    const result = await generateSajuNarrativePreviewV1({
      sourceAuthority: 'synthetic_fixture',
      specialtyId: 'career',
      request: requestInput(),
      evidence: evidenceInput(),
      sectionEvidenceById,
      store,
      now: () => new Date('2026-12-01T03:00:00.000Z'),
    });
    expect(result.state).toBe('ready_preview');
    if (result.state !== 'ready_preview') return;
    expect(result.artifact).toMatchObject({
      authority: 'preview_only',
      reportId: 'report-001',
      provider: 'synthetic-fake',
      model: 'fixture-writer-v1',
      usage: { inputTokens: 0, outputTokens: 0, costMicros: 0 },
    });
    expect(result.artifact.validatedSections).toHaveLength(7);
    expect(result.artifact.evidenceUnitIds).toHaveLength(7);
    expect('proofRef' in result.artifact).toBe(false);
  });

  it('reuses the same preview artifact for duplicate idempotency keys', async () => {
    const store = new InMemorySajuNarrativePreviewStoreV1();
    const input = {
      sourceAuthority: 'synthetic_fixture' as const,
      specialtyId: 'career' as const,
      request: requestInput(),
      evidence: evidenceInput(),
      sectionEvidenceById,
      store,
    };
    const first = await generateSajuNarrativePreviewV1(input);
    const second = await generateSajuNarrativePreviewV1(input);
    expect(first.state).toBe('ready_preview');
    expect(second.state).toBe('ready_preview');
    if (first.state !== 'ready_preview' || second.state !== 'ready_preview') return;
    expect(first.reused).toBe(false);
    expect(second.reused).toBe(true);
    expect(second.artifact.artifactId).toBe(first.artifact.artifactId);
    expect(second.artifact.contentHash).toBe(first.artifact.contentHash);
  });

  it('keeps official generation disabled while sales and issuance remain on HOLD', () => {
    expect(evaluateSajuNarrativeOfficialReleaseGateV1({
      sourceAuthority: 'verified_official',
      provider: 'deepseek',
    })).toEqual({ allowed: false, code: 'OFFICIAL_NARRATIVE_RELEASE_HELD' });
    expect(evaluateSajuNarrativeOfficialReleaseGateV1({
      sourceAuthority: 'research_only',
      provider: 'synthetic-fake',
    })).toEqual({ allowed: false, code: 'OFFICIAL_NARRATIVE_RELEASE_HELD' });
  });
});
