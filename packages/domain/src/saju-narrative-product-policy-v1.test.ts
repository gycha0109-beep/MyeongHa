import { describe, expect, it } from 'vitest';
import {
  APPROVED_SAJU_CATALOG_V1,
  getApprovedSajuOfferV1,
} from '../../contracts/src/approved-saju-catalog.js';
import {
  SAJU_NARRATIVE_BASE_SECTIONS_V1,
  SAJU_NARRATIVE_COMPATIBILITY_EXTENSION_V1,
  SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1,
  SAJU_NARRATIVE_ENGINE_SNAPSHOT_V1,
  SAJU_NARRATIVE_LEGACY_APPROVED_OFFER_COUNT_V1,
  SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1,
  SAJU_NARRATIVE_TEMPORAL_PRODUCTS_V1,
  getSajuNarrativeChapterSupportCountsV1,
  getSajuNarrativeCharacterPolicyV1,
  getSajuNarrativeEditionRefV1,
  getSajuNarrativeNarratorPolicyRefV1,
  getSajuNarrativeSpecialtyProductV1,
  isLegacyOfferRetainedForHistoricalAccessV1,
  isLegacyOverallSajuOfferHiddenFromNarrativeCatalogV1,
  isSajuNarrativeEngineChapterSellableV1,
} from './saju-narrative-product-policy-v1.js';

describe('specialist narrative product policy v1', () => {
  it('maps all nine approved specialists to the existing character identities', () => {
    expect(SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1.map(({ specialtyId, characterId }) => [
      specialtyId, characterId,
    ])).toEqual([
      ['wealth', 'baekheon'], ['business', 'taegyeom'], ['career', 'yeoul'],
      ['academic', 'mira'], ['romance', 'seyeon'], ['marriage', 'rahyeon'],
      ['interpersonal', 'doyun'], ['family', 'seorin'], ['health', 'yunho'],
    ]);
    expect(getSajuNarrativeCharacterPolicyV1('wealth').characterId).toBe('baekheon');
    expect(getSajuNarrativeCharacterPolicyV1('wealth').speech).toBeDefined();
    expect(getSajuNarrativeCharacterPolicyV1('wealth').persona).toBeDefined();
    expect(getSajuNarrativeEditionRefV1('career', { kind: 'base' }))
      .toBe('saju-specialty-career-base-v1');
    expect(getSajuNarrativeEditionRefV1('career', {
      kind: 'chapter', chapterId: 'career.employment',
    })).toBe('saju-specialty-career-base-v1:chapter:career.employment');
    expect(getSajuNarrativeNarratorPolicyRefV1('career')).toContain('yeoul');
  });

  it('requires the seven complete base-report sections for every specialty', () => {
    expect(SAJU_NARRATIVE_BASE_SECTIONS_V1.map(({ sectionId }) => sectionId)).toEqual([
      'domain-judgment', 'natal-structure', 'strengths-constraints',
      'interactions', 'dayun-changes', 'period-flows', 'practical-guidance',
    ]);
    expect(SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1.every(
      (product) => product.baseSections.length === 7
        && product.baseSections.every((section) => section.required),
    )).toBe(true);
  });

  it('keeps legacy 39 chapter outlines separate from the 35 engine candidates', () => {
    const legacyRefs = SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1.flatMap(
      (product) => product.legacyOutlineRefs,
    );
    expect(legacyRefs.length).toBe(24);
    expect(new Set(legacyRefs.map((chapter) => chapter.chapterId)).size).toBe(24);
    expect(SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1).toHaveLength(35);
    const allLegacyRefs = [
      ...legacyRefs,
      ...SAJU_NARRATIVE_TEMPORAL_PRODUCTS_V1.flatMap((product) => product.legacyOutlineRefs),
      ...SAJU_NARRATIVE_COMPATIBILITY_EXTENSION_V1.legacyOutlineRefs,
    ];
    expect(allLegacyRefs).toHaveLength(39);
    expect(new Set(allLegacyRefs.map((chapter) => chapter.chapterId)).size).toBe(39);
    expect(allLegacyRefs.some((legacy) =>
      SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1.some(
        (engine) => engine.chapterId === legacy.chapterId,
      ),
    )).toBe(false);
  });

  it('preserves observed 35-chapter support states without upgrading partial or unsupported items', () => {
    expect(getSajuNarrativeChapterSupportCountsV1()).toEqual({
      supported: 19, partial: 15, unsupported: 1, unknown: 0, withheld: 0,
    });
    expect(SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1.find(
      (candidate) => candidate.chapterId === 'romance.reunion',
    )?.support).toBe('unsupported');
    expect(SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1.every(
      (candidate) => candidate.candidateOnly
        && !candidate.saleEligible
        && !candidate.productReleaseAuthorized,
    )).toBe(true);
    expect(SAJU_NARRATIVE_ENGINE_SNAPSHOT_V1).toMatchObject({
      authority: 'research_only', productReleaseAuthorized: false, maySell: false,
    });
    expect(isSajuNarrativeEngineChapterSellableV1('wealth.acquire')).toBe(false);
    expect(isSajuNarrativeEngineChapterSellableV1('romance.reunion')).toBe(false);
  });

  it('keeps compatibility under romance and preserves annual/monthly offers and prices', () => {
    expect(SAJU_NARRATIVE_COMPATIBILITY_EXTENSION_V1.parentSpecialtyId).toBe('romance');
    expect(SAJU_NARRATIVE_COMPATIBILITY_EXTENSION_V1.existingOfferIds).toEqual([
      'first-counterpart', 'additional-counterpart',
    ]);
    expect(SAJU_NARRATIVE_TEMPORAL_PRODUCTS_V1.map((item) => [
      item.period, item.existingOfferId, item.existingPriceKrw,
    ])).toEqual([
      ['annual', 'year', getApprovedSajuOfferV1('year')?.priceKrw],
      ['monthly', 'month', getApprovedSajuOfferV1('month')?.priceKrw],
    ]);
    expect(SAJU_NARRATIVE_TEMPORAL_PRODUCTS_V1.every(
      (item) => item.saleState === 'held' && !item.purchaseEnabled,
    )).toBe(true);
  });

  it('hides legacy overall-Saju offers from the new catalog without deleting historical offers', () => {
    expect(SAJU_NARRATIVE_LEGACY_APPROVED_OFFER_COUNT_V1).toBe(14);
    expect(SAJU_NARRATIVE_LEGACY_APPROVED_OFFER_COUNT_V1).toBe(APPROVED_SAJU_CATALOG_V1.length);
    for (const id of ['basic', 'basic-year', 'basic-month', 'basic-year-month']) {
      expect(isLegacyOverallSajuOfferHiddenFromNarrativeCatalogV1(id)).toBe(true);
      expect(isLegacyOfferRetainedForHistoricalAccessV1(id)).toBe(true);
      expect(getApprovedSajuOfferV1(id)).toBeDefined();
    }
  });

  it('does not invent offer IDs or prices for the five new specialist products', () => {
    for (const specialtyId of ['academic', 'marriage', 'interpersonal', 'family', 'health'] as const) {
      const product = getSajuNarrativeSpecialtyProductV1(specialtyId);
      expect(product.existingOfferId).toBeNull();
      expect(product.existingPriceKrw).toBeNull();
      expect(product.saleState).toBe('held');
      expect(product.purchaseEnabled).toBe(false);
    }
  });
});
