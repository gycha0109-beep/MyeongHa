import {
  MyeongHaApiClientErrorV1,
  type CurrentBirthProfileV1,
  type CurrentSajuCalculationV1,
} from '@myeongha/api-client';

import type { MobileBirthServiceV1 } from '@/features/birth/mobile-birth-service';
import type { MobileSajuServiceV1 } from '@/features/saju/mobile-saju-service';

export type MobileSajuLoadStateV1 =
  | Readonly<{ kind: 'birth_required' }>
  | Readonly<{
      kind: 'ready';
      profile: CurrentBirthProfileV1;
      calculation: CurrentSajuCalculationV1;
    }>
  | Readonly<{
      kind: 'auth_error' | 'saju_unavailable' | 'authority_mismatch' | 'error';
      retryable: boolean;
    }>;

/** A chart can remain visible while a refresh is pending, but once the
 * authenticated Birth API replies, only the exact same profile/revision
 * is permitted to remain. */
export function isSameMobileSajuReadyProfileV1(state: MobileSajuLoadStateV1 | { kind: 'loading' }, profile: CurrentBirthProfileV1 | null): boolean {
  return state.kind === 'ready' && profile !== null
    && state.profile.birthProfileId === profile.birthProfileId
    && state.profile.currentRevision.revisionId === profile.currentRevision.revisionId
    && state.calculation.birthRevisionRef === profile.currentRevision.revisionId;
}

function classifyAfterBirth(error: unknown): MobileSajuLoadStateV1 {
  if (!(error instanceof MyeongHaApiClientErrorV1)) {
    return Object.freeze({ kind: 'error', retryable: true });
  }
  if (error.kind === 'http' && error.status === 401) {
    return Object.freeze({ kind: 'auth_error', retryable: true });
  }
  if (error.kind === 'http' && error.status === 404) {
    return Object.freeze({ kind: 'authority_mismatch', retryable: false });
  }
  if (
    error.kind === 'http' &&
    (error.status === 503 || error.code === 'SAJU_TEMPORARILY_UNAVAILABLE')
  ) {
    return Object.freeze({ kind: 'saju_unavailable', retryable: true });
  }
  return Object.freeze({
    kind: 'error',
    retryable: error.kind === 'network' || error.retryable,
  });
}

export async function loadMobileCurrentSajuV1(input: {
  readonly birthService: Pick<MobileBirthServiceV1, 'readCurrent'>;
  readonly sajuService: Pick<MobileSajuServiceV1, 'calculateCurrent'>;
  readonly reuse?: { calculate(profile: CurrentBirthProfileV1, load: () => Promise<CurrentSajuCalculationV1>, force?: boolean): Promise<CurrentSajuCalculationV1> };
  readonly force?: boolean;
  readonly onVerifiedBirthProfile?: (profile: CurrentBirthProfileV1 | null) => void;
}): Promise<MobileSajuLoadStateV1> {
  let profile: CurrentBirthProfileV1 | null;
  try {
    profile = await input.birthService.readCurrent();
  } catch (error) {
    if (
      error instanceof MyeongHaApiClientErrorV1 &&
      error.kind === 'http' &&
      error.status === 401
    ) {
      return Object.freeze({ kind: 'auth_error', retryable: true });
    }
    return Object.freeze({
      kind: 'error',
      retryable:
        error instanceof MyeongHaApiClientErrorV1
          ? error.kind === 'network' || error.retryable
          : true,
    });
  }

  input.onVerifiedBirthProfile?.(profile);
  if (profile === null) {
    return Object.freeze({ kind: 'birth_required' });
  }

  try {
    const calculation = await (input.reuse
      ? input.reuse.calculate(profile, () => input.sajuService.calculateCurrent(), input.force)
      : input.sajuService.calculateCurrent());
    if (calculation.birthRevisionRef !== profile.currentRevision.revisionId) {
      return Object.freeze({ kind: 'authority_mismatch', retryable: false });
    }
    return Object.freeze({ kind: 'ready', profile, calculation });
  } catch (error) {
    return classifyAfterBirth(error);
  }
}
