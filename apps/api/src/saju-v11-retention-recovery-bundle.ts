import {createCipheriv,createDecipheriv,randomBytes,type KeyObject} from 'node:crypto';
import type {Pool} from 'pg';
import {captureIsolatedRetentionRecovery,reconcileIsolatedRetentionRecovery,type SignedRetentionRecovery} from './saju-v11-retention-recovery.js';
import {captureIsolatedTemporalRecovery,reconcileIsolatedTemporalRecovery,type SignedTemporalRecovery} from './saju-temporal-retention-recovery.js';

import {hasIsolatedLegalRecovery,captureIsolatedLegalRecovery,reconcileIsolatedLegalRecovery,verifyLegalRecovery,type SignedLegalRecovery} from './saju-v11-legal-recovery.js';

type Bundle={version:'v11-retention-recovery-bundle-v1';expert:SignedRetentionRecovery;temporal:SignedTemporalRecovery;legal?:SignedLegalRecovery};
const aad=Buffer.from('myeongha/v11/retention-recovery/bundle/v1');
export function sealRecoveryBundle(bundle:Bundle,key:Buffer):Buffer {
 if(key.length!==32)throw Error('RECOVERY_ENCRYPTION_KEY_REQUIRED');
 const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,nonce);
 cipher.setAAD(aad);
 const body=Buffer.concat([cipher.update(JSON.stringify(bundle),'utf8'),cipher.final()]);
 return Buffer.concat([nonce,cipher.getAuthTag(),body]);
}
export function openRecoveryBundle(sealed:Buffer,key:Buffer):Bundle {
 if(key.length!==32||sealed.length<29)throw Error('RECOVERY_BUNDLE_INVALID');
 const decipher=createDecipheriv('aes-256-gcm',key,sealed.subarray(0,12));
 decipher.setAAD(aad);decipher.setAuthTag(sealed.subarray(12,28));
 const bundle=JSON.parse(Buffer.concat([decipher.update(sealed.subarray(28)),decipher.final()]).toString('utf8')) as Bundle;
 if(bundle?.version!=='v11-retention-recovery-bundle-v1'||!bundle.expert?.payload||!bundle.temporal?.payload)throw Error('RECOVERY_BUNDLE_INVALID');
 return bundle;
}
export async function captureIsolatedRecoveryBundle(pool:Pool,signingKey:KeyObject,encryptionKey:Buffer){
 const expert=await captureIsolatedRetentionRecovery(pool,signingKey);
 const temporal=await captureIsolatedTemporalRecovery(pool,signingKey);
 const legal=await hasIsolatedLegalRecovery(pool)?await captureIsolatedLegalRecovery(pool,signingKey):undefined;
 return sealRecoveryBundle({version:'v11-retention-recovery-bundle-v1',expert,temporal,...(legal?{legal}:{})},encryptionKey);
}
/** Isolated offline restore only. The caller must keep the restored DB closed
 * until BOTH independently signed deletion ledgers have passed reconciliation.
 * The required boundary must be obtained independently of the backup/bundle. */
export async function reconcileIsolatedRecoveryBundle(pool:Pool,sealed:Buffer,verificationKey:KeyObject,encryptionKey:Buffer,requiredCaptureAt:string){
 const b=openRecoveryBundle(sealed,encryptionKey);
 const boundary=Date.parse(requiredCaptureAt);
 if(!Number.isFinite(boundary)||[b.expert.payload.capturedAt,b.temporal.payload.capturedAt].some(x=>!Number.isFinite(Date.parse(x))||Date.parse(x)<boundary))throw Error('RECOVERY_BUNDLE_STALE');
 const installed=await hasIsolatedLegalRecovery(pool);
 if(installed!==Boolean(b.legal))throw Error('V11_LEGAL_RECOVERY_LEDGER_REQUIRED');
 if(b.legal)verifyLegalRecovery(b.legal,verificationKey,requiredCaptureAt);
 const expert=await reconcileIsolatedRetentionRecovery(pool,b.expert,verificationKey,requiredCaptureAt);
 const temporal=await reconcileIsolatedTemporalRecovery(pool,b.temporal,verificationKey,requiredCaptureAt);
 const legal=b.legal?await reconcileIsolatedLegalRecovery(pool,b.legal,verificationKey,requiredCaptureAt):undefined;
 return {expert,temporal,...(legal?{legal}:{}),retentionReplayPassed:true as const};
}