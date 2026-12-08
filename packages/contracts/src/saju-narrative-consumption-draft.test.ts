import { describe, expect, it } from 'vitest';
import {
  SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V0,
  SAJU_NARRATIVE_OUTPUT_DRAFT_SCHEMA_V0,
  assertSajuNarrativeDraftGroundingV0,
  parseSajuNarrativeArtifactDraft,
  parseSajuNarrativeDraftOutput,
  parseSajuNarrativeEvidenceBundleDraft,
  parseSajuNarrativeGenerationRequestDraft,
  parseSajuNarrativeJobDraft,
  SajuNarrativeContractViolationError,
} from './index.js';

function evidenceInput(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V0,
    reportId: 'report-001',
    source: {
      sourceReadingId: 'reading-001',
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
      sourcePayloadHash: 'source-hash-001',
      proofRef: 'verified-proof-001',
      verifierVersion: 'proof-verifier-v1',
      engineVersion: null,
      ruleSetVersion: null,
    },
    subjectRef: 'subject-ref-001',
    birthRevisionRef: 'birth-revision-001',
    domainId: 'career',
    temporalScopeRef: null,
    pairScopeRef: null,
    pairDirection: null,
    chapterSupport: {
      'career-base-01': 'supported',
      'career-base-02': 'partial',
      'career-add-on-01': 'unsupported',
    },
    semanticUnits: [
      {
        unitId: 'unit-supported-001',
        meaning: '승인된 의미 근거',
        disposition: 'supported',
        sourceUnitRefs: [],
        sourceClaimIds: [],
        sourceClaimTypes: [],
        sourceMethodologyRefs: [],
        evidenceRefs: ['source-block-001'],
        applicableConditions: [],
        limitations: ['실제 사건을 확정하지 않음'],
        conflictGroupRef: null,
      },
      {
        unitId: 'unit-conditional-001',
        meaning: '조건부로 해석되는 의미',
        disposition: 'conditional',
        sourceUnitRefs: [],
        sourceClaimIds: [],
        sourceClaimTypes: [],
        sourceMethodologyRefs: [],
        evidenceRefs: ['source-block-002'],
        applicableConditions: ['출생 시간 확인 필요'],
        limitations: [],
        conflictGroupRef: null,
      },
      {
        unitId: 'unit-withheld-001',
        meaning: '판정 유보',
        disposition: 'withheld',
        sourceUnitRefs: [],
        sourceClaimIds: [],
        sourceClaimTypes: [],
        sourceMethodologyRefs: [],
        evidenceRefs: [],
        applicableConditions: [],
        limitations: ['근거 부족'],
        conflictGroupRef: null,
      },
    ],
    sourceDisclosures: [],
    sourceAmbiguities: [],
    sourceConflictRelations: [],
    missingInputs: [],
    unsupportedSemantics: [],
    prohibitedInferences: ['미래 사건을 확정적으로 예언하지 않음'],
    ...overrides,
  };
}

function requestInput(overrides: Record<string, unknown> = {}) {
  return {
    requestId: 'request-001',
    idempotencyKey: 'idempotency-001',
    reportId: 'report-001',
    target: { kind: 'base' },
    sourcePayloadHash: 'source-hash-001',
    editionRef: 'edition-v1',
    narratorPolicyRef: 'narrator-policy-v1',
    promptVersion: 'prompt-v1',
    validatorVersion: 'validator-v1',
    costReservationRef: 'cost-reservation-001',
    ...overrides,
  };
}

function outputInput(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: SAJU_NARRATIVE_OUTPUT_DRAFT_SCHEMA_V0,
    target: { kind: 'base' },
    sections: [
      {
        chapterId: 'career-base-01',
        paragraphs: ['현재 확인된 근거를 바탕으로 설명합니다.'],
        evidenceUnitIds: ['unit-supported-001'],
      },
    ],
    ...overrides,
  };
}

