import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const webRoot = join(root, 'apps', 'web');
const html = readFileSync(join(webRoot, 'birth.html'), 'utf8');
const client = readFileSync(join(webRoot, 'birth-runtime-client.js'), 'utf8');
const page = readFileSync(join(webRoot, 'src', 'birth', 'BirthPage.tsx'), 'utf8');
const server = readFileSync(join(root, 'apps', 'api', 'src', 'birth-profile-create-command.ts'), 'utf8');

describe('web Birth Profile create authority boundary', () => {
  it('removes the old demo identity and fabricated location defaults', () => {
    expect(page).not.toContain('John Doe 03');
    expect(page).not.toContain('UI DEMO');
    expect(page).not.toContain('대한민국</option>');
    expect(page).not.toContain('서울특별시</option>');
    expect(page).not.toContain('서버로 전송하거나 저장하지 않습니다');
  });

  it('binds to the canonical Birth Profile create endpoint with same-origin credentials', () => {
    expect(server).toContain('Persistence authority for POST /api/birth-profiles only.');
    expect(client).toContain("const DEFAULT_ENDPOINT = '/api/birth-profiles'");
    expect(client).toContain("method: 'POST'");
    expect(client).toContain("'Content-Type': 'application/json'");
    expect(client).toContain("credentials: 'same-origin'");
    expect(client).toContain("cache: 'no-store'");
  });

  it('constructs only the supported Birth Profile request fields in the browser', () => {
    expect(page).toContain('label: null');
    expect(page).toContain('calendarType');
    expect(page).toContain('birthDate');
    expect(page).toContain('birthTime');
    expect(page).toContain('timeKnown');
    expect(page).toContain('isLeapMonth');
    expect(page).toContain('sex:');
    expect(page).not.toContain('subjectId');
    expect(page).not.toContain('authUserId');
    expect(page).not.toContain('inputHash');
    expect(page).not.toContain('birthProfileId:');
    expect(page).not.toContain('revisionId:');
    expect(page).not.toContain('birthPlace');
    expect(page.slice(page.indexOf('function requestFromForm'), page.indexOf('function failureView'))).not.toContain('location');
  });

  it('preserves unknown birth time as null instead of inventing a time', () => {
    expect(page).toContain('<BirthTimeFields prefix="birth-time" disabled={timeUnknown}/>');
    expect(page).toContain('id="birth-time-unknown" name="timeUnknown"');
    expect(page).toContain("const timeKnown = !data.has('timeUnknown')");
    expect(page).toContain('birthTimeCanonical');
    expect(page).toContain("if (timeKnown && !birthTime)");
    expect(page).toContain(' : null;');
    expect(page).toContain('disabled={timeUnknown}');
    expect(page).toContain("data.has('birthPrivacyConsent')");
  });

  it('keeps lunar leap-month and sex values explicit without hidden defaults', () => {
    expect(page).toContain('name="calendar" value={calendar}');
    expect(page).toContain("calendar==='lunar'&&leap");
    expect(page).toContain('id="birth-leap-month"');
    expect(page).toContain('<BirthSexFields id="birth-sex" name="sex" />');
    expect(page).not.toContain('value="unspecified"');
    expect(page).toContain("sexValue !== 'male' && sexValue !== 'female'");
    expect(page).toContain("calendarType === 'lunar' ? data.has('isLeapMonth') : false");
    expect(page).toContain("sex: sexValue");
  });

  it('requires an explicit male or female selection across actual web entry and edit screens', () => {
    const reading = readFileSync(join(webRoot, 'src', 'reading', 'ReadingPage.tsx'), 'utf8');
    const hub = readFileSync(join(webRoot, 'saju-hub.js'), 'utf8');
    const my = readFileSync(join(webRoot, 'src', 'my', 'MyAccountPanels.tsx'), 'utf8');
    const myPage = readFileSync(join(webRoot, 'src', 'my', 'MyPage.tsx'), 'utf8');
    const fields=readFileSync(join(webRoot,'src','birth','BirthInputFields.tsx'),'utf8');
    for (const source of [page, reading, my]) {
      expect(source).toContain('BirthSexFields');
      expect(source).not.toContain('value="unspecified"');
    }
    expect(fields).toContain("(['male','female'] as const)");
    expect(fields).toContain('type="radio" name={name} value={sex} required');
    expect(reading).toContain('id="saju-birth-sex" name="saju-birth-sex"');
    expect(hub).toContain("sexValue !== 'male' && sexValue !== 'female'");
    expect(hub).toContain('sex: sexValue');
    expect(my).toContain("draft.sex!=='male'&&draft.sex!=='female'");
    // Existing stored unspecified records still display without guessed data.
    expect(myPage).toContain("value === 'unspecified'");
    expect(hub).toContain("input?.sex === 'unspecified' || input?.sex === null");
  });

  it('unwraps only the shared success envelope and reads public error codes from the error envelope', () => {
    expect(client).toContain("from './api-envelope.js'");
    expect(client).toContain('unwrapApiSuccessEnvelope(envelope)');
    expect(client).toContain('readApiErrorCode(payload)');
    expect(client).toContain('WebApiEnvelopeError');
  });

  it('fails closed unless the server returns revision 1 with server-owned identities', () => {
    expect(client).toContain('WEB_BIRTH_SESSION_REQUIRED');
    expect(client).toContain('WEB_BIRTH_INVALID_REQUEST');
    expect(client).toContain('WEB_BIRTH_NOT_AVAILABLE');
    expect(client).toContain('WEB_BIRTH_MALFORMED_RESPONSE');
    expect(client).toContain('revisionNo !== 1');
    expect(page).toContain('서버 command가 성공하기 전에는 저장된 것으로 표시하지 않습니다.');
  });

  it('renders server outcomes with text APIs rather than HTML injection', () => {
    expect(page).not.toContain('dangerouslySetInnerHTML');
    expect(page).not.toContain('innerHTML');
    expect(page).not.toContain('insertAdjacentHTML');
  });
});
