import {
  MYEONGHA_PRODUCTION_SUPABASE_ORIGIN,
  PRODUCTION_USER_DATA_RUNTIME_ENV_V1,
  type ProductionUserDataRuntimeEnvV1,
} from './production-user-data-runtime-config.js';
import {
  createIngressRequestBodyCompletionDeadlineLeaseV1,
  IngressRequestBodyCompletionDeadlineExceededV1,
} from './ingress-request-body-deadline.js';
import { fetchSupabaseAuthWithDeadlineV1 } from './supabase-auth-upstream-deadline.js';
import {
  clearMemberRefreshCookieV1,
  readMemberRefreshCookieV1,
  setMemberRefreshCookieV1,
} from './member-refresh-cookie.js';
import {
  SUPABASE_AUTH_JSON_RESPONSE_MAXIMUM_BYTES_V1,
  UpstreamJsonResponseTooLargeV1,
  readBoundedUpstreamJsonTextV1,
} from './upstream-json-response-resource.js';
import {
  createPwnedPasswordCompromiseGuardV1,
  type PasswordCompromiseGuardPortV1,
} from './breached-password-guard.js';

const NO_STORE = 'no-store' as const;
const MAX_AUTH_BODY_BYTES = 16_384;
const JSON_HEADERS = Object.freeze({
  Accept: 'application/json',
  'Content-Type': 'application/json',
} as const);
const MYEONGHA_PRODUCTION_WEB_ORIGIN = 'https://myeongha.gycha0109.workers.dev' as const;
const MYEONGHA_AUTH_WEB_ORIGINS = new Set([
  MYEONGHA_PRODUCTION_WEB_ORIGIN,
  'https://myeongha-web.gycha0109.workers.dev',
]);
const WEB_AUTH_TRANSPORT_HEADER_V1 = 'x-myeongha-auth-transport' as const;
const WEB_AUTH_TRANSPORT_VALUE_V1 = 'web-cookie-v1' as const;
const ALLOWED_AUTH_NEXT_PAGES = new Set([
  'hall.html',
  'reading.html',
  'reading-detail.html',
  'reading-trial.html',
  'reading-trial-detail.html',
  'chat-hub.html',
  'chat.html',
  'records.html',
  'my.html',
]);

export type SupabaseAuthActionV1 =
  | 'sign-in'
  | 'sign-up'
  | 'recover-password'
  | 'reset-password'
  | 'refresh'
  | 'social-complete'
  | 'sign-out';

interface AuthProxyConfigV1 {
  readonly supabaseOrigin: typeof MYEONGHA_PRODUCTION_SUPABASE_ORIGIN;
  readonly supabaseApiKey: string;
}

interface AuthSessionV1 {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAt: string;
  readonly tokenType: 'bearer';
  readonly user: Readonly<{
    id: string | null;
    email: string | null;
  }>;
}

function response(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': NO_STORE },
  });
}

function clientSession(session: AuthSessionV1) {
  return Object.freeze({
    accessToken: session.accessToken,
    expiresAt: session.expiresAt,
    tokenType: session.tokenType,
    user: session.user,
  });
}

function usesWebCookieTransport(request: Request): boolean {
  return request.headers.get(WEB_AUTH_TRANSPORT_HEADER_V1) === WEB_AUTH_TRANSPORT_VALUE_V1;
}

function authenticatedResponse(
  session: AuthSessionV1,
  extraData: Readonly<Record<string, unknown>> = {},
  webCookieTransport = false,
): Response {
  const result = response({
    ok: true,
    data: {
      status: 'authenticated',
      session: webCookieTransport ? clientSession(session) : session,
      ...extraData,
    },
  });
  return webCookieTransport
    ? setMemberRefreshCookieV1(result, session.refreshToken)
    : result;
}

function errorResponse(code: string, status: number): Response {
  return response(
    {
      ok: false,
      error: {
        code,
        messageKey: `auth.${code.toLowerCase()}`,
        retryable: status >= 500,
      },
    },
    status,
  );
}

