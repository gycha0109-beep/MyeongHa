/**
 * Service-side narrative consumption contracts.
 *
 * These drafts are not the independent Saju engine's wire schema, a database
 * schema, or an entitlement authority. Replace/extend them only through an
 * explicitly versioned adapter after the engine handoff is accepted.
 */

export const SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V1 =
  'myeongha-narrative-evidence-draft-v1' as const;
/** @deprecated Use the V1 evidence contract. */
export const SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V0 =
  SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V1;
export const SAJU_NARRATIVE_OUTPUT_DRAFT_SCHEMA_V0 =
  'myeongha-narrative-output-draft-v0' as const;

export const SAJU_NARRATIVE_SUPPORT_STATES = [
  'supported',
  'partial',
  'unsupported',
  'withheld',
  'unknown',
] as const;
export type SajuNarrativeSupportState =
  (typeof SAJU_NARRATIVE_SUPPORT_STATES)[number];

export const SAJU_NARRATIVE_CLAIM_DISPOSITIONS = [
  'supported',
  'conditional',
  'conflicted',
  'withheld',
] as const;
export type SajuNarrativeClaimDisposition =
  (typeof SAJU_NARRATIVE_CLAIM_DISPOSITIONS)[number];

export const SAJU_NARRATIVE_JOB_STATUSES = [
  'waiting_source',
  'queued',
  'leased',
  'generating',
  'validating',
  'ready',
  'retryable_failed',
  'held',
  'terminal_failed',
  'revoked',
  'deleted',
] as const;
export type SajuNarrativeJobStatus =
  (typeof SAJU_NARRATIVE_JOB_STATUSES)[number];

export type SajuNarrativeTargetDraft =
  | Readonly<{ kind: 'base' }>
  | Readonly<{ kind: 'chapter'; chapterId: string }>;

export interface VerifiedEngineSourceRefDraft {
  readonly sourceReadingId: string;
  readonly sourceNativeReadingId: string;
  readonly sourceExecutionAttemptId: string;
  readonly sourcePayloadHash: string;
  readonly proofRef: string;
  readonly verifierVersion: string;
  readonly sourceResponseSchemaVersion: string;
  readonly sourceResponseState: string;
  readonly engineDomainId: string;
  readonly engineSajuDomainId: string | null;
  readonly engineVersion: string | null;
  readonly ruleSetVersion: string | null;
  readonly snapshotId: string | null;
  readonly interpretationRunId: string | null;
  readonly registrySnapshotId: string | null;
  readonly semanticSourceHash: string | null;
  readonly sourceEvidenceHash: string | null;
  readonly officialPlanId: string | null;
  readonly officialPlanHash: string | null;
  readonly officialReportId: string | null;
  readonly officialReportHash: string | null;
}

export interface SajuNarrativeSourceMethodologyRefDraft {
  readonly methodologyId: string;
  readonly version: string;
}

export interface SajuNarrativeSemanticUnitDraft {
  readonly unitId: string;
  readonly meaning: string;
  readonly disposition: SajuNarrativeClaimDisposition;
  readonly sourceUnitRefs: readonly string[];
  readonly sourceClaimIds: readonly string[];
  readonly sourceClaimTypes: readonly string[];
  readonly sourceMethodologyRefs: readonly SajuNarrativeSourceMethodologyRefDraft[];
  readonly evidenceRefs: readonly string[];
  readonly applicableConditions: readonly string[];
  readonly limitations: readonly string[];
  readonly conflictGroupRef: string | null;
}

export interface SajuNarrativeSourceDisclosureDraft {
  readonly disclosureRef: string;
  readonly type: string;
  readonly text: string;
}

export interface SajuNarrativeSourceAmbiguityDraft {
  readonly ambiguityRef: string;
  readonly kind: 'calculation' | 'reading_block';
  readonly sourceRef: string;
  readonly title: string | null;
  readonly summary: string;
  readonly scenarios: readonly Readonly<{ label: string; text: string }>[];
}

export interface SajuNarrativeSourceConflictRelationDraft {
  readonly relationId: string;
  readonly fromClaimId: string;
  readonly toClaimId: string;
  readonly reason: string | null;
}

export interface SajuNarrativeEvidenceBundleDraft {
  readonly schemaVersion: typeof SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V1;
  readonly reportId: string;
  readonly source: VerifiedEngineSourceRefDraft;
  readonly subjectRef: string;
  readonly birthRevisionRef: string;
  /** MyeongHa product specialty ID, not an engine domain ID. */
  readonly domainId: string;
  readonly temporalScopeRef: string | null;
  readonly pairScopeRef: string | null;
  readonly pairDirection: string | null;
  readonly chapterSupport: Readonly<Record<string, SajuNarrativeSupportState>>;
  readonly semanticUnits: readonly SajuNarrativeSemanticUnitDraft[];
  readonly sourceDisclosures: readonly SajuNarrativeSourceDisclosureDraft[];
  readonly sourceAmbiguities: readonly SajuNarrativeSourceAmbiguityDraft[];
  readonly sourceConflictRelations: readonly SajuNarrativeSourceConflictRelationDraft[];
  readonly missingInputs: readonly string[];
  readonly unsupportedSemantics: readonly string[];
  readonly prohibitedInferences: readonly string[];
}

