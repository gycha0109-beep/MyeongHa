import { getActiveBearer, readMemberSession } from '../../product-auth.js';
import { readCurrentSajuBirthProfileV1, matchCurrentSajuBirthProfileV1 } from '../../saju-current-birth-authority.js';
import { currentSajuSessionIdentity, readSajuBirthChangeTokenV1, readSajuTabChart, writeSajuTabChart } from '../../saju-tab-chart-cache.js';
import { dailyZodiacResearchFactsV1, resolvedZodiacBranchV1 } from '../../../../packages/domain/src/daily-zodiac.js';

type Identity = NonNullable<ReturnType<typeof currentSajuSessionIdentity>>;
type Ready = { kind: 'ready'; branch: string; clockOffset: number; memberId: string; date: string; revisionId: string; identity: Identity; birthChangeToken: string | null | undefined };
export type DailyZodiacStateV1 =
  | { kind: 'guest' | 'birth' | 'ambiguous' | 'error' | 'loading' }
  | Ready;

type Calculation = { birthRevisionRef: string; snapshot: { pillars: { year: unknown } } };
const CACHE_KEY = 'myeongha.dailyZodiac.v1';

function sameIdentity(a: Identity | null, b: Identity | null): boolean {
  return Boolean(a && b && a.userId === b.userId && a.sessionId === b.sessionId && a.expiresAt === b.expiresAt);
}

export function dailyZodiacOwnerKeyV1(): string | null {
  try {
    const identity = currentSajuSessionIdentity(readMemberSession());
    return identity ? JSON.stringify([identity.userId, identity.sessionId, identity.expiresAt]) : null;
  } catch { return null; }
}

export function clearDailyZodiacCacheV1(): void {
  try { globalThis.sessionStorage?.removeItem(CACHE_KEY); } catch { /* Optional cache. */ }
}

function currentDate(branch: string, clockOffset: number, now: number): string | null {
  return dailyZodiacResearchFactsV1(branch, new Date(now + clockOffset))?.date ?? null;
}

export function isDailyZodiacReadyCurrentV1(state: Ready, now = Date.now()): boolean {
  try {
    const member = readMemberSession();
    return sameIdentity(state.identity, currentSajuSessionIdentity(member, now)) &&
      state.birthChangeToken === readSajuBirthChangeTokenV1() &&
      currentDate(state.branch, state.clockOffset, now) === state.date;
  } catch { return false; }
}

/** Synchronous presentation cache, strictly bound to the same authorized chart revision, day and session. */
export function readCachedDailyZodiacV1(now = Date.now()): Ready | null {
  try {
    const raw = globalThis.sessionStorage?.getItem(CACHE_KEY);
    if (!raw) return null;
    const entry = JSON.parse(raw) as Ready;
    if (entry?.kind !== 'ready' || typeof entry.branch !== 'string' || typeof entry.revisionId !== 'string' ||
      typeof entry.clockOffset !== 'number' || !Number.isFinite(entry.clockOffset) ||
      typeof entry.memberId !== 'string' || entry.memberId !== entry.identity?.userId ||
      entry.birthChangeToken === undefined || !isDailyZodiacReadyCurrentV1(entry, now)) {
      clearDailyZodiacCacheV1();
      return null;
    }
    const chart = readSajuTabChart(readMemberSession(), undefined, undefined, now);
    const calculation = chart?.calculation as Calculation | undefined;
    if (calculation?.birthRevisionRef !== entry.revisionId ||
      resolvedZodiacBranchV1(calculation.snapshot?.pillars?.year) !== entry.branch) {
      clearDailyZodiacCacheV1();
      return null;
    }
    return entry;
  } catch {
    clearDailyZodiacCacheV1();
    return null;
  }
}

function cacheReady(state: Ready): void {
  // No cross-tab revision signal, no cache; the fallback remains a fresh authorized read.
  if (state.birthChangeToken === undefined || !isDailyZodiacReadyCurrentV1(state)) return;
  const chart = readSajuTabChart(readMemberSession());
  if (chart?.calculation.birthRevisionRef !== state.revisionId) return;
  try { globalThis.sessionStorage?.setItem(CACHE_KEY, JSON.stringify(state)); } catch { /* Optional cache. */ }
}

export async function loadDailyZodiacV1(): Promise<DailyZodiacStateV1> {
  const previous = readCachedDailyZodiacV1();
  if (previous) return previous;
  let clockOffset = 0;
  const fetchCurrent: typeof fetch = async (input, init) => {
    const response = await fetch(input, init);
    const serverDate = Date.parse(response.headers.get('Date') ?? '');
    if (Number.isFinite(serverDate)) clockOffset = serverDate - Date.now();
    return response;
  };
  try {
    if (!readMemberSession()?.user?.id) return { kind: 'guest' };
    const bearer = await getActiveBearer();
    const member = readMemberSession();
    const memberId = member?.user?.id;
    if (bearer?.kind !== 'member' || !memberId || member?.accessToken !== bearer.token) return { kind: 'guest' };
    const identity = currentSajuSessionIdentity(member);
    if (!identity) return { kind: 'guest' };
    const birthChangeToken = readSajuBirthChangeTokenV1();
    const stillCurrent = () => {
      const current = readMemberSession();
      return current?.user?.id === memberId && current?.accessToken === bearer.token &&
        sameIdentity(identity, currentSajuSessionIdentity(current)) && birthChangeToken === readSajuBirthChangeTokenV1();
    };
    const profile = await readCurrentSajuBirthProfileV1(bearer.token, fetchCurrent);
    if (!stillCurrent()) return { kind: 'guest' };
    if (!profile) return { kind: 'birth' };
    const cached = readSajuTabChart(member);
    let calculation = cached?.calculation as Calculation | undefined;
    if (!calculation || !matchCurrentSajuBirthProfileV1(profile, calculation)) {
      const response = await fetchCurrent('/api/me/saju/calculation', {
        method: 'POST', headers: { Accept: 'application/json', Authorization: `Bearer ${bearer.token}` },
        credentials: 'same-origin', cache: 'no-store',
      });
      if (!stillCurrent()) return { kind: 'guest' };
      if (!response.ok) return { kind: 'error' };
      const payload = await response.json();
      if (payload?.ok !== true || !payload.data?.calculation) return { kind: 'error' };
      calculation = payload.data.calculation as Calculation;
    }
    if (!stillCurrent()) return { kind: 'guest' };
    if (!matchCurrentSajuBirthProfileV1(profile, calculation)) return { kind: 'error' };
    const year = calculation.snapshot?.pillars?.year;
    if (!year) return { kind: 'error' };
    writeSajuTabChart(member, profile, calculation);
    const branch = resolvedZodiacBranchV1(year);
    if (!branch) return typeof year === 'object' && year !== null && 'status' in year && year.status === 'ambiguous'
      ? { kind: 'ambiguous' } : { kind: 'error' };
    const date = currentDate(branch, clockOffset, Date.now());
    if (!date) return { kind: 'error' };
    const ready: Ready = { kind: 'ready', branch, clockOffset, memberId, date, revisionId: calculation.birthRevisionRef, identity, birthChangeToken };
    cacheReady(ready);
    return ready;
  } catch {
    return { kind: 'error' };
  }
}
