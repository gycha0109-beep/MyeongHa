import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { normalizeMobileLastLoginMethod, mobileLastLoginLabel, MOBILE_LAST_LOGIN_METHOD_KEY } from '../apps/mobile/src/core/auth/mobile-last-login-method';
const source=readFileSync(new URL('../apps/mobile/src/features/my/use-mobile-member-auth.tsx',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const ui=readFileSync(new URL('../apps/mobile/src/features/my/MyComponents.tsx',import.meta.url),'utf8');
describe('remember successful login method only',()=>{
  it('accepts only provider enums and no account data',()=>{
    for(const value of ['email','google','kakao','naver'])expect(normalizeMobileLastLoginMethod(value)).toBe(value);
    for(const value of [undefined,null,'test@example.com','password','GOOGLE',{},1])expect(normalizeMobileLastLoginMethod(value)).toBeNull();
    expect(MOBILE_LAST_LOGIN_METHOD_KEY).toBe('myeongha.last-login-method.v1');
  });
  it('contains labels for all five locales',()=>{
    for(const locale of ['ko-KR','en-US','ja-JP','zh-CN','zh-TW'])expect(mobileLastLoginLabel(locale).length).toBeGreaterThan(1);
  });
  it('records only after successful native sign-in or authenticated social callback',()=>{
    expect(source).toContain("await nativeMobileRuntimeV1.memberSession.signIn(email, password);\n      await rememberSuccessfulLogin('email');");
    expect(source.indexOf("if (result.kind === 'cancelled')")).toBeLessThan(source.indexOf('await rememberSuccessfulLogin(result.provider)'));
    expect(source.match(/await rememberSuccessfulLogin\(/g)?.length).toBe(2);
    expect(source).toContain('SecureStore.setItemAsync(MOBILE_LAST_LOGIN_METHOD_KEY, method)');
  });
  it('retains password reset, removes ID entry, and gates badge by matching provider',()=>{
    expect(ui).not.toContain('member-find-id');
    expect(ui).toContain('member-find-password');
    expect(ui).toContain('/recover.html?mode=password&lang=');
    expect(ui).toContain('const recent=lastLoginMethod===provider');
    expect(ui).toContain("lastLoginMethod==='email'");
  });
});
