import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APPROVED_SAJU_CATALOG_V1, getApprovedSajuOfferV1 } from
  '../packages/contracts/src/approved-saju-catalog.js';

const webRoot = resolve(process.cwd(), 'apps/web');

async function readWebFile(name: string) {
  return readFile(resolve(webRoot, name), 'utf8');
}

function expectInOrder(source: string, labels: readonly string[]) {
  let cursor = -1;
  for (const label of labels) {
    const next = source.indexOf(label, cursor + 1);
    expect(next, `Expected ${JSON.stringify(label)} after source offset ${cursor}`).toBeGreaterThan(cursor);
    cursor = next;
  }
}

describe('Web Golden Master', () => {
  it('pins the approved action-first Home, distinct public product links, and real art', async () => {
    const [html, page, css] = await Promise.all([
      readWebFile('hall.html'),
      readWebFile('src/home/HomePage.tsx'),
      readWebFile('home-moonlight.css'),
    ]);
    const home = `${html}\n${page}`;

    expect(home).toContain('class="product-page gm-page"');
    expect(home).toContain('href="golden-master.css"');
    expect(home).toContain('href="home-moonlight.css"');
    expect(home).toContain('id="mhx-hero-title"');
    expectInOrder(page.slice(page.indexOf('return (')), [
      'mhx-hero', 'mhx-hero-actions', 'mhx-characters', 'mhx-topics', 'mhx-content-grid',
    ]);

    expect(page).toContain("SAJU_EDITORIAL_PRODUCTS_V2.filter(product => product.kind === 'base')");
    expect(page).toContain('const id = product.id');
    expect(page).not.toContain('mhx-gallery-price');
    expect(page).not.toContain('SAJU_EDITORIAL_BASE_PRICE_KRW_V2');
    expect(page).toContain('mhx-sale-status');
    expect(page).toContain('bindHomeCarousel(topics.current)');
    expect(page).toContain('<span className="mhx-hero-heading-line">요즘, 무엇이 가장</span>');
    expect(page).toContain('<em className="mhx-hero-heading-line">궁금하세요?</em>');
    expect(page).toContain('href="reading.html"');
    expect(page).toContain('href={readingProductHref({view:\'detail\',product:id})}');
    expect(page).toContain('href="records.html"');
    expect(page).toContain('href={readingProductHref({view:\'detail\',product:\'month\'})}');

    expect(home).not.toContain('href="chat-hub.html"');
    expect(page).toContain("findReaderPresentation(key)");
    expect(page).toContain('reader.portrait');
    expect(page).not.toContain('mhx-recent');
    expect(page).not.toContain('최근 대화 기록은 아직 홈에 연결되지 않았습니다.');
    expect(page).toContain('href="reading.html#saju-design-products-title"');
    expect(page).not.toMatch(/href="(?:chat|chat-hub|face-reading)\.html(?:[?"#]|$)/u);
    expect(page).not.toContain('threadId=');
    expect(page).not.toContain('퇴사를 고민했던 이야기');
    expect(page).not.toContain('3일 전');
    expect(page).not.toContain('인연 120');
    expect(css).toMatch(/\.mhx-topics\s*\{[^}]*overflow-x:auto/u);
    expect(css).toContain('@media(max-width:700px)');
    expect(css).toContain('url("home-moonlight-concept-dark.avif") right center');
    expect(css).not.toContain('url("home-moonlight-concept-light.avif")');
    expect(css).toContain('mhx-hero-heading-line');
    expect(home).not.toContain('home-sidebar');
    expect(home).not.toContain('gm-sidebar');
  });

  it('pins the current calculation and product layout without reintroducing a free preview', async () => {
    const [html, page, design] = await Promise.all([
      readWebFile('reading.html'),
      readWebFile('src/reading/ReadingPage.tsx'),
      readWebFile('saju-preview-landing.css'),
    ]);
    const saju = `${html}\n${page}`;

    expect(saju).toContain('class="product-page gm-page saju-hub-page"');
    expect(html).toContain('href="saju-preview-landing.css"');
    expect(saju).toContain('id="saju-hub"');
    expectInOrder(page.slice(page.indexOf('return (')), [
      'saju-empty',
      'saju-hub',
      'id="saju-design-birth-title">나의 사주',
      '입력 정보',
      '나의 사주 명식',
      '사주 해설 상품',
      'EditorialCatalog',
    ]);
    expect(APPROVED_SAJU_CATALOG_V1.map((offer) => offer.id)).toEqual([
      'career', 'business', 'wealth', 'relationship',
      'year', 'month', 'first-counterpart',
      'additional-counterpart', 'relationship-plus-first',
      'career-economy', 'basic', 'basic-year', 'basic-month', 'basic-year-month',
    ]);
    expect(getApprovedSajuOfferV1('career')).toMatchObject({
      title: '직업·커리어운', priceKrw: 9900, type: 'single',
    });
    expect(getApprovedSajuOfferV1('basic-year-month')).toMatchObject({
      title: '전체 사주 + 올해 + 이번 달', priceKrw: 39700,
    });

    const runtimeIds = [
      'saju-status', 'saju-empty', 'saju-birth-form',
      'saju-birth-year', 'saju-birth-month', 'saju-birth-day',
      'saju-time-unknown', 'saju-leap-wrap',
      'saju-leap-month', 'saju-birth-sex', 'saju-form-error',
      'saju-create-button', 'saju-pillar-grid', 'saju-element-bars',
      'saju-day-master', 'saju-day-master-meta', 'saju-completeness-title',
      'saju-completeness-copy', 'saju-birth-summary', 'saju-flow-year',
      'saju-birth-date-display', 'saju-birth-time-display',
      'saju-birth-sex-display', 'saju-birth-place-display',
      'saju-birth-calendar-display',
    ] as const;
    expect(page).toContain('<BirthTimeFields prefix="saju-birth-time" />');
    for (const id of runtimeIds) expect(saju).toContain(`id="${id}"`);
    expect(page).not.toContain('전체 사주');
    expect(page).toContain('aria-labelledby="saju-design-products-title"');
    expect(page).toContain('id="saju-design-products-title"');
    expect(page).toContain("import { initializeSajuHub } from '../../saju-hub.js'");
    expect(page).toContain("initializeSajuHub();");
    expect(design).toContain('.saju-design-product-card:nth-last-child(3):nth-child(4n+1)');
    expect(design).toContain('.gm-saju-main:has(#saju-empty:not([hidden]))');
    expect(design).toContain('saju-empty-light.avif?v=20261026-threadless');
    expect(design).toContain('saju-empty-dark.avif?v=20261026-threadless');
    expect(design).toContain('background: transparent;');
    expect(design).toContain('min-height: max(650px, calc(100svh - 92px))');
    expect(saju).not.toContain('gm-sidebar');
    expect(design).toContain('.saju-design-product-grid');
    expect(design).toContain('@media (max-width:690px)');
  });

  it('keeps Home/Saju bottom navigation in the shared mobile grid', async () => {
    const [golden, product] = await Promise.all([
      readWebFile('golden-master.css'),
      readWebFile('product.css'),
    ]);

    expect(product).toMatch(/\.mobile-bottom-nav\s*\{[\s\S]*?grid-template-columns:\s*repeat\(4, minmax\(0, 1fr\)\);/u);
    expect(golden).toMatch(/@media \(max-width: 767px\) \{\s*body\.gm-page \.mobile-bottom-nav \{ display: grid; \}/u);
    expect(golden).not.toContain('body.gm-page .mobile-bottom-nav { display: flex; }');
  });

  it('pins the desktop geometry and post-theme lock layer', async () => {
    const [golden, lock, theme] = await Promise.all([
      readWebFile('golden-master.css'),
      readWebFile('golden-master-lock.css'),
      readWebFile('product-theme.js'),
    ]);

    expect(golden).toContain('--gm-max: 1240px');
    expect(golden).toMatch(/\.gm-home-products\s*\{[\s\S]*?grid-template-columns:\s*repeat\(4,/u);
    expect(golden).toMatch(/\.gm-saju-reading-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3,/u);
    expect(golden).toContain('.gm-saju-reading-card.is-wide { grid-column: 1 / -1; }');
    expect(lock).toContain('home-v5-orbit.webp');
    expect(lock).toMatch(/body\.gm-page \.gm-saju-hero\s*\{[\s\S]*?overflow:\s*visible/u);
    expect(theme).toContain('data-golden-master-lock');
    expect(theme).toContain("lock.href = 'golden-master-lock.css'");
  });
});
