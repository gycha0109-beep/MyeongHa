import {
  SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V1,
  parseSajuNarrativeEvidenceBundleDraft,
  type SajuNarrativeEvidenceBundleDraft,
  type SajuNarrativeSupportState,
} from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import {
  SAJU_NARRATIVE_BASE_SECTIONS_V1,
  SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1,
  getSajuNarrativeEngineSupportEntryV1,
  getSajuNarrativeSpecialtyProductV1,
  type SajuNarrativeSpecialtyIdV1,
} from '../../../packages/domain/src/index.js';
import type { OfficialReadingRecordV1 } from './official-reading-record-read.js';
import { hashSajuHeldSourceProofRequestV1 } from './saju-held-source-proof-verifier-v1.js';
import type { SajuCanonicalReaderSourceV1 } from './saju-canonical-reader-source-v1.js';
import type { readPostgresApprovedSajuCanonicalReaderV1 } from './postgres-approved-saju-reading-access-v1.js';

type VerifiedCanonicalReaderSourceV1 =
  Awaited<ReturnType<typeof readPostgresApprovedSajuCanonicalReaderV1>>;

export type SajuNarrativeSourceAdapterHoldCodeV1 =
  | 'CURRENT_GRANT_UNAVAILABLE'
  | 'SIGNED_CANONICAL_SOURCE_UNAVAILABLE'
  | 'UNSUPPORTED_COMPONENT'
  | 'PAIR_SOURCE_REQUIRED'
  | 'TEMPORAL_SOURCE_UNAVAILABLE'
  | 'CANONICAL_EVIDENCE_INCOMPLETE'
  | 'ENGINE_DOMAIN_MISMATCH'
  | 'SOURCE_RESPONSE_MISMATCH'
  | 'OFFICIAL_SPECIALTY_NOT_SUPPORTED';

export interface SajuNarrativeBaseEligibilityV1 {
  readonly state: 'eligible' | 'partial' | 'withheld';
  readonly requiredSectionIds: readonly string[];
  readonly supportedSectionIds: readonly string[];
  readonly missingSectionIds: readonly string[];
  readonly withheldUnitIds: readonly string[];
  readonly conditionalUnitIds: readonly string[];
  readonly conflictedUnitIds: readonly string[];
  readonly sourceAmbiguityRefs: readonly string[];
  readonly conflictRelationCoverage: 'available' | 'not_provided';
}

export type SajuNarrativeSourceAdapterResultV1 =
  | Readonly<{
      state: 'ready';
      authority: 'verified_official';
      evidence: SajuNarrativeEvidenceBundleDraft;
      sectionEvidenceById: Readonly<Record<string, readonly string[]>>;
      baseEligibility: SajuNarrativeBaseEligibilityV1;
      originatingGrantId: string;
      issueIdentity: VerifiedCanonicalReaderSourceV1['issueIdentity'];
    }>
  | Readonly<{
      state: 'held';
      authority: 'none';
      code: SajuNarrativeSourceAdapterHoldCodeV1;
    }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const HASH = /^[0-9a-f]{64}$/u;
const CLASSIFICATION_QUALIFIER = /^(?:polarity:(?:supportive|challenging|neutral|mixed)|emphasis:(?:minor|moderate|major))$/u;
const VERIFIER_VERSION = 'myeonghwa-production-reading-issue-proof-v1' as const;
const CONFLICT_RELATIONS_NOT_EXPOSED =
  'OFFICIAL_READER_HANDOFF_DOES_NOT_EXPOSE_CLAIM_CONFLICT_RELATIONS';

type Data = Record<string, unknown>;
type NarrativeDomain = SajuNarrativeSpecialtyIdV1 | 'annual' | 'monthly';

function record(value: unknown): value is Data {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function strings(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((entry): entry is string =>
    typeof entry === 'string' && entry.trim().length > 0,
  ).map((entry) => entry.trim()))];
}

function componentDomain(component: OfficialReadingRecordV1['approvedComponent']): NarrativeDomain | 'compatibility' | null {
  switch (component) {
    case 'career': return 'career';
    case 'business': return 'business';
    case 'wealth': return 'wealth';
    case 'relationship': return 'romance';
    case 'year': return 'annual';
    case 'month': return 'monthly';
    case 'compatibility': return 'compatibility';
    default: return null;
  }
}