export interface SajuNarrativeGenerationRequestDraft {
  readonly requestId: string;
  readonly idempotencyKey: string;
  readonly reportId: string;
  readonly target: SajuNarrativeTargetDraft;
  readonly sourcePayloadHash: string;
  readonly editionRef: string;
  readonly narratorPolicyRef: string;
  readonly promptVersion: string;
  readonly validatorVersion: string;
  readonly costReservationRef: string;
}

export interface SajuNarrativeDraftSection {
  readonly chapterId: string;
  readonly paragraphs: readonly string[];
  readonly evidenceUnitIds: readonly string[];
}

export interface SajuNarrativeDraftOutput {
  readonly schemaVersion: typeof SAJU_NARRATIVE_OUTPUT_DRAFT_SCHEMA_V0;
  readonly target: SajuNarrativeTargetDraft;
  readonly sections: readonly SajuNarrativeDraftSection[];
}

export interface SajuNarrativeJobDraft {
  readonly jobId: string;
  readonly reportId: string;
  readonly target: SajuNarrativeTargetDraft;
  readonly sourcePayloadHash: string;
  readonly idempotencyKey: string;
  readonly status: SajuNarrativeJobStatus;
  readonly attempt: number;
  readonly leaseUntil: string | null;
  readonly budgetReservationRef: string;
  readonly artifactId: string | null;
  readonly failureCode: string | null;
}

export interface SajuNarrativeUsageDraft {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cachedInputTokens: number;
}

export interface SajuNarrativeCostDraft {
  readonly currency: string;
  readonly amountMinor: number;
  readonly priceVersion: string;
}

export interface SajuNarrativeArtifactDraft {
  readonly artifactId: string;
  readonly reportId: string;
  readonly sourceReadingId: string;
  readonly target: SajuNarrativeTargetDraft;
  readonly generationRevision: number;
  readonly editionRef: string;
  readonly sourcePayloadHash: string;
  readonly narrativeContentHash: string;
  readonly validatedSections: readonly SajuNarrativeDraftSection[];
  readonly evidenceUnitIds: readonly string[];
  readonly proofRef: string;
  readonly narratorPolicyRef: string;
  readonly provider: string;
  readonly model: string;
  readonly promptVersion: string;
  readonly validatorVersion: string;
  readonly usage: SajuNarrativeUsageDraft;
  readonly cost: SajuNarrativeCostDraft;
  readonly validationOutcome: 'passed';
  readonly createdAt: string;
}

export class SajuNarrativeContractViolationError extends Error {
  readonly code = 'SAJU_NARRATIVE_CONTRACT_VIOLATION' as const;

  constructor(message: string) {
    super(message);
    this.name = 'SajuNarrativeContractViolationError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertOnlyKeys(
  value: Record<string, unknown>,
  allowedKeys: readonly string[],
  contractName: string,
): void {
  const allowed = new Set(allowedKeys);
  const unexpected = Object.keys(value).filter((key) => !allowed.has(key));
  if (unexpected.length > 0) {
    throw new SajuNarrativeContractViolationError(
      `${contractName} contains unexpected field "${unexpected.sort()[0] ?? 'unknown'}".`,
    );
  }
}

function parseObject(value: unknown, contractName: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new SajuNarrativeContractViolationError(`${contractName} must be an object.`);
  }
  return value;
}

function parseString(
  name: string,
  value: unknown,
  maxLength = 512,
): string {
  if (typeof value !== 'string') {
    throw new SajuNarrativeContractViolationError(`${name} must be a string.`);
  }
  const normalized = value.trim();
  if (normalized.length === 0 || normalized.length > maxLength) {
    throw new SajuNarrativeContractViolationError(
      `${name} is outside the supported length bounds.`,
    );
  }
  return normalized;
}

function parseNullableString(
  name: string,
  value: unknown,
  maxLength = 512,
): string | null {
  return value === null ? null : parseString(name, value, maxLength);
}

function parseStringArray(
  name: string,
  value: unknown,
  maxItems = 128,
  itemMaxLength = 512,
): readonly string[] {
  if (!Array.isArray(value) || value.length > maxItems) {
    throw new SajuNarrativeContractViolationError(
      `${name} must be an array with at most ${maxItems} items.`,
    );
  }
  const items = value.map((item, index) =>
    parseString(`${name}[${index}]`, item, itemMaxLength),
  );
  if (new Set(items).size !== items.length) {
    throw new SajuNarrativeContractViolationError(`${name} must not contain duplicates.`);
  }
  return Object.freeze(items);
}

