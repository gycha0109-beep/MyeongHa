import { readFile, stat } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const chatHtmlPath = new URL('../apps/web/chat.html', import.meta.url);
const chatPagePath = new URL('../apps/web/src/chat/ChatPage.tsx', import.meta.url);
const chatCssPath = new URL('../apps/web/chat-room.css', import.meta.url);
const chatRuntimeCssPath = new URL('../apps/web/chat-runtime.css', import.meta.url);
const conversationCssPath = new URL('../apps/web/conversation-v2.css', import.meta.url);
const seyeonThemeAssetPath = new URL('../apps/web/assets/characters/chat-themes/seyeon-chat-theme-web-v1.webp', import.meta.url);
const characterPresentationPath = new URL('../apps/web/chat-character.js', import.meta.url);
const transportPath = new URL('../apps/web/chat-runtime-client.js', import.meta.url);
const chatRequestContractPath = new URL('../packages/contracts/src/chat-request.ts', import.meta.url);
const apiContractPath = new URL('../docs/API_CONTRACT.md', import.meta.url);

describe('MyeongHa immersive long-form Character Room', () => {
  it('keeps the stored character scene and stream available for verification without exposing the retired route', async () => {
    const [html, page] = await Promise.all([
      readFile(chatHtmlPath, 'utf8'),
      readFile(chatPagePath, 'utf8'),
    ]);
    const source = `${html}\n${page}`;

    expect(html).toContain('href="product.css"');
    expect(html).toContain('href="chat-room.css"');
    expect(html).toContain('href="chat-runtime.css"');
    expect(html).toContain('href="conversation-v2.css"');
    expect(html).not.toContain('src="/src/chat/main.tsx"');
    expect(html).toContain('content="0; url=reading.html"');
    expect(html).toContain('<body hidden inert');
    expect(source).toContain('className="character-room-stage conversation-room-stage"');
    expect(source).toContain('className="conversation-scene-column"');
    expect(source).toContain('className="character-dialogue-panel conversation-chat-panel"');
    expect(source).toContain('className="conversation-message-stream" data-chat-stream');
    expect(source).toContain('className="character-composer conversation-composer"');
    expect(page).toContain("import('../../chat-character.js')");
    expect(page).toContain("import('../../chat-runtime-client.js')");
    expect(await readFile(chatCssPath, 'utf8')).toContain('.character-composer .sr-only');
    expect(source).not.toContain('John Doe');
    expect(source).not.toContain('DEMO');
    expect(source).not.toContain('mobile-bottom-nav');
    expect(html).not.toContain('data-character="baekheon"');
    expect(page).not.toContain('>백헌<');
    expect(page).not.toContain('충추원의 장');
    expect(page).toContain('data-character-name>대화 상대</strong>');
    expect(page).toContain('data-character-title>서버 확인 중</span>');
    expect(page).toContain('data-dialogue-line>대화 상대를 확인하고 있습니다.</p>');
  });

  it('does not ship fabricated Life Thread or past-conversation claims in static room data', async () => {
    const [html, page, presentation] = await Promise.all([
      readFile(chatHtmlPath, 'utf8'),
      readFile(chatPagePath, 'utf8'),
      readFile(characterPresentationPath, 'utf8'),
    ]);
    const source = `${html}\n${page}`;

    expect(source).toContain('data-context-pill hidden');
    expect(source).toContain('data-thread-bar hidden');
    expect(source).toContain('data-chat-intro hidden');
    expect(source).toContain('data-room-loading role="status"');
    expect(source).toContain('data-room-retry type="button" hidden');
    expect(source).not.toContain('data-history-open');
    expect(source).not.toContain('data-history-drawer');
    expect(source).not.toContain('>기록 보기</a>');
    expect(source).not.toContain('퇴사를 고민했던 이야기');
    expect(source).not.toContain('남기로 결정했다고 이야기했습니다');

    expect(presentation).not.toContain('context:');
    expect(presentation).not.toContain('history:');
    expect(presentation).not.toContain('퇴사를 고민했던 이야기');
    expect(presentation).not.toContain('가족 이야기를 나눈 날');
  });

  it('supports every current character through shared geometry while applying Se-yeon approved chat-theme presentation', async () => {
    const [presentation, baseCss, conversationCss, asset] = await Promise.all([
      readFile(characterPresentationPath, 'utf8'),
      readFile(chatCssPath, 'utf8'),
      readFile(conversationCssPath, 'utf8'),
      stat(seyeonThemeAssetPath),
    ]);

    for (const key of ['baekheon', 'seyeon', 'yeoul', 'seorin', 'rahyeon', 'mira', 'taegyeom', 'yunho', 'doyun']) {
      expect(presentation).toContain(`${key}: {`);
      expect(baseCss).toContain(`body[data-character="${key}"]`);
    }

    for (const name of ['백헌', '세연', '여울', '서린', '라현', '미라', '태겸', '윤호', '도윤']) {
      expect(presentation).toContain(`name: '${name}'`);
    }

    expect(presentation).toContain('const threadRoute = parseChatThreadRouteV1(params)');
    expect(presentation).toContain('const threadId = threadRoute.threadId');
    expect(presentation).toContain("const hasThreadRoute = threadRoute.state !== 'none'");
    expect(presentation).toContain("const requestedCharacter = params.get('character')?.toLowerCase() ?? null");
    expect(presentation).toContain('const presentationCharacterKey = !hasThreadRoute && requestedCharacter');
    expect(presentation).toContain("presentationCharacterKey ?? (hasThreadRoute ? null : 'baekheon')");
    expect(presentation).toContain("'thread_identity_pending'");
    expect(presentation).toContain("'thread_identity_invalid'");
    expect(presentation).toContain("root.dataset.characterAuthority = 'presentation_hint_only'");
    expect(presentation).toContain('root.dataset.character = characterKey');
    expect(presentation).toContain("sceneLabel: '세연의 따뜻한 오후빛 대화 공간'");
    expect(conversationCss).toContain('.character-room-v2[data-character="seyeon"] .conversation-room-scene');
    expect(conversationCss).toContain('url("assets/characters/chat-themes/seyeon-chat-theme-web-v1.webp")');
    expect(conversationCss).toContain('--conversation-room-art: url("assets/characters/rooms/seyeon-room.webp")');
    expect(conversationCss).toContain('url("assets/characters/seyeon-portrait-v2.webp")');
    expect(asset.size).toBeGreaterThan(10_000);

    for (const key of ['baekheon', 'yeoul', 'seorin', 'rahyeon', 'mira', 'taegyeom', 'yunho', 'doyun']) {
      expect(conversationCss).not.toContain(`.character-room-v2[data-character="${key}"] .conversation-room-scene {\n  background-image:`);
    }
  });

  it('hydrates the visible chat stream from the canonical authoritative read route', async () => {
    const [transport, apiContract] = await Promise.all([
      readFile(transportPath, 'utf8'),
      readFile(apiContractPath, 'utf8'),
    ]);

    expect(apiContract).toContain('### `GET /api/chat/:threadId`');
    expect(transport).toContain('getActiveBearer');
    expect(transport).toContain("from './product-auth.js'");
    expect(transport).toContain('const activeBearer = await getActiveBearer()');
    expect(transport).toContain('Authorization: `Bearer ${activeBearer.token}`');
    expect(transport).toContain("new URL(`/api/chat/${encodeURIComponent(threadId)}`, window.location.origin)");
    expect(transport).toContain("credentials: 'same-origin'");
    expect(transport).toContain("cache: 'no-store'");
    expect(transport).toContain("url.searchParams.set('afterSequenceNo', String(afterSequenceNo))");
    expect(transport).toContain('if (!page.pagination.hasMore) break;');
    expect(transport).toContain('page.pagination.nextAfterSequenceNo');
    expect(transport).toContain('non-advancing page cursor');
    expect(transport).not.toContain("url.searchParams.set('presentationKey'");
    expect(transport).not.toContain('payload.presentationKey');
    expect(transport).toContain("import('./api-envelope.js')");
    expect(transport).toContain('unwrapApiSuccessEnvelope(envelope)');
    expect(transport).toContain('renderConversation(state.messages, state.characterId)');
    expect(transport).toContain("article.className = 'conversation-message'");
    expect(transport).not.toContain("new URL('/api/chat/thread', window.location.origin)");
    expect(transport).not.toContain("url.searchParams.set('character', characterKey)");
    expect(transport).not.toContain('supabase.co');
    expect(transport).not.toContain('sb_publishable_');
    expect(transport).not.toContain('service_role');
  });

  it('projects thread-bound canonical Character identity through the approved exact-name mapping', async () => {
    const [presentation, transport] = await Promise.all([
      readFile(characterPresentationPath, 'utf8'),
      readFile(transportPath, 'utf8'),
    ]);

    expect(transport).toContain('applyCanonicalCharacterPresentationV1(state.characterId)');
    expect(transport).toContain('resolveCanonicalCharacterPresentationV1(message.characterId)');
    expect(transport).toContain('renderConversation(state.messages, state.characterId)');
    expect(transport).not.toContain('presentationKey: state.characterId');
    expect(presentation).toContain("root.dataset.characterAuthority = 'canonical_character_id'");
    expect(presentation).toContain("presentationCharacterKey ?? (hasThreadRoute ? null : 'baekheon')");
    expect(presentation).toContain("'thread_identity_pending'");
  });

  it('keeps dark Seyeon portrait framing identical to light mode after background resets', async () => {
    const themeCss = await readFile(new URL('../apps/web/product-theme.css', import.meta.url), 'utf8');
    expect(themeCss).toContain('body.character-room-v2[data-character="seyeon"] .conversation-message-avatar[data-character="seyeon"]');
    expect(themeCss).toContain('background-image: url("assets/characters/seyeon-portrait-v2.webp")');
    expect(themeCss).toContain('background-size: cover;');
    expect(themeCss).not.toContain('background-size: 142% auto;');
    expect(themeCss).toContain('background-position: center 22%;');
  });

  it('opens a canonical thread and exposes the governed Seyeon Member turn-send path', async () => {
    const [transport, requestContract, apiContract] = await Promise.all([
      readFile(transportPath, 'utf8'),
      readFile(chatRequestContractPath, 'utf8'),
      readFile(apiContractPath, 'utf8'),
    ]);

    expect(apiContract).toContain('### `POST /api/chat`');
    expect(apiContract).toContain('### `GET /api/capabilities`');
    expect(apiContract).toContain('Character/thread resolution은 server가 한다.');
    expect(requestContract).toContain('readonly clientCapability: string;');
    expect(requestContract).toContain('readonly characterId?: string;');

    expect(transport).toContain('createChatOpenClientV1');
    expect(transport).toContain('openForCanonicalCharacter');
    expect(transport).toContain('buildChatThreadUrlV1');
    expect(transport).toContain("window.history.replaceState(window.history.state, '', buildChatThreadUrlV1(threadId))");
    expect(transport).toContain('threadId = opened.threadId');
    expect(transport).toContain('const loaded = await loadRoomState()');
    expect(transport).toContain('roomReady = true');
    expect(transport).not.toContain('window.location.assign(');
    expect(transport).toContain('sendSeyeonBrowserTurnWithReceiptV1');
    const sharedChat = await readFile(new URL('../packages/api-client/src/chat.ts', import.meta.url), 'utf8');
    expect(sharedChat).toContain('/turns');
    expect(sharedChat).toContain('/api/chat/delivery-receipts/');
    expect(transport).toContain('clientTurnId: crypto.randomUUID()');
    expect(transport).toContain("authoritativeCharacterId !== 'seyeon'");
    expect(transport).toContain("activeBearer.kind !== 'member'");
    expect(transport).toContain('await loadRoomState()');
    expect(transport).not.toContain('clientCapability:');
  });

  it('keeps failed submissions in the composer and does not fabricate a reply', async () => {
    const [presentation, transport] = await Promise.all([
      readFile(characterPresentationPath, 'utf8'),
      readFile(transportPath, 'utf8'),
    ]);

    expect(presentation).toContain("new CustomEvent('myeongha:chat-submit'");
    expect(presentation).toContain('cancelable: true');
    expect(presentation).toContain('detail: Object.freeze({ message: value })');
    expect(presentation).not.toContain('detail: Object.freeze({ characterKey, message: value })');
    expect(presentation).not.toContain("messageInput.value = ''");
    expect(presentation).not.toContain('setTimeout');
    expect(presentation).not.toContain('setDialogueText(text)');
    expect(transport).not.toContain('window.MyeongHaCharacterRoom');

    expect(transport).toContain('event.preventDefault()');
    expect(transport).toContain('void ensureRoomReady().then((ready) => {');
    expect(transport).toContain('if (ready) return sendTurn(message.trim())');
    expect(transport).toContain('void ensureRoomReady();');
    expect(transport).toContain('입력한 내용은 그대로 남아 있습니다.');
    expect(transport).toContain('restorePendingDraft()');
    expect(transport).toContain('if (chatIntro) {');
    expect(transport).toContain('chatStream.replaceChildren(chatIntro)');
    expect(transport).toContain("retryButton?.addEventListener('click'");
    expect(transport).toContain("messageInput.value = ''");
    expect(transport).toContain('await loadRoomState()');
  });

  it('keeps unverified continuation context hidden until an authority supplies it', async () => {
    const [runtimeCss, transport] = await Promise.all([
      readFile(chatRuntimeCssPath, 'utf8'),
      readFile(transportPath, 'utf8'),
    ]);

    expect(runtimeCss).toContain('.character-room-context[hidden]');
    expect(transport).toContain('contextPill.hidden = true');
    expect(transport).toContain('Life Thread / 이어지는 이야기 authority is intentionally not inferred');
  });

  it('adapts the room into a compact scene-over-scrollable-chat mobile layout', async () => {
    const css = await readFile(conversationCssPath, 'utf8');

    expect(css).toContain('@media (max-width: 900px)');
    expect(css).toContain('grid-template-rows: 190px minmax(0,1fr)');
    expect(css).toContain('.conversation-message-stream');
    expect(css).toContain('overflow-y: auto');
    expect(css).toContain('.conversation-composer');
    expect(css).toContain('@media (max-width: 640px)');
    expect(css).toContain('grid-template-rows: 166px minmax(0,1fr)');
  });
});
