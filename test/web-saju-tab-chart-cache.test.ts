import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { clearSajuTabChart, invalidateSajuBirthRevisionV1, readSajuBirthChangeTokenV1, readSajuTabChart, SAJU_BIRTH_REVISION_CHANGE_EVENT_V1, SAJU_BIRTH_REVISION_CHANGE_KEY_V1, writeSajuTabChart } from '../apps/web/saju-tab-chart-cache.js';
import { matchCurrentSajuBirthProfileV1 } from '../apps/web/saju-current-birth-authority.js';

const now = Date.now(), release = 'engine-a';
const makeSession = (userId = 'member-a', sessionId = 'session-a', expiry = now + 600_000) => ({
  user: { id: userId },
  expiresAt: new Date(expiry).toISOString(),
  accessToken: 'head.' + Buffer.from(JSON.stringify({ sub: userId, session_id: sessionId, exp: Math.floor(expiry / 1000) })).toString('base64url') + '.signature',
});
function chart(revisionId = 'revision-a') {
  return {
    profile: { profileKind: 'self', archivedAt: null, currentRevision: { revisionId, input: { birthDate: '2000-01-01' } } },
    calculation: { birthRevisionRef: revisionId, snapshot: { pillars: { year: { status: 'resolved' } }, completeness: { fullyResolved: true } } },
  };
}
function storageFixture() {
  const map = new Map<string,string>();
  return { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => map.set(key, value), removeItem: (key: string) => map.delete(key), map };
}
function fixture() {
  const storage = storageFixture(), session = makeSession();
  const initial = chart();
  writeSajuTabChart(session, initial.profile, initial.calculation, storage, release, now);
  return { storage, session, initial };
}

describe('same-tab previously authorized Saju chart', () => {
  it('stores only display facts with exact session binding; same tab reload restores', () => {
    const { storage, session } = fixture();
    expect(readSajuTabChart(session, storage, release, now)?.calculation.birthRevisionRef).toBe('revision-a');
    expect([...storage.map.values()].join()).not.toContain(session.accessToken);
  });
  it.each([makeSession('other'), makeSession('member-a','other'), makeSession('member-a','session-a',now-1000), null])('does not disclose to another or expired session', (rejected) => {
    const { storage } = fixture();
    expect(readSajuTabChart(rejected, storage, release, now)).toBeNull();
    expect(storage.map.size).toBe(0);
  });
  it('discards incompatible release and mismatched profile/calculation', () => {
    const { storage, session, initial } = fixture();
    expect(readSajuTabChart(session, storage, 'engine-b', now)).toBeNull();
    writeSajuTabChart(session, chart('revision-b').profile, initial.calculation, storage, release, now);
    expect(storage.map.size).toBe(0);
  });
  it('paints verified cached result before the first await and replaces it with authoritative revision', async () => {
    const { storage, session } = fixture();
    const fresh = chart('revision-b');
    const states: string[] = [], rendered: string[] = [];
    let resolveBearer!: (value: unknown) => void;
    const bearer = new Promise(resolve => { resolveBearer = resolve; });
    const source = readFileSync(new URL('../apps/web/saju-hub.js', import.meta.url), 'utf8');
    const loader = runInNewContext(source.slice(source.indexOf('async function loadExistingSaju() {'), source.indexOf('\nasync function submitBirthProfile(')) + '\nloadExistingSaju', {
      loadGeneration: 0, memberSessionSafely: () => session,
      readSajuTabChart: () => readSajuTabChart(session, storage, release, now),
      clearSajuTabChart: () => clearSajuTabChart(storage),
      writeSajuTabChart: (_: unknown, profile: unknown, calculation: unknown) => writeSajuTabChart(session, profile, calculation, storage, release, now),
      watchDisplayedSession: () => {},
      getActiveBearer: () => bearer,
      stillCurrentBearer: () => true,
      readDisplayBirthProfile: async () => fresh.profile,
      storedProfileHasSupportedBirthDate: () => true,
      calculateSaju: async () => fresh.calculation,
      matchCurrentSajuBirthProfileV1,
      renderCalculation: (calculation: { birthRevisionRef: string }) => rendered.push(calculation.birthRevisionRef),
      setState: (state: string) => states.push(state),
    });
    const pending = loader();
    expect(rendered).toEqual(['revision-a']);
    expect(states).toEqual([]);
    resolveBearer({kind:'member', token:session.accessToken});
    await pending;
    expect(states).toContain('loading');
    expect(rendered).toEqual(['revision-a', 'revision-b']);
    expect(readSajuTabChart(session, storage, release, now)?.calculation.birthRevisionRef).toBe('revision-b');
  });
  it('hides and clears a previously shown cached chart when background authorization is rejected', async () => {
    const { storage, session } = fixture();
    const rendered: string[] = [], states: string[] = [];
    const source = readFileSync(new URL('../apps/web/saju-hub.js', import.meta.url), 'utf8');
    const loader = runInNewContext(source.slice(source.indexOf('async function loadExistingSaju() {'), source.indexOf('\nasync function submitBirthProfile(')) + '\nloadExistingSaju', {
      loadGeneration: 0, memberSessionSafely: () => session,
      readSajuTabChart: () => readSajuTabChart(session, storage, release, now),
      clearSajuTabChart: () => clearSajuTabChart(storage),
      watchDisplayedSession: () => {},
      getActiveBearer: async () => ({kind:'member', token:session.accessToken}),
      stillCurrentBearer: () => true,
      readDisplayBirthProfile: async () => { throw Object.assign(new Error('Unauthorized'), {status:401}); },
      handleUnauthorized: () => {},
      renderCalculation: (calculation: { birthRevisionRef:string }) => rendered.push(calculation.birthRevisionRef),
      setState: (state:string) => states.push(state),
    });
    await loader();
    expect(rendered).toEqual(['revision-a']);
    expect(states.at(-1)).toBe('empty');
    expect(storage.map.size).toBe(0);
  });


  it('broadcasts only an opaque birth-change marker and clears the same-tab chart', () => {
    const {storage, session} = fixture();
    const local = storageFixture();
    const dispatchEvent = vi.fn();
    vi.stubGlobal('sessionStorage',storage);
    vi.stubGlobal('localStorage',local);
    vi.stubGlobal('dispatchEvent',dispatchEvent);
    try {
      expect(readSajuBirthChangeTokenV1()).toBeNull();
      invalidateSajuBirthRevisionV1();
      const marker = readSajuBirthChangeTokenV1();
      expect(typeof marker).toBe('string');
      expect(local.map.size).toBe(1);
      expect(local.map.get(SAJU_BIRTH_REVISION_CHANGE_KEY_V1)).toBe(marker);
      expect(marker).not.toContain(session.accessToken);
      expect(marker).not.toContain(session.user.id);
      expect(marker).not.toContain('revision-a');
      expect(storage.map.size).toBe(0);
      expect(dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({type:SAJU_BIRTH_REVISION_CHANGE_EVENT_V1}));
      invalidateSajuBirthRevisionV1();
      expect(readSajuBirthChangeTokenV1()).not.toBe(marker);
    } finally { vi.unstubAllGlobals(); }
  });
});
