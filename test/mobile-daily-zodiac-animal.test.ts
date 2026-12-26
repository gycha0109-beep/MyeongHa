import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const readSource = (path: string) => readFile(new URL('../' + path, import.meta.url), 'utf8');

const branches = {
  자: 'rat', 축: 'ox', 인: 'tiger', 묘: 'rabbit', 진: 'dragon', 사: 'snake',
  오: 'horse', 미: 'goat', 신: 'monkey', 유: 'rooster', 술: 'dog', 해: 'pig',
} as const;

describe('native daily zodiac ornament', () => {
  it('uses the same 12 bundled PNGs as the web rather than a remote image or a second asset bank', async () => {
    const map = await readSource('apps/mobile/src/features/home/mobile-zodiac-animal.ts');
    expect(map.match(/require\(/g)).toHaveLength(12);
    for (const [branch, animal] of Object.entries(branches)) {
      expect(map).toContain(`${branch}: require('../../../../web/assets/zodiac/${animal}.png')`);
      const image = await readFile(new URL(`../apps/web/assets/zodiac/${animal}.png`, import.meta.url));
      expect(image.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    }
    expect(map).not.toMatch(/https?:\/\//);
  });

  it('replaces only the upper modal ornament for a confirmed fortune; the card symbol and lower diamond remain', async () => {
    const component = await readSource('apps/mobile/src/features/home/MobileDailyZodiacFortune.tsx');
    expect(component).toContain("const animal = fortune && availability.kind === 'ready'");
    expect(component).toContain('resolveMobileZodiacAnimalV1(availability.branch)');
    expect(component).toContain('source={animal}');
    expect(component).toContain(': <Text style={styles.ornament}>✦</Text>}');
    expect(component).toContain('<Text style={styles.symbolText}>✦</Text>');
    expect(component).toContain('<Text style={styles.ornament}>◇</Text>');
    expect(component.indexOf('source={animal}')).toBeLessThan(component.indexOf('{fortune.date}'));
  });

  it('reopening reads current Home state locally; credential changes and birth edits invalidate it', async () => {
    const component = await readSource('apps/mobile/src/features/home/MobileDailyZodiacFortune.tsx');
    const home = await readSource('apps/mobile/src/features/home/use-mobile-home.tsx');
    const birth = await readSource('apps/mobile/src/app/birth/index.tsx');
    expect(component).toContain('mobileDailyZodiacAvailabilityV1(snapshot.state, snapshot.refreshing)');
    expect(component).toContain('subscribeMobileSubjectCredentialChangesV1(() => setRevealed(false))');
    const open = component.split('function openFortune() {')[1]!.split('}')[0]!;
    expect(open).toContain('setNow(new Date())');
    expect(open).toContain('setRevealed(true)');
    expect(open).not.toMatch(/fetch|refresh|load|await/i);
    expect(home).toContain('subscribeMobileSubjectCredentialChangesV1(restartForCurrentSubject)');
    expect(home).toContain('setSnapshot(mobileHomeControllerV1.reset())');
    expect(home).toContain('mobileHomeControllerV1.load({ force: true })');
    expect(birth).toContain('mobileHomeControllerV1.invalidate()');
  });
});