function parseNonNegativeInteger(name: string, value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new SajuNarrativeContractViolationError(
      `${name} must be a non-negative safe integer.`,
    );
  }
  return value as number;
}

function parsePositiveInteger(name: string, value: unknown): number {
  const parsed = parseNonNegativeInteger(name, value);
  if (parsed === 0) {
    throw new SajuNarrativeContractViolationError(`${name} must be greater than zero.`);
  }
  return parsed;
}

function parseEnum<const T extends readonly string[]>(
  name: string,
  values: T,
  value: unknown,
): T[number] {
  if (typeof value !== 'string' || !values.includes(value as T[number])) {
    throw new SajuNarrativeContractViolationError(`${name} contains an unknown value.`);
  }
  return value as T[number];
}

export function parseSajuNarrativeTargetDraft(
  value: unknown,
): SajuNarrativeTargetDraft {
  const target = parseObject(value, 'SajuNarrativeTargetDraft');
  if (target.kind === 'base') {
    assertOnlyKeys(target, ['kind'], 'SajuNarrativeTargetDraft');
    return Object.freeze({ kind: 'base' });
  }
  if (target.kind === 'chapter') {
    assertOnlyKeys(target, ['kind', 'chapterId'], 'SajuNarrativeTargetDraft');
    return Object.freeze({
      kind: 'chapter',
      chapterId: parseString('chapterId', target.chapterId, 128),
    });
  }
  throw new SajuNarrativeContractViolationError(
    'SajuNarrativeTargetDraft kind must be base or chapter.',
  );
}

function parseVerifiedEngineSourceRefDraft(
  value: unknown,
): VerifiedEngineSourceRefDraft {
  const source = parseObject(value, 'VerifiedEngineSourceRefDraft');
  assertOnlyKeys(
    source,
    [
      'sourceReadingId', 'sourceNativeReadingId', 'sourceExecutionAttemptId',
      'sourcePayloadHash', 'proofRef', 'verifierVersion',
      'sourceResponseSchemaVersion', 'sourceResponseState',
      'engineDomainId', 'engineSajuDomainId', 'engineVersion', 'ruleSetVersion',
      'snapshotId', 'interpretationRunId', 'registrySnapshotId',
      'semanticSourceHash', 'sourceEvidenceHash',
      'officialPlanId', 'officialPlanHash', 'officialReportId', 'officialReportHash',
    ],
    'VerifiedEngineSourceRefDraft',
  );
  return Object.freeze({
    sourceReadingId: parseString('sourceReadingId', source.sourceReadingId, 256),
    sourceNativeReadingId: parseString('sourceNativeReadingId', source.sourceNativeReadingId, 256),
    sourceExecutionAttemptId: parseString('sourceExecutionAttemptId', source.sourceExecutionAttemptId, 256),
    sourcePayloadHash: parseString('sourcePayloadHash', source.sourcePayloadHash, 256),
    proofRef: parseString('proofRef', source.proofRef, 512),
    verifierVersion: parseString('verifierVersion', source.verifierVersion, 128),
    sourceResponseSchemaVersion: parseString('sourceResponseSchemaVersion', source.sourceResponseSchemaVersion, 128),
    sourceResponseState: parseString('sourceResponseState', source.sourceResponseState, 64),
    engineDomainId: parseString('engineDomainId', source.engineDomainId, 128),
    engineSajuDomainId: parseNullableString('engineSajuDomainId', source.engineSajuDomainId, 128),
    engineVersion: parseNullableString('engineVersion', source.engineVersion, 128),
    ruleSetVersion: parseNullableString('ruleSetVersion', source.ruleSetVersion, 128),
    snapshotId: parseNullableString('snapshotId', source.snapshotId, 256),
    interpretationRunId: parseNullableString('interpretationRunId', source.interpretationRunId, 256),
    registrySnapshotId: parseNullableString('registrySnapshotId', source.registrySnapshotId, 256),
    semanticSourceHash: parseNullableString('semanticSourceHash', source.semanticSourceHash, 256),
    sourceEvidenceHash: parseNullableString('sourceEvidenceHash', source.sourceEvidenceHash, 256),
    officialPlanId: parseNullableString('officialPlanId', source.officialPlanId, 256),
    officialPlanHash: parseNullableString('officialPlanHash', source.officialPlanHash, 256),
    officialReportId: parseNullableString('officialReportId', source.officialReportId, 256),
    officialReportHash: parseNullableString('officialReportHash', source.officialReportHash, 256),
  });
}

