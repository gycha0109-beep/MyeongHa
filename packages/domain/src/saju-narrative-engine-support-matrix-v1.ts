import {
  SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1,
  SAJU_NARRATIVE_ENGINE_SNAPSHOT_V1,
  type SajuNarrativeChapterSupportV1,
  type SajuNarrativeSpecialtyIdV1,
} from './saju-narrative-product-policy-v1.js';

export const SAJU_NARRATIVE_ENGINE_SUPPORT_MATRIX_VERSION_V1 =
  'myeongha-nine-specialty-engine-support-matrix-v1' as const;

export type SajuNarrativeOfficialSupportStateV1 =
  | 'supported'
  | 'partial'
  | 'unsupported'
  | 'unknown'
  | 'withheld';

export type SajuNarrativeOfficialSourceModeV1 =
  | 'verified_archive'
  | 'signed_issue'
  | 'bounded_delivery_without_signed_issue'
  | 'research_only';

export interface SajuNarrativeEngineSupportEntryV1 {
  readonly specialtyId: SajuNarrativeSpecialtyIdV1;
  readonly characterId: string;
  readonly engineDomainId: string;
  readonly engineSajuDomainId: string | null;
  readonly engineCapabilityKeys: readonly string[];
  readonly officialSupport: SajuNarrativeOfficialSupportStateV1;
  readonly sourceMode: SajuNarrativeOfficialSourceModeV1;
  readonly currentIssueModule: string | null;
  readonly officialResponseSchema: string | null;
  readonly proofVersion: string | null;
  readonly signatureAlgorithm: 'Ed25519' | null;
  readonly archiveVerifier: string | null;
  readonly canonicalReaderSource: string | null;
  readonly baseNarrativeEligibility: 'conditional_on_complete_section_evidence' | 'partial_only' | 'not_eligible';
  readonly limitations: readonly string[];
}

const SIGNED_ARCHIVE = Object.freeze({
  officialResponseSchema: 'myeonghwa-product-reading-response-v2',
  proofVersion: 'myeonghwa-production-reading-issue-proof-v1',
  signatureAlgorithm: 'Ed25519' as const,
  archiveVerifier: 'verifyArchivedSajuProductionIssueProofV1',
  canonicalReaderSource: 'myeongha-character-grounding-v2 + myeongha-official-reading-semantic-source-handoff-v1',
});

