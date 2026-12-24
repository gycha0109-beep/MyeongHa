import { describe, expect, it } from 'vitest';
import { SAJU_EDITORIAL_PRODUCTS_V2, getEditorialApprovedPriceKrwV2, getEditorialApprovedSinglePriceKrwV2, getEditorialDisplayPriceKrwV2 } from './saju-editorial-products-v2.js';
import { EDITORIAL_PRODUCTS } from './saju-v11-editorial-outline-v2.js';

describe('current editorial price revision', () => {
  it('uses 8,900 KRW for exactly the nine base specialist products and matching outline prices', () => {
    const base=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='base');
    expect(base.map(p=>p.id).sort()).toEqual(['academic.base','business.base','career.base','family.base','health.base','interpersonal.base','marriage.base','romance.base','wealth.base']);
    for(const p of base) {
      expect(getEditorialApprovedSinglePriceKrwV2(p.id)).toBe(8900);
      expect(getEditorialDisplayPriceKrwV2(p)).toBe(8900);
    }
    expect(EDITORIAL_PRODUCTS.filter(p=>p.kind==='base').map(p=>p.priceKrw)).toEqual(Array(9).fill(8900));
  });

  it('retains every additional, period and nonapproved price policy', () => {
    for(const p of SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='deep')) {
      expect(getEditorialDisplayPriceKrwV2(p)).toBe(4900);
      expect(getEditorialApprovedSinglePriceKrwV2(p.id)).toBe(p.route==='seasonal'?null:4900);
    }
    const independent = SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='separate');
    expect(independent.map(p=>[p.id,getEditorialDisplayPriceKrwV2(p)]).sort()).toEqual([['compatibility',8900],['month',1900],['relationship',8900],['year',5900]]);
    expect(getEditorialApprovedPriceKrwV2('year')).toBe(5900);
    expect(getEditorialApprovedPriceKrwV2('month')).toBe(1900);
    expect(getEditorialApprovedPriceKrwV2('health.seasonal')).toBeNull();
    expect(getEditorialApprovedPriceKrwV2('not-approved')).toBeNull();
  });

  it('sets both pair product price policies to 8,900 without admitting them through single-person checkout or activating their release', () => {
    expect(getEditorialApprovedPriceKrwV2('relationship')).toBe(8900);
    expect(getEditorialApprovedPriceKrwV2('compatibility')).toBe(8900);
    const pairs=EDITORIAL_PRODUCTS.filter(p=>p.kind==='relationship'||p.kind==='compatibility');
    expect(pairs.map(p=>({id:p.id,priceKrw:p.priceKrw,releaseAuthorized:p.releaseAuthorized})).sort((a,b)=>a.id.localeCompare(b.id))).toEqual([
      {id:'compatibility.pair',priceKrw:8900,releaseAuthorized:false},
      {id:'relationship.pair',priceKrw:8900,releaseAuthorized:false},
    ]);
    expect(getEditorialApprovedSinglePriceKrwV2('relationship')).toBeNull();
    expect(getEditorialApprovedSinglePriceKrwV2('compatibility')).toBeNull();
    expect(getEditorialApprovedSinglePriceKrwV2('not-approved')).toBeNull();
  });
});