describe('service-side Saju narrative consumption draft contracts', () => {
  it('parses a versioned evidence bundle without inventing engine-specific domain or chapter enums', () => {
    const parsed = parseSajuNarrativeEvidenceBundleDraft(evidenceInput());
    expect(parsed.domainId).toBe('career');
    expect(parsed.chapterSupport['career-base-01']).toBe('supported');
    expect(parsed.chapterSupport['career-base-02']).toBe('partial');
    expect(parsed.semanticUnits).toHaveLength(3);
    expect(Object.getPrototypeOf(parsed.chapterSupport)).toBeNull();
  });

  it('rejects unknown fields, chat/session coupling, and unsupported schema versions', () => {
    expect(() =>
      parseSajuNarrativeEvidenceBundleDraft({
        ...evidenceInput(),
        threadId: 'chat-thread-001',
      }),
    ).toThrow(SajuNarrativeContractViolationError);
    expect(() =>
      parseSajuNarrativeEvidenceBundleDraft({
        ...evidenceInput(),
        schemaVersion: 'engine-wire-v1',
      }),
    ).toThrow('schemaVersion');
  });

  it('requires evidence for non-withheld claims and conditions/conflict references for qualified claims', () => {
    const noEvidence = evidenceInput({
      semanticUnits: [{
        unitId: 'unit-no-evidence',
        meaning: '근거가 없는 판정',
        disposition: 'supported',
        sourceUnitRefs: [],
        sourceClaimIds: [],
        sourceClaimTypes: [],
        sourceMethodologyRefs: [],
        evidenceRefs: [],
        applicableConditions: [],
        limitations: [],
        conflictGroupRef: null,
      }],
    });
    expect(() => parseSajuNarrativeEvidenceBundleDraft(noEvidence)).toThrow(
      'evidence reference',
    );

    const noCondition = evidenceInput({
      semanticUnits: [{
        unitId: 'unit-no-condition',
        meaning: '조건이 없는 조건부 판정',
        disposition: 'conditional',
        sourceUnitRefs: [],
        sourceClaimIds: [],
        sourceClaimTypes: [],
        sourceMethodologyRefs: [],
        evidenceRefs: ['source-block-001'],
        applicableConditions: [],
        limitations: [],
        conflictGroupRef: null,
      }],
    });
    expect(() => parseSajuNarrativeEvidenceBundleDraft(noCondition)).toThrow(
      'applicable condition',
    );

    const noConflictGroup = evidenceInput({
      semanticUnits: [{
        unitId: 'unit-conflict',
        meaning: '상충하는 판정',
        disposition: 'conflicted',
        sourceUnitRefs: [],
        sourceClaimIds: [],
        sourceClaimTypes: [],
        sourceMethodologyRefs: [],
        evidenceRefs: ['source-block-001'],
        applicableConditions: [],
        limitations: [],
        conflictGroupRef: null,
      }],
    });
    expect(() => parseSajuNarrativeEvidenceBundleDraft(noConflictGroup)).toThrow(
      'conflictGroupRef',
    );
  });

  it('parses base and chapter targets and rejects extra target fields', () => {
    const base = parseSajuNarrativeDraftOutput(outputInput());
    expect(base.target).toEqual({ kind: 'base' });

    const chapter = parseSajuNarrativeDraftOutput(outputInput({
      target: { kind: 'chapter', chapterId: 'career-add-on-01' },
      sections: [{
        chapterId: 'career-add-on-01',
        paragraphs: ['선택한 심화 챕터의 근거를 설명합니다.'],
        evidenceUnitIds: ['unit-supported-001'],
      }],
    }));
    expect(chapter.target).toEqual({
      kind: 'chapter',
      chapterId: 'career-add-on-01',
    });
    expect(() =>
      parseSajuNarrativeDraftOutput(outputInput({
        target: { kind: 'base', threadId: 'must-not-exist' },
      })),
    ).toThrow('unexpected field');
  });

  it('rejects chapter output that does not exactly match the requested chapter', () => {
    expect(() =>
      parseSajuNarrativeDraftOutput(outputInput({
        target: { kind: 'chapter', chapterId: 'career-add-on-01' },
      })),
    ).toThrow('exactly its requested chapter');
  });

  it('checks report, source, chapter support, and evidence references before accepting a draft', () => {
    const evidence = parseSajuNarrativeEvidenceBundleDraft(evidenceInput());
    const request = parseSajuNarrativeGenerationRequestDraft(requestInput());
    const output = parseSajuNarrativeDraftOutput(outputInput());

    expect(assertSajuNarrativeDraftGroundingV0({
      request,
      evidence,
      output,
    })).toBe(output);

    const mismatchedRequest = parseSajuNarrativeGenerationRequestDraft(
      requestInput({ sourcePayloadHash: 'another-source-hash' }),
    );
    expect(() => assertSajuNarrativeDraftGroundingV0({
      request: mismatchedRequest,
      evidence,
      output,
    })).toThrow('payload hashes');

    const partialOutput = parseSajuNarrativeDraftOutput(outputInput({
      sections: [{
        chapterId: 'career-base-02',
        paragraphs: ['부분 지원 챕터의 설명입니다.'],
        evidenceUnitIds: ['unit-supported-001'],
      }],
    }));
    expect(() => assertSajuNarrativeDraftGroundingV0({
      request,
      evidence,
      output: partialOutput,
    })).toThrow('not fully supported');

    const missingUnitOutput = parseSajuNarrativeDraftOutput(outputInput({
      sections: [{
        chapterId: 'career-base-01',
        paragraphs: ['없는 근거를 참조합니다.'],
        evidenceUnitIds: ['unit-not-in-source'],
      }],
    }));
    expect(() => assertSajuNarrativeDraftGroundingV0({
      request,
      evidence,
      output: missingUnitOutput,
    })).toThrow('unavailable or withheld');
  });

  it('requires ready jobs to point to an artifact and held/failed jobs to explain the state', () => {
    const ready = parseSajuNarrativeJobDraft({
      jobId: 'job-001',
      reportId: 'report-001',
      target: { kind: 'base' },
      sourcePayloadHash: 'source-hash-001',
      idempotencyKey: 'idempotency-001',
      status: 'ready',
      attempt: 1,
      leaseUntil: null,
      budgetReservationRef: 'budget-001',
      artifactId: 'artifact-001',
      failureCode: null,
    });
    expect(ready.status).toBe('ready');
    const revoked = parseSajuNarrativeJobDraft({
      jobId: 'job-004',
      reportId: 'report-001',
      target: { kind: 'base' },
      sourcePayloadHash: 'source-hash-001',
      idempotencyKey: 'idempotency-004',
      status: 'revoked',
      attempt: 1,
      leaseUntil: null,
      budgetReservationRef: 'budget-004',
      artifactId: 'artifact-001',
      failureCode: 'grant_revoked',
    });
    expect(revoked.artifactId).toBe('artifact-001');

    expect(() => parseSajuNarrativeJobDraft({
      jobId: 'job-002',
      reportId: 'report-001',
      target: { kind: 'base' },
      sourcePayloadHash: 'source-hash-001',
      idempotencyKey: 'idempotency-002',
      status: 'ready',
      attempt: 1,
      leaseUntil: null,
      budgetReservationRef: 'budget-002',
      artifactId: null,
      failureCode: null,
    })).toThrow('must reference its stored artifact');

    expect(() => parseSajuNarrativeJobDraft({
      jobId: 'job-003',
      reportId: 'report-001',
      target: { kind: 'base' },
      sourcePayloadHash: 'source-hash-001',
      idempotencyKey: 'idempotency-003',
      status: 'held',
      attempt: 1,
      leaseUntil: null,
      budgetReservationRef: 'budget-003',
      artifactId: null,
      failureCode: null,
    })).toThrow('failureCode');
  });

  it('accepts only validated artifacts and checks section evidence aggregation', () => {
    const artifact = parseSajuNarrativeArtifactDraft({
      artifactId: 'artifact-001',
      reportId: 'report-001',
      sourceReadingId: 'reading-001',
      target: { kind: 'base' },
      generationRevision: 1,
      editionRef: 'edition-v1',
      sourcePayloadHash: 'source-hash-001',
      narrativeContentHash: 'narrative-hash-001',
      validatedSections: [{
        chapterId: 'career-base-01',
        paragraphs: ['검증된 본문입니다.'],
        evidenceUnitIds: ['unit-supported-001'],
      }],
      evidenceUnitIds: ['unit-supported-001'],
      proofRef: 'verified-proof-001',
      narratorPolicyRef: 'narrator-policy-v1',
      provider: 'stub',
      model: 'synthetic-model',
      promptVersion: 'prompt-v1',
      validatorVersion: 'validator-v1',
      usage: { inputTokens: 10, outputTokens: 20, cachedInputTokens: 0 },
      cost: { currency: 'krw', amountMinor: 0, priceVersion: 'synthetic-v1' },
      validationOutcome: 'passed',
      createdAt: '2026-12-01T00:00:00.000Z',
    });
    expect(artifact.cost.currency).toBe('KRW');

    expect(() => parseSajuNarrativeArtifactDraft({
      artifactId: 'artifact-002',
      reportId: 'report-001',
      sourceReadingId: 'reading-001',
      target: { kind: 'base' },
      generationRevision: 1,
      editionRef: 'edition-v1',
      sourcePayloadHash: 'source-hash-001',
      narrativeContentHash: 'narrative-hash-002',
      validatedSections: [{
        chapterId: 'career-base-01',
        paragraphs: ['근거가 빠진 본문입니다.'],
        evidenceUnitIds: ['unit-not-listed'],
      }],
      evidenceUnitIds: ['unit-supported-001'],
      proofRef: 'verified-proof-001',
      narratorPolicyRef: 'narrator-policy-v1',
      provider: 'stub',
      model: 'synthetic-model',
      promptVersion: 'prompt-v1',
      validatorVersion: 'validator-v1',
      usage: { inputTokens: 10, outputTokens: 20, cachedInputTokens: 0 },
      cost: { currency: 'KRW', amountMinor: 0, priceVersion: 'synthetic-v1' },
      validationOutcome: 'passed',
      createdAt: '2026-12-01T00:00:00.000Z',
    })).toThrow('include every section evidence reference');
  });
});
