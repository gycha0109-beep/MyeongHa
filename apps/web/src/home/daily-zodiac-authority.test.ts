import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getActiveBearer, readMemberSession } from '../../product-auth.js';
import { readCurrentSajuBirthProfileV1, matchCurrentSajuBirthProfileV1 } from '../../saju-current-birth-authority.js';
import { currentSajuSessionIdentity, readSajuBirthChangeTokenV1, readSajuTabChart, writeSajuTabChart } from '../../saju-tab-chart-cache.js';
import { clearDailyZodiacCacheV1, isDailyZodiacReadyCurrentV1, loadDailyZodiacV1, readCachedDailyZodiacV1 } from './daily-zodiac-authority.js';

vi.mock('../../product-auth.js', () => ({ getActiveBearer: vi.fn(), readMemberSession: vi.fn() }));
vi.mock('../../saju-current-birth-authority.js', () => ({
  readCurrentSajuBirthProfileV1: vi.fn(), matchCurrentSajuBirthProfileV1: vi.fn(),
}));
vi.mock('../../saju-tab-chart-cache.js', () => ({ currentSajuSessionIdentity: vi.fn(), readSajuBirthChangeTokenV1: vi.fn(), readSajuTabChart: vi.fn(), writeSajuTabChart: vi.fn() }));

const member = { user: { id: 'member-a' }, accessToken: 'synthetic-member-token' };
const profile = { currentRevision: { revisionId: 'current' } } as NonNullable<Awaited<ReturnType<typeof readCurrentSajuBirthProfileV1>>>;
const resolvedYear = { status: 'resolved', value: { branch: { value: '오', hanja: '午' } } };
const calculation = { birthRevisionRef: 'current', snapshot: { pillars: { year: resolvedYear } } };
const payload = (value = calculation) => new Response(JSON.stringify({ ok: true, data: { calculation: value } }), {status: 200});
const network = vi.fn<typeof fetch>();
let time = new Date('2026-12-26T12:00:00+09:00').getTime();
let birthChangeToken: string | null | undefined = null;
const expiration = new Date('2026-12-30T00:00:00+09:00').getTime();
const storage = new Map<string, string>();


