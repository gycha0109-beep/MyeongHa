import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { normalizeUiLocale, UI_LOCALE_STORAGE_KEY } from '../../ui-i18n.js';
import type { WebUiLocale } from '../../ui-i18n.js';
import { readMemberSession, PRODUCT_AUTH_STORAGE_V1 } from '../../product-auth.js';
import { dailyZodiacFortuneV1 } from '../../../../packages/domain/src/daily-zodiac.js';
import { loadDailyZodiacV1, type DailyZodiacStateV1 } from './daily-zodiac-authority.js';

const copy = {
  'ko-KR': ['오늘의 띠별 운세','출생 정보를 등록하면 오늘의 띠별 운세를 볼 수 있어요.','운세 닫기','띠별 운세를 확인하고 있어요…','로그인하고 출생 정보를 등록하면 매일 나의 띠별 운세를 볼 수 있어요.','출생 정보를 등록하고 오늘의 운세를 확인해 보세요.','출생 시간에 따라 띠가 달라질 수 있어요. 출생 정보를 다시 확인해 주세요.','운세를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.','로그인 / 회원가입','출생 정보 등록','출생 정보 확인','다시 시도','한국시간 기준 · 개인 사주 해설과는 별개의 전통적 참고 운세입니다.'],
  'en-US': ['Daily zodiac fortune','Add your birth details to read your daily zodiac fortune.','Close fortune','Checking your zodiac…','Sign in and add your birth details to read your zodiac fortune every day.','Add your birth details to see today’s fortune.','Your zodiac may depend on your birth time. Please review your birth details.','Could not load your fortune. Please try again shortly.','Sign in / Register','Add birth details','Review birth details','Try again','Korean time · Traditional guidance, separate from personal birth-chart readings.'],
  'ja-JP': ['今日の十二支運勢','出生情報を登録すると、今日の十二支運勢を読めます。','運勢を閉じる','十二支を確認しています…','ログインして出生情報を登録すると、毎日の十二支運勢を読めます。','出生情報を登録して今日の運勢を確認しましょう。','出生時刻によって十二支が変わる場合があります。出生情報をご確認ください。','運勢を確認できませんでした。しばらくしてから再試行してください。','ログイン・新規登録','出生情報を登録','出生情報を確認','再試行','韓国時間基準 · 個人の鑑定とは別の伝統的な参考運勢です。'],
  'zh-TW': ['今日生肖運勢','登記出生資訊即可查看今日生肖運勢。','關閉運勢','正在確認生肖…','登入並登記出生資訊，即可每天查看自己的生肖運勢。','登記出生資訊，查看今天的運勢。','生肖可能隨出生時間而異，請再次確認出生資訊。','暫時無法讀取運勢，請稍後重試。','登入 / 註冊','登記出生資訊','確認出生資訊','重試','以韓國時間為準 · 傳統參考運勢，與個人命盤解讀分開。'],
  'zh-CN': ['今日生肖运势','登记出生信息即可查看今日生肖运势。','关闭运势','正在确认生肖…','登录并登记出生信息，即可每天查看自己的生肖运势。','登记出生信息，查看今天的运势。','生肖可能随出生时间而异，请再次确认出生信息。','暂时无法读取运势，请稍后重试。','登录 / 注册','登记出生信息','确认出生信息','重试','以韩国时间为准 · 传统参考运势，与个人命盘解读分开。'],
} as const;

export function dailyZodiacUiV1(locale: WebUiLocale) {
  const [title, subtitle, close, loading, guest, birth, ambiguous, error, login, register, review, retry, footnote] = copy[locale] ?? copy['ko-KR'];
  return { title, subtitle, close, loading, guest, birth, ambiguous, error, login, register, review, retry, footnote };
}

function savedLocale(): WebUiLocale {
  try { return normalizeUiLocale(window.localStorage.getItem(UI_LOCALE_STORAGE_KEY)); }
  catch { return 'ko-KR'; }
}

