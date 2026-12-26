import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getActiveBearer, readMemberSession } from '../../product-auth.js';
import { readCurrentSajuBirthProfileV1, matchCurrentSajuBirthProfileV1 } from '../../saju-current-birth-authority.js';
import { readSajuTabChart, writeSajuTabChart } from '../../saju-tab-chart-cache.js';
import { loadDailyZodiacV1 } from './daily-zodiac-authority.js';

vi.mock('../../product-auth.js', () => ({ getActiveBearer: vi.fn(), readMemberSession: vi.fn() }));
vi.mock('../../saju-current-birth-authority.js', () => ({
  readCurrentSajuBirthProfileV1: vi.fn(), matchCurrentSajuBirthProfileV1: vi.fn(),
}));
vi.mock('../../saju-tab-chart-cache.js', () => ({ readSajuTabChart: vi.fn(), writeSajuTabChart: vi.fn() }));

const member = { user: { id: 'member-a' }, accessToken: 'synthetic-member-token' };
const profile = { currentRevision: { revisionId: 'current' } } as NonNullable<Awaited<ReturnType<typeof readCurrentSajuBirthProfileV1>>>;
const resolvedYear = { status: 'resolved', value: { branch: { value: '오', hanja: '午' } } };
const calculation = { birthRevisionRef: 'current', snapshot: { pillars: { year: resolvedYear } } };
const payload = (value = calculation) => new Response(JSON.stringify({ ok: true, data: { calculation: value } }), {status: 200});
const network = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(readMemberSession).mockReturnValue(member);
  vi.mocked(getActiveBearer).mockResolvedValue({ kind: 'member', token: member.accessToken });
  vi.mocked(readCurrentSajuBirthProfileV1).mockResolvedValue(profile);
  vi.mocked(matchCurrentSajuBirthProfileV1).mockImplementation((p, c) => p?.currentRevision.revisionId === c?.birthRevisionRef ? p : null);
  vi.mocked(readSajuTabChart).mockReturnValue(null);
  network.mockResolvedValue(payload());
  vi.stubGlobal('fetch', network);
});
afterEach(() => vi.unstubAllGlobals());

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
});
