import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { APPROVED_SAJU_CATALOG_V1 } from './approved-saju-catalog.js';
import type { ApprovedSajuCheckoutPanelPorts } from '../commerce/approved-saju-sandbox-checkout.js';
import { ApprovedSajuCheckoutPanel } from '../commerce/ApprovedSajuCheckoutPanel.js';
import { ReadingPage } from './ReadingPage.js';

const ownerPorts = {} as ApprovedSajuCheckoutPanelPorts;

describe('14 approved Saju product cards and private checkout entry', () => {
  it('shows the exact public 45-product catalog without historical test offers', () => {
    const markup=renderToStaticMarkup(<ReadingPage />);
    expect(markup.match(/data-editorial-product="/gu)).toHaveLength(45);
    expect(markup).toContain('분야별 해설');
    expect(markup).not.toContain('기본 해설');
    expect(markup.match(/class="saju-editorial-card"/gu)).toHaveLength(13);
    expect(markup).not.toContain('class="saju-design-product-card saju-editorial-card"');
    expect(markup.match(/<article[^>]*data-editorial-product=/gu)).toHaveLength(13);
    expect(markup.match(/<details[^>]*class="editorial-addon"[^>]*data-editorial-product=/gu)).toHaveLength(32);
    expect(markup).not.toMatch(/<details[^>]*\bopen(?:=|>| )/gu);
    expect(markup).toContain('특별 해설');
    expect(markup).not.toContain('독립 해설');
    expect(markup.match(/<dialog /gu)).toHaveLength(13);
    expect(markup.match(/class="editorial-detail-visual"/gu)).toHaveLength(13);
    expect(markup.match(/class="editorial-detail-body"/gu)).toHaveLength(13);
    expect(markup.match(/class="editorial-detail-action"/gu)).toHaveLength(13);
    expect(markup).toContain('--detail-chapter-rows:4');
    expect(markup.match(/class="editorial-portrait"/gu)).toHaveLength(9);
    expect(markup.match(/class="editorial-glyph-watermark" aria-hidden="true"/gu)).toHaveLength(4);
    expect(markup.match(/class="editorial-card-main"/gu)).toHaveLength(13);
    expect(markup).not.toContain('class="editorial-price"');
    expect(markup.match(/class="editorial-detail-price"/gu)).toHaveLength(13);
    expect(markup).toContain('추가 해설 4종');
    expect(markup).not.toMatch(/<dialog[^>]*\bopen(?:=|>| )/gu);
    expect(markup).toMatch(/<button[^>]*disabled[^>]*>판매 준비 중/);
    expect(markup).not.toContain('테스트 결제·발급 확인');
    expect(renderToStaticMarkup(<ReadingPage approvedCheckout={ownerPorts}/>).match(/class="saju-design-product-card"/gu)).toHaveLength(14);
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
