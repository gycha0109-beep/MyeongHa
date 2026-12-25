import { readFile } from 'node:fs/promises';
import { translateMobileUiCopy } from '../apps/mobile/src/ui/mobile-ui-copy.js';
import { MOBILE_READER_VISIBLE_LAUNCH_PRESENTATIONS_V1 } from '../apps/mobile/src/features/reading/mobile-reader-presentation.js';
import { describe, expect, it } from 'vitest';

import { MOBILE_CHAT_LAUNCH_ROSTER_V1, MOBILE_CHAT_PENDING_ROSTER_V1 } from '../apps/mobile/src/features/chat/chat-launch-roster.js';
import { FORTUNE_COOKIE_MESSAGES_V1 as webMessages, pickFortuneCookieIndexV1 as webPick } from '../apps/web/src/home/fortune-cookie.js';
import { FORTUNE_COOKIE_MESSAGES_V1 as mobileMessages, pickFortuneCookieIndexV1 as mobilePick } from '../apps/mobile/src/features/home/mobile-fortune-cookie.js';

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), 'utf8');
}

describe('mobile chat + Reader portrait + Fortune Cookie parity', () => {
  it('keeps only six public chat cards while preserving three dormant identities as metadata', async () => {
    expect(MOBILE_CHAT_LAUNCH_ROSTER_V1.map(x => x.characterId)).toEqual([
      'seyeon', 'yeoul', 'rahyeon', 'taegyeom', 'yunho', 'baekheon',
    ]);
    expect(MOBILE_CHAT_PENDING_ROSTER_V1.map(x => x.characterId)).toEqual([
      'doyun', 'seorin', 'mira',
    ]);
    const hub = await source('apps/mobile/src/app/(tabs)/chat/index.tsx');
    expect(hub).not.toContain('MOBILE_CHAT_PENDING_ROSTER_V1.map');
    expect(hub).not.toContain('연결자 등록 중');
    expect(hub).toContain('disabled={disabled}');
    expect(hub).toContain('style={styles.cardMain}');
    expect(hub).toContain('style={styles.characterPortrait}');
    expect(hub).toContain('numberOfLines={2}');
    expect(hub).toContain('AI 답변 준비 중 · 기록 열람 가능');
    expect(hub).not.toContain('characterTags.map');
    expect(hub).not.toContain('onPress={() => void handleOpen(character.characterId)}' + '\\n' + '              style={styles.pendingRow}');
  });

  it('uses the same bundled portrait resolver for expanded and collapsed Reader selection on Face and Saju', async () => {
    const picker = await source('apps/mobile/src/features/reading/MobileReaderPicker.tsx');
    const face = await source('apps/mobile/src/app/(tabs)/reading/face.tsx');
    const saju = await source('apps/mobile/src/app/(tabs)/reading/index.tsx');
    expect(picker).toContain('resolveMobileChatPortraitV1(effectiveSelected)');
    expect(picker).toContain('resolveMobileChatPortraitV1(option.key)');
    expect(picker).toContain('style={styles.selectedPortrait}');
    expect(picker).toContain('style={styles.optionPortrait}');
    expect(face).toContain('<MobileReaderPicker');
    expect(saju).toContain('<MobileEditorialCatalog');
    expect(saju).not.toContain('<MobileReaderPicker');
  });


  it('localizes only approved Reader role and tone UI, never Character names or grant state', async () => {
    const picker = await source('apps/mobile/src/features/reading/MobileReaderPicker.tsx');
    expect(picker).toContain('{t(reader.title)}');
    expect(picker).toContain('{t(reader.tone)}');
    expect(picker).toContain('{t(option.title)}');
    expect(picker).toContain('{t(option.tone)}');
    expect(picker).toContain('{reader.name}');
    expect(picker).toContain('{option.name}');
    expect(picker).toContain('disabled={!available}');
    expect(picker).toContain('isMobileReaderPreviewSelectableV1(option.key)');
    expect(MOBILE_READER_VISIBLE_LAUNCH_PRESENTATIONS_V1).toHaveLength(6);
    for (const reader of MOBILE_READER_VISIBLE_LAUNCH_PRESENTATIONS_V1) {
      for (const locale of ['ja-JP', 'zh-TW', 'en-US', 'zh-CN'] as const) {
        for (const copy of [reader.title, reader.tone]) {
          const localized = translateMobileUiCopy(copy, locale);
          expect(localized, `${reader.key} / ${locale} / ${copy}`).not.toBe(copy);
          expect(localized).not.toMatch(/[가-힣]/u);
        }
      }
    }
  });

  it('keeps Web and Android fortune-cookie messages byte-for-byte identical and nonrepeating', async () => {
    expect(mobileMessages).toEqual(webMessages);
    expect(mobileMessages.length).toBeGreaterThanOrEqual(50);
    const previous = 5;
    for (const value of [0, 0.1, 0.5, 0.9999]) {
      expect(mobilePick(previous, () => value)).toBe(webPick(previous, () => value));
      expect(mobilePick(previous, () => value)).not.toBe(previous);
    }
    const home = await source('apps/mobile/src/app/(tabs)/index.tsx');
    const cookie = await source('apps/mobile/src/features/home/MobileFortuneCookie.tsx');
    expect(home).toContain('<MobileFortuneCookie />');
    expect(cookie).toContain('오늘의 쪽지');
    expect(cookie).toContain('function openNote()');
    expect(cookie).toContain('if (index === -1)');
    expect(cookie).not.toContain('다른 쪽지 뽑기');
    expect(cookie).not.toContain('재미로 보는');
    expect(cookie).not.toContain('재미로 읽는');
    expect(cookie).not.toContain('개인 사주 풀이가 아닙니다');
  });

  it('never downgrades chat room read credentials from Member to Guest and shows a safe retry code', async () => {
    const open = await source('apps/mobile/src/features/chat/mobile-chat-open-service.ts');
    const nativeRead = await source('apps/mobile/src/features/chat/native-mobile-chat-read-service.ts');
    const read = await source('apps/mobile/src/features/chat/mobile-chat-read-service.ts');
    const repo = await source('apps/mobile/src/features/chat/mobile-chat-read-repository.ts');
    const ui = await source('apps/mobile/src/features/chat/ChatReadComponents.tsx');
    const room = await source('apps/mobile/src/app/(tabs)/chat/[threadId].tsx');
    expect(open).toContain('withMemberBearer');
    expect(nativeRead).toContain('session: nativeMobileRuntimeV1.memberSession');
    expect(read).toContain('withMemberBearer');
    expect(read).not.toContain('withActiveBearer');
    expect(repo).toContain('CHAT_MEMBER_SESSION_REQUIRED');
    expect(ui).toContain("t('오류 코드')");
    expect(ui).toContain('{snapshot.errorCode}');
    expect(ui).toContain('대화 다시 불러오기');
    expect(room).toContain('onRetry={() => void refresh()}');
  });
});
