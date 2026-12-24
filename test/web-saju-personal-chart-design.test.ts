import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const read = (p: string) => readFileSync(p, 'utf8');
const page = read('apps/web/src/reading/ReadingPage.tsx');
const runtime = read('apps/web/saju-hub.js');
const styles = read('apps/web/product-clarity.css');
describe('personal chart tiles', () => {
  it('keeps existing birth and chart IDs and a real account link, without technical copy', () => {
    for (const id of ['saju-birth-date-display','saju-birth-time-display','saju-birth-calendar-display','saju-birth-sex-display','saju-birth-place-display','saju-day-master','saju-day-master-meta','saju-pillar-grid','saju-element-radar']) expect(page).toContain(`id="${id}"`);
    expect(page).toContain('href="my.html#my-birth-title"');
    expect(page).not.toMatch(/서버가 계산|Birth Profile|SAJU PREVIEW|계산 기준|실제 명식 계산 결과/);
    expect(runtime).not.toContain('서버 계산 기준');
    expect(runtime).toContain('input.isLeapMonth === true');
  });
  it('uses existing server-provided element values, not decorative sample values', () => {
    expect(runtime).toContain('character.textContent = part?.hanja || part?.value');
    expect(runtime).toContain('sajuElementLabelV1(part.element, getUiLocale())');
    expect(runtime).toContain('sajuElementLabelV1(part.dataset.sajuPartElement, locale)');
    for (const e of ['목','화','토','금','수']) expect(styles).toContain(`[data-saju-part-element="${e}"]`);
    expect(styles).toContain('attr(data-saju-element-label)');
    expect(styles).toContain('max-width:115px');
    expect(styles).toContain('.saju-pillar-hanja.is-element-match');
  });
  it('defaults to a quiet compact ribbon and preserves the detailed two-tab chart when expanded', () => {
    expect(page).toContain('const [chartExpanded, setChartExpanded] = useState(false)');
    expect(page).toContain('aria-expanded={chartExpanded}');
    expect(page).toContain('명식 자세히 보기');
    expect(page).toContain('명식 접기');
    expect(page).toContain("if (chartExpanded) setChartTab('pillars')");
    expect(page).toContain('id="saju-pillars-panel"');
    expect(page).toContain('id="saju-elements-panel"');
    expect(page).toContain('<EditorialCatalog/>');
    expect(styles).toContain('.saju-personal-chart.is-compact .saju-pillar-value strong');
  });
});