function parseSourceMethodologyRefs(
  value: unknown,
): readonly SajuNarrativeSourceMethodologyRefDraft[] {
  if (!Array.isArray(value) || value.length > 64) {
    throw new SajuNarrativeContractViolationError(
      'sourceMethodologyRefs must be an array with at most 64 items.',
    );
  }
  const refs = value.map((entry, index) => {
    const ref = parseObject(entry, `sourceMethodologyRefs[${index}]`);
    assertOnlyKeys(ref, ['methodologyId', 'version'], 'SajuNarrativeSourceMethodologyRefDraft');
    return Object.freeze({
      methodologyId: parseString('methodologyId', ref.methodologyId, 256),
      version: parseString('version', ref.version, 128),
    });
  });
  const identities = refs.map((ref) => `${ref.methodologyId}@${ref.version}`);
  if (new Set(identities).size !== identities.length) {
    throw new SajuNarrativeContractViolationError('sourceMethodologyRefs must be unique.');
  }
  return Object.freeze(refs);
}

function parseSemanticUnitDraft(value: unknown): SajuNarrativeSemanticUnitDraft {
  const unit = parseObject(value, 'SajuNarrativeSemanticUnitDraft');
  assertOnlyKeys(
    unit,
    [
      'unitId', 'meaning', 'disposition',
      'sourceUnitRefs', 'sourceClaimIds', 'sourceClaimTypes', 'sourceMethodologyRefs',
      'evidenceRefs', 'applicableConditions', 'limitations', 'conflictGroupRef',
    ],
    'SajuNarrativeSemanticUnitDraft',
  );
  const disposition = parseEnum(
    'disposition',
    SAJU_NARRATIVE_CLAIM_DISPOSITIONS,
    unit.disposition,
  );
  const sourceUnitRefs = parseStringArray('sourceUnitRefs', unit.sourceUnitRefs, 128, 256);
  const sourceClaimIds = parseStringArray('sourceClaimIds', unit.sourceClaimIds, 128, 256);
  const sourceClaimTypes = parseStringArray('sourceClaimTypes', unit.sourceClaimTypes, 128, 256);
  const sourceMethodologyRefs = parseSourceMethodologyRefs(unit.sourceMethodologyRefs);
  const evidenceRefs = parseStringArray('evidenceRefs', unit.evidenceRefs, 128, 256);
  const applicableConditions = parseStringArray(
    'applicableConditions',
    unit.applicableConditions,
    64,
    1000,
  );
  const conflictGroupRef = parseNullableString('conflictGroupRef', unit.conflictGroupRef, 256);
  if (disposition === 'conditional' && applicableConditions.length === 0) {
    throw new SajuNarrativeContractViolationError(
      'Conditional semantic units require at least one applicable condition.',
    );
  }
  if (disposition === 'conflicted' && conflictGroupRef === null) {
    throw new SajuNarrativeContractViolationError(
      'Conflicted semantic units require a conflictGroupRef.',
    );
  }
  if (disposition !== 'withheld' && evidenceRefs.length === 0) {
    throw new SajuNarrativeContractViolationError(
      'Non-withheld semantic units require at least one evidence reference.',
    );
  }
  return Object.freeze({
    unitId: parseString('unitId', unit.unitId, 128),
    meaning: parseString('meaning', unit.meaning, 8000),
    disposition,
    sourceUnitRefs,
    sourceClaimIds,
    sourceClaimTypes,
    sourceMethodologyRefs,
    evidenceRefs,
    applicableConditions,
    limitations: parseStringArray('limitations', unit.limitations, 64, 1000),
    conflictGroupRef,
  });
}

function parseSourceDisclosures(value: unknown): readonly SajuNarrativeSourceDisclosureDraft[] {
  if (!Array.isArray(value) || value.length > 128) {
    throw new SajuNarrativeContractViolationError(
      'sourceDisclosures must be an array with at most 128 items.',
    );
  }
  const items = value.map((entry, index) => {
    const disclosure = parseObject(entry, `sourceDisclosures[${index}]`);
    assertOnlyKeys(disclosure, ['disclosureRef', 'type', 'text'], 'SajuNarrativeSourceDisclosureDraft');
    return Object.freeze({
      disclosureRef: parseString('disclosureRef', disclosure.disclosureRef, 256),
      type: parseString('type', disclosure.type, 128),
      text: parseString('text', disclosure.text, 2000),
    });
  });
  if (new Set(items.map((item) => item.disclosureRef)).size !== items.length) {
    throw new SajuNarrativeContractViolationError('sourceDisclosures refs must be unique.');
  }
  return Object.freeze(items);
}

