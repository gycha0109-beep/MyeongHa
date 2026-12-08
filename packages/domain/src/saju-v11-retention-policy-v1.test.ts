import { describe, expect, it } from 'vitest';
import {
  admitSajuV11RetentionV1,
  calculateSajuV11RetentionDeadlinesV1,
  SAJU_V11_RETENTION_POLICY_REVISION_V1,
} from './saju-v11-retention-policy-v1.js';
import { SAJU_NARRATIVE_TEMPORAL_PRODUCTS_V1 } from './saju-narrative-product-policy-v1.js';
import { SAJU_V11_TEMPORAL_PRODUCT_POLICIES_V1 } from './saju-v11-temporal-product-policy-v1.js';

describe('Saju V1.1 retention policy', () => {
  it('uses KST calendar-month clamping at January month end and leap year', () => {
    const januaryLeap = calculateSajuV11RetentionDeadlinesV1('2028-01-31T14:59:59.000Z');
    expect(januaryLeap.evidenceExpiresAt).toBe('2028-02-29T14:59:59.000Z');
    expect(januaryLeap.reportExpiresAt).toBe('2029-01-31T14:59:59.000Z');

    const leapDay = calculateSajuV11RetentionDeadlinesV1('2028-02-28T15:00:00.000Z');
    expect(leapDay.evidenceExpiresAt).toBe('2028-03-28T15:00:00.000Z');
    expect(leapDay.reportExpiresAt).toBe('2029-02-27T15:00:00.000Z');
  });

  it('schedules 30, 7 and 1 day notices against the final report expiry', () => {
    const result = calculateSajuV11RetentionDeadlinesV1('2026-12-07T00:00:00.000Z');
    expect(Date.parse(result.reportExpiresAt) - Date.parse(result.noticeAt[30])).toBe(30 * 86400000);
    expect(Date.parse(result.reportExpiresAt) - Date.parse(result.noticeAt[7])).toBe(7 * 86400000);
    expect(Date.parse(result.reportExpiresAt) - Date.parse(result.noticeAt[1])).toBe(86400000);
  });

  it('does not apply the new terms retroactively to legacy purchases or without explicit acceptance', () => {
    expect(admitSajuV11RetentionV1({
      productId: 'year',
      policyRevision: SAJU_V11_RETENTION_POLICY_REVISION_V1,
      termsAcceptedAt: '2026-12-01T00:00:00.000Z',
      issuedAt: '2026-12-07T00:00:00.000Z',
      legacyPurchase: true,
    })).toBeNull();
    expect(admitSajuV11RetentionV1({
      productId: 'saju-v11-temporal-annual-v1',
      policyRevision: SAJU_V11_RETENTION_POLICY_REVISION_V1,
      termsAcceptedAt: null,
      issuedAt: '2026-12-07T00:00:00.000Z',
    })).toBeNull();
  });

  it('requires the accepted policy revision and acceptance before issuance', () => {
    expect(() => admitSajuV11RetentionV1({
      productId: 'saju-v11-temporal-annual-v1',
      policyRevision: 'old-policy',
      termsAcceptedAt: '2026-12-01T00:00:00.000Z',
      issuedAt: '2026-12-07T00:00:00.000Z',
    })).toThrow('SAJU_V11_RETENTION_POLICY_REVISION_MISMATCH');
    expect(() => admitSajuV11RetentionV1({
      productId: 'saju-v11-temporal-annual-v1',
      policyRevision: SAJU_V11_RETENTION_POLICY_REVISION_V1,
      termsAcceptedAt: '2026-12-08T00:00:00.000Z',
      issuedAt: '2026-12-07T00:00:00.000Z',
    })).toThrow('SAJU_V11_RETENTION_TERMS_ACCEPTED_AFTER_ISSUE');
  });

  it('keeps legacy annual/monthly offers and prices separate from held V1.1 products', () => {
    expect(SAJU_V11_TEMPORAL_PRODUCT_POLICIES_V1).toHaveLength(2);
    const [legacyAnnual, legacyMonthly] = SAJU_NARRATIVE_TEMPORAL_PRODUCTS_V1;
    const [annual, monthly] = SAJU_V11_TEMPORAL_PRODUCT_POLICIES_V1;
    expect(annual).toMatchObject({
      productId: 'saju-v11-temporal-annual-v1',
      component: 'year',
      priceKrw: 5900,
      legacyPriceKrw: legacyAnnual.existingPriceKrw,
      purchaseEnabled: false,
      saleState: 'held',
      appliesToLegacyPurchases: false,
    });
    expect(monthly).toMatchObject({
      productId: 'saju-v11-temporal-monthly-v1',
      component: 'month',
      priceKrw: 1900,
      legacyPriceKrw: legacyMonthly.existingPriceKrw,
      purchaseEnabled: false,
      saleState: 'held',
      appliesToLegacyPurchases: false,
    });
  });
});
