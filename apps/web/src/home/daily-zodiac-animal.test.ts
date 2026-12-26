import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { dailyZodiacAnimalUrlV1 } from './daily-zodiac-animal.js';

const signs = [
  ['자','rat'], ['축','ox'], ['인','tiger'], ['묘','rabbit'], ['진','dragon'], ['사','snake'],
  ['오','horse'], ['미','goat'], ['신','monkey'], ['유','rooster'], ['술','dog'], ['해','pig'],
] as const;

describe('daily zodiac animal PNGs', () => {
  it('maps all twelve confirmed zodiac branches to distinct real, transparent PNG artwork', async () => {
    const paths = signs.map(([branch,name]) => {
      const asset = '/assets/zodiac/' + name + '.png';
      expect(dailyZodiacAnimalUrlV1(branch)).toBe(asset);
      return asset;
    });
    expect(new Set(paths).size).toBe(12);
    const data = await Promise.all(paths.map(path => readFile(new URL('../..'+path, import.meta.url))));
    for (const png of data) {
      expect([...png.subarray(0,8)]).toEqual([137,80,78,71,13,10,26,10]);
      expect(png.readUInt32BE(16)).toBe(96);
      expect(png.readUInt32BE(20)).toBe(96);
      expect(png.includes(Buffer.from('tRNS'))).toBe(true);
    }
    expect(new Set(data.map(png=>png.toString('base64'))).size).toBe(12);
    for(const invalid of [null,undefined,'toString','unconfirmed','']) expect(dailyZodiacAnimalUrlV1(invalid)).toBeNull();
  });
  it('replaces only the top ornament for a confirmed zodiac and retains the bottom diamond', async () => {
    const source = await readFile(new URL('./DailyZodiac.tsx', import.meta.url),'utf8');
    const image = source.indexOf('className="daily-zodiac-animal"');
    const date = source.indexOf('className="daily-zodiac-date"');
    const lower = source.indexOf('>◇</span>');
    expect(image).toBeGreaterThan(-1);
    expect(image).toBeLessThan(date);
    expect(date).toBeLessThan(lower);
    expect(source).toContain('animal ? <img');
    expect(source).toContain('result && state.kind');
    const css=await readFile(new URL('../../daily-zodiac.css',import.meta.url),'utf8');
    expect(css).toContain('width: 36px; height: 36px; object-fit: contain');
  });
});
