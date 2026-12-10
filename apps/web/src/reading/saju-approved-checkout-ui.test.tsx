import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SAJU_EDITORIAL_PRODUCTS_V2 } from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import { APPROVED_SAJU_CATALOG_V1 } from './approved-saju-catalog.js';
import type { ApprovedSajuCheckoutPanelPorts } from '../commerce/approved-saju-sandbox-checkout.js';
import { ApprovedSajuCheckoutPanel } from '../commerce/ApprovedSajuCheckoutPanel.js';
import { ReadingPage } from './ReadingPage.js';

const ownerPorts = {} as ApprovedSajuCheckoutPanelPorts;

describe('14 approved Saju product cards and private checkout entry', () => {
  it('retains 14 historical private offers while the public Saju page displays the canonical 45 products', () => {
    const markup = renderToStaticMarkup(<ReadingPage />);
    expect(APPROVED_SAJU_CATALOG_V1).toHaveLength(14);
    expect(markup.match(/class="saju-design-product-card"/gu)).toHaveLength(45);
    for(const product of SAJU_EDITORIAL_PRODUCTS_V2){
      expect(markup).toContain('data-editorial-product="'+product.id+'"');
      expect(markup).toContain('product='+product.id);
      expect(markup).toContain(product.title);
    }
    const ownerMarkup = renderToStaticMarkup(<ReadingPage approvedCheckout={ownerPorts} />);
    expect(ownerMarkup.match(/class="saju-design-product-card"/gu)).toHaveLength(14);
    for (const offer of APPROVED_SAJU_CATALOG_V1) {
      expect(ownerMarkup).toContain(offer.title);

    }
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

