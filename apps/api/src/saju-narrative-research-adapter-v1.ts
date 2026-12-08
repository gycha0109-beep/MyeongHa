import {
  SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1,
  SAJU_NARRATIVE_ENGINE_SNAPSHOT_V1,
  type SajuNarrativeChapterSupportV1,
  type SajuNarrativeSpecialtyIdV1,
} from '../../../packages/domain/src/index.js';

export const SAJU_NARRATIVE_RESEARCH_PREVIEW_SCHEMA_V1 =
  'myeongha-saju-expert-research-preview-v1' as const;

export interface SajuNarrativeResearchSemanticUnitV1 {
  readonly unitId: string;
  readonly meaning: string;
  readonly disposition: 'supported' | 'withheld';
  readonly evidenceRefs: readonly string[];
  readonly limitations: readonly string[];
}

export interface SajuNarrativeResearchPreviewV1 {
  readonly schemaVersion: typeof SAJU_NARRATIVE_RESEARCH_PREVIEW_SCHEMA_V1;
  readonly authority: 'research_only';
  readonly releaseEligible: false;
  readonly engineCommit: string;
  readonly personRef: string;
  readonly snapshotId: string;
  readonly calculationHash: string;
  readonly domainSupport: Readonly<Record<SajuNarrativeSpecialtyIdV1, SajuNarrativeChapterSupportV1>>;
  readonly chapterSupport: Readonly<Record<string, SajuNarrativeChapterSupportV1>>;
  readonly semanticUnits: readonly SajuNarrativeResearchSemanticUnitV1[];
  readonly compatibilityEvidenceSeparated: true;
}

export type SajuNarrativeResearchAdapterResultV1 =
  | Readonly<{ state: 'ready'; preview: SajuNarrativeResearchPreviewV1 }>
  | Readonly<{ state: 'held'; code: 'INVALID_ENGINE_RESEARCH_OUTPUT' | 'MISSING_ENGINE_EVIDENCE' }>;

const SPECIALTIES: readonly SajuNarrativeSpecialtyIdV1[] = [
  'wealth', 'business', 'career', 'academic', 'romance',
  'marriage', 'interpersonal', 'family', 'health',
];

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function strings(value: unknown): readonly string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => nonEmpty(entry))
    : [];
}

function supportFromEngine(value: unknown): SajuNarrativeChapterSupportV1 {
  if (value === 'implemented' || value === 'supported') return 'supported';
  if (value === 'partial') return 'partial';
  if (value === 'unsupported') return 'unsupported';
  if (value === 'withheld') return 'withheld';
  return 'unknown';
}

function coverageFromEngine(value: unknown): SajuNarrativeChapterSupportV1 {
  if (value === 'bounded') return 'supported';
  if (value === 'partial') return 'partial';
  if (value === 'withheld') return 'withheld';
  if (value === 'unsupported') return 'unsupported';
  return 'unknown';
}

function emptySupport<T extends string>(ids: readonly T[]): Record<T, SajuNarrativeChapterSupportV1> {
  const result = Object.create(null) as Record<T, SajuNarrativeChapterSupportV1>;
  for (const id of ids) result[id] = 'unknown';
  return result;
}

/**
 * Adapter for the actual ExpertIntegratedReading wire shape.
 * It deliberately returns a research preview, never a signed source or sale authority.
 */
export function adaptExpertIntegratedResearchReadingV1(
  value: unknown,
): SajuNarrativeResearchAdapterResultV1 {
  if (!record(value)
    || value.version !== 'expert-reading-integration-v1'
    || value.researchOnly !== true
    || value.productReleaseAuthorized !== false
    || value.maySell !== false
    || value.compatibilityEvidenceSeparated !== true
    || !nonEmpty(value.personRef)
    || !nonEmpty(value.snapshotId)
    || !nonEmpty(value.calculationHash)
    || !Array.isArray(value.domains)
    || !Array.isArray(value.chapters)
    || !Array.isArray(value.evidenceCatalog)
    || !Array.isArray(value.evidenceIndex)) {
    return { state: 'held', code: 'INVALID_ENGINE_RESEARCH_OUTPUT' };
  }

  const domainSupport = emptySupport(SPECIALTIES);
  for (const panel of value.domains) {
    if (!record(panel) || !nonEmpty(panel.id) || !SPECIALTIES.includes(panel.id as SajuNarrativeSpecialtyIdV1)) {
      return { state: 'held', code: 'INVALID_ENGINE_RESEARCH_OUTPUT' };
    }
    domainSupport[panel.id as SajuNarrativeSpecialtyIdV1] = coverageFromEngine(panel.coverage);
  }

  const chapterIds = SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1.map((candidate) => candidate.chapterId);
  const chapterSupport = emptySupport(chapterIds);
  for (const panel of value.chapters) {
    if (!record(panel) || !nonEmpty(panel.id)
      || !SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1.some((candidate) => candidate.chapterId === panel.id)) {
      return { state: 'held', code: 'INVALID_ENGINE_RESEARCH_OUTPUT' };
    }
    chapterSupport[panel.id] = supportFromEngine(panel.support);
  }

  const indexByClaimId = new Map<string, Record<string, unknown>>();
  for (const entry of value.evidenceIndex) {
    if (!record(entry) || !nonEmpty(entry.claimId) || indexByClaimId.has(entry.claimId)) {
      return { state: 'held', code: 'INVALID_ENGINE_RESEARCH_OUTPUT' };
    }
    indexByClaimId.set(entry.claimId, entry);
  }

  const semanticUnits = value.evidenceCatalog.flatMap((claim): SajuNarrativeResearchSemanticUnitV1[] => {
    if (!record(claim) || !nonEmpty(claim.claimId) || !nonEmpty(claim.predicate)) return [];
    const index = indexByClaimId.get(claim.claimId);
    if (index === undefined) return [];
    const evidenceRefs = [...new Set([
      ...strings(claim.sourceRefs), ...strings(claim.factRefs), ...strings(claim.upstreamClaimRefs),
      ...strings(index.sourceRefs), ...strings(index.factRefs), ...strings(index.upstreamClaimRefs),
    ])];
    const active = claim.state === 'active';
    const meaning = JSON.stringify({
      subject: claim.subject ?? null,
      predicate: claim.predicate,
      value: claim.value ?? null,
    });
    return [Object.freeze({
      unitId: claim.claimId,
      meaning,
      disposition: active && evidenceRefs.length > 0 ? 'supported' : 'withheld',
      evidenceRefs: Object.freeze(evidenceRefs),
      limitations: Object.freeze(active ? [] : ['엔진 원본 판정 상태가 active가 아니므로 해설 생성에서 제외']),
    })];
  });

  if (semanticUnits.length === 0) return { state: 'held', code: 'MISSING_ENGINE_EVIDENCE' };

  return Object.freeze({
    state: 'ready',
    preview: Object.freeze({
      schemaVersion: SAJU_NARRATIVE_RESEARCH_PREVIEW_SCHEMA_V1,
      authority: 'research_only',
      releaseEligible: false,
      engineCommit: SAJU_NARRATIVE_ENGINE_SNAPSHOT_V1.commit,
      personRef: value.personRef,
      snapshotId: value.snapshotId,
      calculationHash: value.calculationHash,
      domainSupport: Object.freeze(domainSupport),
      chapterSupport: Object.freeze(chapterSupport),
      semanticUnits: Object.freeze(semanticUnits),
      compatibilityEvidenceSeparated: true,
    }),
  });
}
