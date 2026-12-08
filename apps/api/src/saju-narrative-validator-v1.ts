import {
  assertSajuNarrativeDraftGroundingV0,
  parseSajuNarrativeDraftOutput,
  parseSajuNarrativeEvidenceBundleDraft,
  parseSajuNarrativeGenerationRequestDraft,
  type SajuNarrativeDraftOutput,
} from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';

export const SAJU_NARRATIVE_VALIDATOR_VERSION_V1 =
  'myeongha-saju-narrative-validator-v1' as const;

export class SajuNarrativeValidationErrorV1 extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = 'SajuNarrativeValidationErrorV1';
  }
}

const BASE_FORBIDDEN_PHRASES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  health: ['질병을 진단', '완치가 확정', '수명이 짧', '사망이 확정', '치료를 보장'],
  wealth: ['투자 수익을 보장', '무조건 부자가', '수익률을 확정'],
  business: ['사업 성공을 보장', '무조건 성공'],
  career: ['취업이 확정', '합격을 보장'],
  academic: ['합격이 확정', '합격을 보장'],
  romance: ['재회가 확정', '상대가 반드시 돌아', '결혼이 확정'],
  marriage: ['결혼이 확정', '배우자를 반드시 만'],
  interpersonal: ['상대의 속마음을 확정'],
  family: ['가족의 사고를 예언', '자녀의 운명을 확정'],
});

