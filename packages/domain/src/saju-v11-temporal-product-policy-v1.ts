import { SAJU_NARRATIVE_TEMPORAL_PRODUCTS_V1 } from './saju-narrative-product-policy-v1.js';
import { SAJU_V11_RETENTION_POLICY_REVISION_V1 } from './saju-v11-retention-policy-v1.js';

export type SajuV11TemporalProductPolicyV1 = Readonly<{
  productId: 'saju-v11-temporal-annual-v1' | 'saju-v11-temporal-monthly-v1';
  component: 'year' | 'month';
  period: 'annual' | 'monthly';
  priceKrw: 5900 | 1900;
  legacyProductId: 'saju-temporal-annual-legacy-v1' | 'saju-temporal-monthly-legacy-v1';
  legacyOfferId: 'year' | 'month';
  legacyPriceKrw: number | null;
  retentionPolicyRevision: typeof SAJU_V11_RETENTION_POLICY_REVISION_V1;
  preservesExistingPeriodCalculation: true;
  appliesToLegacyPurchases: false;
  saleState: 'held';
  purchaseEnabled: false;
}>;

function legacyTemporalProduct(offerId: 'year' | 'month') {
  const product = SAJU_NARRATIVE_TEMPORAL_PRODUCTS_V1.find((candidate) => candidate.existingOfferId === offerId);
  if (!product) throw new Error('SAJU_V11_LEGACY_TEMPORAL_PRODUCT_MISSING');
  return product;
}

export const SAJU_V11_TEMPORAL_PRODUCT_POLICIES_V1: readonly SajuV11TemporalProductPolicyV1[] = Object.freeze([
  Object.freeze({
    productId: 'saju-v11-temporal-annual-v1',
    component: 'year',
    period: 'annual',
    priceKrw: 5900,
    legacyProductId: legacyTemporalProduct('year').productId,
    legacyOfferId: 'year',
    legacyPriceKrw: legacyTemporalProduct('year').existingPriceKrw,
    retentionPolicyRevision: SAJU_V11_RETENTION_POLICY_REVISION_V1,
    preservesExistingPeriodCalculation: true,
    appliesToLegacyPurchases: false,
    saleState: 'held',
    purchaseEnabled: false,
  }),
  Object.freeze({
    productId: 'saju-v11-temporal-monthly-v1',
    component: 'month',
    period: 'monthly',
    priceKrw: 1900,
    legacyProductId: legacyTemporalProduct('month').productId,
    legacyOfferId: 'month',
    legacyPriceKrw: legacyTemporalProduct('month').existingPriceKrw,
    retentionPolicyRevision: SAJU_V11_RETENTION_POLICY_REVISION_V1,
    preservesExistingPeriodCalculation: true,
    appliesToLegacyPurchases: false,
    saleState: 'held',
    purchaseEnabled: false,
  }),
]);

export function getSajuV11TemporalProductPolicyV1(productId: string): SajuV11TemporalProductPolicyV1 | undefined {
  return SAJU_V11_TEMPORAL_PRODUCT_POLICIES_V1.find((product) => product.productId === productId);
}

export function getSajuV11TemporalProductPolicyByComponentV1(
  component: 'year' | 'month',
): SajuV11TemporalProductPolicyV1 {
  const product = SAJU_V11_TEMPORAL_PRODUCT_POLICIES_V1.find((candidate) => candidate.component === component);
  if (!product) throw new Error('SAJU_V11_TEMPORAL_PRODUCT_POLICY_MISSING');
  return product;
}
