import {
  APPROVED_SAJU_CATALOG_V1,
  getApprovedSajuOfferV1,
  type ApprovedSajuOfferIdV1,
  type SajuReadingComponentV1,
} from '../../contracts/src/approved-saju-catalog.js';
import {
  CHARACTER_RUNTIME_AUTHORING_V1,
  type CharacterRuntimeAuthoringV1Definition,
  type CharacterRuntimeAuthoringV1CharacterId,
} from '../../character-content/src/runtime-authoring-v1.js';
import {
  getSajuProductChapterBlueprintV1,
  type SajuProductChapterBlueprintV1,
} from './saju-product-chapter-blueprints-v1.js';

export const SAJU_NARRATIVE_PRODUCT_POLICY_VERSION_V1 =
  'myeongha-specialist-narrative-product-policy-v1' as const;
export const SAJU_NARRATIVE_ENGINE_SNAPSHOT_V1 = Object.freeze({
  repository: 'Saju-Expert-V1',
  commit: '659c2d0517a12bea53c6c2edbd7d5c09662c1c26',
  authority: 'research_only',
  productReleaseAuthorized: false,
  maySell: false,
} as const);

export type SajuNarrativeSpecialtyIdV1 =
  | 'wealth' | 'business' | 'career' | 'academic' | 'romance'
  | 'marriage' | 'interpersonal' | 'family' | 'health';

/** Independent Saju Expert domain IDs; deliberately distinct from product specialty IDs. */
export type SajuNarrativeEngineDomainIdV1 =
  | 'wealth' | 'business' | 'career' | 'academic' | 'romance'
  | 'marriage' | 'interpersonal' | 'family' | 'health';

export type SajuNarrativeChapterSupportV1 =
  | 'supported' | 'partial' | 'unsupported' | 'unknown' | 'withheld';

export interface SajuNarrativeBaseSectionV1 {
  readonly sectionId: string;
  readonly title: string;
  readonly purpose: string;
  readonly required: true;
}

export const SAJU_NARRATIVE_BASE_SECTIONS_V1:
  readonly SajuNarrativeBaseSectionV1[] = Object.freeze([
    { sectionId: 'domain-judgment', title: '분야별 기본 판정', purpose: '원국을 바탕으로 확인된 해당 분야의 기본 판정과 범위를 설명합니다.', required: true },
    { sectionId: 'natal-structure', title: '타고난 성향과 구조', purpose: '원국에서 확인된 성향과 구조를 근거에 연결해 설명합니다.', required: true },
    { sectionId: 'strengths-constraints', title: '강점과 취약점', purpose: '강점, 제약, 취약 조건을 한쪽으로 치우치지 않게 설명합니다.', required: true },
    { sectionId: 'interactions', title: '관련 요소의 상호작용', purpose: '관련 요소의 생극·보완·긴장 관계와 조건을 설명합니다.', required: true },
    { sectionId: 'dayun-changes', title: '대운에 따른 변화', purpose: '엔진이 제공한 대운 근거와 원국의 관계를 설명합니다.', required: true },
    { sectionId: 'period-flows', title: '시기별 운세와 주요 흐름', purpose: '확인된 시기 정보와 유보를 구분해 주요 흐름을 설명합니다.', required: true },
    { sectionId: 'practical-guidance', title: '현실적인 대응과 행동 방향', purpose: '근거가 뒷받침하는 범위에서 현실적인 대응 방향을 정리합니다.', required: true },
  ]);
export interface SajuNarrativeSpecialtyProductV1 {
  readonly productId: `saju-specialty-${SajuNarrativeSpecialtyIdV1}-base-v1`;
  readonly specialtyId: SajuNarrativeSpecialtyIdV1;
  readonly characterId: CharacterRuntimeAuthoringV1CharacterId;
  readonly engineDomainId: SajuNarrativeEngineDomainIdV1;
  readonly engineSajuDomainId: string | null;
  readonly engineCapabilityKeys: readonly string[];
  readonly existingComponent: SajuReadingComponentV1 | null;
  readonly existingOfferId: ApprovedSajuOfferIdV1 | null;
  readonly existingPriceKrw: number | null;
  readonly baseSections: typeof SAJU_NARRATIVE_BASE_SECTIONS_V1;
  readonly legacyOutlineRefs: readonly SajuProductChapterBlueprintV1[];
  readonly saleState: 'held';
  readonly purchaseEnabled: false;
}

