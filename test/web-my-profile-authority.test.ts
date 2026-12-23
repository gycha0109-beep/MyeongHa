import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const webRoot = join(root, 'apps', 'web');
const myHtml = readFileSync(join(webRoot, 'my.html'), 'utf8');
const myCss = readFileSync(join(webRoot, 'my.css'), 'utf8');
const client = readFileSync(join(webRoot, 'my-runtime-client.js'), 'utf8');
const page = readFileSync(join(webRoot, 'src', 'my', 'MyPage.tsx'), 'utf8');
const hall = readFileSync(join(webRoot, 'hall.html'), 'utf8');
const homePage = readFileSync(join(webRoot, 'src', 'home', 'HomePage.tsx'), 'utf8');
const productAuthUi = readFileSync(join(webRoot, 'product-auth-ui.js'), 'utf8');
const reading = readFileSync(join(webRoot, 'reading.html'), 'utf8');
const readingDetail = readFileSync(join(webRoot, 'reading-detail.html'), 'utf8');
const profileAuthority = readFileSync(join(root, 'apps', 'api', 'src', 'subject-profile.ts'), 'utf8');

describe('web My profile authority boundary', () => {
  it('ships a real My destination via profile and mobile links in the shared product header', () => {
    expect(myHtml).toContain('<title>마이 · 명하</title>');
    expect(myHtml).toContain('href="product.css"');
    expect(myHtml).toContain('href="my.css"');
    expect(myHtml).toContain('src="/src/my/main.tsx"');
    expect(myHtml).toContain('class="product-profile" href="my.html" aria-label="마이 페이지" aria-current="page"');
    expect(myHtml).toContain('class="mobile-nav-link" href="my.html" aria-current="page"');
    for (const html of [myHtml, hall, reading, readingDetail]) {
      expect(html).not.toContain('class="product-nav-link" href="my.html"');
      expect(html).toContain('class="product-profile"');
      expect(html).toContain('href="my.html"');
      expect(html).toContain('class="mobile-nav-link" href="my.html"');
    }
  });

  it('reads only the verified current profile surface through GET /api/me', () => {
    expect(profileAuthority).toContain("readCurrent: 'public.qry_subject_profile_current_v1'");
    expect(client).toContain("const DEFAULT_PROFILE_ENDPOINT = '/api/me'");
    expect(client).toContain("method = 'GET'");
    expect(client).toContain("credentials: 'same-origin'");
    expect(client).toContain("cache: 'no-store'");
    expect(client).toContain("from './api-envelope.js'");
    expect(client).toContain('unwrapApiSuccessEnvelope(envelope)');
    expect(client).not.toContain('/v1/profile');
    expect(client).not.toContain('subjectId');
    expect(client).not.toContain('authUserId');
    expect(client).not.toContain('entitlement');
    expect(client).not.toContain('notification');
  });

  it('validates the bounded current-profile response before rendering', () => {
    expect(client).toContain("payload.subjectKind !== 'guest'");
    expect(client).toContain("payload.subjectKind !== 'member'");
    expect(client).toContain("payload.subjectStatus !== 'active'");
    expect(client).toContain("payload.subjectStatus !== 'deletion_pending'");
    expect(client).toContain("['displayName', 'locale', 'timezone', 'onboardingState']");
    expect(client).toContain('Date.parse(profile.updatedAt)');
    expect(client).toContain('WEB_MY_MALFORMED_PROFILE');
  });

  it('renders only fields present in the current profile response', () => {
    for (const field of [
      'displayName',
      'subjectKind',
      'subjectStatus',
      'locale',
      'timezone',
      'onboardingState',
      'updatedAt',
    ]) {
      expect(page).toContain(field);
    }
    expect(page).not.toContain('dangerouslySetInnerHTML');
    expect(page).not.toContain('innerHTML');
    expect(page).not.toContain('insertAdjacentHTML');
  });

  it('does not fabricate plan, entitlement, or notification values', () => {
    expect(page).toContain('<CommerceHistory mode="orders"');
    expect(page).toContain('<CommerceHistory mode="passes"');
    expect(page).toContain('구매 내역');
    expect(page).toContain('내 이용권');
    expect(page).not.toContain('잔여 이용권 0');
    expect(page).not.toContain('my-setting-row is-pending');
    expect(page).not.toContain('프리미엄');
    expect(page).not.toContain('구독 중');
    expect(page).not.toContain('알림 켜짐');
    expect(page).not.toContain('HTTP surface');
    expect(page).not.toContain('authority');
    expect(page).not.toContain('contract');
  });

  it('keeps My styles self-contained rather than borrowing Home-only classes', () => {
    expect(page).toContain('className="my-kicker"');
    expect(myCss).toContain('.my-kicker');
    expect(page).not.toContain('className="home-kicker"');
  });

  it('aligns Home, Saju hub, and Reading detail profile affordances with the My destination', () => {
    expect(hall).toContain('id="home-profile-link" href="my.html"');
    expect(hall).not.toContain('<span id="home-profile-name">마이</span>');
    expect(homePage).not.toContain('home-profile-name');
    expect(productAuthUi).toContain("profile.setAttribute('aria-label', '마이 페이지');");
    expect(productAuthUi).toContain("profile.setAttribute('aria-label', '로그인');");
    expect(productAuthUi).not.toContain('label.textContent');

    expect(reading).not.toContain('<span>지환</span>');
    expect(reading.match(/<a class="product-profile"[^>]*>[\s\S]*?<\/a>/)?.[0]).not.toContain('<span>마이</span>');
    expect(reading).toContain('href="my.html" aria-label="내 프로필"');

    expect(readingDetail).not.toContain('<span>지환</span>');
    expect(readingDetail.match(/<a class="product-profile"[^>]*>[\s\S]*?<\/a>/)?.[0]).not.toContain('<span>마이</span>');
    expect(readingDetail).toContain('href="my.html" aria-label="내 프로필"');
    expect(readingDetail).toContain('src="/src/reading-detail/main.tsx"');
    expect(readingDetail).toContain('data-reader="seyeon"');
  });

  it('fails closed when the current session, envelope, or profile read is unavailable', () => {
    expect(client).toContain('WEB_MY_SESSION_REQUIRED');
    expect(client).toContain('WEB_MY_PROFILE_REQUEST_FAILED');
    expect(client).toContain('WEB_MY_MALFORMED_PROFILE');
    expect(client).toContain('WebApiEnvelopeError');
    expect(page).toContain('내 정보를 보려면 현재 세션이 필요합니다.');
    expect(page).toContain('확인되지 않은 계정 정보를 대신 표시하지 않습니다.');
  });
});
