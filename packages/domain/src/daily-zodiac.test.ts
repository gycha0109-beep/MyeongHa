import { describe, it, expect } from 'vitest';
import { dailyZodiacFortuneV1, dailyZodiacResearchFactsV1, resolvedZodiacBranchV1 } from './daily-zodiac.js';

const branches = ['자','축','인','묘','진','사','오','미','신','유','술','해'];
const locales = ['ko-KR','en-US','ja-JP','zh-TW','zh-CN'];
const now = new Date('2026-12-26T00:00:00+09:00');


// Independent expected rows transcribed from every date/sign record in v0.1 matrix_720.csv.
// One row per date: ISO date, expected ganji, stem element, 12 sign themes in 자..해 order.
const matrix720: readonly (readonly [string,string,string,string])[] = [
  ["2026-12-16","갑자","목","012234567738"],
  ["2026-12-17","을축","목","103387652284"],
  ["2026-12-18","병인","화","740846245341"],
  ["2026-12-19","정묘","화","748062243517"],
  ["2026-12-20","무진","토","483607782154"],
  ["2026-12-21","기사","토","326720821425"],
  ["2026-12-22","경오","금","567728014423"],
  ["2026-12-23","신미","금","653387102284"],
  ["2026-12-24","임신","수","275471370876"],
  ["2026-12-25","계유","수","274513378062"],
  ["2026-12-26","갑술","목","483157782604"],
  ["2026-12-27","을해","목","831235436730"],
  ["2026-12-28","병자","화","012234567738"],
  ["2026-12-29","정축","화","103387652284"],
  ["2026-12-30","무인","토","740846245341"],
  ["2026-12-31","기묘","토","748062243517"],
  ["2027-01-01","경진","금","483607782154"],
  ["2027-01-02","신사","금","326720821425"],
  ["2027-01-03","임오","수","567728014423"],
  ["2027-01-04","계미","수","653387102284"],
  ["2027-01-05","갑신","목","275471370876"],
  ["2027-01-06","을유","목","274513378062"],
  ["2027-01-07","병술","화","483157782604"],
  ["2027-01-08","정해","화","831235436730"],
  ["2027-01-09","무자","토","012234567738"],
  ["2027-01-10","기축","토","103387652284"],
  ["2027-01-11","경인","금","740846245341"],
  ["2027-01-12","신묘","금","748062243517"],
  ["2027-01-13","임진","수","483607782154"],
  ["2027-01-14","계사","수","326720821425"],
  ["2027-01-15","갑오","목","567728014423"],
  ["2027-01-16","을미","목","653387102284"],
  ["2027-01-17","병신","화","275471370876"],
  ["2027-01-18","정유","화","274513378062"],
  ["2027-01-19","무술","토","483157782604"],
  ["2027-01-20","기해","토","831235436730"],
  ["2027-01-21","경자","금","012234567738"],
  ["2027-01-22","신축","금","103387652284"],
  ["2027-01-23","임인","수","740846245341"],
  ["2027-01-24","계묘","수","748062243517"],
  ["2027-01-25","갑진","목","483607782154"],
  ["2027-01-26","을사","목","326720821425"],
  ["2027-01-27","병오","화","567728014423"],
  ["2027-01-28","정미","화","653387102284"],
  ["2027-01-29","무신","토","275471370876"],
  ["2027-01-30","기유","토","274513378062"],
  ["2027-01-31","경술","금","483157782604"],
  ["2027-02-01","신해","금","831235436730"],
  ["2027-02-02","임자","수","012234567738"],
  ["2027-02-03","계축","수","103387652284"],
  ["2027-02-04","갑인","목","740846245341"],
  ["2027-02-05","을묘","목","748062243517"],
  ["2027-02-06","병진","화","483607782154"],
  ["2027-02-07","정사","화","326720821425"],
  ["2027-02-08","무오","토","567728014423"],
  ["2027-02-09","기미","토","653387102284"],
  ["2027-02-10","경신","금","275471370876"],
  ["2027-02-11","신유","금","274513378062"],
  ["2027-02-12","임술","수","483157782604"],
  ["2027-02-13","계해","수","831235436730"]
];