const SPECIALTY_DEFINITIONS_V1 = [
  { specialtyId: 'wealth', engineDomainId: 'wealth', engineSajuDomainId: 'wealth', engineCapabilityKeys: ['wealth:natal'], characterId: 'baekheon', existingComponent: 'wealth', existingOfferId: 'wealth' },
  { specialtyId: 'business', engineDomainId: 'business', engineSajuDomainId: 'business', engineCapabilityKeys: ['business:natal'], characterId: 'taegyeom', existingComponent: 'business', existingOfferId: 'business' },
  { specialtyId: 'career', engineDomainId: 'career', engineSajuDomainId: 'career', engineCapabilityKeys: ['career:natal'], characterId: 'yeoul', existingComponent: 'career', existingOfferId: 'career' },
  { specialtyId: 'academic', engineDomainId: 'academic', engineSajuDomainId: null, engineCapabilityKeys: [], characterId: 'mira', existingComponent: null, existingOfferId: null },
  { specialtyId: 'romance', engineDomainId: 'romance', engineSajuDomainId: 'relationship', engineCapabilityKeys: ['relationship:natal:general'], characterId: 'seyeon', existingComponent: 'relationship', existingOfferId: 'relationship' },
  { specialtyId: 'marriage', engineDomainId: 'marriage', engineSajuDomainId: 'relationship', engineCapabilityKeys: ['relationship:natal:spouse'], characterId: 'rahyeon', existingComponent: null, existingOfferId: null },
  { specialtyId: 'interpersonal', engineDomainId: 'interpersonal', engineSajuDomainId: 'relationship', engineCapabilityKeys: [], characterId: 'doyun', existingComponent: null, existingOfferId: null },
  { specialtyId: 'family', engineDomainId: 'family', engineSajuDomainId: 'family', engineCapabilityKeys: ['family:natal:parents', 'family:natal:children'], characterId: 'seorin', existingComponent: null, existingOfferId: null },
  { specialtyId: 'health', engineDomainId: 'health', engineSajuDomainId: null, engineCapabilityKeys: [], characterId: 'yunho', existingComponent: null, existingOfferId: null },
] as const satisfies readonly {
  specialtyId: SajuNarrativeSpecialtyIdV1;
  engineDomainId: SajuNarrativeEngineDomainIdV1;
  engineSajuDomainId: string | null;
  engineCapabilityKeys: readonly string[];
  characterId: CharacterRuntimeAuthoringV1CharacterId;
  existingComponent: SajuReadingComponentV1 | null;
  existingOfferId: ApprovedSajuOfferIdV1 | null;
}[];

export const SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1:
  readonly SajuNarrativeSpecialtyProductV1[] = Object.freeze(
    SPECIALTY_DEFINITIONS_V1.map((definition) => {
      const offer = definition.existingOfferId === null
        ? undefined : getApprovedSajuOfferV1(definition.existingOfferId);
      const legacyOutlineRefs = definition.existingComponent === null
        ? Object.freeze([]) : getSajuProductChapterBlueprintV1(definition.existingComponent);
      return Object.freeze({
        productId: `saju-specialty-${definition.specialtyId}-base-v1` as const,
        ...definition,
        engineCapabilityKeys: Object.freeze([...definition.engineCapabilityKeys]),
        existingPriceKrw: offer?.priceKrw ?? null,
        baseSections: SAJU_NARRATIVE_BASE_SECTIONS_V1,
        legacyOutlineRefs,
        saleState: 'held' as const,
        purchaseEnabled: false as const,
      });
    }),
  );

export function getSajuNarrativeSpecialtyProductV1(
  specialtyId: SajuNarrativeSpecialtyIdV1,
): SajuNarrativeSpecialtyProductV1 {
  const product = SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1.find(
    (candidate) => candidate.specialtyId === specialtyId,
  );
  if (product === undefined) throw new Error('Unknown MyeongHa narrative specialty.');
  return product;
}

export function getSajuNarrativeCharacterPolicyV1(
  specialtyId: SajuNarrativeSpecialtyIdV1,
): CharacterRuntimeAuthoringV1Definition {
  const characterId = getSajuNarrativeSpecialtyProductV1(specialtyId).characterId;
  const character = CHARACTER_RUNTIME_AUTHORING_V1.find(
    (candidate) => candidate.characterId === characterId,
  );
  if (character === undefined) throw new Error('Narrative character authoring profile is unavailable.');
  return character;
}