function emptyChapterSupport(): Readonly<Record<string, SajuNarrativeSupportState>> {
  const support: Record<string, SajuNarrativeSupportState> = Object.create(null) as
    Record<string, SajuNarrativeSupportState>;
  for (const candidate of SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1) {
    // The signed canonical Reader handoff does not contain the 35-chapter authority matrix.
    support[candidate.chapterId] = candidate.sourceSupport === 'unsupported' ? 'unsupported' : 'unknown';
  }
  return Object.freeze(support);
}

function qualifierText(value: unknown): string | null {
  if (!record(value)) return null;
  const canonicalText = record(value.canonicalText) ? value.canonicalText : null;
  return stringValue(canonicalText?.summary)
    ?? stringValue(canonicalText?.headline)
    ?? stringValue(value.semanticScope)
    ?? stringValue(value.qualifierId);
}

function mapSourceDisclosures(grounding: Data): readonly Data[] {
  if (!Array.isArray(grounding.disclosures)) return [];
  return grounding.disclosures.flatMap((entry) => {
    if (!record(entry)) return [];
    const disclosureRef = stringValue(entry.disclosureRef);
    const type = stringValue(entry.type);
    const text = stringValue(entry.text);
    return disclosureRef && type && text ? [{ disclosureRef, type, text }] : [];
  });
}

function mapSourceAmbiguities(grounding: Data): readonly Data[] {
  if (!Array.isArray(grounding.ambiguities)) return [];
  return grounding.ambiguities.flatMap((entry) => {
    if (!record(entry)) return [];
    const ambiguityRef = stringValue(entry.ambiguityRef);
    const kind = entry.kind === 'calculation' || entry.kind === 'reading_block' ? entry.kind : null;
    const sourceRef = stringValue(entry.sourceRef);
    const summary = stringValue(entry.summary);
    if (!ambiguityRef || !kind || !sourceRef || !summary) return [];
    const scenarios = Array.isArray(entry.scenarios)
      ? entry.scenarios.flatMap((scenario) => {
        if (!record(scenario)) return [];
        const label = stringValue(scenario.label);
        const text = stringValue(scenario.text);
        return label && text ? [{ label, text }] : [];
      })
      : [];
    return [{
      ambiguityRef,
      kind,
      sourceRef,
      title: stringValue(entry.title),
      summary,
      scenarios,
    }];
  });
}

function mapSourceConflictRelations(semanticSource: Data): readonly Data[] {
  if (!Array.isArray(semanticSource.claimRelations)) return [];
  return semanticSource.claimRelations.flatMap((entry) => {
    if (!record(entry) || entry.relation !== 'contradicts') return [];
    const relationId = stringValue(entry.relationId) ?? stringValue(entry.id);
    const fromClaimId = stringValue(entry.fromClaimId);
    const toClaimId = stringValue(entry.toClaimId);
    if (!relationId || !fromClaimId || !toClaimId) return [];
    return [{
      relationId,
      fromClaimId,
      toClaimId,
      reason: stringValue(entry.reason),
    }];
  });
}

function sourceMethodology(unit: Data): readonly Readonly<{ methodologyId: string; version: string }>[] {
  if (!record(unit.methodology)) return [];
  const methodologyId = stringValue(unit.methodology.id);
  const version = stringValue(unit.methodology.version);
  return methodologyId && version ? [{ methodologyId, version }] : [];
}