function parseSourceAmbiguities(value: unknown): readonly SajuNarrativeSourceAmbiguityDraft[] {
  if (!Array.isArray(value) || value.length > 128) {
    throw new SajuNarrativeContractViolationError(
      'sourceAmbiguities must be an array with at most 128 items.',
    );
  }
  const items = value.map((entry, index) => {
    const ambiguity = parseObject(entry, `sourceAmbiguities[${index}]`);
    assertOnlyKeys(
      ambiguity,
      ['ambiguityRef', 'kind', 'sourceRef', 'title', 'summary', 'scenarios'],
      'SajuNarrativeSourceAmbiguityDraft',
    );
    if (!Array.isArray(ambiguity.scenarios) || ambiguity.scenarios.length > 16) {
      throw new SajuNarrativeContractViolationError(
        `sourceAmbiguities[${index}].scenarios must be an array with at most 16 items.`,
      );
    }
    const scenarios = ambiguity.scenarios.map((scenario, scenarioIndex) => {
      const item = parseObject(scenario, `sourceAmbiguities[${index}].scenarios[${scenarioIndex}]`);
      assertOnlyKeys(item, ['label', 'text'], 'SajuNarrativeSourceAmbiguityScenarioDraft');
      return Object.freeze({
        label: parseString('scenario.label', item.label, 256),
        text: parseString('scenario.text', item.text, 2000),
      });
    });
    return Object.freeze({
      ambiguityRef: parseString('ambiguityRef', ambiguity.ambiguityRef, 256),
      kind: parseEnum('ambiguity.kind', ['calculation', 'reading_block'] as const, ambiguity.kind),
      sourceRef: parseString('ambiguity.sourceRef', ambiguity.sourceRef, 256),
      title: parseNullableString('ambiguity.title', ambiguity.title, 256),
      summary: parseString('ambiguity.summary', ambiguity.summary, 2000),
      scenarios: Object.freeze(scenarios),
    });
  });
  if (new Set(items.map((item) => item.ambiguityRef)).size !== items.length) {
    throw new SajuNarrativeContractViolationError('sourceAmbiguities refs must be unique.');
  }
  return Object.freeze(items);
}

function parseSourceConflictRelations(
  value: unknown,
): readonly SajuNarrativeSourceConflictRelationDraft[] {
  if (!Array.isArray(value) || value.length > 256) {
    throw new SajuNarrativeContractViolationError(
      'sourceConflictRelations must be an array with at most 256 items.',
    );
  }
  const items = value.map((entry, index) => {
    const relation = parseObject(entry, `sourceConflictRelations[${index}]`);
    assertOnlyKeys(
      relation,
      ['relationId', 'fromClaimId', 'toClaimId', 'reason'],
      'SajuNarrativeSourceConflictRelationDraft',
    );
    return Object.freeze({
      relationId: parseString('relationId', relation.relationId, 256),
      fromClaimId: parseString('fromClaimId', relation.fromClaimId, 256),
      toClaimId: parseString('toClaimId', relation.toClaimId, 256),
      reason: parseNullableString('reason', relation.reason, 1000),
    });
  });
  if (new Set(items.map((item) => item.relationId)).size !== items.length) {
    throw new SajuNarrativeContractViolationError('sourceConflictRelations IDs must be unique.');
  }
  return Object.freeze(items);
}

function parseChapterSupport(
  value: unknown,
): Readonly<Record<string, SajuNarrativeSupportState>> {
  const support = parseObject(value, 'chapterSupport');
  const entries = Object.entries(support);
  if (entries.length > 128) {
    throw new SajuNarrativeContractViolationError(
      'chapterSupport must contain at most 128 chapter entries.',
    );
  }
  const parsed = Object.create(null) as Record<string, SajuNarrativeSupportState>;
  for (const [chapterId, state] of entries) {
    const key = parseString('chapterSupport chapterId', chapterId, 128);
    parsed[key] = parseEnum(
      `chapterSupport[${key}]`,
      SAJU_NARRATIVE_SUPPORT_STATES,
      state,
    );
  }
  return Object.freeze(parsed);
}

