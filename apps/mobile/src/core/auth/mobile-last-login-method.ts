export type MobileLastLoginMethod = 'email' | 'google' | 'kakao' | 'naver';
export const MOBILE_LAST_LOGIN_METHOD_KEY = 'myeongha.last-login-method.v1';
export function normalizeMobileLastLoginMethod(value: unknown): MobileLastLoginMethod | null {
  return value === 'email' || value === 'google' || value === 'kakao' || value === 'naver' ? value : null;
}
export function mobileLastLoginLabel(locale: string): string {
  return ({ 'ko-KR': '\uCD5C\uADFC \uC0AC\uC6A9', 'en-US': 'Last used', 'ja-JP': '\u524D\u56DE\u5229\u7528', 'zh-CN': '\u6700\u8FD1\u4F7F\u7528', 'zh-TW': '\u6700\u8FD1\u4F7F\u7528' } as Record<string,string>)[locale] ?? 'Last used';
}
