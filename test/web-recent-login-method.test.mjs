import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  current: null,
  pending: null,
  signIn: vi.fn(),
  signUp: vi.fn(),
  social: vi.fn(),
}));
vi.mock('../apps/web/product-auth.js', () => ({
  ProductAuthError: class extends Error { constructor(code, message) { super(message); this.code = code; } },
  clearPromotedGuestBearer: vi.fn(), clearWebSocialAuthPending: vi.fn(), ensureGuestBearer: vi.fn(),
  invalidateGuestSession: vi.fn(), invalidateMemberSession: vi.fn(), normalizeGuestBearer: vi.fn(),
  readGuestBearer: () => null, readMemberSession: () => fixture.current, readWebSocialAuthPending: () => fixture.pending,
  signInWithPassword: fixture.signIn, signInWithSocialRefreshToken: fixture.social,
  signUpWithPassword: fixture.signUp, writeWebSocialAuthPending: () => true,
}));
const KEY = 'myeongha.recentLoginMethod.v1';
const origin = 'https://myeongha.gycha0109.workers.dev';
const session = { accessToken: 'fixture-session', user: { email: null } };
let store, adapter, helper, create;
function locationAt(path) {
  const url = new URL(path, origin);
  vi.stubGlobal('location', { href: url.href, origin: url.origin, assign: vi.fn() });
}
beforeEach(async () => {
  vi.resetModules();
  fixture.current = null; fixture.pending = null;
  fixture.signIn.mockReset(); fixture.signUp.mockReset(); fixture.social.mockReset();
  store = new Map();
  vi.stubGlobal('localStorage', { getItem: k => store.get(k) ?? null, setItem: (k,v) => store.set(k,v), removeItem: k => store.delete(k), get length(){return store.size}, key: i => [...store.keys()][i] ?? null });
  vi.stubGlobal('history', { replaceState: vi.fn() });
  locationAt('/auth.html');
  adapter = { setMode: vi.fn(), setBusy: vi.fn(), setStatus: vi.fn() };
  helper = await import('../apps/web/recent-login-method.js');
  ({createAuthPageController: create} = await import('../apps/web/auth-page.js'));
});
afterEach(() => vi.unstubAllGlobals());

describe('browser-local recent sign-in method', () => {
  it('never stores an unrecognized value or personal data, including absent or blocked storage', () => {
    expect(helper.readRecentLoginMethod()).toBeNull();
    helper.rememberSuccessfulLoginMethod('fixture@example.test');
    expect(store.has(KEY)).toBe(false);
    store.set(KEY, 'unknown');
    expect(helper.readRecentLoginMethod()).toBeNull();
    for(const method of ['email','google','kakao','naver']) {
      helper.rememberSuccessfulLoginMethod(method);
      expect(helper.readRecentLoginMethod()).toBe(method);
      expect(store.get(KEY)).toBe(method);
    }
    vi.stubGlobal('localStorage',{getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}});
    expect(helper.readRecentLoginMethod()).toBeNull();
    expect(()=>helper.rememberSuccessfulLoginMethod('email')).not.toThrow();
  });
  it('records a successful actual email sign-in, but never a failed or superseded sign-in', async () => {
    const c=create(adapter);
    helper.rememberSuccessfulLoginMethod('google');
    fixture.signIn.mockRejectedValueOnce(Error('invalid'));
    await c.submit({email:'fixture@example.test',password:'fixture',confirmation:''});
    expect(store.get(KEY)).toBe('google');
    fixture.signIn.mockResolvedValueOnce(session);
    await c.submit({email:'fixture@example.test',password:'fixture',confirmation:''});
    expect(store.get(KEY)).toBe('google');
    fixture.signIn.mockImplementationOnce(async()=>{fixture.current=session;return session;});
    await c.submit({email:'fixture@example.test',password:'fixture',confirmation:''});
    expect(store.get(KEY)).toBe('email');
    c.dispose();
  });
  it('does not replace the previous method merely from sign-up, even when signup returns a session', async () => {
    helper.rememberSuccessfulLoginMethod('naver');
    const c=create(adapter);c.selectMode('sign-up');
    fixture.signUp.mockImplementationOnce(async()=>{fixture.current=session;return {status:'authenticated',session};});
    await c.submit({email:'fixture@example.test',password:'fixture',confirmation:'fixture'});
    expect(store.get(KEY)).toBe('naver');c.dispose();
  });
  it('does not remember a social click before provider verification', async () => {
    helper.rememberSuccessfulLoginMethod('email');
    const c=create(adapter);
    vi.stubGlobal('fetch',vi.fn(async()=>Response.json({ok:true,data:{provider:'google',authorizationUrl:'https://cnsfpcdiyofqvhpcegfc.supabase.co/auth/v1/authorize',state:'synthetic-state-1234',expiresAt:new Date(Date.now()+60000).toISOString()}})));
    await c.startSocial('google');
    expect(location.assign).toHaveBeenCalled();expect(store.get(KEY)).toBe('email');c.dispose();
  });
  it.each(['google','kakao','naver'])('remembers %s only after verified callback completes', async provider => {
    helper.rememberSuccessfulLoginMethod('email');
    const state='synthetic-state-1234';
    fixture.pending={provider,state,guestBearer:null,next:'hall.html',rememberLoginMethod:true};
    locationAt('/auth.html?social=callback&state='+state+'#refresh_token=fixture-refresh');
    fixture.social.mockImplementationOnce(async()=>{fixture.current=session;return session;});
    const c=create(adapter);
    await vi.waitFor(()=>expect(store.get(KEY)).toBe(provider));
    expect(fixture.social).toHaveBeenCalledTimes(1);c.dispose();
  });
  it('does not remember a social flow started from the signup tab', async () => {
    helper.rememberSuccessfulLoginMethod('email');
    fixture.pending={provider:'google',state:'synthetic-state-1234',guestBearer:null,next:'hall.html',rememberLoginMethod:false};
    locationAt('/auth.html?social=callback&state=synthetic-state-1234#refresh_token=fixture-refresh');
    fixture.social.mockImplementationOnce(async()=>{fixture.current=session;return session;});
    const c=create(adapter);
    await vi.waitFor(()=>expect(adapter.setBusy).toHaveBeenLastCalledWith(false,'sign-in'));
    expect(fixture.social).toHaveBeenCalledTimes(1);
    expect(store.get(KEY)).toBe('email');c.dispose();
  });
  it('does not record rejected or mismatched callback', async () => {
    helper.rememberSuccessfulLoginMethod('email');
    fixture.pending={provider:'google',state:'synthetic-state-1234',guestBearer:null,next:'hall.html',rememberLoginMethod:true};
    locationAt('/auth.html?social=callback&state=invalid#refresh_token=fixture-refresh');
    const rejected=create(adapter);
    expect(fixture.social).not.toHaveBeenCalled();expect(store.get(KEY)).toBe('email');rejected.dispose();
    locationAt('/auth.html?social=callback&state=synthetic-state-1234#refresh_token=fixture-refresh');
    fixture.social.mockRejectedValueOnce(Error('provider rejected'));
    const failed=create(adapter);
    await vi.waitFor(()=>expect(adapter.setBusy).toHaveBeenLastCalledWith(false,'sign-in'));
    expect(store.get(KEY)).toBe('email');failed.dispose();
  });
});
