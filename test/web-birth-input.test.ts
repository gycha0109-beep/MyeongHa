import { describe, expect, it } from 'vitest';
import { birthDateIssue, birthTimeCanonical, birthTimeParts, birthInputCopy } from '../apps/web/birth-input.js';

describe('Web birth entry controls', () => {
  it('round-trips every minute of a day through 12-hour controls', () => {
    for(let hour=0;hour<24;hour++) for(let minute=0;minute<60;minute++) {
      const canonical = [hour,minute].map(n=>String(n).padStart(2,'0')).join(':');
      const parts = birthTimeParts(canonical + ':00');
      expect(birthTimeCanonical(parts.period,parts.hour,parts.minute)).toBe(canonical);
    }
  });
  it('rejects invalid minute, hour, or period without clamping and accepts single-digit minutes',()=> {
    for (const values of [['am','12','12312'],['am','12','60'],['am','13','00'],['am','0','00'],['','1','00'],['am','1',''],['pm','1','-1']]) expect(birthTimeCanonical(...values)).toBeNull();
    expect(birthTimeCanonical('am','12','0')).toBe('00:00');
    expect(birthTimeCanonical('pm','12','00')).toBe('12:00');
    expect(birthTimeCanonical('pm','11','59')).toBe('23:59');
  });
  it('rejects impossible date parts and future solar dates without changing valid lunar dates',()=> {
    const today=new Date(2026,11,28);
    expect(birthDateIssue('2314','37','83','solar',today)).toBe('year');
    expect(birthDateIssue('1996','37','83','solar',today)).toBe('month');
    expect(birthDateIssue('1996','02','30','solar',today)).toBe('day');
    expect(birthDateIssue('2026','12','29','solar',today)).toBe('future');
    expect(birthDateIssue('1996','2','29','solar',today)).toBeNull();
    expect(birthDateIssue('1996','2','30','lunar',today)).toBeNull();
    expect(birthDateIssue('1996','2','31','lunar',today)).toBe('day');
  });
  it('provides consent and controls in all five languages',()=> {
    for(const locale of ['ko-KR','en-US','ja-JP','zh-TW','zh-CN']) expect(Object.values(birthInputCopy(locale)).every(Boolean)).toBe(true);
  });
});
