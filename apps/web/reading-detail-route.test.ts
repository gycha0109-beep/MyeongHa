import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { resolveReadingAvailabilityV1 } from './src/reading/reading-availability.js';

const webRoot = resolve(process.cwd(), 'apps/web');
const readWeb = (name: string) => readFileSync(resolve(webRoot, name), 'utf8');
const routeModuleUrl = pathToFileURL(resolve(webRoot, 'reading-detail-route.js')).href;

type ValidRoute = Readonly<{
  valid: true;
  topic: string;
  scope: string;
  label: string;
  scopeLabel: string;
  routeKey: string;
}>;

type InvalidRoute = Readonly<{
  valid: false;
  reason: string;
  requestedTopic: string | null;
  requestedScope: string | null;
}>;

type ReadingDetailRoute = ValidRoute | InvalidRoute;

type ResolveReadingDetailRoute = (search: string | URLSearchParams) => ReadingDetailRoute;

const routeModule = await import(routeModuleUrl) as { resolveReadingDetailRoute: ResolveReadingDetailRoute };
const { resolveReadingDetailRoute } = routeModule;

describe('Reading detail product-route identity', () => {
  it.each([
    ['?topic=temperament&scope=original', 'temperament', 'original', '전체 사주'],
    ['?topic=career', 'career', 'original', '직업 · 커리어'],
    ['?topic=money', 'money', 'original', '재물'],
    ['?topic=love', 'love', 'original', '연애 · 관계'],
    ['?topic=business', 'business', 'original', '사업'],
    ['?topic=family', 'family', 'original', '가족'],
    ['?topic=life-stage', 'life-stage', 'original', '삶의 단계'],
    ['?topic=spouse', 'spouse', 'original', '배우자 · 관계'],
    ['?topic=compatibility', 'compatibility', 'original', '궁합'],
    ['?topic=question-specific', 'question-specific', 'original', '지금 고민으로 보기'],
  ])('preserves %s instead of collapsing it', (search, topic, scope, label) => {
    expect(resolveReadingDetailRoute(search)).toMatchObject({
      valid: true,
      topic,
      scope,
      label,
    });
  });

  it('keeps standalone yearly and monthly hub routes distinct', () => {
    expect(resolveReadingDetailRoute('?scope=year')).toMatchObject({
      valid: true,
      topic: 'general',
      scope: 'year',
      label: '올해',
    });
    expect(resolveReadingDetailRoute('?scope=month')).toMatchObject({
      valid: true,
      topic: 'general',
      scope: 'month',
      label: '이번 달',
    });
  });

  it('accepts only explicitly represented temporal topic combinations', () => {
    expect(resolveReadingDetailRoute('?topic=career&scope=year')).toMatchObject({ valid: true, topic: 'career', scope: 'year' });
    expect(resolveReadingDetailRoute('?topic=money&scope=monthly')).toMatchObject({ valid: true, topic: 'money', scope: 'month' });
    expect(resolveReadingDetailRoute('?topic=business&scope=yearly')).toMatchObject({ valid: true, topic: 'business', scope: 'year' });
    expect(resolveReadingDetailRoute('?topic=love&scope=year')).toMatchObject({ valid: false, reason: 'unsupported_combination' });
  });

  it('rejects unknown or incomplete routes without temperament/year fallback', () => {
    expect(resolveReadingDetailRoute('?topic=not-a-reading')).toMatchObject({
      valid: false,
      reason: 'unsupported_topic',
    });
    expect(resolveReadingDetailRoute('?scope=original')).toMatchObject({
      valid: false,
      reason: 'unsupported_scope',
    });
    expect(resolveReadingDetailRoute('')).toMatchObject({
      valid: false,
      reason: 'missing_route',
    });
  });
});

describe('Reading hub/detail fail-closed regression', () => {
  const hub = `${readWeb('reading.html')}\n${readWeb('src/reading/ReadingPage.tsx')}`;
  const detail = `${readWeb('reading-detail.html')}\n${readWeb('src/reading-detail/ReadingDetailPage.tsx')}`;
  const detailRuntime = readWeb('reading-character.js');
  const detailLocale = readWeb('reading-detail-ui-locale.js');

  it('keeps every current hub product route explicit', () => {
    for (const href of [
      'reading-detail.html?topic=career',
      'reading-detail.html?topic=money',
      'reading-detail.html?topic=love',
      'reading-detail.html?topic=business',
      'reading-detail.html?scope=year',
      'reading-detail.html?scope=month',
    ]) {
      expect(hub).toContain(href);
    }
    expect(hub).not.toContain('전체 사주');
    expect(hub).not.toContain('reading-detail.html?topic=temperament&scope=original');
  });

  it('keeps retired legacy detail links unavailable without opening the result stage', () => {
    expect(detail).toContain('data-reading-route-state');
    expect(detail).toMatch(/<section className="reading-stage" data-reading-stage hidden/);
    expect(detail).toContain('src="/src/reading-detail/main.tsx"');
    for (const topic of ['temperament', 'career', 'money', 'love', 'business']) {
      const search = '?topic=' + topic + '&scope=original';
      expect(resolveReadingDetailRoute(search)).toMatchObject({ valid: true, topic, scope: 'original' });
      expect(resolveReadingAvailabilityV1('reading-detail.html' + search)).toMatchObject({ kind: 'unavailable' });
    }
    expect(detailRuntime).toContain('const previewEligible = false;');
    expect(detailRuntime).toContain("readingRouteStateCopyV1(route, engineRequest, 'blocked'");
    const startup = detailRuntime.slice(detailRuntime.lastIndexOf('if (stage) stage.hidden = true;'));
    expect(startup).toMatch(/if \(stage\) stage\.hidden = true;[\s\S]*else \{\s*renderAuthorityBlockedRoute\(\);\s*\}/u);
    if (startup.includes('loadPreviewReading()')) {
      expect(startup).toMatch(/else if \(previewEligible\) \{\s*renderPreviewLoading\(\);\s*void loadPreviewReading\(\);\s*\}/u);
    }
    expect(detailLocale).toContain('다른 주제의 풀이로 대신 보여드리지 않습니다.');
  });

  it('keeps the stored report path authenticated and rejects a different reading before rendering', () => {
    expect(detailRuntime).toContain("const OFFICIAL_READING_RECORD_ENDPOINT = '/api/readings';");
    const start = detailRuntime.indexOf('async function loadPersistedReading()');
    const reader = detailRuntime.slice(start, detailRuntime.indexOf('async function loadPreviewReading()', start));
    expect(reader).toContain("endpoint.searchParams.set('readingId', persistedReadingHandoff.readingId)");
    expect(reader).toMatch(/method: 'GET',[\s\S]*Authorization: .Bearer /u);
    expect(reader).toMatch(/await readJson\(response\);\s*if \(!ensureResponseOwnerCurrent\(owner\)\) return;/u);
    expect(reader).toMatch(/record\.readingId !== persistedReadingHandoff\.readingId[\s\S]*record\.readingSessionId !== persistedReadingHandoff\.readingSessionId[\s\S]*record\.sajuDomain !== persistedReadingHandoff\.sajuDomain[\s\S]*'persisted_record_identity_mismatch',[\s\S]*return;[\s\S]*activatePreviewReading\(\{ \.\.\.readingView, source: 'record', record \}\);/u);
  });

  it('removes the legacy implicit yearly default from the detail runtime', () => {
    expect(detailRuntime).not.toContain("params.get('scope') || 'year'");
    expect(detailRuntime).toContain("import { resolveReadingDetailRoute } from './reading-detail-route.js';");
  });
});