function parseConfig(env: ProductionUserDataRuntimeEnvV1): AuthProxyConfigV1 {
  const rawUrl = env[PRODUCTION_USER_DATA_RUNTIME_ENV_V1.supabaseUrl];
  const rawKey = env[PRODUCTION_USER_DATA_RUNTIME_ENV_V1.supabaseApiKey];
  if (typeof rawUrl !== 'string' || rawUrl.trim() !== MYEONGHA_PRODUCTION_SUPABASE_ORIGIN) {
    throw new Error('Auth proxy Supabase origin is not the governed production project.');
  }
  if (typeof rawKey !== 'string' || rawKey.trim().length < 20) {
    throw new Error('Auth proxy Supabase API key is unavailable.');
  }
  return Object.freeze({
    supabaseOrigin: MYEONGHA_PRODUCTION_SUPABASE_ORIGIN,
    supabaseApiKey: rawKey.trim(),
  });
}

async function readObjectBody(request: Request): Promise<Record<string, unknown> | null> {
  const stream = request.body;
  const length = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(length) && length > MAX_AUTH_BODY_BYTES) {
    if (stream !== null) void stream.cancel().catch(() => undefined);
    return null;
  }

  if (stream === null) return null;

  const reader = stream.getReader();
  const deadline = createIngressRequestBodyCompletionDeadlineLeaseV1();
  const buffer = new Uint8Array(MAX_AUTH_BODY_BYTES);
  let totalBytes = 0;

  try {
    for (;;) {
      const { done, value } = await deadline.waitFor(reader.read());
      if (done) break;
      if (value === undefined || value.byteLength === 0) continue;
      if (value.byteLength > MAX_AUTH_BODY_BYTES - totalBytes) {
        return null;
      }
      buffer.set(value, totalBytes);
      totalBytes += value.byteLength;
    }
  } catch (error) {
    if (error instanceof IngressRequestBodyCompletionDeadlineExceededV1) throw error;
    return null;
  } finally {
    deadline.release();
    try {
      void reader.cancel().catch(() => undefined);
    } catch {
    } finally {
      try {
        reader.releaseLock();
      } catch {
      }
    }
  }

  try {
    const value: unknown = JSON.parse(
      new TextDecoder().decode(buffer.subarray(0, totalBytes)),
    );
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function readRequiredString(
  body: Record<string, unknown>,
  field: string,
  maximum: number,
): string | null {
  const value = body[field];
  if (typeof value !== 'string' || value.length === 0 || value.length > maximum) return null;
  return value;
}

function normalizeEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  if (email.length < 3 || email.length > 320 || !email.includes('@')) return null;
  return email;
}

function normalizeAuthNext(value: unknown, authOrigin: string = MYEONGHA_PRODUCTION_WEB_ORIGIN): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2048) return 'hall.html';
  try {
    const resolved = new URL(value, `${authOrigin}/auth.html`);
    if (resolved.origin !== authOrigin) return 'hall.html';
    const page = resolved.pathname.split('/').pop() ?? '';
    if (!ALLOWED_AUTH_NEXT_PAGES.has(page)) return 'hall.html';
    return `${page}${resolved.search}${resolved.hash}`;
  } catch {
    return 'hall.html';
  }
}

function signupRedirectPath(body: Record<string, unknown>, request: Request, approvedWebOrigin?: string): string {
  const requestOrigin = new URL(request.url).origin;
  // Only a server-admitted same-origin Cloudflare host may override the
  // legacy Vercel callback. An arbitrary client redirect is never authority.
  const exactApproved = approvedWebOrigin === requestOrigin &&
    requestOrigin.startsWith('https://') &&
    new URL(requestOrigin).port === '';
  const authOrigin = MYEONGHA_AUTH_WEB_ORIGINS.has(requestOrigin) ||
    (approvedWebOrigin !== undefined && exactApproved)
    ? requestOrigin : MYEONGHA_PRODUCTION_WEB_ORIGIN;
  const redirect = new URL('/auth.html', authOrigin);
  redirect.searchParams.set('confirmed', '1');
  redirect.searchParams.set('next', normalizeAuthNext(body.next, authOrigin));
  return `/auth/v1/signup?redirect_to=${encodeURIComponent(redirect.toString())}`;
}

function readUser(value: unknown): { id: string | null; email: string | null } {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return { id: null, email: null };
  }
  const record = value as Record<string, unknown>;
  return {
    id: typeof record.id === 'string' && record.id.length > 0 ? record.id : null,
    email: typeof record.email === 'string' && record.email.length > 0 ? record.email : null,
  };
}