export const SAJU_NARRATIVE_ENGINE_SUPPORT_MATRIX_V1:
  readonly SajuNarrativeEngineSupportEntryV1[] = Object.freeze([
    {
      specialtyId: 'wealth',
      characterId: 'baekheon',
      engineDomainId: 'wealth',
      engineSajuDomainId: 'wealth',
      engineCapabilityKeys: ['wealth:natal'],
      officialSupport: 'supported',
      sourceMode: 'verified_archive',
      currentIssueModule: null,
      ...SIGNED_ARCHIVE,
      baseNarrativeEligibility: 'conditional_on_complete_section_evidence',
      limitations: [
        '기존 서명 아카이브의 공식 Reader 근거 연결은 보존한다.',
        '현재 독립 엔진의 wealth:natal은 BOUNDED_PREVIEW_READY이며 새 공식 발급 경로는 확인되지 않았다.',
        '대운·시기·실행 지침은 서명 Reader 근거가 실제로 제공될 때만 기본 해설에 포함한다.',
      ],
    },
    {
      specialtyId: 'business',
      characterId: 'taegyeom',
      engineDomainId: 'business',
      engineSajuDomainId: 'business',
      engineCapabilityKeys: ['business:natal'],
      officialSupport: 'supported',
      sourceMode: 'verified_archive',
      currentIssueModule: null,
      ...SIGNED_ARCHIVE,
      baseNarrativeEligibility: 'conditional_on_complete_section_evidence',
      limitations: [
        '기존 서명 아카이브의 공식 Reader 근거 연결은 보존한다.',
        '현재 독립 엔진의 business:natal은 BOUNDED_PREVIEW_READY이며 새 공식 발급 경로는 확인되지 않았다.',
        '창업 성사·매출·사업 성공을 의미하는 판정으로 확장하지 않는다.',
      ],
    },
    {
      specialtyId: 'career',
      characterId: 'yeoul',
      engineDomainId: 'career',
      engineSajuDomainId: 'career',
      engineCapabilityKeys: ['career:natal'],
      officialSupport: 'supported',
      sourceMode: 'verified_archive',
      currentIssueModule: null,
      ...SIGNED_ARCHIVE,
      baseNarrativeEligibility: 'conditional_on_complete_section_evidence',
      limitations: [
        '기존 서명 아카이브의 공식 Reader 근거 연결은 보존한다.',
        '현재 독립 엔진의 career:natal은 BOUNDED_PREVIEW_READY이며 새 공식 발급 경로는 확인되지 않았다.',
        '취업·이직·승진 사건의 확정으로 해석하지 않는다.',
      ],
    },
    {
      specialtyId: 'academic',
      characterId: 'yunho',
      engineDomainId: 'academic',
      engineSajuDomainId: null,
      engineCapabilityKeys: [],
      officialSupport: 'unsupported',
      sourceMode: 'research_only',
      currentIssueModule: null,
      officialResponseSchema: null,
      proofVersion: null,
      signatureAlgorithm: null,
      archiveVerifier: null,
      canonicalReaderSource: null,
      baseNarrativeEligibility: 'not_eligible',
      limitations: [
        '학업·시험 Reader는 연구용 모듈이며 공식 발급·서명 아카이브 연결이 없다.',
        '학습 성향·시험·진학·전공 4개 챕터의 연구 구현을 공식 판정으로 승격하지 않는다.',
        '합격·성적·입학 결과를 공식 판정으로 생성하지 않는다.',
      ],
    },
    {
      specialtyId: 'romance',
      characterId: 'seyeon',
      engineDomainId: 'romance',
      engineSajuDomainId: 'relationship',
      engineCapabilityKeys: ['relationship:natal:general'],
      officialSupport: 'supported',
      sourceMode: 'signed_issue',
      currentIssueModule: 'production/production-relationship-official-reading-issuer.ts:createProductionRelationshipIssuer',
      ...SIGNED_ARCHIVE,
      baseNarrativeEligibility: 'conditional_on_complete_section_evidence',
      limitations: [
        '연애 일반 단일 명식에 한정된 서명 발급 경로다.',
        '해당 엔진 capability의 일반 intake bridge는 CLOSED_NO_SEMANTIC_CANDIDATE이므로 기존 issuer 범위를 넘어 신규 의미를 확장하지 않는다.',
        '재회는 단일 명식 공식 판정이 아니며 별도 궁합 근거 없이는 차단한다.',
      ],
    },
    {
      specialtyId: 'marriage',
      characterId: 'rahyeon',
      engineDomainId: 'marriage',
      engineSajuDomainId: 'relationship',
      engineCapabilityKeys: ['relationship:natal:spouse'],
      officialSupport: 'partial',
      sourceMode: 'bounded_delivery_without_signed_issue',
      currentIssueModule: 'production/production-spouse-official-reading-host.ts:createBoundedProductionSpouseOfficialReadingHostV1',
      officialResponseSchema: 'myeonghwa-narrative-draft-v1',
      proofVersion: null,
      signatureAlgorithm: null,
      archiveVerifier: null,
      canonicalReaderSource: null,
      baseNarrativeEligibility: 'partial_only',
      limitations: [
        '배우자 관련 day-branch/palace 위치의 제한된 생산 전달 경로와 semantic projection은 존재한다.',
        '독립 엔진의 generic Ed25519 production issue receipt 및 signed canonical Reader handoff 연결은 확인되지 않았다.',
        '배우자 성격·외모·존재·성적 지향·결혼 시기·혼인 성립을 판정하지 않는다.',
      ],
    },
    {
      specialtyId: 'interpersonal',
      characterId: 'doyun',
      engineDomainId: 'interpersonal',
      engineSajuDomainId: 'relationship',
      engineCapabilityKeys: [],
      officialSupport: 'unsupported',
      sourceMode: 'research_only',
      currentIssueModule: null,
      officialResponseSchema: null,
      proofVersion: null,
      signatureAlgorithm: null,
      archiveVerifier: null,
      canonicalReaderSource: null,
      baseNarrativeEligibility: 'not_eligible',
      limitations: [
        '귀인·인복·협력·경쟁 챕터의 연구 구현은 있으나 별도 공식 판정 capability와 서명 발급 경로가 없다.',
        'relationship:natal:general의 현재 terminal bridge는 CLOSED_NO_SEMANTIC_CANDIDATE다.',
        '특정 타인의 행동·호의·속마음을 공식 판정으로 만들지 않는다.',
      ],
    },
    {
      specialtyId: 'family',
      characterId: 'seorin',
      engineDomainId: 'family',
      engineSajuDomainId: 'family',
      engineCapabilityKeys: ['family:natal:parents', 'family:natal:children'],
      officialSupport: 'unsupported',
      sourceMode: 'research_only',
      currentIssueModule: null,
      officialResponseSchema: null,
      proofVersion: null,
      signatureAlgorithm: null,
      archiveVerifier: null,
      canonicalReaderSource: null,
      baseNarrativeEligibility: 'not_eligible',
      limitations: [
        'family:natal:parents 및 family:natal:children은 HOLD_RESEARCH이며 producer runtime이 없다.',
        '부모·형제자매·자녀·가족관계 연구 챕터를 공식 판정으로 승격하지 않는다.',
        '가족 구성원의 건강·생사·행동·출산 결과를 추정하지 않는다.',
      ],
    },
    {
      specialtyId: 'health',
      characterId: 'mira',
      engineDomainId: 'health',
      engineSajuDomainId: null,
      engineCapabilityKeys: [],
      officialSupport: 'unsupported',
      sourceMode: 'research_only',
      currentIssueModule: null,
      officialResponseSchema: null,
      proofVersion: null,
      signatureAlgorithm: null,
      archiveVerifier: null,
      canonicalReaderSource: null,
      baseNarrativeEligibility: 'not_eligible',
      limitations: [
        '건강 Reader는 연구용 전통 명리 해석 모듈이며 공식 발급·서명 아카이브 연결이 없다.',
        '체질·균형·시기 3개 챕터의 연구 구현은 의학적 판정이나 진단 근거가 아니다.',
        '질병·치료·수명·사망·의학적 예후를 생성하지 않는다.',
      ],
    },
  ]);

