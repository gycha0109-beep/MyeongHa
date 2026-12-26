const ANIMAL: Readonly<Record<string, string>> = Object.freeze({
  자: 'rat', 축: 'ox', 인: 'tiger', 묘: 'rabbit', 진: 'dragon', 사: 'snake',
  오: 'horse', 미: 'goat', 신: 'monkey', 유: 'rooster', 술: 'dog', 해: 'pig',
});

export function dailyZodiacAnimalUrlV1(branch: unknown): string | null {
  return typeof branch === 'string' && Object.hasOwn(ANIMAL, branch)
    ? '/assets/zodiac/' + ANIMAL[branch] + '.png' : null;
}
