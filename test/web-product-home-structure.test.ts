import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const hallPath = new URL('../apps/web/hall.html', import.meta.url);
const homePagePath = new URL('../apps/web/src/home/HomePage.tsx', import.meta.url);
const productCssPath = new URL('../apps/web/product.css', import.meta.url);
const goldenCssPath = new URL('../apps/web/golden-master.css', import.meta.url);
const landscapePath = new URL('../apps/web/home-landscape.png', import.meta.url);
const mountainsPath = new URL('../apps/web/home-paper-mountains.png', import.meta.url);
const plumPath = new URL('../apps/web/home-plum-branch.png', import.meta.url);

describe('MyeongHa product Home — Golden Master', () => {
  it('keeps three primary destinations and the My entry without exposing retired navigation', async () => {
    const html = await readFile(hallPath, 'utf8');

    expect(html).toContain('class="product-nav"');
    expect(html).toContain('class="mobile-bottom-nav"');

    const desktop = html.match(/<nav class="product-nav"[^>]*>([\s\S]*?)<\/nav>/u)?.[1] ?? '';
    const mobile = html.match(/<nav class="mobile-bottom-nav"[^>]*>([\s\S]*?)<\/nav>/u)?.[1] ?? '';
    const hrefs = (nav: string) => [...nav.matchAll(/href="([^"]+)"/gu)].map(x=>x[1]);
    expect(hrefs(desktop)).toEqual(['hall.html','reading.html','records.html']);
    expect(hrefs(mobile)).toEqual(['hall.html','reading.html','records.html','my.html']);
    expect(html).toContain('id="home-profile-link" href="my.html"');
  });

  it('preserves the approved topic-first Home hierarchy without sidebars', async () => {
    const [html, page] = await Promise.all([readFile(hallPath, 'utf8'), readFile(homePagePath, 'utf8')]);
    const homeSource = `${html}\n${page}`;
    const topicHero = page.indexOf('className="mhx-hero"');
    const characters = page.indexOf('className="mhx-characters"');
    const content = page.indexOf('id="mhx-today-title"');
    expect(page).not.toContain('id="mhx-recent-title"');

    expect(topicHero).toBeGreaterThan(-1);
    expect(characters).toBeGreaterThan(topicHero);
    expect(content).toBeGreaterThan(characters);
    expect(homeSource).not.toContain('home-sidebar');
    expect(homeSource).not.toContain('gm-sidebar');
  });

  it('loads the base product system plus the approved Golden Master refinement layer', async () => {
    const [html, page, productCss, goldenCss] = await Promise.all([
      readFile(hallPath, 'utf8'),
      readFile(homePagePath, 'utf8'),
      readFile(productCssPath, 'utf8'),
      readFile(goldenCssPath, 'utf8'),
    ]);
    const homeSource = `${html}\n${page}`;

    expect(html).toContain('href="product.css"');
    expect(html).toContain('href="golden-master.css"');
    expect(homeSource).not.toContain('John Doe');
    expect(homeSource).not.toContain('DEMO');

    for (const token of [
      '--mh-paper-base',
      '--mh-ink-strong',
      '--mh-night-900',
      '--mh-brass',
      '--mh-seal',
    ]) {
      expect(productCss).toContain(token);
    }

    expect(goldenCss).toContain('--gm-max: 1240px;');
    expect(goldenCss).toMatch(/\.gm-home-products\s*\{[\s\S]*?grid-template-columns:\s*repeat\(4,/u);
  });

  it('uses actual transparent PNG illustrations for the decorative background rather than geometric SVG placeholders', async () => {
    const pngSignature = '89504e470d0a1a0a';
    const [landscape, mountains, plum, premium, grain, goldenCss] = await Promise.all([
      readFile(landscapePath), readFile(mountainsPath), readFile(plumPath),
      readFile(new URL('../apps/web/assets/saju/premium-landscape.png', import.meta.url)),
      readFile(new URL('../apps/web/assets/saju/premium-paper-grain.png', import.meta.url)),
      readFile(goldenCssPath, 'utf8'),
    ]);
    for (const asset of [landscape, mountains, plum, premium, grain]) {
      expect(asset.subarray(0, 8).toString('hex')).toBe(pngSignature);
      expect(asset.readUInt32BE(16)).toBeGreaterThanOrEqual(180);
      expect(asset.readUInt32BE(20)).toBeGreaterThanOrEqual(180);
      expect(asset[25]).toBe(6); // RGBA, true transparent artwork edges
      expect(asset.length).toBeLessThan(1000000);
    }
    expect(goldenCss).toContain('home-paper-mountains.png');
    expect(goldenCss).not.toContain('home-plum-branch.png');
    expect(goldenCss).toContain('home-v5-plum-corner.webp');
    const themeCss = await readFile(new URL('../apps/web/product-theme.css', import.meta.url), 'utf8');
    expect(themeCss).not.toContain('home-plum-branch.png');
    const chatCss = await readFile(new URL('../apps/web/chat-room.css', import.meta.url), 'utf8');
    expect(chatCss).toContain('home-plum-branch.png');
    const myCss = await readFile(new URL('../apps/web/my.css', import.meta.url), 'utf8');
    expect(myCss).not.toContain('home-paper-mountains.png');
    expect(myCss).not.toContain('.my-settings-section::before');
    expect(goldenCss).not.toContain('home-paper-mountains.svg');
    expect(goldenCss).not.toContain('home-plum-branch.svg');
  });

  it('keeps Saju, records, and Character surfaces separate without hardcoding a recommended Character', async () => {
    const [html, page] = await Promise.all([readFile(hallPath, 'utf8'), readFile(homePagePath, 'utf8')]);
    const homeSource = `${html}\n${page}`;

    expect(homeSource).toContain('href="reading.html"');
    expect(homeSource).toContain('href="records.html"');
    expect(homeSource).not.toContain('href="chat-hub.html"');
    expect(homeSource).toContain('사주 관심 주제');
    expect(homeSource).toContain('mhx-characters');
    expect(page).toContain('href="reading.html#saju-design-products-title"');
    expect(page).not.toMatch(/href="(?:chat|chat-hub|face-reading)\.html(?:[?"#]|$)/u);
    expect(homeSource).not.toContain('세연');
  });
});
