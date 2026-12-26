import { describe, expect, it } from 'vitest';

import { mobileDailyZodiacAvailabilityV1 } from '../apps/mobile/src/features/home/mobile-daily-zodiac.js';
import { MOBILE_HOME_LOADING_STATE_V1, type MobileHomeStateV1 } from '../apps/mobile/src/features/home/mobile-home-loader.js';
import type { CurrentSajuCalculationV1, SajuPillarStateV1 } from '../packages/api-client/src/saju.js';

const subject = {
  subjectId: 'member',
  subjectKind: 'member' as const,
  subjectStatus: 'active' as const,
  profile: null,
};
const birth = {
  birthProfileId: 'birth',
  profileKind: 'self' as const,
  label: null,
  archivedAt: null,
  currentRevision: {
    revisionId: 'revision',
    revisionNo: 1,
    input: { calendarType: 'solar' as const, birthDate: '2026-02-04', birthTime: null, timeKnown: false, isLeapMonth: false, sex: 'unspecified' as const },
  },
  revisions: [{ revisionId: 'revision', revisionNo: 1, isCurrent: true }],
};
const resolved: SajuPillarStateV1 = {
  status: 'resolved',
  value: {
    stem: { value: '을', hanja: '乙', element: '목', yinYang: '음' },
    branch: { value: '사', hanja: '巳', element: '화', yinYang: '음' },
  },
};
const ambiguous: SajuPillarStateV1 = {
  status: 'ambiguous',
  candidates: [
    { candidateId: 'previous', value: resolved.value, reasonRefs: ['unknown-time'] },
    { candidateId: 'next', value: {
      stem: { value: '병', hanja: '丙', element: '화', yinYang: '양' },
      branch: { value: '오', hanja: '午', element: '화', yinYang: '양' },
    }, reasonRefs: ['unknown-time'] },
  ],
  reasonCodes: ['unknown-time'],
};
const unknown: SajuPillarStateV1 = { status: 'unavailable', reasonCode: 'test' };

function state(year: SajuPillarStateV1 = resolved, revision = 'revision'): MobileHomeStateV1 {
  const calculation: CurrentSajuCalculationV1 = {
    schemaVersion: 'calc.v1', kind: 'saju_calculation_evidence', semanticAuthority: 'calculation_only',
    interpretationAuthorized: false, birthRevisionRef: revision,
    snapshot: {
      snapshotId: 'snapshot', schemaVersion: 'snapshot.v1', calculationHash: 'hash',
      createdAt: '2026-12-25T00:00:00Z',
      pillars: { year, month: unknown, day: unknown, hour: unknown },
      completeness: { birthTimeKnown: false, fullyResolved: false, resolvedPaths: [], ambiguousPaths: [], unavailablePaths: [] },
    },
  };
  return {
    profile: { kind: 'ready', profile: subject },
    birth: { kind: 'ready', birth },
    saju: { kind: 'ready', calculation },
    recentReading: { kind: 'empty' },
  };
}

describe('mobile daily zodiac authority', () => {
  it('accepts only the existing member chart with matching birth revision and a resolved year branch', () => {
    expect(mobileDailyZodiacAvailabilityV1(state())).toEqual({ kind: 'ready', branch: '사' });
    expect(mobileDailyZodiacAvailabilityV1(state(resolved, 'other'))).toEqual({ kind: 'unavailable' });
    expect(mobileDailyZodiacAvailabilityV1(state(ambiguous))).toEqual({ kind: 'ambiguous' });
    expect(mobileDailyZodiacAvailabilityV1(state(unknown))).toEqual({ kind: 'unavailable' });
  });
  it('does not expose previous data while loading or refreshing', () => {
    expect(mobileDailyZodiacAvailabilityV1(MOBILE_HOME_LOADING_STATE_V1)).toEqual({ kind: 'loading' });
    expect(mobileDailyZodiacAvailabilityV1(state(), true)).toEqual({ kind: 'loading' });
  });
  it('does not use a guest birth chart; requires birth data for members and distinguishes errors', () => {
    const base = state();
    expect(mobileDailyZodiacAvailabilityV1({
      ...base, profile: { kind: 'ready', profile: { ...subject, subjectKind: 'guest' } },
    })).toEqual({ kind: 'member_required' });
    expect(mobileDailyZodiacAvailabilityV1({ ...base, birth: { kind: 'empty' }, saju: { kind: 'not_requested', reason: 'birth_required' } })).toEqual({ kind: 'birth_required' });
    expect(mobileDailyZodiacAvailabilityV1({ ...base, birth: { kind: 'error', retryable: true } })).toEqual({ kind: 'unavailable' });
  });
});