export function DailyZodiac() {
  const [revealed, setRevealed] = useState(false);
  const [state, setState] = useState<DailyZodiacStateV1>({ kind: 'loading' });
  const [locale, setLocale] = useState<WebUiLocale>(savedLocale);
  const [now, setNow] = useState(() => Date.now());
  const generation = useRef(0);
  const owner = useRef<string | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const ui = dailyZodiacUiV1(locale);
  function memberId() {
    try { return readMemberSession()?.user?.id ?? null; } catch { return null; }
  }
  function load() {
    const request = ++generation.current;
    owner.current = memberId();
    setState({ kind: 'loading' });
    void loadDailyZodiacV1().then(value => {
      if (generation.current !== request) return;
      if (owner.current !== memberId()) { setState({ kind: 'guest' }); return; }
      setNow(Date.now());
      setState(value);
    });
  }
  useEffect(() => {
    const open = () => {
      const active = document.activeElement;
      openerRef.current = active instanceof HTMLElement ? active : null;
      setRevealed(true);
      load();
    };
    document.addEventListener('myeongha:open-daily-zodiac', open);
    return () => { ++generation.current; document.removeEventListener('myeongha:open-daily-zodiac', open); };
  }, []);
  useEffect(() => {
    const onLocaleChange = (event: Event) => setLocale(normalizeUiLocale((event as CustomEvent<{ locale: string }>).detail?.locale));
    const onAuthChange = () => {
      if (owner.current === memberId()) return;
      ++generation.current;
      owner.current = null;
      setState({ kind: 'guest' });
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === PRODUCT_AUTH_STORAGE_V1.memberSession || event.key === null) onAuthChange();
    };
    document.addEventListener('myeongha:localechange', onLocaleChange);
    window.addEventListener(PRODUCT_AUTH_STORAGE_V1.changedEvent, onAuthChange);
    window.addEventListener('storage', onStorage);
    return () => {
      document.removeEventListener('myeongha:localechange', onLocaleChange);
      window.removeEventListener(PRODUCT_AUTH_STORAGE_V1.changedEvent, onAuthChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  function closeReveal() {
    ++generation.current;
    setRevealed(false);
    setState({ kind: 'loading' });
    openerRef.current?.focus();
  }
  useEffect(() => {
    if (!revealed) return;
    closeRef.current?.focus();
    const syncClock = () => setNow(Date.now());
    const timer = window.setInterval(syncClock, 1000);
    document.addEventListener('visibilitychange', syncClock);
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); closeReveal(); }
      if (event.key === 'Tab') {
        const items = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]') ?? []);
        if (items.length === 0) return;
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', syncClock); document.removeEventListener('keydown', onKeyDown); };
  }, [revealed]);

  const result = state.kind === 'ready' && state.memberId === memberId()
    ? dailyZodiacFortuneV1(state.branch, locale, new Date(now + state.clockOffset)) : null;
  const text = result?.text ?? (state.kind === 'ready' ? ui.error : ui[state.kind]);
  return revealed && typeof document !== 'undefined' ? createPortal(
    <div className="daily-zodiac-overlay" data-ui-react-owned>
      <button type="button" className="daily-zodiac-backdrop" tabIndex={-1} aria-label={ui.close} onClick={closeReveal} />
      <section ref={dialogRef} className="daily-zodiac-reveal" role="dialog" aria-modal="true" aria-labelledby="daily-zodiac-reveal-title" aria-describedby="daily-zodiac-reveal-message">
        <header className="daily-zodiac-reveal-head">
          <div><span className="daily-zodiac-eyebrow">DAILY ZODIAC</span><h2 id="daily-zodiac-reveal-title">{ui.title}</h2></div>
          <button ref={closeRef} className="daily-zodiac-reveal-close" type="button" aria-label={ui.close} onClick={closeReveal}>×</button>
        </header>
        <div className="daily-zodiac-reveal-stage" data-scroll-animation-slot>
          <div className="daily-zodiac-reveal-paper">
            <span className="daily-zodiac-reveal-ornament" aria-hidden="true">✦</span>
            {result && <p className="daily-zodiac-date">{result.date} · {result.zodiac}</p>}
            <p id="daily-zodiac-reveal-message" className="daily-zodiac-reveal-message" aria-live="polite">{text}</p>
            {state.kind === 'guest' && <a className="daily-zodiac-action" href="auth.html?next=hall.html">{ui.login}</a>}
            {state.kind === 'birth' && <a className="daily-zodiac-action" href="birth.html">{ui.register}</a>}
            {state.kind === 'ambiguous' && <a className="daily-zodiac-action" href="my.html#my-birth-title">{ui.review}</a>}
            {state.kind === 'error' && <button type="button" className="daily-zodiac-action" onClick={load}>{ui.retry}</button>}
            <span className="daily-zodiac-reveal-ornament" aria-hidden="true">◇</span>
          </div>
        </div>
        <p className="daily-zodiac-footnote">{ui.footnote}</p>
      </section>
    </div>, document.body,
  ) : null;
}