function baseEligibility(input: Readonly<{
  sectionEvidenceById: Readonly<Record<string, readonly string[]>>;
  semanticUnits: SajuNarrativeEvidenceBundleDraft['semanticUnits'];
  sourceAmbiguities: readonly Data[];
  conflictRelationCoverage: 'available' | 'not_provided';
}>): SajuNarrativeBaseEligibilityV1 {
  const requiredSectionIds = SAJU_NARRATIVE_BASE_SECTIONS_V1.map((section) => section.sectionId);
  const supportedSectionIds = requiredSectionIds.filter(
    (sectionId) => (input.sectionEvidenceById[sectionId]?.length ?? 0) > 0,
  );
  const missingSectionIds = requiredSectionIds.filter(
    (sectionId) => !supportedSectionIds.includes(sectionId),
  );
  const withheldUnitIds = input.semanticUnits
    .filter((unit) => unit.disposition === 'withheld').map((unit) => unit.unitId);
  const conditionalUnitIds = input.semanticUnits
    .filter((unit) => unit.disposition === 'conditional').map((unit) => unit.unitId);
  const conflictedUnitIds = input.semanticUnits
    .filter((unit) => unit.disposition === 'conflicted').map((unit) => unit.unitId);
  const hasDomainJudgment = (input.sectionEvidenceById['domain-judgment']?.length ?? 0) > 0;
  const state = !hasDomainJudgment || supportedSectionIds.length === 0
    ? 'withheld'
    // The verified legacy handoff provides canonical units, not signed specialty-section coverage.
    // Provisional section selections must never authorize a complete new paid report.
    : 'partial';
  return Object.freeze({
    state,
    requiredSectionIds: Object.freeze(requiredSectionIds),
    supportedSectionIds: Object.freeze(supportedSectionIds),
    missingSectionIds: Object.freeze(missingSectionIds),
    withheldUnitIds: Object.freeze(withheldUnitIds),
    conditionalUnitIds: Object.freeze(conditionalUnitIds),
    conflictedUnitIds: Object.freeze(conflictedUnitIds),
    sourceAmbiguityRefs: Object.freeze(input.sourceAmbiguities.flatMap((entry) =>
      typeof entry.ambiguityRef === 'string' ? [entry.ambiguityRef] : [])),
    conflictRelationCoverage: input.conflictRelationCoverage,
  });
}

/**
 * Adapts only an already verified, signed canonical Reader archive.
 * Product specialty IDs, Expert-domain IDs and Saju reading-domain IDs remain separate.
 * The original response stays in the official archive and is bound here by ID and hash.
 */
