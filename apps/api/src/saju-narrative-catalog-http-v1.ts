import {SAJU_EDITORIAL_PRODUCTS_V2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {SAJU_EXPERT_V11_COMMIT,SAJU_EXPERT_V11_PRODUCTS} from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import {
  SAJU_NARRATIVE_BASE_SECTIONS_V1,
  SAJU_NARRATIVE_COMPATIBILITY_EXTENSION_V1,
  SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1,
  SAJU_NARRATIVE_ENGINE_SNAPSHOT_V1,
  SAJU_NARRATIVE_LEGACY_APPROVED_OFFER_COUNT_V1,
  SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1,
  SAJU_NARRATIVE_TEMPORAL_PRODUCTS_V1,
  getSajuNarrativeChapterSupportCountsV1,
  getSajuNarrativeEngineSupportEntryV1,
  SAJU_NARRATIVE_COMPATIBILITY_AUTHORITY_V1,
} from '../../../packages/domain/src/index.js';

export function buildSajuNarrativeCatalogResponseV1(zeroCheckoutProducts:readonly string[] = []) {
  const supported = new Set(SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.route==='specialist'||p.route==='seasonal').map(p=>p.id));
  const zero = [...new Set(zeroCheckoutProducts.filter(id=>supported.has(id)))];
  return Object.freeze({
    policyVersion: 'myeongha-specialist-narrative-product-policy-v1',
    release: Object.freeze({
      salesEnabled: false,
      officialIssuanceEnabled: false,
      state: 'held',
    }),
    ...(zero.length ? {temporaryCheckout:Object.freeze({chargeKrw:0,productIds:Object.freeze(zero)})}:{}),
    specialties: Object.freeze(SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1.map((product) => ({
      productId: product.productId,
      specialtyId: product.specialtyId,
      characterId: product.characterId,
      officialEngineSupport: getSajuNarrativeEngineSupportEntryV1(product.specialtyId),
      existingComponent: product.existingComponent,
      existingOfferId: product.existingOfferId,
      existingPriceKrw: product.existingPriceKrw,
      baseSections: product.baseSections,
      legacyOutlineRefs: product.legacyOutlineRefs.map((chapter) => ({
        chapterId: chapter.chapterId,
        title: chapter.fixedTitle,
        purpose: chapter.purpose,
        special: chapter.special,
      })),
      saleState: product.saleState,
      purchaseEnabled: product.purchaseEnabled,
    }))),
    temporalProducts: SAJU_NARRATIVE_TEMPORAL_PRODUCTS_V1,
    relationshipExtensions: Object.freeze([{
      ...SAJU_NARRATIVE_COMPATIBILITY_EXTENSION_V1,
      legacyOutlineRefs: Object.freeze(
        SAJU_NARRATIVE_COMPATIBILITY_EXTENSION_V1.legacyOutlineRefs.map((chapter) => ({
          chapterId: chapter.chapterId,
          title: chapter.fixedTitle,
          purpose: chapter.purpose,
          special: chapter.special,
        })),
      ),
    }]),
    engineChapterCandidates: SAJU_EXPERT_V11_PRODUCTS.map(product => ({
      ...SAJU_NARRATIVE_ENGINE_CHAPTER_CANDIDATES_V1.find(c=>c.chapterId===product.id),
      chapterId:product.id,specialtyId:product.domain,title:product.title,
      sourceSupport:'implemented' as const,support:'supported' as const,
      meaningSupport:product.approval,meaningLimit:product.limit,
      officialSupport:'unknown' as const,officialTechnicalSupport:'unapproved' as const,
      saleEligible:false as const,productReleaseAuthorized:false as const,
    })),
    engineV11: {commit:SAJU_EXPERT_V11_COMMIT,deliveryVersion:'myeongha-expert-v11-service-delivery-v2',meaningSupported:34,bounded:8,officialIssueAuthorized:false,maySell:false},
    researchEngineSupportCounts:getSajuNarrativeChapterSupportCountsV1(),
    compatibilityOfficialAuthority: SAJU_NARRATIVE_COMPATIBILITY_AUTHORITY_V1,
    engineSupportCounts: {supported:34,partial:0,unsupported:0,unknown:0,withheld:0},
    engineAuthority: SAJU_NARRATIVE_ENGINE_SNAPSHOT_V1,
    legacyApprovedOfferCount: SAJU_NARRATIVE_LEGACY_APPROVED_OFFER_COUNT_V1,
    legacyOverallSajuOffers: Object.freeze({
      hiddenFromNewCatalog: true,
      historicalAccessPreserved: true,
      count: 4,
    }),
  });
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'private, no-store, max-age=0',
    },
  });
}

export function handleSajuNarrativeCatalogHttpV1(request: Request, zeroCheckoutProducts:readonly string[] = []): Response {
  if (request.method !== 'GET') return jsonResponse(405, { error: 'METHOD_NOT_ALLOWED' });
  const url = new URL(request.url);
  if (url.pathname !== '/api/saju/narrative/catalog') {
    return jsonResponse(404, { error: 'NOT_FOUND' });
  }
  return jsonResponse(200, buildSajuNarrativeCatalogResponseV1(zeroCheckoutProducts));
}
