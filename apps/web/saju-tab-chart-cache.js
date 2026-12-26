import { matchCurrentSajuBirthProfileV1 } from './saju-current-birth-authority.js';

// One tab, one previously authorized chart; never store bearer tokens here.
const KEY = 'myeongha.currentSajuChart.v1';
const RELEASE = typeof __MYEONGHA_SAJU_CACHE_RELEASE__ === 'string'
  ? __MYEONGHA_SAJU_CACHE_RELEASE__ : null;

export function currentSajuSessionIdentity(session, now = Date.now()) {
  try {
    const userId = session?.user?.id;
    const expiresAt = Date.parse(session?.expiresAt);
    const claims = JSON.parse(atob(session.accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (!userId || claims.sub !== userId || typeof claims.session_id !== 'string' || !claims.session_id ||
        !Number.isFinite(expiresAt) || expiresAt <= now || !Number.isFinite(claims.exp) || claims.exp * 1000 <= now) return null;
    return { userId, sessionId: claims.session_id, expiresAt: Math.min(expiresAt, claims.exp * 1000) };
  } catch {
    return null;
  }
}

export function clearSajuTabChart(storage = undefined) {
  try { (storage ?? globalThis.sessionStorage)?.removeItem(KEY); } catch { /* Optional presentation cache. */ }
}

// An opaque same-origin marker tells other tabs a birth profile changed. No
// birth details, account IDs or tokens are stored in this shared marker.
export const SAJU_BIRTH_REVISION_CHANGE_KEY_V1 = 'myeongha.sajuBirthRevisionChanged.v1';
export const SAJU_BIRTH_REVISION_CHANGE_EVENT_V1 = 'myeongha:saju-birth-revision-changed';

export function readSajuBirthChangeTokenV1() {
  try { return globalThis.localStorage ? globalThis.localStorage.getItem(SAJU_BIRTH_REVISION_CHANGE_KEY_V1) : undefined; }
  catch { return undefined; }
}

export function invalidateSajuBirthRevisionV1() {
  clearSajuTabChart();
  try {
    globalThis.localStorage?.setItem(SAJU_BIRTH_REVISION_CHANGE_KEY_V1,
      globalThis.crypto?.randomUUID?.() ?? (Date.now() + ':' + Math.random()));
  } catch { /* Optional cross-tab invalidation; persistent fortune cache is disabled without this storage. */ }
  try { globalThis.dispatchEvent?.(new Event(SAJU_BIRTH_REVISION_CHANGE_EVENT_V1)); } catch { /* Optional presentation signal. */ }
}

function isMatchingChart(profile, calculation) {
  return Boolean(matchCurrentSajuBirthProfileV1(profile, calculation) &&
    profile.profileKind === 'self' && profile.archivedAt === null &&
    /^\d{4}-\d{2}-\d{2}$/u.test(profile.currentRevision?.input?.birthDate) &&
    calculation.snapshot?.pillars && calculation.snapshot?.completeness);
}

export function readSajuTabChart(session, storage = undefined, release = RELEASE, now = Date.now()) {
  try {
    const identity = currentSajuSessionIdentity(session, now);
    const entry = JSON.parse((storage ?? globalThis.sessionStorage).getItem(KEY));
    if (release && identity && entry?.release === release &&
        entry.identity?.userId === identity.userId && entry.identity?.sessionId === identity.sessionId &&
        entry.identity?.expiresAt === identity.expiresAt &&
        isMatchingChart(entry.profile, entry.calculation)) return entry;
  } catch { /* Cache failures do not change normal server authorization. */ }
  clearSajuTabChart(storage);
  return null;
}

export function writeSajuTabChart(session, profile, calculation, storage = undefined, release = RELEASE, now = Date.now()) {
  clearSajuTabChart(storage);
  const identity = currentSajuSessionIdentity(session, now);
  if (!release || !identity || !isMatchingChart(profile, calculation)) return;
  // Retain only the birth fields consumed by the chart and the server's calculation display.
  const { birthDate, birthTime, timeKnown, calendarType, sex, birthPlace } = profile.currentRevision.input;
  const displayProfile = {
    profileKind: 'self', archivedAt: null,
    currentRevision: { revisionId: profile.currentRevision.revisionId,
      input: { birthDate, birthTime, timeKnown, calendarType, sex, birthPlace } },
  };
  const { pillars, completeness } = calculation.snapshot;
  try {
    (storage ?? globalThis.sessionStorage).setItem(KEY, JSON.stringify({
      release, identity, profile: displayProfile,
      calculation: { birthRevisionRef: calculation.birthRevisionRef, snapshot: { pillars, completeness } },
    }));
  } catch { /* Optional presentation cache. */ }
}
