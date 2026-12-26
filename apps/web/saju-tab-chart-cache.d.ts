type MemberSession = { user?: { id?: string | null }; accessToken?: string; expiresAt?: string } | null;
type ChartIdentity = { userId: string; sessionId: string; expiresAt: number };
type TabStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type CachedChart = {
  release: string;
  identity: ChartIdentity;
  profile: unknown;
  calculation: { birthRevisionRef: string; snapshot: unknown };
};
export function currentSajuSessionIdentity(session: MemberSession, now?: number): ChartIdentity | null;
export function clearSajuTabChart(storage?: TabStorage): void;
export function readSajuTabChart(session: MemberSession, storage?: TabStorage, release?: string | null, now?: number): CachedChart | null;
export function writeSajuTabChart(session: MemberSession, profile: unknown, calculation: unknown, storage?: TabStorage, release?: string | null, now?: number): void;
export const SAJU_BIRTH_REVISION_CHANGE_KEY_V1: string;
export const SAJU_BIRTH_REVISION_CHANGE_EVENT_V1: string;
export function readSajuBirthChangeTokenV1(): string | null | undefined;
export function invalidateSajuBirthRevisionV1(): void;