function normalizeSession(payload: unknown): AuthSessionV1 | null {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const root = payload as Record<string, unknown>;
  const nested = root.session;
  const session = nested !== null && typeof nested === 'object' && !Array.isArray(nested)
    ? (nested as Record<string, unknown>)
    : root;
  const accessToken = session.access_token;
  const refreshToken = session.refresh_token;
  if (
    typeof accessToken !== 'string' || accessToken.length === 0 ||
    typeof refreshToken !== 'string' || refreshToken.length === 0
  ) {
    return null;
  }

  const expiresAtRaw = session.expires_at;
  const expiresInRaw = session.expires_in;
  let expiresAtMs: number;
  if (typeof expiresAtRaw === 'number' && Number.isFinite(expiresAtRaw)) {
    expiresAtMs = expiresAtRaw * 1000;
  } else if (typeof expiresInRaw === 'number' && Number.isFinite(expiresInRaw)) {
    expiresAtMs = Date.now() + Math.max(1, expiresInRaw) * 1000;
  } else {
    expiresAtMs = Date.now() + 3600_000;
  }

  return Object.freeze({
    accessToken,
    refreshToken,
    expiresAt: new Date(expiresAtMs).toISOString(),
    tokenType: 'bearer' as const,
    user: Object.freeze(readUser(session.user ?? root.user ?? root)),
  });
}

function cancelUnusedResponseBody(response: Response): void {
  if (response.body === null) return;
  void response.body.cancel().catch(() => undefined);
}

async function callSupabase(
  config: AuthProxyConfigV1,
  path: string,
  init: Omit<RequestInit, 'signal'>,
  responseMode: 'json' | 'status-only' = 'json',
): Promise<{ response: Response; payload: unknown }> {
  const deadline = await fetchSupabaseAuthWithDeadlineV1(
    globalThis.fetch,
    `${config.supabaseOrigin}${path}`,
    {
      ...init,
      headers: {
        ...JSON_HEADERS,
        apikey: config.supabaseApiKey,
        ...(init.headers ?? {}),
      },
      cache: 'no-store',
    },
  );

  try {
    if (!deadline.response.ok) {
      cancelUnusedResponseBody(deadline.response);
      return { response: deadline.response, payload: null };
    }

    if (responseMode === 'status-only') {
      cancelUnusedResponseBody(deadline.response);
      return { response: deadline.response, payload: null };
    }

    let payload: unknown = null;
    try {
      const text = await readBoundedUpstreamJsonTextV1(deadline.response, {
        maximumBodyBytes: SUPABASE_AUTH_JSON_RESPONSE_MAXIMUM_BYTES_V1,
        signal: deadline.signal,
      });
      payload = JSON.parse(text) as unknown;
    } catch (error) {
      if (error instanceof UpstreamJsonResponseTooLargeV1) throw error;
      if (deadline.signal.aborted) throw error;
      payload = null;
    }
    return { response: deadline.response, payload };
  } finally {
    deadline.release();
  }
}

function upstreamError(action: SupabaseAuthActionV1, status: number): Response {
  if (status === 429) return errorResponse('RATE_LIMITED', 429);
  if (action === 'sign-in' && (status === 400 || status === 401 || status === 422)) {
    return errorResponse('INVALID_CREDENTIALS', 401);
  }
  if (action === 'sign-up' && (status === 400 || status === 409 || status === 422)) {
    return errorResponse('SIGN_UP_REJECTED', 422);
  }
  if (action === 'refresh' && (status === 400 || status === 401 || status === 422)) {
    return errorResponse('SESSION_EXPIRED', 401);
  }
  if (action === 'sign-out' && (status === 401 || status === 403)) {
    return errorResponse('SESSION_EXPIRED', 401);
  }
  return errorResponse('AUTH_UPSTREAM_UNAVAILABLE', status >= 500 ? 503 : 502);
}

