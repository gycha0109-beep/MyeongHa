import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { resolveReadingAvailabilityV1 } from '../apps/web/src/reading/reading-availability.js';
import { resolveReadingDetailRoute } from '../apps/web/reading-detail-route.js';
import { resolveSajuButtonEngineRequest } from '../apps/web/reading-saju-engine-request.js';

const load = (name: string) =>
  readFile(new URL('../apps/web/' + name, import.meta.url), 'utf8');

const PREVIEW = [
  ['reading-detail.html?topic=temperament&scope=original', '전체 사주'],
  ['reading-detail.html?topic=career', '직업운'],
  ['reading-detail.html?topic=money', '재물운'],
  ['reading-detail.html?topic=love', '연애운'],
  ['reading-detail.html?topic=business', '사업운'],
] as const;

describe('Web Saju Product discovery: honest route availability', () => {
  it('retires public previews while preserving parsing for historical topic URLs', async () => {
    const runtime = await load('reading-character.js');
    expect(runtime).toContain("const previewEligible = false;");
    expect(runtime).toContain("window.location.pathname === '/reading-trial-detail.html'");
    for (const [href, readingText] of PREVIEW) {
      const route = resolveReadingDetailRoute(href.slice(href.indexOf('?')));
      expect(route).toMatchObject({ valid: true });
      const request = resolveSajuButtonEngineRequest(route);
      expect(request).toMatchObject({ state: 'ready', readingText });
      expect(resolveReadingAvailabilityV1(href)).toMatchObject({
        kind: 'unavailable', label: '정식 읽기 준비 중',
      });
    }
  });

  it('does not suggest annual, monthly, spouse or life-stage Reading is public', () => {
    for (const href of [
      'reading-detail.html?scope=year',
      'reading-detail.html?scope=month',
      'reading-detail.html?topic=spouse',
      'reading-detail.html?topic=life-stage',
      'reading-detail.html?topic=career&scope=year',
      'reading-detail.html?topic=unknown',
    ]) {
      expect(resolveReadingAvailabilityV1(href).kind).toBe('unavailable');
    }
  });

  it('does not pretend family, compatibility or free-form questions are executable', () => {
    for (const href of [
      'reading-detail.html?topic=family',
      'reading-detail.html?topic=compatibility',
      'reading-detail.html?topic=question-specific',
    ]) {
      expect(resolveReadingAvailabilityV1(href)).toMatchObject({
        kind: 'input_pending', label: '추가 입력 준비 중',
      });
    }
  });

  it('sends the Home month feature to the exact public detail, never unsupported monthly advice', async () => {
    const home = await load('src/home/HomePage.tsx');
    expect(home).toContain('이번 달 사주 해설');
    expect(home).toContain('판매 준비 중 · 구성 살펴보기');
    expect(home).toContain("readingProductHref({view:'detail',product:'month'})");
    expect(home).toContain('href="reading.html"');
    expect(home).not.toContain("사주 프리뷰 보기");
    expect(home).not.toContain('전체 사주');
    expect(home).not.toContain('href="reading-detail.html?scope=month"');
    expect(home).not.toContain('이번 달 운세를 확인했습니다');
  });

  it('makes availability clear before clicking each Saju card without granting Reader access', async () => {
    const [reading, home, css] = await Promise.all([
      load('src/reading/ReadingPage.tsx'),
      load('src/home/HomePage.tsx'),
      load('golden-master.css'),
    ]);
    expect(reading).toContain('const availability = href ? resolveReadingAvailabilityV1(href) : null;');
    expect(reading).toContain("availability?.kind === 'preview'");
    expect(reading).toContain('APPROVED_SAJU_CATALOG_V1.filter((offer) => offer.type === group.id)');
    expect(reading).not.toContain('className="saju-design-more"');
    expect(resolveReadingAvailabilityV1('reading-detail.html?topic=family')).toMatchObject({ kind: 'input_pending', label: '추가 입력 준비 중' });
    expect(resolveReadingAvailabilityV1('reading-detail.html?scope=year').kind).toBe('unavailable');
    expect(home).toContain('className="mhx-sale-status">판매 준비 중');
    expect(home).toContain('getEditorialDisplayPriceKrwV2(product)');
    expect(css).toContain('reading-topic-availability.is-preview');
    for (const source of [home, reading]) {
      expect(source).not.toContain('publicRouteActivated: true');
      expect(source).not.toContain('readerCharacterId:');
      expect(source).not.toContain('entitlement: true');
    }
  });

  it('keeps development sample readings loopback-only', async () => {
    const records = await load('records-page.js');
    expect(records).not.toContain('DEVELOPMENT_SAMPLE_HOSTS');
    expect(records).not.toContain('allowsDevelopmentSajuSamples');
    expect(records).not.toContain("DEVELOPMENT_SAMPLE_HOSTS.add('myeongha.vercel.app')");
  });
});