export function parseSajuNarrativeEvidenceBundleDraft(
  value: unknown,
): SajuNarrativeEvidenceBundleDraft {
  const bundle = parseObject(value, 'SajuNarrativeEvidenceBundleDraft');
  assertOnlyKeys(
    bundle,
    [
      'schemaVersion',
      'reportId',
      'source',
      'subjectRef',
      'birthRevisionRef',
      'domainId',
      'temporalScopeRef',
      'pairScopeRef',
      'pairDirection',
      'chapterSupport',
      'semanticUnits',
      'sourceDisclosures',
      'sourceAmbiguities',
      'sourceConflictRelations',
      'missingInputs',
      'unsupportedSemantics',
      'prohibitedInferences',
    ],
    'SajuNarrativeEvidenceBundleDraft',
  );
  if (bundle.schemaVersion !== SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V1) {
    throw new SajuNarrativeContractViolationError(
      'SajuNarrativeEvidenceBundleDraft schemaVersion is unsupported.',
    );
  }
  if (!Array.isArray(bundle.semanticUnits) || bundle.semanticUnits.length > 512) {
    throw new SajuNarrativeContractViolationError(
      'semanticUnits must be an array with at most 512 items.',
    );
  }
  const semanticUnits = bundle.semanticUnits.map(parseSemanticUnitDraft);
  const unitIds = semanticUnits.map((unit) => unit.unitId);
  if (new Set(unitIds).size !== unitIds.length) {
    throw new SajuNarrativeContractViolationError('semanticUnits must have unique unitId values.');
  }
  return Object.freeze({
    schemaVersion: SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V1,
    reportId: parseString('reportId', bundle.reportId, 256),
    source: parseVerifiedEngineSourceRefDraft(bundle.source),
    subjectRef: parseString('subjectRef', bundle.subjectRef, 256),
    birthRevisionRef: parseString('birthRevisionRef', bundle.birthRevisionRef, 256),
    domainId: parseString('domainId', bundle.domainId, 128),
    temporalScopeRef: parseNullableString('temporalScopeRef', bundle.temporalScopeRef, 256),
    pairScopeRef: parseNullableString('pairScopeRef', bundle.pairScopeRef, 256),
    pairDirection: parseNullableString('pairDirection', bundle.pairDirection, 128),
    chapterSupport: parseChapterSupport(bundle.chapterSupport),
    semanticUnits: Object.freeze(semanticUnits),
    sourceDisclosures: parseSourceDisclosures(bundle.sourceDisclosures),
    sourceAmbiguities: parseSourceAmbiguities(bundle.sourceAmbiguities),
    sourceConflictRelations: parseSourceConflictRelations(bundle.sourceConflictRelations),
    missingInputs: parseStringArray('missingInputs', bundle.missingInputs, 128, 1000),
    unsupportedSemantics: parseStringArray(
      'unsupportedSemantics',
      bundle.unsupportedSemantics,
      128,
      1000,
    ),
    prohibitedInferences: parseStringArray(
      'prohibitedInferences',
      bundle.prohibitedInferences,
      128,
      1000,
    ),
  });
}

export function parseSajuNarrativeGenerationRequestDraft(
  value: unknown,
): SajuNarrativeGenerationRequestDraft {
  const request = parseObject(value, 'SajuNarrativeGenerationRequestDraft');
  assertOnlyKeys(
    request,
    [
      'requestId',
      'idempotencyKey',
      'reportId',
      'target',
      'sourcePayloadHash',
      'editionRef',
      'narratorPolicyRef',
      'promptVersion',
      'validatorVersion',
      'costReservationRef',
    ],
    'SajuNarrativeGenerationRequestDraft',
  );
  return Object.freeze({
    requestId: parseString('requestId', request.requestId, 256),
    idempotencyKey: parseString('idempotencyKey', request.idempotencyKey, 256),
    reportId: parseString('reportId', request.reportId, 256),
    target: parseSajuNarrativeTargetDraft(request.target),
    sourcePayloadHash: parseString('sourcePayloadHash', request.sourcePayloadHash, 256),
    editionRef: parseString('editionRef', request.editionRef, 256),
    narratorPolicyRef: parseString('narratorPolicyRef', request.narratorPolicyRef, 256),
    promptVersion: parseString('promptVersion', request.promptVersion, 128),
    validatorVersion: parseString('validatorVersion', request.validatorVersion, 128),
    costReservationRef: parseString('costReservationRef', request.costReservationRef, 256),
  });
}

function parseDraftSections(value: unknown): readonly SajuNarrativeDraftSection[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 64) {
    throw new SajuNarrativeContractViolationError(
      'sections must contain between 1 and 64 items.',
    );
  }
  const sections = value.map((item, index) => {
    const section = parseObject(item, `sections[${index}]`);
    assertOnlyKeys(
      section,
      ['chapterId', 'paragraphs', 'evidenceUnitIds'],
      `sections[${index}]`,
    );
    const paragraphs = parseStringArray(
      `sections[${index}].paragraphs`,
      section.paragraphs,
      24,
      8000,
    );
    if (paragraphs.length === 0) {
      throw new SajuNarrativeContractViolationError(
        `sections[${index}].paragraphs must not be empty.`,
      );
    }
    return Object.freeze({
      chapterId: parseString(`sections[${index}].chapterId`, section.chapterId, 128),
      paragraphs,
      evidenceUnitIds: parseStringArray(
        `sections[${index}].evidenceUnitIds`,
        section.evidenceUnitIds,
        256,
        128,
      ),
    });
  });
  const chapterIds = sections.map((section) => section.chapterId);
  if (new Set(chapterIds).size !== chapterIds.length) {
    throw new SajuNarrativeContractViolationError('sections must have unique chapterId values.');
  }
  return Object.freeze(sections);
}

