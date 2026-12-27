import { afterEach, describe, expect, it, vi } from 'vitest';
import { cloudflareAuthRoute, handleCloudflareAuthRequest } from '../cloudflare/member-auth-worker.mjs';
import mainWorker from '../cloudflare/myeongha-worker.mjs';

const cloudflare = 'https://myeongha.gycha0109.workers.dev';
const web = 'https://myeongha-web.gycha0109.workers.dev';
const env = () => ({
  MYEONGHA_AUTH_RATE_LIMIT_SECRET: 'x'.repeat(64),
  MYEONGHA_SUPABASE_URL: 'https://cnsfpcdiyofqvhpcegfc.supabase.co',
  MYEONGHA_SUPABASE_API_KEY: 'a'.repeat(40),
  AUTH_RATE_LIMITER: { limit: vi.fn(async () => ({ success: true })) },
});
const post = (url, data = {}, headers = {}) => new Request(url, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-MyeongHa-Auth-Transport': 'web-cookie-v1',
    ...headers,
  },
  body: JSON.stringify(data),
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('Cloudflare owned Member login', () => {
  it('resolves only exact approved login routes and rejects arbitrary query aliases', () => {
    expect(cloudflareAuthRoute(post(cloudflare + '/api/auth/sign-in'))).toBe('sign-in');
    expect(cloudflareAuthRoute(post(web + '/api/auth/refresh?__myeongha_social_complete=1'))).toBe('social-complete');
    expect(cloudflareAuthRoute(post(web + '/api/auth/refresh?__myeongha_social_complete=0'))).toBe('invalid-query');
    expect(cloudflareAuthRoute(post(cloudflare + '/api/chat'))).toBeNull();
    expect(cloudflareAuthRoute(post('https://evil.example/api/auth/sign-in'))).toBeNull();
    expect(cloudflareAuthRoute(post(cloudflare + '/api/auth/sign-in/'))).toBeNull();
  });

  it('returns 405 on GET and blocks cross-origin browser login', async () => {
    const get = await handleCloudflareAuthRequest(new Request(cloudflare + '/api/auth/sign-in'), env());
    expect(get.status).toBe(405);
    const invalid = await handleCloudflareAuthRequest(post(cloudflare + '/api/auth/sign-in', {}, { Origin: 'https://evil.example' }), env());
    expect(invalid.status).toBe(403);
  });

  it('requires active rate limiting and does not leak a secret on failure', async () => {
    const res = await handleCloudflareAuthRequest(post(cloudflare + '/api/auth/sign-in'), {});
    expect(res.status).toBe(503);
    expect(JSON.stringify(await res.json())).not.toContain('MYEONGHA_AUTH_RATE_LIMIT_SECRET');
  });

  it('parses invalid credentials input as 400 after passing Cloudflare admission', async () => {
    const res = await handleCloudflareAuthRequest(post(cloudflare + '/api/auth/sign-in'), env());
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('INVALID_REQUEST');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('uses the existing guarded Supabase password login and HttpOnly cookie', async () => {
    const calls = [];
    vi.stubGlobal('fetch', async (input) => {
      const url = String(input);
      calls.push(url);
      if (url.startsWith('https://api.pwnedpasswords.com/range/')) {
        return new Response('00000000000000000000000000000000000:1\n', { status: 200 });
      }
      if (url.includes('/auth/v1/token?grant_type=password')) {
        return Response.json({
          access_token: 'test-access-token',
          refresh_token: 'test-refresh-token',
          expires_in: 3600,
          user: { id: 'user1', email: 'login@example.org' },
        });
      }
      throw new Error('Unexpected upstream path');
    });
    const r = await handleCloudflareAuthRequest(post(cloudflare + '/api/auth/sign-in', {
      email: 'login@example.org', password: 'synthetic-nonreal-password',
    }), env());
    expect(r.status).toBe(200);
    const data = await r.json();
    expect(data.data.status).toBe('authenticated');
    expect(data.data.session.accessToken).toBe('test-access-token');
    expect(data.data.session.refreshToken).toBeUndefined();
    expect(r.headers.get('set-cookie')).toContain('HttpOnly');
    expect(r.headers.get('set-cookie')).toContain('SameSite=Strict');
    expect(calls.some(x => x.includes('/auth/v1/token?grant_type=password'))).toBe(true);
  });

  it('keeps sign-up confirmation on the Cloudflare origin', async () => {
    const calls = [];
    vi.stubGlobal('fetch', async (input) => {
      const url = String(input); calls.push(url);
      if (url.startsWith('https://api.pwnedpasswords.com/range/')) {
        return new Response('00000000000000000000000000000000000:1\n', { status: 200 });
      }
      if (url.includes('/auth/v1/signup?')) {
        return Response.json({ user: { email: 'new@example.org', id: 'new1' } }, { status: 200 });
      }
      throw new Error('Unexpected upstream path');
    });
    const r = await handleCloudflareAuthRequest(post(cloudflare + '/api/auth/sign-up', {
      email: 'new@example.org', password: 'synthetic-nonreal-password', next: 'chat.html',
    }), env());
    expect(r.status).toBe(200);
    const signup = calls.find(x => x.includes('/auth/v1/signup?'));
    expect(signup).toBeDefined();
    const redirect = new URL(new URL(signup).searchParams.get('redirect_to'));
    expect(redirect.origin).toBe(cloudflare);
    expect(redirect.pathname).toBe('/auth.html');
    expect(redirect.searchParams.get('next')).toBe('chat.html');
  });

  it.each(['recover-password', 'reset-password'])('dispatches %s at native Cloudflare admission and fails closed', async (action) => {
    const url = cloudflare + '/api/auth/' + action;
    const bindings = env();
    expect(cloudflareAuthRoute(post(url))).toBe(action);
    const headers = { Origin: cloudflare, 'Sec-Fetch-Site': 'same-origin', 'CF-Connecting-IP': '192.0.2.1' };
    const upstream = vi.fn();
    vi.stubGlobal('fetch', upstream);
    const rejected = await mainWorker.fetch(post(url, {}, { ...headers, Origin: 'https://evil.example' }), bindings);
    expect(rejected.status).toBe(403);
    const badQuery = await mainWorker.fetch(post(url + '?x=1', {}, headers), bindings);
    expect(badQuery.status).toBe(400);
    expect(bindings.AUTH_RATE_LIMITER.limit).not.toHaveBeenCalled();
    expect(upstream).not.toHaveBeenCalled();
    const noLimiter = await mainWorker.fetch(post(url, {}, headers), { ...bindings, AUTH_RATE_LIMITER: undefined });
    expect(noLimiter.status).toBe(503);
    expect((await noLimiter.json()).error.code).toBe('AUTH_RATE_LIMIT_UNAVAILABLE');
    bindings.AUTH_RATE_LIMITER.limit.mockResolvedValue({ success: false });
    const limited = await mainWorker.fetch(post(url, {}, headers), bindings);
    expect(limited.status).toBe(429);
    expect(bindings.AUTH_RATE_LIMITER.limit).toHaveBeenCalledWith({ key: expect.stringMatching(new RegExp('^' + action + ':[a-f0-9]{24}$')) });
    expect(upstream).not.toHaveBeenCalled();
  });

  it('recovery sends and resets through the native limiter without PostgreSQL or Vercel headers', async () => {
    const bindings = env();
    const calls = [];
    vi.stubGlobal('fetch', async (input, init) => {
      const url = new URL(String(input));
      calls.push(url.pathname);
      if (url.hostname === 'api.pwnedpasswords.com') return new Response('00000000000000000000000000000000000:1\n');
      if (url.pathname === '/auth/v1/recover') {
        expect(url.searchParams.get('redirect_to')).toBe(cloudflare + '/recover.html');
        return Response.json({});
      }
      if (url.pathname === '/auth/v1/verify') {
        expect(JSON.parse(init.body).type).toBe('recovery');
        return Response.json({ access_token: 'fixture-access', refresh_token: 'fixture-refresh', expires_in: 3600 });
      }
      if (url.pathname === '/auth/v1/user' || url.pathname === '/auth/v1/logout') return Response.json({});
      throw new Error('Unexpected upstream path');
    });
    const headers = { Origin: cloudflare, 'Sec-Fetch-Site': 'same-origin', 'CF-Connecting-IP': '192.0.2.1' };
    const recovery = await mainWorker.fetch(post(cloudflare + '/api/auth/recover-password', { email:'fixture@example.test' }, headers), bindings);
    expect(recovery.status).toBe(200);
    expect(await recovery.json()).toEqual({ ok: true, data: { status: 'requested' } });
    const reset = await mainWorker.fetch(post(cloudflare + '/api/auth/reset-password', { tokenHash: 'a'.repeat(64), password: 'synthetic-nonreal-password' }, headers), bindings);
    expect(reset.status).toBe(200);
    expect(await reset.json()).toEqual({ ok: true, data: { status: 'reset' } });
    expect(reset.headers.has('set-cookie')).toBe(false);
    expect(bindings.AUTH_RATE_LIMITER.limit).toHaveBeenCalledTimes(2);
    expect(calls).toContain('/auth/v1/recover');
    expect(calls).toContain('/auth/v1/verify');
    expect(calls).toContain('/auth/v1/user');
    expect(calls).toContain('/auth/v1/logout');
  });

  it('keeps chat room creation behind the existing authenticated server authority', async () => {
    const res = await mainWorker.fetch(post(cloudflare + '/api/chat'), {});
    expect(res.status).not.toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
});
