import { getActiveBearer, readMemberSession } from '../../product-auth.js';
import { readCurrentSajuBirthProfileV1, matchCurrentSajuBirthProfileV1 } from '../../saju-current-birth-authority.js';
import { readSajuTabChart, writeSajuTabChart } from '../../saju-tab-chart-cache.js';
import { resolvedZodiacBranchV1 } from '../../../../packages/domain/src/daily-zodiac.js';

export type DailyZodiacStateV1 =
  | { kind: 'guest' | 'birth' | 'ambiguous' | 'error' | 'loading' }
  | { kind: 'ready'; branch: string; clockOffset: number; memberId: string };

type Calculation = { birthRevisionRef: string; snapshot: { pillars: { year: unknown } } };

export async function loadDailyZodiacV1(): Promise<DailyZodiacStateV1> {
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
    const stillCurrent = () => {
      const current = readMemberSession();
      return current?.user?.id === memberId && current?.accessToken === bearer.token;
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
    return branch ? { kind: 'ready', branch, clockOffset, memberId } :
      typeof year === 'object' && year !== null && 'status' in year && year.status === 'ambiguous'
        ? { kind: 'ambiguous' } : { kind: 'error' };
  } catch {
    return { kind: 'error' };
  }
}