export function parseSajuNarrativeDraftOutput(
  value: unknown,
): SajuNarrativeDraftOutput {
  const output = parseObject(value, 'SajuNarrativeDraftOutput');
  assertOnlyKeys(
    output,
    ['schemaVersion', 'target', 'sections'],
    'SajuNarrativeDraftOutput',
  );
  if (output.schemaVersion !== SAJU_NARRATIVE_OUTPUT_DRAFT_SCHEMA_V0) {
    throw new SajuNarrativeContractViolationError(
      'SajuNarrativeDraftOutput schemaVersion is unsupported.',
    );
  }
  const target = parseSajuNarrativeTargetDraft(output.target);
  const sections = parseDraftSections(output.sections);
  if (
    target.kind === 'chapter' &&
    (sections.length !== 1 || sections[0]?.chapterId !== target.chapterId)
  ) {
    throw new SajuNarrativeContractViolationError(
      'A chapter generation output must contain exactly its requested chapter.',
    );
  }
  return Object.freeze({
    schemaVersion: SAJU_NARRATIVE_OUTPUT_DRAFT_SCHEMA_V0,
    target,
    sections,
  });
}

export function parseSajuNarrativeJobDraft(value: unknown): SajuNarrativeJobDraft {
  const job = parseObject(value, 'SajuNarrativeJobDraft');
  assertOnlyKeys(
    job,
    [
      'jobId',
      'reportId',
      'target',
      'sourcePayloadHash',
      'idempotencyKey',
      'status',
      'attempt',
      'leaseUntil',
      'budgetReservationRef',
      'artifactId',
      'failureCode',
    ],
    'SajuNarrativeJobDraft',
  );
  const status = parseEnum('status', SAJU_NARRATIVE_JOB_STATUSES, job.status);
  const artifactId = parseNullableString('artifactId', job.artifactId, 256);
  const failureCode = parseNullableString('failureCode', job.failureCode, 128);
  if (status === 'ready' && artifactId === null) {
    throw new SajuNarrativeContractViolationError(
      'A ready narrative job must reference its stored artifact.',
    );
  }
  if (
    artifactId !== null &&
    status !== 'ready' &&
    status !== 'revoked' &&
    status !== 'deleted'
  ) {
    throw new SajuNarrativeContractViolationError(
      'Only ready or lifecycle-closed narrative jobs may retain an artifact reference.',
    );
  }
  if (status === 'ready' && failureCode !== null) {
    throw new SajuNarrativeContractViolationError(
      'A ready narrative job must not carry a failureCode.',
    );
  }
  if (
    ['retryable_failed', 'held', 'terminal_failed'].includes(status) &&
    failureCode === null
  ) {
    throw new SajuNarrativeContractViolationError(
      'Failed or held narrative jobs must include a failureCode.',
    );
  }
  return Object.freeze({
    jobId: parseString('jobId', job.jobId, 256),
    reportId: parseString('reportId', job.reportId, 256),
    target: parseSajuNarrativeTargetDraft(job.target),
    sourcePayloadHash: parseString('sourcePayloadHash', job.sourcePayloadHash, 256),
    idempotencyKey: parseString('idempotencyKey', job.idempotencyKey, 256),
    status,
    attempt: parseNonNegativeInteger('attempt', job.attempt),
    leaseUntil: parseNullableString('leaseUntil', job.leaseUntil, 128),
    budgetReservationRef: parseString('budgetReservationRef', job.budgetReservationRef, 256),
    artifactId,
    failureCode,
  });
}

function parseUsageDraft(value: unknown): SajuNarrativeUsageDraft {
  const usage = parseObject(value, 'SajuNarrativeUsageDraft');
  assertOnlyKeys(
    usage,
    ['inputTokens', 'outputTokens', 'cachedInputTokens'],
    'SajuNarrativeUsageDraft',
  );
  return Object.freeze({
    inputTokens: parseNonNegativeInteger('inputTokens', usage.inputTokens),
    outputTokens: parseNonNegativeInteger('outputTokens', usage.outputTokens),
    cachedInputTokens: parseNonNegativeInteger('cachedInputTokens', usage.cachedInputTokens),
  });
}

function parseCostDraft(value: unknown): SajuNarrativeCostDraft {
  const cost = parseObject(value, 'SajuNarrativeCostDraft');
  assertOnlyKeys(cost, ['currency', 'amountMinor', 'priceVersion'], 'SajuNarrativeCostDraft');
  return Object.freeze({
    currency: parseString('currency', cost.currency, 8).toUpperCase(),
    amountMinor: parseNonNegativeInteger('amountMinor', cost.amountMinor),
    priceVersion: parseString('priceVersion', cost.priceVersion, 128),
  });
}

