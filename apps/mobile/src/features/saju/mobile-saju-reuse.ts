import type { CurrentBirthProfileV1, CurrentSajuCalculationV1 } from '@myeongha/api-client';

type Entry = {
  readonly key: string;
  readonly value: CurrentSajuCalculationV1;
  readonly storedAt: number;
};

/** Only accepts a profile freshly returned by the authenticated Birth API.
 * Never persists a profile, bearer or chart to device storage.
 * The API contract does not expose the active engine release; bound reuse to a
 * short TTL, then let the release-aware server cache decide the next result.
 */
export function createMobileSajuReuseV1(input: {
  readonly now?: () => number;
  readonly ttlMs?: number;
} = {}) {
  const now = input.now ?? Date.now;
  const ttlMs = input.ttlMs ?? 60_000;
  let generation = 0;
  let authorityEpoch = 0;
  const authorityListeners = new Set<() => void>();
  let entry: Entry | null = null;
  let pending: { key: string; promise: Promise<CurrentSajuCalculationV1> } | null = null;

  function clearCalculationCache() {
    generation += 1;
    entry = null;
    pending = null;
  }

  // Public invalidations are account/Birth changes or an explicit external
  // reset. They also revoke any already-rendered chart, even while its tab
  // is blurred. A same-owner forced calculation only clears calculation
  // cache and never revokes a still-valid visible chart.
  function invalidate() {
    clearCalculationCache();
    authorityEpoch += 1;
    for (const listener of [...authorityListeners]) listener();
  }

  function subscribeInvalidation(listener: () => void) {
    authorityListeners.add(listener);
    return () => { authorityListeners.delete(listener); };
  }

  async function calculate(profile: CurrentBirthProfileV1, load: () => Promise<CurrentSajuCalculationV1>, force = false) {
    if (force) clearCalculationCache();
    const key = JSON.stringify([profile.birthProfileId, profile.currentRevision.revisionId]);
    if (entry !== null && entry.key === key && now() >= entry.storedAt && now() - entry.storedAt < ttlMs) return entry.value;
    if (pending?.key === key) return pending.promise;
    const epoch = generation;
    const promise = (async () => {
      const result = await load();
      if (epoch === generation && result.birthRevisionRef === profile.currentRevision.revisionId) {
        entry = { key, value: result, storedAt: now() };
      }
      return result;
    })();
    pending = { key, promise };
    try {
      return await promise;
    } finally {
      if (pending?.promise === promise) pending = null;
    }
  }

  return Object.freeze({ calculate, invalidate, subscribeInvalidation, getAuthorityEpoch: () => authorityEpoch });
}
