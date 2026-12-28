import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('Saju birth input web contract', () => {
  it('uses bounded numeric date segments instead of native expanded-year date input', async () => {
    const page = await readFile(new URL('../apps/web/src/reading/ReadingPage.tsx', import.meta.url), 'utf8');
    expect(page).not.toContain('id="saju-birth-date" type="date"');
    expect(page).toContain('id="saju-birth-year"');
    expect(page).toContain('maxLength={4}');
    expect(page).toContain('id="saju-birth-month"');
    expect(page).toContain('id="saju-birth-day"');
  });

  it('keeps hidden date segments bounded and uses calendar selection instead of hidden-field focus', async () => {
    const script = await readFile(new URL('../apps/web/saju-hub.js', import.meta.url), 'utf8');
    expect(script).toContain("replace(/\\D/gu, '').slice(0, length)");
    expect(script).toContain('setupBirthDateSegment(year, 4, month)');
    const picker = await readFile(new URL('../apps/web/src/birth/BirthInputFields.tsx', import.meta.url), 'utf8');
    expect(picker).toContain('y>=1800&&y<=now.getFullYear()');
    expect(picker).toContain("kind==='lunar'?30:new Date(year,month,0).getDate()");
    expect(picker).toContain('birthDateIssue(String(year),String(month),String(day),kind)');
    expect(script).toContain('const issue = birthDateIssue(year,month,day,calendarType)');
  });

  it('shows a real circular clock with a hand and minute-precise selection', async () => {
    const picker = await readFile(new URL('../apps/web/src/birth/BirthInputFields.tsx', import.meta.url), 'utf8');
    expect(picker).toContain('Math.sin(a)*38');
    expect(picker).toContain('Math.cos(a)*38');
    expect(picker).toContain('Math.round(turn*60)%60');
    expect(picker).toContain('Number(minute)*6');
    expect(picker).toContain("setHour(hourRef.current?.value||'12')");
    expect(picker).toContain("setMinute(minuteRef.current?.value||'00')");
    expect(picker).toContain('birthTimeCanonical(period,hour,minute)');
    expect(picker).toContain('onPointerMove={moveDial}');
    expect(picker).toContain('setPointerCapture(e.pointerId)');
    expect(picker).toContain('pickDial(e,drag.minute)');
    expect(picker).toContain('onPointerUp={finishDial}');
    const page = await readFile(new URL('../apps/web/src/reading/ReadingPage.tsx', import.meta.url), 'utf8');
    expect(page).toContain('saju-field-select mh-birth-sex-row');
  });

  it('does not reopen the create form after a registered profile hits a calculation outage', async () => {
    const script = (await readFile(new URL('../apps/web/saju-hub.js', import.meta.url), 'utf8')).replaceAll('\r\n', '\n');
    expect(script).toContain("setState('error', '출생정보는 저장되어 있습니다. 다시 입력하지 말고 계산 재시도 버튼으로 결과를 확인해 주세요.");
    expect(script).toContain("byId('saju-calculation-retry').addEventListener('click', () => void loadExistingSaju())");
    expect(script).toContain("if (profileCreated && error?.operation === 'saju-calculation')");
    expect(script).toContain("clearBirthSession();\n      setState('empty', '이전 세션의 생년월일 형식이 올바르지 않아 입력 상태를 초기화했습니다.");
  });
});