export async function handleSupabaseAuthRequestV1(input: {
  readonly request: Request;
  readonly env: ProductionUserDataRuntimeEnvV1;
  readonly action: SupabaseAuthActionV1;
  readonly approvedWebOrigin?: string;
  readonly passwordCompromiseGuard?: PasswordCompromiseGuardPortV1;
}): Promise<Response> {
  if (input.request.method !== 'POST') {
    return new Response(null, {
      status: 405,
      headers: { Allow: 'POST', 'Cache-Control': NO_STORE },
    });
  }

  const config = parseConfig(input.env);
  const webCookieTransport = usesWebCookieTransport(input.request);

  try {
    if (input.action === 'sign-out') {
      const authorization = input.request.headers.get('authorization');
      if (!authorization || !/^Bearer [^\s,]+$/u.test(authorization)) {
        const denied = errorResponse('AUTH_REQUIRED', 401);
        return webCookieTransport ? clearMemberRefreshCookieV1(denied) : denied;
      }
      const upstream = await callSupabase(config, '/auth/v1/logout', {
        method: 'POST',
        headers: { Authorization: authorization },
        body: '{}',
      }, 'status-only');
      if (!upstream.response.ok) {
        const mapped = upstreamError(input.action, upstream.response.status);
        return webCookieTransport ? clearMemberRefreshCookieV1(mapped) : mapped;
      }
      const signedOut = response({ ok: true, data: { signedOut: true } });
      return webCookieTransport ? clearMemberRefreshCookieV1(signedOut) : signedOut;
    }

    if (input.action === 'social-complete') {
      if (!webCookieTransport) return errorResponse('INVALID_REQUEST', 400);

      const completeBody = await readObjectBody(input.request);
      const refreshToken = completeBody === null
        ? null
        : readRequiredString(completeBody, 'refreshToken', 4096);
      if (refreshToken === null || /\s/u.test(refreshToken)) {
        return errorResponse('INVALID_REQUEST', 400);
      }

      const upstream = await callSupabase(config, '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!upstream.response.ok) {
        return upstreamError('refresh', upstream.response.status);
      }
      const session = normalizeSession(upstream.payload);
      if (session === null) return errorResponse('AUTH_UPSTREAM_MALFORMED', 502);
      return authenticatedResponse(session, {}, true);
    }

    if (input.action === 'refresh') {
      let refreshToken: string | null;
      if (webCookieTransport) {
        refreshToken = readMemberRefreshCookieV1(input.request);
      } else {
        const refreshBody = await readObjectBody(input.request);
        refreshToken = refreshBody === null
          ? null
          : readRequiredString(refreshBody, 'refreshToken', 4096);
      }

      if (refreshToken === null) {
        const expired = errorResponse('SESSION_EXPIRED', 401);
        return webCookieTransport ? clearMemberRefreshCookieV1(expired) : expired;
      }

      const upstream = await callSupabase(config, '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!upstream.response.ok) {
        const mapped = upstreamError(input.action, upstream.response.status);
        if (
          webCookieTransport &&
          (
            upstream.response.status === 400 ||
            upstream.response.status === 401 ||
            upstream.response.status === 422
          )
        ) {
          return clearMemberRefreshCookieV1(mapped);
        }
        return mapped;
      }
      const session = normalizeSession(upstream.payload);
      if (session === null) return errorResponse('AUTH_UPSTREAM_MALFORMED', 502);
      return authenticatedResponse(session, {}, webCookieTransport);
    }

    const body = await readObjectBody(input.request);
    if (body === null) return errorResponse('INVALID_REQUEST', 400);

    if (input.action === 'recover-password') {
      const raw = readRequiredString(body, 'email', 320);
      const email = raw === null ? null : normalizeEmail(raw);
      if (email === null) return errorResponse('INVALID_REQUEST', 400);
      // The recovery link has a fixed destination, never a client-supplied URL.
      const redirect = MYEONGHA_PRODUCTION_WEB_ORIGIN + '/recover.html';
      const upstream = await callSupabase(config, '/auth/v1/recover?redirect_to=' + encodeURIComponent(redirect), {
        method: 'POST',
        body: JSON.stringify({ email }),
      }, 'status-only');
      // Do not disclose existence, SSO-only status or per-address throttle.
      if (upstream.response.status >= 500) return errorResponse('AUTH_UPSTREAM_UNAVAILABLE', 503);
      return response({ ok: true, data: { status: 'requested' } });
    }

    if (input.action === 'reset-password') {
      // A provider recovery OTP is the only accepted reset authority.
      // No user ID, email, general access token or client-selected OTP type.
      const tokenHash = readRequiredString(body, 'tokenHash', 512);
      const password = readRequiredString(body, 'password', 1024);
      if (tokenHash === null || !/^[A-Za-z0-9_-]{32,512}$/u.test(tokenHash) ||
          password === null || password.length < 8) return errorResponse('INVALID_REQUEST', 400);
      const guard = input.passwordCompromiseGuard ?? createPwnedPasswordCompromiseGuardV1();
      const compromiseCheck = await guard.check(password);
      if (compromiseCheck.status === 'compromised') return errorResponse('COMPROMISED_PASSWORD', 422);
      if (compromiseCheck.status === 'unavailable') return errorResponse('PASSWORD_SECURITY_UNAVAILABLE', 503);
      const verified = await callSupabase(config, '/auth/v1/verify', {
        method: 'POST',
        body: JSON.stringify({ token_hash: tokenHash, type: 'recovery' }),
      });
      if (!verified.response.ok) return errorResponse('RECOVERY_LINK_INVALID', 400);
      const session = normalizeSession(verified.payload);
      if (session === null) return errorResponse('AUTH_UPSTREAM_MALFORMED', 502);
      const authorization = 'Bearer ' + session.accessToken;
      try {
        const changed = await callSupabase(config, '/auth/v1/user', {
          method: 'PUT', headers: { Authorization: authorization },
          body: JSON.stringify({ password }),
        }, 'status-only');
        if (!changed.response.ok) return errorResponse('PASSWORD_RESET_FAILED', 400);
        return response({ ok: true, data: { status: 'reset' } });
      } finally {
        // Neither recovery session token is returned to the browser.
        // Ask the provider to revoke all refresh sessions after the attempt.
        try { await callSupabase(config, '/auth/v1/logout?scope=global', {
          method: 'POST', headers: { Authorization: authorization }, body: '{}',
        }, 'status-only'); } catch { /* password result is authoritative */ }
      }
    }

    const rawEmail = readRequiredString(body, 'email', 320);
    const password = readRequiredString(body, 'password', 1024);
    const email = rawEmail === null ? null : normalizeEmail(rawEmail);
    if (email === null || password === null) return errorResponse('INVALID_REQUEST', 400);

    const passwordCompromiseGuard = input.passwordCompromiseGuard
      ?? createPwnedPasswordCompromiseGuardV1();

    if (input.action === 'sign-up') {
      const compromiseCheck = await passwordCompromiseGuard.check(password);
      if (compromiseCheck.status === 'compromised') {
        return errorResponse('COMPROMISED_PASSWORD', 422);
      }
      if (compromiseCheck.status === 'unavailable') {
        return errorResponse('PASSWORD_SECURITY_UNAVAILABLE', 503);
      }
    }

    const path = input.action === 'sign-in'
      ? '/auth/v1/token?grant_type=password'
      : signupRedirectPath(body, input.request, input.approvedWebOrigin);
    const upstream = await callSupabase(config, path, {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (!upstream.response.ok) return upstreamError(input.action, upstream.response.status);

    const session = normalizeSession(upstream.payload);
    if (session !== null) {
      if (input.action === 'sign-in') {
        const compromiseCheck = await passwordCompromiseGuard.check(password);
        if (compromiseCheck.status === 'compromised') {
          try {
            await callSupabase(config, '/auth/v1/logout', {
              method: 'POST',
              headers: { Authorization: `Bearer ${session.accessToken}` },
              body: '{}',
            }, 'status-only');
          } catch {
            // The compromised credential never receives the newly-created session tokens.
          }
          return errorResponse('COMPROMISED_PASSWORD', 403);
        }
        return authenticatedResponse(
          session,
          { passwordCompromiseCheck: compromiseCheck.status },
          webCookieTransport,
        );
      }
      return authenticatedResponse(session, {}, webCookieTransport);
    }

    if (input.action === 'sign-up') {
      const payload = upstream.payload;
      const root = payload !== null && typeof payload === 'object' && !Array.isArray(payload)
        ? (payload as Record<string, unknown>)
        : {};
      const user = readUser(root.user ?? root);
      return response({
        ok: true,
        data: {
          status: 'verification_required',
          email: user.email ?? email,
        },
      });
    }

    return errorResponse('AUTH_UPSTREAM_MALFORMED', 502);
  } catch (error) {
    if (error instanceof IngressRequestBodyCompletionDeadlineExceededV1) {
      return errorResponse('REQUEST_BODY_TIMEOUT', 408);
    }
    if (error instanceof UpstreamJsonResponseTooLargeV1) {
      return errorResponse('AUTH_UPSTREAM_MALFORMED', 502);
    }
    return errorResponse('AUTH_UPSTREAM_UNAVAILABLE', 503);
  }
}
