import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { APPROVED_SAJU_CATALOG_V1 } from './approved-saju-catalog.js';
import type { ApprovedSajuCheckoutPanelPorts } from '../commerce/approved-saju-sandbox-checkout.js';
import { ApprovedSajuCheckoutPanel } from '../commerce/ApprovedSajuCheckoutPanel.js';
import { ReadingPage } from './ReadingPage.js';
import { SajuEditorialCatalog } from './SajuEditorialCatalog.js';
import { SAJU_EDITORIAL_PRODUCTS_V2 } from '../../../../packages/domain/src/saju-editorial-products-v2.js';

const ownerPorts = {} as ApprovedSajuCheckoutPanelPorts;

describe('14 approved Saju product cards and private checkout entry', () => {
  it('renders the current 45 products on the Saju page and retains the 14 historical owner test offers',()=>{
    const markup=renderToStaticMarkup(<ReadingPage/>);
    expect(APPROVED_SAJU_CATALOG_V1).toHaveLength(14);
    expect(SAJU_EDITORIAL_PRODUCTS_V2).toHaveLength(45);
    expect(markup.match(/data-editorial-product="/gu)).toHaveLength(45);
    for(const product of SAJU_EDITORIAL_PRODUCTS_V2)expect(markup).toContain('data-editorial-product="'+product.id+'"');
    expect(markup).not.toContain('legacy-saju-test-title');
    const ownerMarkup=renderToStaticMarkup(<ReadingPage approvedCheckout={ownerPorts}/>);
    expect(ownerMarkup.match(/data-editorial-product="/gu)).toHaveLength(45);
    expect(ownerMarkup).toContain('legacy-saju-test-title');
    for(const offer of APPROVED_SAJU_CATALOG_V1)expect(ownerMarkup).toContain(offer.title);
  });
  it('connects all 45 actual product IDs to the exact approved 253 section titles without enabling sales',()=>{
    let sectionCount=0;
    for(const product of SAJU_EDITORIAL_PRODUCTS_V2){
      const markup=renderToStaticMarkup(<SajuEditorialCatalog selectedId={product.id}/>);
      expect(markup).toContain('data-editorial-selected="'+product.id+'"');
      for(const section of product.sections)expect(markup).toContain(section.title);
      expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>구매 및 새 해설 발급 준비 중/);
      sectionCount+=product.sections.length;
    }
    expect(sectionCount).toBe(253);
  });

  it('does not show payment entry without server-verified Owner sandbox ports', () => {
    const markup = renderToStaticMarkup(<ReadingPage />);
    expect(markup).not.toContain('테스트 결제·발급 확인');
    expect(markup).not.toContain('사주 상품 결제 테스트');
  });

  it('shows a correctly labeled test checkout action for all 14 offers for an admitted Owner', () => {
    const markup = renderToStaticMarkup(<ReadingPage approvedCheckout={ownerPorts} />);
    expect(markup.match(/테스트 결제·발급 확인/gu)).toHaveLength(14);
    for (const offer of APPROVED_SAJU_CATALOG_V1) {
      expect(markup).toContain(`aria-label="${offer.title} 테스트 결제 진행"`);
    }
  });

  it('preselects the selected card in the existing verified sandbox checkout panel', () => {
    const markup = renderToStaticMarkup(<ApprovedSajuCheckoutPanel
      ports={ownerPorts}
      selection={{ offerId: 'wealth', sequence: 1 }}
    />);
    expect(markup).toMatch(/<option[^>]*value="wealth"[^>]*selected/);
    expect(markup).toContain('결제창');
  });
});

describe('business partnership input preview',()=>{
 it('renders the existing counterpart selection and role/resource inputs only in an explicitly enabled private preview',()=>{
  const preview={targets:[{id:'test-person',label:'테스트 상대'}],prepare:async()=>({chapters:[],maySell:false as const})};
  expect(renderToStaticMarkup(<ReadingPage businessPartnerPreview={preview}/>)).not.toContain('business-partner-preview-title');
  const markup=renderToStaticMarkup(<ReadingPage approvedCheckout={ownerPorts} businessPartnerPreview={preview}/>);
  expect(markup).toContain('business-partner-preview-title');
  expect(markup).toContain('테스트 상대');
  expect(markup).toContain('내 사업 역할');
  expect(markup).toContain('상대의 사업 역할');
  expect(markup).toContain('공동 자금으로 운영');
  expect(markup).toContain('각자 자금을 관리');
  expect(markup).toMatch(/<button[^>]+disabled=""[^>]*>해설 자료 확인/);
 });
});