beforeEach(() => {
  vi.resetAllMocks();
  time = new Date('2026-12-26T12:00:00+09:00').getTime();
  birthChangeToken = null;
  storage.clear();
  vi.spyOn(Date, 'now').mockImplementation(() => time);
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  vi.mocked(currentSajuSessionIdentity).mockImplementation(session =>
    session?.user?.id && session?.accessToken && time < expiration
      ? { userId: session.user.id, sessionId: session.accessToken === member.accessToken ? 'session-a' : 'session-other', expiresAt: expiration }
      : null);
  vi.mocked(readSajuBirthChangeTokenV1).mockImplementation(() => birthChangeToken);

  vi.mocked(readMemberSession).mockReturnValue(member);
  vi.mocked(getActiveBearer).mockResolvedValue({ kind: 'member', token: member.accessToken });
  vi.mocked(readCurrentSajuBirthProfileV1).mockResolvedValue(profile);
  vi.mocked(matchCurrentSajuBirthProfileV1).mockImplementation((p, c) => p?.currentRevision.revisionId === c?.birthRevisionRef ? p : null);
  vi.mocked(readSajuTabChart).mockReturnValue(null);
  vi.mocked(writeSajuTabChart).mockImplementation((_session, p, c) => {
    vi.mocked(readSajuTabChart).mockReturnValue({profile:p, calculation:c} as ReturnType<typeof readSajuTabChart>);
  });
  network.mockResolvedValue(payload());
  vi.stubGlobal('fetch', network);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('daily zodiac: current signed-in birth authority', () => {
  it('does not create guest sessions or request birth data from a visitor', async () => {
    vi.mocked(readMemberSession).mockReturnValue(null);
    expect(await loadDailyZodiacV1()).toEqual({kind:'guest'});
    expect(getActiveBearer).not.toHaveBeenCalled();
    expect(readCurrentSajuBirthProfileV1).not.toHaveBeenCalled();
    expect(network).not.toHaveBeenCalled();
  });
  it('prompts a member with no saved birth profile without calculating', async () => {
    vi.mocked(readCurrentSajuBirthProfileV1).mockResolvedValue(null);
    expect(await loadDailyZodiacV1()).toEqual({kind:'birth'});
    expect(network).not.toHaveBeenCalled();
  });
  it('uses the existing authorized calculation result for the current revision', async () => {
    expect(await loadDailyZodiacV1()).toMatchObject({kind:'ready', branch:'오', memberId:'member-a'});
    expect(network).toHaveBeenCalledWith('/api/me/saju/calculation', expect.objectContaining({method:'POST',cache:'no-store'}));
    expect(writeSajuTabChart).toHaveBeenCalledWith(member, profile, calculation);
  });
  it('reuses the current-revision tab chart and checks profile first', async () => {
    vi.mocked(readSajuTabChart).mockReturnValue({calculation} as ReturnType<typeof readSajuTabChart>);
    expect(await loadDailyZodiacV1()).toMatchObject({kind:'ready', branch:'오'});
    expect(readCurrentSajuBirthProfileV1).toHaveBeenCalled();
    expect(network).not.toHaveBeenCalled();
  });
  it('does not select a sign for an ambiguous year pillar', async () => {
    network.mockResolvedValue(payload({ ...calculation, snapshot:{pillars:{year:{status:'ambiguous',candidates:[]}}} } as unknown as typeof calculation));
    expect(await loadDailyZodiacV1()).toEqual({kind:'ambiguous'});
  });
  it('does not expose a stale revision or a result from a switched account', async () => {
    network.mockResolvedValueOnce(payload({...calculation,birthRevisionRef:'old'}));
    expect(await loadDailyZodiacV1()).toEqual({kind:'error'});
    network.mockImplementationOnce(async () => {
      vi.mocked(readMemberSession).mockReturnValue({user:{id:'member-b'},accessToken:'other'});
      return payload();
    });
    expect(await loadDailyZodiacV1()).toEqual({kind:'guest'});
  });
  it('reports a failed authority request without inventing a sign', async () => {
    network.mockResolvedValue(new Response('',{status:503}));
    expect(await loadDailyZodiacV1()).toEqual({kind:'error'});
  });

  it('reopens synchronously from the current-day cache without profile, bearer or calculation requests', async () => {
    const first = await loadDailyZodiacV1();
    expect(first.kind).toBe('ready');
    expect(readCachedDailyZodiacV1()).toEqual(first);
    expect(await loadDailyZodiacV1()).toEqual(first);
    expect(getActiveBearer).toHaveBeenCalledTimes(1);
    expect(readCurrentSajuBirthProfileV1).toHaveBeenCalledTimes(1);
    expect(network).toHaveBeenCalledTimes(1);
    expect([...storage.values()].join()).not.toContain(member.accessToken);
  });

  it('invalidates at the Korean date rollover and obtains the current profile before recalculation reuse', async () => {
    const first = await loadDailyZodiacV1();
    expect(first).toMatchObject({date:'2026-12-26'});
    time = new Date('2026-12-27T00:00:01+09:00').getTime();
    expect(readCachedDailyZodiacV1()).toBeNull();
    expect(await loadDailyZodiacV1()).toMatchObject({kind:'ready', date:'2026-12-27'});
    expect(readCurrentSajuBirthProfileV1).toHaveBeenCalledTimes(2);
    expect(network).toHaveBeenCalledTimes(1);
  });

  it('does not reuse a cached zodiac after switching owner or switching the same account session', async () => {
    expect(await loadDailyZodiacV1()).toMatchObject({kind:'ready', memberId:'member-a'});
    vi.mocked(readMemberSession).mockReturnValue({user:{id:'member-a'}, accessToken:'new-session-token'});
    expect(readCachedDailyZodiacV1()).toBeNull();
    vi.mocked(readMemberSession).mockReturnValue({user:{id:'member-b'}, accessToken:'other-member-token'});
    vi.mocked(getActiveBearer).mockResolvedValue({kind:'member', token:'other-member-token'});
    vi.mocked(readCurrentSajuBirthProfileV1).mockResolvedValue(null);
    expect(await loadDailyZodiacV1()).toEqual({kind:'birth'});
    expect(readCachedDailyZodiacV1()).toBeNull();
    vi.mocked(readMemberSession).mockReturnValue(null);
    expect(await loadDailyZodiacV1()).toEqual({kind:'guest'});
  });

  it('rejects a cleared or changed chart revision and reloads when the cross-tab birth marker changes', async () => {
    const first = await loadDailyZodiacV1();
    vi.mocked(readSajuTabChart).mockReturnValue(null);
    expect(readCachedDailyZodiacV1()).toBeNull();
    network.mockResolvedValue(payload());
    await loadDailyZodiacV1();
    const updated = {...calculation, birthRevisionRef:'corrected', snapshot:{pillars:{year:{ status:'resolved', value:{branch:{value:'자',hanja:'子'}}}}}};
    birthChangeToken = 'opaque-cross-tab-change';
    expect(first.kind === 'ready' && isDailyZodiacReadyCurrentV1(first)).toBe(false);
    expect(readCachedDailyZodiacV1()).toBeNull();
    vi.mocked(readCurrentSajuBirthProfileV1).mockResolvedValue({...profile, currentRevision:{...profile.currentRevision,revisionId:'corrected'}});
    network.mockResolvedValue(payload(updated));
    expect(await loadDailyZodiacV1()).toMatchObject({kind:'ready', branch:'자', revisionId:'corrected'});
    expect(readCachedDailyZodiacV1()).toMatchObject({branch:'자'});
  });

  it('does not cache failed, ambiguous or guest results, and can retry after failure', async () => {
    network.mockResolvedValueOnce(new Response('',{status:503}));
    expect(await loadDailyZodiacV1()).toEqual({kind:'error'});
    expect(readCachedDailyZodiacV1()).toBeNull();
    network.mockResolvedValueOnce(payload({...calculation, snapshot:{pillars:{year:{status:'ambiguous',candidates:[]}}}} as unknown as typeof calculation));
    expect(await loadDailyZodiacV1()).toEqual({kind:'ambiguous'});
    expect(readCachedDailyZodiacV1()).toBeNull();
    vi.mocked(readSajuTabChart).mockReturnValue(null);
    network.mockResolvedValue(payload());
    expect(await loadDailyZodiacV1()).toMatchObject({kind:'ready'});
    clearDailyZodiacCacheV1();
    birthChangeToken = undefined;
    expect(await loadDailyZodiacV1()).toMatchObject({kind:'ready'});
    expect(readCachedDailyZodiacV1()).toBeNull();
  });
});
