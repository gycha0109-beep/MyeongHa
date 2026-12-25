import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resolveCharacterDisplayNameV1 } from '../apps/web/character-display-locale.js';

const home = readFileSync(new URL('../apps/web/src/home/HomePage.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../apps/web/home-moonlight.css', import.meta.url), 'utf8');

describe('homepage character presentation', () => {
  it('uses canonical character keys to localize names rather than exposing Korean catalog text', () => {
    const expected = {
      seyeon: { 'ko-KR': '세연', 'ja-JP': 'セヨン', 'en-US': 'Seyeon', 'zh-CN': 'Seyeon', 'zh-TW': 'Seyeon' },
      baekheon: { 'ko-KR': '백헌', 'ja-JP': 'ベクホン', 'en-US': 'Baekheon', 'zh-CN': 'Baekheon', 'zh-TW': 'Baekheon' },
      yeoul: { 'ko-KR': '여울', 'ja-JP': 'ヨウル', 'en-US': 'Yeoul', 'zh-CN': 'Yeoul', 'zh-TW': 'Yeoul' },
    } as const;
    for (const [id, names] of Object.entries(expected)) {
      for (const locale of ['ko-KR', 'ja-JP', 'en-US', 'zh-CN', 'zh-TW'] as const) {
        expect(resolveCharacterDisplayNameV1(id, locale), id + ' ' + locale).toBe(names[locale]);
      }
    }
    expect(home).toContain('resolveCharacterDisplayNameV1(reader.key, locale) ?? reader.name');
    expect(home).toContain("document.addEventListener('myeongha:localechange', syncLocale)");
    expect(home).toContain("document.removeEventListener('myeongha:localechange', syncLocale)");
    expect(home).toContain('<span data-ui-react-owned>{name}</span>');
    expect(home).toContain('src={reader.portrait} alt=""');
    expect(home).toContain('data-character={reader.key} aria-hidden="true"');
    expect(home).not.toContain('<h3>{reader.name}</h3>');
  });

  it('uses the existing character portraits in the merged product cards with a readable overlay', () => {
    expect(home).toContain('data-character={reader.key}');
    expect(css).toContain('.mhx-character-art img');
    expect(css).toContain('object-fit:cover');
    expect(css).toContain('.mhx-topic::after');
    const lightFade = css.match(/\.mhx-topic::after\{[^}]+\}/)?.[0] ?? '';
    expect(lightFade).toContain('linear-gradient(18deg,var(--topic-surface)');
    expect(lightFade).not.toContain('radial-gradient');
    expect(css).toContain('html[data-theme="dark"] .mhx-topic::after{background:linear-gradient(0deg,#14212afc');
  });
});
