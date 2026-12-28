import { describe, expect, it } from 'vitest';

import { MyeongHaApiClientErrorV1 } from '../packages/api-client/src/index.js';
import { createMobileSajuReuseV1 } from '../apps/mobile/src/features/saju/mobile-saju-reuse.js';
import { isSameMobileSajuReadyProfileV1, loadMobileCurrentSajuV1 } from '../apps/mobile/src/features/saju/mobile-saju-loader.js';

const profile = {
  birthProfileId: 'birth-1',
  profileKind: 'self' as const,
  label: null,
  archivedAt: null,
  currentRevision: {
    revisionId: 'revision-1',
    revisionNo: 1,
    input: {
      calendarType: 'solar' as const,
      birthDate: '1995-08-17',
      birthTime: null,
      timeKnown: false,
      isLeapMonth: false,
      sex: null,
    },
  },
  revisions: [{ revisionId: 'revision-1', revisionNo: 1, isCurrent: true }],
};

const unavailablePillar = { status: 'unavailable' as const, reasonCode: 'unknown_birth_time' };
const calculation = {
  schemaVersion: 'schema-1',
  kind: 'saju_calculation_evidence' as const,
  semanticAuthority: 'calculation_only' as const,
  interpretationAuthorized: false as const,
  birthRevisionRef: 'revision-1',
  snapshot: {
    snapshotId: 'snapshot-1',
    schemaVersion: 'snapshot-v1',
    calculationHash: 'hash-1',
    createdAt: '2026-09-29T00:00:00.000Z',
    pillars: {
      year: unavailablePillar,
      month: unavailablePillar,
      day: unavailablePillar,
      hour: unavailablePillar,
    },
    completeness: {
      birthTimeKnown: false,
      fullyResolved: false,
      resolvedPaths: [],
      ambiguousPaths: [],
      unavailablePaths: ['hour'],
    },
  },
};

describe('mobile current Saju loader', () => {
  it('does not calculate when the current Birth Profile is absent', async () => {
    let calculateCalls = 0;
    const state = await loadMobileCurrentSajuV1({
      birthService: { async readCurrent() { return null; } },
      sajuService: {
        async calculateCurrent() {
          calculateCalls += 1;
          return calculation;
        },
      },
    });

    expect(state).toEqual({ kind: 'birth_required' });
    expect(calculateCalls).toBe(0);
  });

  it('binds a calculation to the exact current Birth revision', async () => {
    const state = await loadMobileCurrentSajuV1({
      birthService: { async readCurrent() { return profile; } },
      sajuService: { async calculateCurrent() { return calculation; } },
    });

    expect(state.kind).toBe('ready');
  });

  it('turns Birth-present calculation 404 into authority_mismatch without creating Birth', async () => {
    let birthReadCalls = 0;
    const state = await loadMobileCurrentSajuV1({
      birthService: {
        async readCurrent() {
          birthReadCalls += 1;
          return profile;
        },
      },
      sajuService: {
        async calculateCurrent() {
          throw new MyeongHaApiClientErrorV1(
            'http',
            'NOT_FOUND',
            'missing',
            404,
            false,
          );
        },
      },
    });

    expect(state).toEqual({ kind: 'authority_mismatch', retryable: false });
    expect(birthReadCalls).toBe(1);
  });

  it('fails closed when calculation birthRevisionRef drifts', async () => {
    const state = await loadMobileCurrentSajuV1({
      birthService: { async readCurrent() { return profile; } },
      sajuService: {
        async calculateCurrent() {
          return { ...calculation, birthRevisionRef: 'revision-2' };
        },
      },
    });

    expect(state).toEqual({ kind: 'authority_mismatch', retryable: false });
  });

  it('maps temporary Saju unavailability to a retryable state', async () => {
    const state = await loadMobileCurrentSajuV1({
      birthService: { async readCurrent() { return profile; } },
      sajuService: {
        async calculateCurrent() {
          throw new MyeongHaApiClientErrorV1(
            'http',
            'SAJU_TEMPORARILY_UNAVAILABLE',
            'temporarily unavailable',
            503,
            true,
          );
        },
      },
    });

    expect(state).toEqual({ kind: 'saju_unavailable', retryable: true });
  });
});

