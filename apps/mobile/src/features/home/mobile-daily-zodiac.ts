import { resolvedZodiacBranchV1 } from '../../../../../packages/domain/src/daily-zodiac';
import type { MobileHomeStateV1 } from './mobile-home-loader.js';

export type MobileDailyZodiacAvailabilityV1 =
  | { kind: 'loading' }
  | { kind: 'member_required' }
  | { kind: 'birth_required' }
  | { kind: 'ambiguous' }
  | { kind: 'unavailable' }
  | { kind: 'ready'; branch: string };

export function mobileDailyZodiacAvailabilityV1(
  state: MobileHomeStateV1,
  refreshing = false,
): MobileDailyZodiacAvailabilityV1 {
  if (refreshing || state.profile.kind === 'loading') return { kind: 'loading' };
  if (state.profile.kind !== 'ready') return { kind: 'unavailable' };
  if (state.profile.profile.subjectKind !== 'member') return { kind: 'member_required' };
  if (state.profile.profile.subjectStatus !== 'active') return { kind: 'unavailable' };
  if (state.birth.kind === 'empty') return { kind: 'birth_required' };
  if (state.birth.kind === 'loading' || state.saju.kind === 'loading') return { kind: 'loading' };
  if (state.birth.kind !== 'ready' || state.saju.kind !== 'ready') return { kind: 'unavailable' };
  if (state.birth.birth.profileKind !== 'self' || state.birth.birth.archivedAt !== null
    || state.birth.birth.currentRevision.revisionId !== state.saju.calculation.birthRevisionRef) {
    return { kind: 'unavailable' };
  }
  const year = state.saju.calculation.snapshot.pillars.year;
  const branch = resolvedZodiacBranchV1(year);
  if (branch) return { kind: 'ready', branch };
  return { kind: year.status === 'ambiguous' ? 'ambiguous' : 'unavailable' };
}
