import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const hallPath = new URL('../apps/web/hall.html', import.meta.url);
const homePagePath = new URL('../apps/web/src/home/HomePage.tsx', import.meta.url);
const goldenPath = new URL('../apps/web/golden-master.css', import.meta.url);

describe('Home Golden Master showcase structure', () => {
  it('keeps the approved Golden Master sections and interaction labels', async () => {
    const [html, page] = await Promise.all([
      readFile(hallPath, 'utf8'),
      readFile(homePagePath, 'utf8'),
    ]);
    const homeSource = `${html}\n${page}`;

    for (const label of [
      '요즘, 무엇이 가장',
      '궁금하세요?',
      '사주 관심 주제',
      '나에게 필요한 해설',
      '내 사주 확인하기',
      '내 해설서 보관함',
      '일상 속 명하',
      '이번 달 사주 해설',
    ]) {
      expect(homeSource).toContain(label);
    }

    expect(homeSource).not.toContain('전체 사주');
    expect(homeSource).not.toContain('mhx-recent-card');
    expect(homeSource).not.toContain('최근 이야기');
    expect(homeSource).toContain('전체 해설 보기');
    expect(homeSource).toContain('className="mhx-sale-status">판매 준비 중');
    expect(homeSource).toContain("readingProductHref({view:'detail',product:id})");
    expect(homeSource).not.toContain('이달의 운세 전체보기');
    expect(homeSource).not.toContain('오늘의 흐름은 사주 화면에서 직접 펼쳐볼 수 있습니다.');
    expect(homeSource).toContain('golden-master.css');
    expect(homeSource).not.toContain('href="chat-hub.html"');
  });

  it('pins the approved centered proportions without fabricating personalized authority', async () => {
    const [html, page, css] = await Promise.all([
      readFile(hallPath, 'utf8'),
      readFile(homePagePath, 'utf8'),
      readFile(goldenPath, 'utf8'),
    ]);
    const homeSource = `${html}\n${page}`;

    expect(css).toContain('--gm-max: 1240px;');
    expect(css).toMatch(/\.gm-home-products\s*\{[\s\S]*?grid-template-columns:\s*repeat\(4,/u);
    expect(homeSource).not.toContain('home-sidebar');
    expect(homeSource).not.toContain('gm-sidebar');
    expect(homeSource).not.toContain('오늘은 움직이기보다');
    expect(homeSource).not.toContain('퇴사를 고민했던 이야기');
    expect(homeSource).not.toContain('세연');
    expect(homeSource).toContain('href="reading.html#saju-design-products-title"');
    expect(homeSource).not.toMatch(/href="(?:chat|chat-hub|face-reading)\.html(?:[?"#]|$)/u);
    expect(homeSource).not.toContain('threadId=');
  });
});