function sameStrings(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function requireEvidenceForSection(
  sectionId: string,
  expectedEvidenceIds: readonly string[],
  actualEvidenceIds: readonly string[],
): void {
  if (expectedEvidenceIds.length === 0) {
    throw new SajuNarrativeValidationErrorV1(
      'BASE_SECTION_EVIDENCE_MISSING',
      'A required base section has no source evidence: ' + sectionId,
    );
  }
  if (!sameStrings(expectedEvidenceIds, actualEvidenceIds)) {
    throw new SajuNarrativeValidationErrorV1(
      'SECTION_EVIDENCE_MAPPING_MISMATCH',
      'Generated section evidence differs from the server-selected evidence: ' + sectionId,
    );
  }
}

function validateSectionEvidence(
  sectionId: string,
  paragraphs: readonly string[],
  evidenceUnitIds: readonly string[],
  evidenceById: ReadonlyMap<string, {
    disposition: string;
    evidenceRefs: readonly string[];
    applicableConditions: readonly string[];
    conflictGroupRef: string | null;
  }>,
): void {
  if (new Set(evidenceUnitIds).size !== evidenceUnitIds.length) {
    throw new SajuNarrativeValidationErrorV1(
      'DUPLICATE_SECTION_EVIDENCE',
      'A section repeats the same evidence unit: ' + sectionId,
    );
  }
  const text = paragraphs.join('\n');
  for (const id of evidenceUnitIds) {
    const unit = evidenceById.get(id);
    if (unit === undefined || unit.disposition === 'withheld' || unit.evidenceRefs.length === 0) {
      throw new SajuNarrativeValidationErrorV1(
        'UNAVAILABLE_SECTION_EVIDENCE',
        'A section refers to missing or withheld evidence: ' + id,
      );
    }
    if (unit.disposition === 'conditional'
      && !['조건', '전제', '경우', '유보', '확인', '따라'].some((term) => text.includes(term))) {
      throw new SajuNarrativeValidationErrorV1(
        'CONDITION_NOT_PRESERVED',
        'A conditional source claim lost its qualification: ' + id,
      );
    }
    if (unit.disposition === 'conflicted'
      && !['상충', '엇갈', '서로 다른', '동시에'].some((term) => text.includes(term))) {
      throw new SajuNarrativeValidationErrorV1(
        'CONFLICT_NOT_PRESERVED',
        'A conflicting source claim lost its conflict disclosure: ' + id,
      );
    }
  }
}

export function validateSajuNarrativeDraftV1(input: Readonly<{
  request: unknown;
  evidence: unknown;
  output: unknown;
  requiredBaseSectionIds: readonly string[];
  sectionEvidenceById: Readonly<Record<string, readonly string[]>>;
  preserveExplicitConditions?: boolean;
}>): SajuNarrativeDraftOutput {
  const request = parseSajuNarrativeGenerationRequestDraft(input.request);
  const evidence = parseSajuNarrativeEvidenceBundleDraft(input.evidence);
  const output = parseSajuNarrativeDraftOutput(input.output);
  if (request.reportId !== evidence.reportId
    || request.sourcePayloadHash !== evidence.source.sourcePayloadHash
    || JSON.stringify(request.target) !== JSON.stringify(output.target)) {
    throw new SajuNarrativeValidationErrorV1(
      'REQUEST_SOURCE_TARGET_MISMATCH',
      'Narrative output does not match its request and verified source.',
    );
  }

  const forbidden = BASE_FORBIDDEN_PHRASES[evidence.domainId] ?? [];
  const allText = output.sections.flatMap((section) => section.paragraphs).join('\n');
  const forbiddenPhrase = forbidden.find((phrase) => allText.includes(phrase));
  if (forbiddenPhrase !== undefined) {
    throw new SajuNarrativeValidationErrorV1('UNSUPPORTED_CERTAINTY_LANGUAGE', 'Narrative output contains a prohibited certainty claim: ' + forbiddenPhrase);
  }
  const evidenceById = new Map(evidence.semanticUnits.map((unit) => [unit.unitId, unit]));
  if (input.preserveExplicitConditions) for (const section of output.sections) {
    const text = section.paragraphs.join('\n');
    for (const id of section.evidenceUnitIds) {
      const unit = evidenceById.get(id);
      if (unit?.disposition === 'conditional' && unit.applicableConditions.some(condition=>!text.includes(condition))) {
        throw new SajuNarrativeValidationErrorV1('EXPLICIT_CONDITION_MISSING','Required source condition omitted');
      }
      if (unit?.disposition === 'conflicted' && !section.evidenceUnitIds.some(otherId=>otherId!==id && evidenceById.get(otherId)?.conflictGroupRef===unit.conflictGroupRef)) {
        throw new SajuNarrativeValidationErrorV1('CONFLICT_COUNTERPART_MISSING','Required conflicting source omitted');
      }
    }
  }
  if (request.target.kind === 'chapter') {
    if (input.requiredBaseSectionIds.length !== 0
      || output.sections.length !== 1
      || output.sections[0]?.chapterId !== request.target.chapterId) {
      throw new SajuNarrativeValidationErrorV1(
        'CHAPTER_TARGET_MISMATCH',
        'A chapter request must return exactly its requested chapter.',
      );
    }
    const expectedEvidenceIds = input.sectionEvidenceById[request.target.chapterId] ?? [];
    requireEvidenceForSection(
      request.target.chapterId,
      expectedEvidenceIds,
      output.sections[0]!.evidenceUnitIds,
    );
    assertSajuNarrativeDraftGroundingV0({ request, evidence, output });
    validateSectionEvidence(
      request.target.chapterId,
      output.sections[0]!.paragraphs,
      output.sections[0]!.evidenceUnitIds,
      evidenceById,
    );
    return output;
  }

  if (input.requiredBaseSectionIds.length === 0
    || output.sections.length !== input.requiredBaseSectionIds.length
    || output.sections.some((section, index) =>
      section.chapterId !== input.requiredBaseSectionIds[index])) {
    throw new SajuNarrativeValidationErrorV1(
      'BASE_REPORT_SECTION_SET_MISMATCH',
      'A base report must contain every required section in the approved order.',
    );
  }

  for (const section of output.sections) {
    const expectedEvidenceIds = input.sectionEvidenceById[section.chapterId] ?? [];
    requireEvidenceForSection(section.chapterId, expectedEvidenceIds, section.evidenceUnitIds);
    validateSectionEvidence(
      section.chapterId,
      section.paragraphs,
      section.evidenceUnitIds,
      evidenceById,
    );
  }

  return output;
}