export interface SajuNarrativeEngineChapterAuthorityEntryV1 {
  readonly chapterId: string;
  readonly specialtyId: SajuNarrativeSpecialtyIdV1;
  readonly researchSupport: 'implemented' | 'partial' | 'unsupported';
  readonly officialSupport: 'unknown' | 'unsupported';
  readonly saleEligible: false;
}

export const SAJU_NARRATIVE_ENGINE_CHAPTER_AUTHORITY_MATRIX_V1:
  readonly SajuNarrativeEngineChapterAuthorityEntryV1[] = Object.freeze(
    SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1.map((chapter) => Object.freeze({
      chapterId: chapter.chapterId,
      specialtyId: chapter.specialtyId,
      researchSupport: chapter.sourceSupport,
      officialSupport: chapter.sourceSupport === 'unsupported' ? 'unsupported' as const : 'unknown' as const,
      saleEligible: false as const,
    })),
  );

export const SAJU_NARRATIVE_COMPATIBILITY_AUTHORITY_V1 = Object.freeze({
  productId: 'saju-relationship-compatibility-extension-v1',
  officialSupport: 'withheld' as const,
  proofVersion: 'myeongha-t10-production-pair-issue-v1',
  signatureAlgorithm: 'Ed25519' as const,
  sourceState: 'source_owned_candidate_unissued' as const,
  officialIssueAuthorized: false,
  mayPublish: false,
  maySell: false,
  reason: '서명은 후보 원본의 무결성만 확인하며 두 사람의 공식 판정 발급·판매 권한을 부여하지 않는다.',
});

export function getSajuNarrativeEngineSupportEntryV1(
  specialtyId: SajuNarrativeSpecialtyIdV1,
): SajuNarrativeEngineSupportEntryV1 {
  const entry = SAJU_NARRATIVE_ENGINE_SUPPORT_MATRIX_V1.find(
    (candidate) => candidate.specialtyId === specialtyId,
  );
  if (entry === undefined) throw new Error('Unknown MyeongHa official engine support specialty.');
  return entry;
}

export function getSajuNarrativeEngineChapterAuthorityCountsV1() {
  return Object.freeze(SAJU_NARRATIVE_ENGINE_CHAPTER_AUTHORITY_MATRIX_V1.reduce(
    (counts, chapter) => {
      counts[chapter.researchSupport] += 1;
      if (chapter.officialSupport === 'unknown') counts.officialUnknown += 1;
      else counts.officialUnsupported += 1;
      return counts;
    },
    { implemented: 0, partial: 0, unsupported: 0, officialUnknown: 0, officialUnsupported: 0 },
  ));
}

export function isSajuNarrativeSpecialtyOfficiallySupportedV1(
  specialtyId: SajuNarrativeSpecialtyIdV1,
): boolean {
  return getSajuNarrativeEngineSupportEntryV1(specialtyId).officialSupport === 'supported';
}