export const SAJU_NARRATIVE_TEMPORAL_PRODUCTS_V1 = Object.freeze([
  {
    productId: 'saju-temporal-annual-legacy-v1',
    period: 'annual',
    existingOfferId: 'year',
    existingPriceKrw: getApprovedSajuOfferV1('year')?.priceKrw ?? null,
    legacyOutlineRefs: getSajuProductChapterBlueprintV1('year'),
    saleState: 'held',
    purchaseEnabled: false,
  },
  {
    productId: 'saju-temporal-monthly-legacy-v1',
    period: 'monthly',
    existingOfferId: 'month',
    existingPriceKrw: getApprovedSajuOfferV1('month')?.priceKrw ?? null,
    legacyOutlineRefs: getSajuProductChapterBlueprintV1('month'),
    saleState: 'held',
    purchaseEnabled: false,
  },
] as const);

export const SAJU_NARRATIVE_COMPATIBILITY_EXTENSION_V1 = Object.freeze({
  productId: 'saju-relationship-compatibility-extension-v1',
  parentSpecialtyId: 'romance',
  existingComponent: 'compatibility',
  legacyOutlineRefs: getSajuProductChapterBlueprintV1('compatibility'),
  existingOfferIds: ['first-counterpart', 'additional-counterpart'] as const,
  legacyCombinedOfferId: 'relationship-plus-first',
  saleState: 'held',
  purchaseEnabled: false,
  requiresTwoPersonSignedSource: true,
} as const);

export const SAJU_NARRATIVE_LEGACY_OVERALL_OFFER_IDS_V1 = Object.freeze([
  'basic', 'basic-year', 'basic-month', 'basic-year-month',
] as const);

export const SAJU_NARRATIVE_LEGACY_PACKAGE_OFFER_IDS_V1 = Object.freeze([
  'career-economy', 'relationship-plus-first',
  'basic', 'basic-year', 'basic-month', 'basic-year-month',
] as const);

export const SAJU_NARRATIVE_LEGACY_APPROVED_OFFER_COUNT_V1 =
  APPROVED_SAJU_CATALOG_V1.length;

export function isLegacyOverallSajuOfferHiddenFromNarrativeCatalogV1(
  offerId: string,
): boolean {
  return (SAJU_NARRATIVE_LEGACY_OVERALL_OFFER_IDS_V1 as readonly string[]).includes(offerId);
}

export function isLegacyOfferRetainedForHistoricalAccessV1(
  offerId: string,
): boolean {
  return getApprovedSajuOfferV1(offerId) !== undefined;
}

export interface SajuNarrativeEngineChapterCandidateV1 {
  readonly chapterId: string;
  readonly specialtyId: SajuNarrativeSpecialtyIdV1;
  readonly title: string;
  readonly support: SajuNarrativeChapterSupportV1;
  readonly sourceSupport: 'implemented' | 'partial' | 'unsupported';
  readonly candidateOnly: true;
  readonly saleEligible: false;
  readonly productReleaseAuthorized: false;
}

const chapter = (
  chapterId: string,
  specialtyId: SajuNarrativeSpecialtyIdV1,
  title: string,
  sourceSupport: SajuNarrativeEngineChapterCandidateV1['sourceSupport'],
): SajuNarrativeEngineChapterCandidateV1 => Object.freeze({
  chapterId,
  specialtyId,
  title,
  sourceSupport,
  support: sourceSupport === 'implemented' ? 'supported' : sourceSupport,
  candidateOnly: true,
  saleEligible: false,
  productReleaseAuthorized: false,
});

