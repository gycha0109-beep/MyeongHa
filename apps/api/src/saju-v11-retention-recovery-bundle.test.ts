import {describe,it,expect} from 'vitest';
import {randomBytes} from 'node:crypto';
import {sealRecoveryBundle,openRecoveryBundle,reconcileIsolatedRecoveryBundle} from './saju-v11-retention-recovery-bundle.js';
import {generateKeyPairSync} from 'node:crypto';
import type {Pool} from 'pg';
describe('isolated combined recovery envelope',()=>{
 const b={version:'v11-retention-recovery-bundle-v1' as const,expert:{payload:{version:'retention-recovery-v1' as const,capturedAt:'2026-12-08T00:00:00.000Z',rows:[]},signature:'fixture'},temporal:{payload:{version:'temporal-retention-recovery-v1' as const,capturedAt:'2026-12-08T00:00:01.000Z',rows:[]},signature:'fixture'}};
 it('encrypts both ledgers, authenticates and rejects tampering or wrong key',()=>{
  const key=randomBytes(32),sealed=sealRecoveryBundle(b,key);
  expect(openRecoveryBundle(sealed,key)).toEqual(b);
  expect(sealed.includes(Buffer.from('retention-recovery-v1'))).toBe(false);
  expect(()=>openRecoveryBundle(sealed,randomBytes(32))).toThrow();
  sealed[sealed.length-1]=sealed[sealed.length-1]!^1;expect(()=>openRecoveryBundle(sealed,key)).toThrow();
 });
 it('requires an independent boundary covered by both ledgers before DB access',async()=>{
  const key=randomBytes(32),sealed=sealRecoveryBundle(b,key),signer=generateKeyPairSync('ed25519');
  await expect(reconcileIsolatedRecoveryBundle({} as Pool,sealed,signer.publicKey,key,'2026-12-08T00:00:00.500Z')).rejects.toThrow('RECOVERY_BUNDLE_STALE');
 });
});