export function parseSajuNarrativeArtifactDraft(
  value: unknown,
): SajuNarrativeArtifactDraft {
  const artifact = parseObject(value, 'SajuNarrativeArtifactDraft');
  assertOnlyKeys(
    artifact,
    [
      'artifactId',
      'reportId',
      'sourceReadingId',
      'target',
      'generationRevision',
      'editionRef',
      'sourcePayloadHash',
      'narrativeContentHash',
      'validatedSections',
      'evidenceUnitIds',
      'proofRef',
      'narratorPolicyRef',
      'provider',
      'model',
      'promptVersion',
      'validatorVersion',
      'usage',
      'cost',
      'validationOutcome',
      'createdAt',
    ],
    'SajuNarrativeArtifactDraft',
  );
  if (artifact.validationOutcome !== 'passed') {
    throw new SajuNarrativeContractViolationError(
      'Only validated narrative artifacts can be represented as ready artifacts.',
    );
  }
  const target = parseSajuNarrativeTargetDraft(artifact.target);
  const validatedSections = parseDraftSections(artifact.validatedSections);
  if (
    target.kind === 'chapter' &&
    (validatedSections.length !== 1 || validatedSections[0]?.chapterId !== target.chapterId)
  ) {
    throw new SajuNarrativeContractViolationError(
      'A chapter artifact must contain exactly its requested chapter.',
    );
  }
  const evidenceUnitIds = parseStringArray('evidenceUnitIds', artifact.evidenceUnitIds, 512, 128);
  const referencedEvidenceIds = new Set(
    validatedSections.flatMap((section) => section.evidenceUnitIds),
  );
  if ([...referencedEvidenceIds].some((unitId) => !evidenceUnitIds.includes(unitId))) {
    throw new SajuNarrativeContractViolationError(
      'Artifact evidenceUnitIds must include every section evidence reference.',
    );
  }
  return Object.freeze({
    artifactId: parseString('artifactId', artifact.artifactId, 256),
    reportId: parseString('reportId', artifact.reportId, 256),
    sourceReadingId: parseString('sourceReadingId', artifact.sourceReadingId, 256),
    target,
    generationRevision: parsePositiveInteger(
      'generationRevision',
      artifact.generationRevision,
    ),
    editionRef: parseString('editionRef', artifact.editionRef, 256),
    sourcePayloadHash: parseString('sourcePayloadHash', artifact.sourcePayloadHash, 256),
    narrativeContentHash: parseString('narrativeContentHash', artifact.narrativeContentHash, 256),
    validatedSections,
    evidenceUnitIds,
    proofRef: parseString('proofRef', artifact.proofRef, 512),
    narratorPolicyRef: parseString('narratorPolicyRef', artifact.narratorPolicyRef, 256),
    provider: parseString('provider', artifact.provider, 128),
    model: parseString('model', artifact.model, 256),
    promptVersion: parseString('promptVersion', artifact.promptVersion, 128),
    validatorVersion: parseString('validatorVersion', artifact.validatorVersion, 128),
    usage: parseUsageDraft(artifact.usage),
    cost: parseCostDraft(artifact.cost),
    validationOutcome: 'passed',
    createdAt: parseString('createdAt', artifact.createdAt, 128),
  });
}


/**
 * Checks structural grounding only. It does not prove that generated prose
 * semantically matches the referenced evidence; that requires a separate
 * claim-level validator and evaluation process.
 */
export function assertSajuNarrativeDraftGroundingV0(input: {
  readonly request: SajuNarrativeGenerationRequestDraft;
  readonly evidence: SajuNarrativeEvidenceBundleDraft;
  readonly output: SajuNarrativeDraftOutput;
}): SajuNarrativeDraftOutput {
  const { request, evidence, output } = input;
  if (request.reportId !== evidence.reportId) {
    throw new SajuNarrativeContractViolationError(
      'Generation request and evidence bundle reportId values do not match.',
    );
  }
  if (request.sourcePayloadHash !== evidence.source.sourcePayloadHash) {
    throw new SajuNarrativeContractViolationError(
      'Generation request and verified source payload hashes do not match.',
    );
  }
  if (
    request.target.kind !== output.target.kind ||
    (request.target.kind === 'chapter' &&
      output.target.kind === 'chapter' &&
      request.target.chapterId !== output.target.chapterId)
  ) {
    throw new SajuNarrativeContractViolationError(
      'Generation output target does not match the requested target.',
    );
  }

  const unitsById = new Map(evidence.semanticUnits.map((unit) => [unit.unitId, unit]));
  for (const section of output.sections) {
    if (evidence.chapterSupport[section.chapterId] !== 'supported') {
      throw new SajuNarrativeContractViolationError(
        `Chapter "${section.chapterId}" is not fully supported by the current draft contract.`,
      );
    }
    if (section.evidenceUnitIds.length === 0) {
      throw new SajuNarrativeContractViolationError(
        `Chapter "${section.chapterId}" must reference at least one evidence unit.`,
      );
    }
    for (const unitId of section.evidenceUnitIds) {
      const unit = unitsById.get(unitId);
      if (unit === undefined || unit.disposition === 'withheld') {
        throw new SajuNarrativeContractViolationError(
          `Chapter "${section.chapterId}" references unavailable or withheld evidence "${unitId}".`,
        );
      }
    }
  }
  return output;
}