export const SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1:
  readonly SajuNarrativeEngineChapterCandidateV1[] = Object.freeze([
    chapter('wealth.acquire', 'wealth', '재물 획득', 'implemented'),
    chapter('wealth.accumulate', 'wealth', '축재', 'implemented'),
    chapter('wealth.manage', 'wealth', '재산 관리', 'implemented'),
    chapter('wealth.invest', 'wealth', '투자 성향', 'partial'),
    chapter('career.aptitude', 'career', '직업 적성', 'partial'),
    chapter('career.employment', 'career', '취업', 'implemented'),
    chapter('career.change', 'career', '이직', 'partial'),
    chapter('career.promotion', 'career', '승진', 'partial'),
    chapter('career.honor', 'career', '명예 및 사회적 지위', 'implemented'),
    chapter('business.aptitude', 'business', '사업 적성', 'partial'),
    chapter('business.start', 'business', '창업', 'implemented'),
    chapter('business.manage', 'business', '경영', 'implemented'),
    chapter('business.partner', 'business', '동업', 'partial'),
    chapter('business.expand', 'business', '사업 확장', 'partial'),
    chapter('romance.new', 'romance', '새로운 인연', 'partial'),
    chapter('romance.develop', 'romance', '관계 발전', 'partial'),
    chapter('romance.reunion', 'romance', '재회', 'unsupported'),
    chapter('interpersonal.benefactor', 'interpersonal', '귀인', 'partial'),
    chapter('interpersonal.support', 'interpersonal', '인복', 'partial'),
    chapter('interpersonal.cooperate', 'interpersonal', '협력', 'implemented'),
    chapter('interpersonal.compete', 'interpersonal', '경쟁', 'implemented'),
    chapter('marriage.spouse', 'marriage', '배우자 구조', 'implemented'),
    chapter('marriage.timing', 'marriage', '결혼운', 'partial'),
    chapter('marriage.conjugal', 'marriage', '부부관계', 'partial'),
    chapter('family.parents', 'family', '부모', 'implemented'),
    chapter('family.siblings', 'family', '형제자매', 'implemented'),
    chapter('family.children', 'family', '자녀', 'implemented'),
    chapter('family.relations', 'family', '가족관계', 'implemented'),
    chapter('health.historical', 'health', '전통적 체질 개념', 'implemented'),
    chapter('health.balance', 'health', '명리학적 균형 구조', 'implemented'),
    chapter('health.time', 'health', '시기별 변화', 'implemented'),
    chapter('academic.learning', 'academic', '학습 성향', 'implemented'),
    chapter('academic.exam', 'academic', '시험', 'implemented'),
    chapter('academic.admission', 'academic', '진학', 'partial'),
    chapter('academic.major', 'academic', '전공 적성 탐색', 'partial'),
  ]);

export function getSajuNarrativeEngineChapterCandidateV1(
  chapterId: string,
): SajuNarrativeEngineChapterCandidateV1 | undefined {
  return SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1.find(
    (candidate) => candidate.chapterId === chapterId,
  );
}

export function getSajuNarrativeChapterSupportCountsV1() {
  return Object.freeze(SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1.reduce(
    (counts, candidate) => {
      counts[candidate.support] += 1;
      return counts;
    },
    { supported: 0, partial: 0, unsupported: 0, unknown: 0, withheld: 0 },
  ));
}

export function isSajuNarrativeEngineChapterSellableV1(chapterId: string): boolean {
  const candidate = getSajuNarrativeEngineChapterCandidateV1(chapterId);
  return candidate?.support === 'supported'
    && candidate.saleEligible
    && candidate.productReleaseAuthorized
    && SAJU_NARRATIVE_ENGINE_SNAPSHOT_V1.maySell
    && SAJU_NARRATIVE_ENGINE_SNAPSHOT_V1.productReleaseAuthorized;
}

export type SajuNarrativeEditionTargetV1 =
  | Readonly<{ kind: 'base' }>
  | Readonly<{ kind: 'chapter'; chapterId: string }>;

export function getSajuNarrativeEditionRefV1(
  specialtyId: SajuNarrativeSpecialtyIdV1,
  target: SajuNarrativeEditionTargetV1,
): string {
  const product = getSajuNarrativeSpecialtyProductV1(specialtyId);
  if (target.kind === 'base') return product.productId;
  const chapterId = target.chapterId.trim();
  if (chapterId.length === 0) throw new Error('Narrative chapter edition requires a chapter ID.');
  return `${product.productId}:chapter:${chapterId}`;
}

export function getSajuNarrativeNarratorPolicyRefV1(
  specialtyId: SajuNarrativeSpecialtyIdV1,
): string {
  const character = getSajuNarrativeCharacterPolicyV1(specialtyId);
  return `character-runtime-authoring-v1:${character.characterId}:${SAJU_NARRATIVE_PRODUCT_POLICY_VERSION_V1}`;
}