export function adaptVerifiedOfficialReadingToSajuNarrativeV1(input: Readonly<{
  issued: OfficialReadingRecordV1;
  verifiedSource: VerifiedCanonicalReaderSourceV1;
  subjectRef: string;
  birthRevisionRef: string;
}>): SajuNarrativeSourceAdapterResultV1 {
  const { issued, verifiedSource } = input;
  if (!UUID.test(verifiedSource.originatingGrantId)) {
    return { state: 'held', authority: 'none', code: 'CURRENT_GRANT_UNAVAILABLE' };
  }

  const canonicalSource = verifiedSource.canonicalSource as SajuCanonicalReaderSourceV1 | undefined;
  if (canonicalSource === undefined || !record(canonicalSource.grounding)
    || !record(canonicalSource.semanticSource)) {
    return { state: 'held', authority: 'none', code: 'SIGNED_CANONICAL_SOURCE_UNAVAILABLE' };
  }

  const domainId = componentDomain(issued.approvedComponent);
  if (domainId === null) {
    return { state: 'held', authority: 'none', code: 'UNSUPPORTED_COMPONENT' };
  }
  if (domainId === 'compatibility') {
    return { state: 'held', authority: 'none', code: 'PAIR_SOURCE_REQUIRED' };
  }

  const grounding = canonicalSource.grounding;
  const semanticSource = canonicalSource.semanticSource;
  const responseVersion = stringValue(issued.readingContractVersion);
  const nativeSourceResponseHash = verifiedSource.issueIdentity.nativeSourceResponseHash;
  if (
    responseVersion === null
    || issued.productResponseState !== 'delivered'
    || grounding.productResponseVersion !== responseVersion
    || typeof grounding.readingRef !== 'string'
    || typeof grounding.sourceResponseHash !== 'string'
    || !HASH.test(grounding.sourceResponseHash)
    || !/^sha256:v1:[0-9a-f]{64}$/u.test(nativeSourceResponseHash)
    || verifiedSource.archiveReadingId !== issued.readingId
    || verifiedSource.canonicalSourceHash !== hashSajuHeldSourceProofRequestV1(canonicalSource)
    || typeof grounding.engineVersion !== 'string'
    || grounding.engineVersion.trim().length === 0
    || typeof semanticSource.version !== 'string'
    || semanticSource.version !== 'myeongha-official-reading-semantic-source-handoff-v1'
    || semanticSource.semanticHash !== grounding.sourceSemanticHash
    || typeof semanticSource.officialReportId !== 'string'
    || typeof semanticSource.officialReportHash !== 'string'
    || !HASH.test(semanticSource.officialReportHash)
    || typeof semanticSource.registrySnapshotId !== 'string'
    || typeof semanticSource.snapshotId !== 'string'
    || typeof semanticSource.interpretationRunId !== 'string'
    || !Array.isArray(grounding.units)
    || grounding.units.length === 0
    || !Array.isArray(semanticSource.units)
    || !Array.isArray(grounding.disclosures)
    || !Array.isArray(grounding.ambiguities)
  ) {
    return { state: 'held', authority: 'none', code: 'CANONICAL_EVIDENCE_INCOMPLETE' };
  }

  const temporalCalendar = record(canonicalSource.temporal)
    && record(canonicalSource.temporal.calendar)
    ? canonicalSource.temporal.calendar : null;
  if (domainId === 'annual' || domainId === 'monthly') {
    if (temporalCalendar === null || temporalCalendar.scope !== domainId
      || !Array.isArray(temporalCalendar.segments) || temporalCalendar.segments.length !== 2) {
      return { state: 'held', authority: 'none', code: 'TEMPORAL_SOURCE_UNAVAILABLE' };
    }
  }

  let engineDomainId: string;
  let engineSajuDomainId: string;
  let requiredSectionIds: readonly string[];
  if (domainId === 'annual' || domainId === 'monthly') {
    engineDomainId = 'general';
    engineSajuDomainId = stringValue(issued.sajuDomain) ?? '';
    requiredSectionIds = [];
    if (engineSajuDomainId !== 'general') {
      return { state: 'held', authority: 'none', code: 'ENGINE_DOMAIN_MISMATCH' };
    }
  } else {
    const product = getSajuNarrativeSpecialtyProductV1(domainId);
    const support = getSajuNarrativeEngineSupportEntryV1(domainId);
    if (support.officialSupport !== 'supported') {
      return { state: 'held', authority: 'none', code: 'OFFICIAL_SPECIALTY_NOT_SUPPORTED' };
    }
    engineDomainId = product.engineDomainId;
    engineSajuDomainId = product.engineSajuDomainId ?? '';
    requiredSectionIds = product.baseSections.map((section) => section.sectionId);
    if (engineSajuDomainId.length === 0 || issued.sajuDomain !== engineSajuDomainId
      || grounding.readingDomain !== engineSajuDomainId) {
      return { state: 'held', authority: 'none', code: 'ENGINE_DOMAIN_MISMATCH' };
    }
  }

  const semanticById = new Map<string, Data>();
  for (const unit of semanticSource.units) {
    if (!record(unit) || typeof unit.unitId !== 'string' || semanticById.has(unit.unitId)
      || !Array.isArray(unit.factRefs) || !Array.isArray(unit.sourceRefs)
      || !Array.isArray(unit.upstreamClaimRefs)) {
      return { state: 'held', authority: 'none', code: 'CANONICAL_EVIDENCE_INCOMPLETE' };
    }
    semanticById.set(unit.unitId, unit);
  }

  const sourceDisclosures = mapSourceDisclosures(grounding);
  const sourceAmbiguities = mapSourceAmbiguities(grounding);
  const sourceConflictRelations = mapSourceConflictRelations(semanticSource);
  const conflictRelationCoverage = Array.isArray(semanticSource.claimRelations)
    ? 'available' as const : 'not_provided' as const;
  const conflictGroupsByClaimId = new Map<string, string[]>();
  for (const relation of sourceConflictRelations) {
    for (const claimId of [String(relation.fromClaimId), String(relation.toClaimId)]) {
      const refs = conflictGroupsByClaimId.get(claimId) ?? [];
      refs.push(String(relation.relationId));
      conflictGroupsByClaimId.set(claimId, refs);
    }
  }

  const semanticUnits = grounding.units.flatMap((raw): SajuNarrativeEvidenceBundleDraft['semanticUnits'][number][] => {
    if (!record(raw) || typeof raw.unitId !== 'string') return [];
    const sourceUnitRefs = strings(raw.sourceCanonicalUnitRefs);
    const sourceUnits = sourceUnitRefs.map((ref) => semanticById.get(ref)).filter(
      (unit): unit is Data => unit !== undefined,
    );
    const sourceClaimIds = strings(sourceUnits.map((unit) => unit.claimId));
    const sourceClaimTypes = strings(sourceUnits.map((unit) => unit.claimType));
    const sourceMethodologyRefs = [...new Map(sourceUnits.flatMap(sourceMethodology).map(ref => [JSON.stringify(ref), ref])).values()];
    const evidenceRefs = [
      ...sourceUnitRefs,
      ...sourceUnits.flatMap((unit) => [
        ...strings(unit.factRefs),
        ...strings(unit.sourceRefs),
        ...strings(unit.upstreamClaimRefs),
      ]),
    ];
    const rawQualifiers = strings(raw.qualifiers).filter(
      (value) => !CLASSIFICATION_QUALIFIER.test(value),
    );
    const conditions = [
      ...rawQualifiers.filter((value) => value.startsWith('scenario:')),
      ...sourceUnits.flatMap((unit) => Array.isArray(unit.qualifiers)
        ? unit.qualifiers.flatMap((qualifier) => {
          if (!record(qualifier) || qualifier.kind !== 'condition') return [];
          return qualifierText(qualifier) ?? [];
        })
        : []),
    ];
    const qualifierLimitations = sourceUnits.flatMap((unit) =>
      Array.isArray(unit.qualifiers) ? unit.qualifiers.flatMap((qualifier) => {
        if (!record(qualifier) || !['qualifier', 'tension', 'boundary'].includes(String(qualifier.kind))) return [];
        return qualifierText(qualifier) ?? [];
      }) : [],
    );
    const requiredDisclosureRefs = strings(raw.requiredDisclosureRefs);
    const disclosureLimitations = sourceDisclosures
      .filter((disclosure) => requiredDisclosureRefs.includes(String(disclosure.disclosureRef)))
      .map((disclosure) => `공식 고지(${String(disclosure.type)}): ${String(disclosure.text)}`);
    const limitations = [
      ...strings(raw.prohibitedExtensions),
      ...sourceUnits.flatMap(unit => [...strings(unit.prohibitedExtensions), ...(Array.isArray(unit.qualifiers) ? unit.qualifiers.flatMap(q => record(q) ? strings(q.prohibitedExtensions) : []) : [])]),
      ...requiredDisclosureRefs,
      ...rawQualifiers.filter((value) => !value.startsWith('scenario:')),
      ...strings(raw.requiredCompanionUnitRefs),
      ...qualifierLimitations,
      ...disclosureLimitations,
    ];
    const sourceMeaning = stringValue(raw.canonicalMeaning);
    const hasSourceEvidence = sourceUnits.some((unit) =>
      strings(unit.factRefs).length > 0
      || strings(unit.sourceRefs).length > 0
      || strings(unit.upstreamClaimRefs).length > 0,
    );
    const explicitWithheld = raw.disposition === 'withheld' || raw.state === 'withheld';
    const withheld = explicitWithheld || sourceMeaning === null || sourceUnits.length === 0 || sourceUnits.length !== sourceUnitRefs.length || !hasSourceEvidence
      || sourceUnits.some(unit => unit.state === 'withheld' || unit.state === 'unsupported' || !stringValue(unit.claimId) || sourceMethodology(unit).length === 0 || (strings(unit.factRefs).length + strings(unit.sourceRefs).length + strings(unit.upstreamClaimRefs).length === 0))
      || requiredDisclosureRefs.some(ref => !sourceDisclosures.some(disclosure => disclosure.disclosureRef === ref));
    const conflictRefs = sourceClaimIds.flatMap((claimId) => conflictGroupsByClaimId.get(claimId) ?? []);
    const conflictGroupRef = conflictRefs.length > 0
      ? 'claim-conflict:' + conflictRefs.sort().join(':').slice(0, 220)
      : null;
    const disposition = withheld ? 'withheld'
      : conflictGroupRef !== null ? 'conflicted'
        : conditions.length > 0 ? 'conditional' : 'supported';
    return [Object.freeze({
      unitId: raw.unitId,
      meaning: sourceMeaning ?? '공식 원본에 해설 가능한 의미가 없어 판정을 유보합니다.',
      disposition,
      sourceUnitRefs: Object.freeze(sourceUnitRefs),
      sourceClaimIds: Object.freeze(sourceClaimIds),
      sourceClaimTypes: Object.freeze(sourceClaimTypes),
      sourceMethodologyRefs: Object.freeze(sourceMethodologyRefs),
      evidenceRefs: Object.freeze([...new Set(evidenceRefs)]),
      applicableConditions: Object.freeze([...new Set(conditions)]),
      limitations: Object.freeze([...new Set(limitations)]),
      conflictGroupRef,
    })];
  });

  if (semanticUnits.length === 0) {
    return { state: 'held', authority: 'none', code: 'CANONICAL_EVIDENCE_INCOMPLETE' };
  }

  const usableUnitIds = new Set(semanticUnits
    .filter((unit) => unit.disposition !== 'withheld')
    .map((unit) => unit.unitId));
  const sourceAxes = grounding.units.flatMap((raw) => {
    if (!record(raw) || typeof raw.unitId !== 'string' || !usableUnitIds.has(raw.unitId)) return [];
    return [{
      unitId: raw.unitId,
      domain: typeof raw.domain === 'string' ? raw.domain.toLowerCase() : '',
      axis: typeof raw.axis === 'string' ? raw.axis.toLowerCase() : '',
      role: typeof raw.narrativeRole === 'string' ? raw.narrativeRole.toLowerCase() : '',
      semanticKey: typeof raw.semanticKey === 'string' ? raw.semanticKey.toLowerCase() : '',
    }];
  });
  const matches = (entry: typeof sourceAxes[number], terms: readonly string[]) =>
    terms.some(term => [entry.axis, entry.role, ...entry.semanticKey.split(/[.:/]/u)].includes(term));
  const sectionEvidenceById = Object.freeze({
    'domain-judgment': Object.freeze(sourceAxes.filter((entry) =>
      entry.role === 'primary'
        && (entry.domain === issued.sajuDomain || entry.domain === domainId
          || entry.axis === issued.sajuDomain || entry.axis === domainId),
    ).map((entry) => entry.unitId)),
    'natal-structure': Object.freeze(sourceAxes.filter((entry) =>
      matches(entry, ['natal', 'structure', 'root', 'day_master', 'identity', 'birth']),
    ).map((entry) => entry.unitId)),
    'strengths-constraints': Object.freeze(sourceAxes.filter((entry) =>
      matches(entry, ['strength', 'weakness', 'constraint', 'support', 'risk', 'favorable', 'challenging', 'tension', 'responsibility']),
    ).map((entry) => entry.unitId)),
    interactions: Object.freeze(sourceAxes.filter((entry) =>
      matches(entry, ['interaction', 'relation', 'relationship', 'complement', 'tension', 'clash', 'combination', 'cooperation', 'competition']),
    ).map((entry) => entry.unitId)),
    'dayun-changes': Object.freeze(sourceAxes.filter((entry) =>
      matches(entry, ['dayun', 'daeun', 'luck_cycle', 'long_term', 'temporal_dayun', 'decade', 'major_period']),
    ).map((entry) => entry.unitId)),
    'period-flows': Object.freeze(sourceAxes.filter((entry) =>
      matches(entry, ['temporal', 'period', 'timing', 'annual', 'monthly', 'year', 'month', 'seun', 'wolun']),
    ).map((entry) => entry.unitId)),
    'practical-guidance': Object.freeze(sourceAxes.filter((entry) =>
      ['action', 'advice', 'guidance', 'decision'].includes(entry.role)
        || matches(entry, ['action', 'response', 'guidance', 'practical', 'decision_style', 'responsibility']),
    ).map((entry) => entry.unitId)),
  });

  const unsupportedSemantics = [
    'SIGNED_SPECIALTY_SECTION_COVERAGE_NOT_EXPOSED',
    ...(conflictRelationCoverage === 'not_provided' ? [CONFLICT_RELATIONS_NOT_EXPOSED] : []),
    ...(sourceAmbiguities.length > 0 ? ['SOURCE_AMBIGUITIES_NOT_BOUND_TO_SEMANTIC_UNITS'] : []),
    ...(semanticSource.ruleSetVersion === undefined
      ? ['RULE_SET_VERSION_NOT_EXPOSED; registrySnapshotId and methodology refs are retained']
      : []),
  ];
  const prohibitedInferences = [...new Set(grounding.units.flatMap((unit) =>
    record(unit) ? strings(unit.prohibitedExtensions) : [],
  ))];
  const temporalScopeRef = temporalCalendar === null ? null
    : `${temporalCalendar.scope}:${verifiedSource.issueIdentity.nativeSourceResponseHash}`;
  const evidence = parseSajuNarrativeEvidenceBundleDraft({
    schemaVersion: SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V1,
    reportId: issued.readingId,
    source: {
      sourceReadingId: issued.readingId,
      sourceNativeReadingId: String(grounding.readingRef),
      sourceExecutionAttemptId: verifiedSource.issueIdentity.executionAttemptId,
      sourcePayloadHash: verifiedSource.issueIdentity.nativeSourceResponseHash,
      proofRef: verifiedSource.issueIdentity.sourceProofFingerprint,
      verifierVersion: VERIFIER_VERSION,
      sourceResponseSchemaVersion: responseVersion,
      sourceResponseState: String(issued.productResponseState),
      engineDomainId,
      engineSajuDomainId,
      engineVersion: typeof grounding.engineVersion === 'string' ? grounding.engineVersion : null,
      ruleSetVersion: null,
      snapshotId: stringValue(semanticSource.snapshotId),
      interpretationRunId: stringValue(semanticSource.interpretationRunId),
      registrySnapshotId: stringValue(semanticSource.registrySnapshotId),
      semanticSourceHash: stringValue(semanticSource.semanticHash),
      sourceEvidenceHash: stringValue(semanticSource.sourceEvidenceHash),
      officialPlanId: stringValue(semanticSource.officialPlanId),
      officialPlanHash: stringValue(semanticSource.officialPlanHash),
      officialReportId: stringValue(semanticSource.officialReportId),
      officialReportHash: stringValue(semanticSource.officialReportHash),
    },
    subjectRef: input.subjectRef,
    birthRevisionRef: input.birthRevisionRef,
    domainId,
    temporalScopeRef,
    pairScopeRef: null,
    pairDirection: null,
    chapterSupport: emptyChapterSupport(),
    semanticUnits,
    sourceDisclosures,
    sourceAmbiguities,
    sourceConflictRelations,
    missingInputs: [],
    unsupportedSemantics,
    prohibitedInferences,
  });

  const eligibility = domainId === 'annual' || domainId === 'monthly'
    ? Object.freeze({
      state: 'partial' as const,
      requiredSectionIds: Object.freeze([]),
      supportedSectionIds: Object.freeze([]),
      missingSectionIds: Object.freeze([]),
      withheldUnitIds: Object.freeze(semanticUnits.filter((unit) => unit.disposition === 'withheld').map((unit) => unit.unitId)),
      conditionalUnitIds: Object.freeze(semanticUnits.filter((unit) => unit.disposition === 'conditional').map((unit) => unit.unitId)),
      conflictedUnitIds: Object.freeze(semanticUnits.filter((unit) => unit.disposition === 'conflicted').map((unit) => unit.unitId)),
      sourceAmbiguityRefs: Object.freeze(sourceAmbiguities.map((entry) => String(entry.ambiguityRef))),
      conflictRelationCoverage,
    })
    : baseEligibility({
      sectionEvidenceById,
      semanticUnits,
      sourceAmbiguities,
      conflictRelationCoverage,
    });

  return Object.freeze({
    state: 'ready',
    authority: 'verified_official',
    evidence,
    sectionEvidenceById,
    baseEligibility: eligibility,
    originatingGrantId: verifiedSource.originatingGrantId,
    issueIdentity: verifiedSource.issueIdentity,
  });
}
