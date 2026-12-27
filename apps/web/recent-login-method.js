const RECENT_LOGIN_KEY = 'myeongha.recentLoginMethod.v1';
const METHODS = new Set(['email', 'google', 'kakao', 'naver']);

/** @returns {'email'|'google'|'kakao'|'naver'|null} */
export function readRecentLoginMethod() {
  try {
    const value = localStorage.getItem(RECENT_LOGIN_KEY);
    return METHODS.has(value) ? /** @type {'email'|'google'|'kakao'|'naver'} */ (value) : null;
  } catch { return null; }
}

export function rememberSuccessfulLoginMethod(method) {
  if (!METHODS.has(method)) return;
  try { localStorage.setItem(RECENT_LOGIN_KEY, method); } catch { /* display preference only */ }
}