describe('mobile Saju reuse', () => {
  it('reuses only a server-verified same profile and revision, and expires', async () => {
    let now = 0;
    let calls = 0;
    let reads = 0;
    const reuse = createMobileSajuReuseV1({now: () => now, ttlMs: 60});
    const input = {
      reuse,
      birthService: {async readCurrent() { reads++; return profile; }},
      sajuService: {async calculateCurrent() { calls++; return calculation; }},
    };
    expect((await loadMobileCurrentSajuV1(input)).kind).toBe('ready');
    expect((await loadMobileCurrentSajuV1(input)).kind).toBe('ready');
    expect(calls).toBe(1);
    expect(reads).toBe(2);
    now = 60;
    await loadMobileCurrentSajuV1(input);
    await loadMobileCurrentSajuV1({...input, force: true});
    expect(calls).toBe(3);
  });
  it('does not reuse across profile or revision, or after explicit invalidation', async () => {
    const reuse = createMobileSajuReuseV1();
    let calls = 0;
    const load = async () => { calls++; return calculation; };
    await reuse.calculate(profile, load);
    await reuse.calculate({...profile, birthProfileId: 'other-owner'}, load);
    const revision = {...profile, currentRevision:{...profile.currentRevision, revisionId:'revision-2'}};
    const newChart = async () => { calls++; return {...calculation, birthRevisionRef:'revision-2'}; };
    await reuse.calculate(revision, newChart);
    expect(calls).toBe(3);
    reuse.invalidate();
    await reuse.calculate(revision, newChart);
    expect(calls).toBe(4);
  });
  it('discards a late old-owner result and retries failed loads', async () => {
    const reuse = createMobileSajuReuseV1();
    let settle!: (value: typeof calculation) => void;
    const pending = reuse.calculate(profile, () => new Promise(resolve => {settle = resolve;}));
    reuse.invalidate();
    settle(calculation);
    await pending;
    let calls = 0;
    const fail = async () => { calls++; throw new Error('network'); };
    await expect(reuse.calculate(profile, fail)).rejects.toThrow('network');
    const load = async () => { calls++; return calculation; };
    await reuse.calculate(profile, load);
    expect(calls).toBe(2);
  });
  it('coalesces concurrent requests and does not cache mismatched authority', async () => {
    const reuse = createMobileSajuReuseV1();
    let calls = 0;
    const load = async () => { calls++; return {...calculation, birthRevisionRef: 'other'}; };
    await Promise.all([reuse.calculate(profile, load), reuse.calculate(profile, load)]);
    expect(calls).toBe(1);
    await reuse.calculate(profile, load);
    expect(calls).toBe(2);
  });
});

describe('retained Saju view authority',()=>{
  it('retains only the verified same profile and exact current revision',()=>{
    const ready={kind:'ready' as const,profile,calculation};
    expect(isSameMobileSajuReadyProfileV1(ready,profile)).toBe(true);
    expect(isSameMobileSajuReadyProfileV1(ready,{...profile,birthProfileId:'different-owner'})).toBe(false);
    expect(isSameMobileSajuReadyProfileV1(ready,{...profile,currentRevision:{...profile.currentRevision,revisionId:'replaced'}})).toBe(false);
    expect(isSameMobileSajuReadyProfileV1(ready,null)).toBe(false);
    expect(isSameMobileSajuReadyProfileV1({kind:'loading'},profile)).toBe(false);
    expect(isSameMobileSajuReadyProfileV1({...ready,calculation:{...calculation,birthRevisionRef:'wrong'}},profile)).toBe(false);
  });
  it('publishes changed Birth authority before awaiting a slow calculation',async()=>{
    const revised={...profile,currentRevision:{...profile.currentRevision,revisionId:'revised'}};
    let release!:()=>void;
    const events:string[]=[];
    const load=loadMobileCurrentSajuV1({
      birthService:{async readCurrent(){return revised;}},
      sajuService:{async calculateCurrent(){events.push('calculate');await new Promise<void>(resolve=>release=resolve);return {...calculation,birthRevisionRef:'revised'};}},
      onVerifiedBirthProfile: p=>events.push(p?.currentRevision.revisionId??'none'),
    });
    await Promise.resolve();
    expect(events).toEqual(['revised','calculate']);
    release();
    expect((await load).kind).toBe('ready');
  });
  it('publishes missing Birth authority and avoids a calculation',async()=>{
    const onVerified:unknown[]=[];
    await loadMobileCurrentSajuV1({
      birthService:{async readCurrent(){return null;}},
      sajuService:{async calculateCurrent(){throw Error('must not calculate');}},
      onVerifiedBirthProfile:p=>onVerified.push(p),
    });
    expect(onVerified).toEqual([null]);
  });
  it('revokes display on real authority invalidation, not ordinary forced revalidation',async()=>{
    const reuse=createMobileSajuReuseV1();
    const observed:number[]=[];
    const unsubscribe=reuse.subscribeInvalidation(()=>observed.push(reuse.getAuthorityEpoch()));
    await reuse.calculate(profile,async()=>calculation);
    await reuse.calculate(profile,async()=>calculation,true);
    expect(reuse.getAuthorityEpoch()).toBe(0);
    expect(observed).toEqual([]);
    reuse.invalidate();
    reuse.invalidate();
    expect(observed).toEqual([1,2]);
    unsubscribe();reuse.invalidate();
    expect(observed).toEqual([1,2]);
  });
});
