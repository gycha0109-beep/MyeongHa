import { describe, expect, it } from 'vitest';
import { buildSajuNarrativeCatalogResponseV1, handleSajuNarrativeCatalogHttpV1 } from './saju-narrative-catalog-http-v1.js';

describe('specialist narrative catalog HTTP contract', () => {
  it('publishes nine specialist products, seven base sections, and 34 product chapters excluding the retained research-only reunion', () => {
    const catalog = buildSajuNarrativeCatalogResponseV1();
    expect(catalog.specialties).toHaveLength(9);
    expect(catalog.specialties.every((product) => product.baseSections.length === 7)).toBe(true);
    expect(catalog.engineChapterCandidates).toHaveLength(34);
    expect(catalog.engineSupportCounts).toEqual({
      supported: 34, partial: 0, unsupported: 0, unknown: 0, withheld: 0,
    });
    expect(catalog.specialties.some((product) => product.productId.includes('overall'))).toBe(false);
  });

  it('exposes official support separately from research support without releasing any chapter', () => {
    const catalog = buildSajuNarrativeCatalogResponseV1();
    expect(catalog.specialties.filter(p => p.officialEngineSupport.officialSupport === 'supported')).toHaveLength(4);
    expect(catalog.specialties.filter(p => p.officialEngineSupport.officialSupport === 'partial')).toHaveLength(1);
    expect(catalog.engineChapterCandidates.filter(c => c.officialSupport === 'unknown')).toHaveLength(34);
    expect(catalog.engineChapterCandidates.some(c => String(c.chapterId) === 'romance.reunion')).toBe(false);
    expect(catalog.engineChapterCandidates.filter(c=>c.meaningSupport==='bounded')).toHaveLength(8);
    expect(catalog.researchEngineSupportCounts).toEqual({supported:19,partial:15,unsupported:1,unknown:0,withheld:0});
    expect(catalog.engineChapterCandidates.every(c => !c.saleEligible)).toBe(true);
    expect(catalog.compatibilityOfficialAuthority.officialIssueAuthorized).toBe(false);
  });

  it('keeps all new sales held and preserves historical annual/monthly prices', () => {
    const catalog = buildSajuNarrativeCatalogResponseV1();
    expect(catalog.release).toEqual({
      salesEnabled: false, officialIssuanceEnabled: false, state: 'held',
    });
    expect(catalog.specialties.every((product) => !product.purchaseEnabled)).toBe(true);
    expect(catalog.temporalProducts.map((product) => product.existingOfferId)).toEqual(['year', 'month']);
    expect(catalog.temporalProducts.every((product) => product.existingPriceKrw !== null)).toBe(true);
    expect(catalog.legacyOverallSajuOffers).toMatchObject({
      hiddenFromNewCatalog: true,
      historicalAccessPreserved: true,
      count: 4,
    });
  });

  it('places compatibility under the romance extension and does not sell reunion', () => {
    const catalog = buildSajuNarrativeCatalogResponseV1();
    expect(catalog.relationshipExtensions).toHaveLength(1);
    expect(catalog.relationshipExtensions[0]?.parentSpecialtyId).toBe('romance');
    expect(catalog.engineChapterCandidates.some(chapter=>String(chapter.chapterId)==='romance.reunion')).toBe(false);
  });

  it('serves a no-store GET endpoint and rejects other methods', () => {
    const response = handleSajuNarrativeCatalogHttpV1(
      new Request('https://myeongha.example/api/saju/narrative/catalog'),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(handleSajuNarrativeCatalogHttpV1(
      new Request('https://myeongha.example/api/saju/narrative/catalog', { method: 'POST' }),
    ).status).toBe(405);
  });
});