describe('daily zodiac guidance', () => {
  it('matches all 720 v0.1 research matrix rows including the actual day stem and stem element', () => {
    const actual: string[][] = [];
    for (const [date, , , ] of matrix720) {
      const when = new Date(date + 'T12:00:00+09:00');
      const facts = branches.map(branch => dailyZodiacResearchFactsV1(branch, when)!);
      actual.push([facts[0]!.date, facts[0]!.ganji, facts[0]!.stemElement, facts.map(f => f.themeIndex).join('')]);
      expect(facts.every(f => f.dayStem + f.dayBranch === f.ganji)).toBe(true);
    }
    expect(actual).toEqual(matrix720);
    expect(matrix720.length * branches.length).toBe(720);
  });

  it('uses five stem elements as separate editorial contexts while retaining the same research theme', () => {
    const base = new Date('2026-12-16T00:00:00+09:00');
    for (const branch of branches) {
      const dates = [0,1,2,3,4].map(step => new Date(base.getTime() + step * 12 * 86_400_000));
      const facts = dates.map(date => dailyZodiacResearchFactsV1(branch, date)!);
      expect(new Set(facts.map(f => f.dayStem)).size).toBe(5);
      expect(new Set(facts.map(f => f.stemElement)).size).toBe(5);
      expect(new Set(facts.map(f => f.dayBranch)).size).toBe(1);
      expect(new Set(facts.map(f => f.theme)).size).toBe(1);
      for (const locale of locales) {
        const contexts = dates.map(date => dailyZodiacFortuneV1(branch, locale, date)!.text.split(/[.。]/u)[1]!.trim());
        expect(new Set(contexts).size).toBe(5);
      }
    }
  });


  it('uses the Korean civil date and changes at KST midnight, not UTC midnight', () => {
    const a = dailyZodiacFortuneV1('자', 'ko-KR', new Date('2026-12-25T14:59:59.999Z'));
    const b = dailyZodiacFortuneV1('자', 'ko-KR', new Date('2026-12-25T15:00:00Z'));
    const c = dailyZodiacFortuneV1('자', 'ko-KR', new Date('2026-12-26T14:59:59.999Z'));
    expect(a?.date).toBe('2026-12-25');
    expect(b?.date).toBe('2026-12-26');
    expect(c).toEqual(b);
    expect(a?.text).not.toBe(b?.text);
    expect(dailyZodiacFortuneV1('자', 'ko-KR', new Date('2026-12-31T15:00:00Z'))?.date).toBe('2027-01-01');
  });

  it('reuses only a resolved existing year branch, with no guess at an ambiguous or invalid fact', () => {
    expect(resolvedZodiacBranchV1({ status: 'resolved', value: {branch: {value: '자', hanja: '子'}} })).toBe('자');
    expect(resolvedZodiacBranchV1({ status: 'resolved', value: {branch: {value: '丑', hanja: '丑'}} })).toBe('축');
    expect(resolvedZodiacBranchV1({ status: 'ambiguous', candidates: [{value: {branch: {value: '자'}}}] })).toBeNull();
    expect(resolvedZodiacBranchV1({ status: 'unavailable' })).toBeNull();
    expect(resolvedZodiacBranchV1({ status: 'resolved', value: {branch: {value: '자', hanja: '丑'}} })).toBeNull();
    expect(resolvedZodiacBranchV1({ status: 'resolved', value: {branch: {value: 'not-a-branch'}} })).toBeNull();
    expect(dailyZodiacFortuneV1('unknown', 'ko-KR', now)).toBeNull();
    expect(dailyZodiacFortuneV1(null, 'ko-KR', now)).toBeNull();
    expect(dailyZodiacFortuneV1('자', 'ko-KR', new Date(NaN))).toBeNull();
  });

  it('provides distinct, deterministic, localized suggestions for all signs across 192 days', () => {
    const failures: string[] = [];
    for (let day = -12; day < 180; day++) {
      const date = new Date(now.getTime() + 86_400_000 * day);
      const previousDay = new Date(date.getTime() - 86_400_000);
      for (const locale of locales) {
        const rows = branches.map(branch => dailyZodiacFortuneV1(branch, locale, date)!);
        if (new Set(rows.map(row => row.zodiac)).size !== 12) failures.push(`${day} ${locale}: duplicated zodiac`);
        if (new Set(rows.map(row => row.text)).size !== 12) failures.push(`${day} ${locale}: duplicated day's text`);
        for (let i = 0; i < branches.length; i++) {
          const row = rows[i]!;
          const branch = branches[i];
          const repeated = dailyZodiacFortuneV1(branch, locale, date);
          const previous = dailyZodiacFortuneV1(branch, locale, previousDay);
          if (row.text.length <= 20 || row.text.match(/[.。]/gu)?.length !== 2 ||
            repeated?.date !== row.date || repeated?.zodiac !== row.zodiac || repeated?.text !== row.text ||
            row.text === previous?.text ||
            (locale !== 'ko-KR' && row.text === dailyZodiacFortuneV1(branch, 'ko-KR', date)?.text)) {
            failures.push(`${day} ${locale} ${branch}: malformed/repeated/unlocalized result`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
    expect(dailyZodiacFortuneV1('자', 'unknown', now)).toEqual(dailyZodiacFortuneV1('자', 'ko-KR', now));
  });

  it('matches researched 갑술/을해 day themes at the calendar anchor', () => {
    // Rat: pacing on 갑술, continuation/shared responsibility on 을해.
    expect(dailyZodiacFortuneV1('자', 'ko-KR', now)?.text).toMatch(/서두르|속도|페이스|일정|급한/);
    const next = new Date(now.getTime() + 86_400_000);
    expect(dailyZodiacFortuneV1('자', 'ko-KR', next)?.text).toMatch(/이어|배분|유지|기존|진행/);
    expect(dailyZodiacFortuneV1('자','ko-KR', now)).toEqual(dailyZodiacFortuneV1('子','ko-KR', now));
  });
});

