import {DIRECT_TRIAL_PRODUCT_IDS} from '../../../packages/domain/src/saju-direct-trial-products.js';
// Synced from the independent Saju producer candidate: gycha0109-beep/Saju
// ebd9bd58e8ef36c8295f928b2d5adf6c6c905c2a, family-pilot-prepared-source-proof-v1.ts.
import { createHash, verify, type KeyObject } from 'node:crypto';

/** An isolated report/proof, paid product or general Preview can never satisfy
 * this contract. No routes, binding secrets, or signing capability are exported. */
export const FAMILY_PILOT_ENGINE_PROOF_V1 = 'saju-family-pilot-engine-proof-v1' as const;
export const FAMILY_PILOT_RELEASE_PROOF_V1 = 'saju-family-pilot-release-proof-v1' as const;
export const FAMILY_PILOT_ENGINE_SIGNING_DOMAIN_V1 = 'myeongha/saju/family-pilot/engine/v1\0';
export const FAMILY_PILOT_RELEASE_SIGNING_DOMAIN_V1 = 'myeongha/saju/family-pilot/release/v1\0';
export const FAMILY_PILOT_PREPARED_SOURCE_MAX_BYTES_V1 = 2 * 1024 * 1024;
const MAX_PROOF_AGE_MS = 10 * 60 * 1000;
const MAX_FUTURE_SKEW_MS = 30_000;
const PURPOSE = 'owner-only-zero-krw-pilot' as const;
const hex = /^[a-f0-9]{64}$/u;
const sha1 = /^[a-f0-9]{40}$/u;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u;
const token = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/u;
const signatureRe = /^[A-Za-z0-9_-]{86}$/u;
const PRODUCTS = DIRECT_TRIAL_PRODUCT_IDS;
type Product = string;
export type FamilyPilotExactLeaseV1 = Readonly<{
 subjectId:string;readingId:string;attemptId:string;birthRevisionId:string;productId:Product;
 /** Digest of the exact engine request (including immutable calculation inputs
  * and date range), determined through the trusted server-side input, never UI. */
 sourceRequestHash:string;
}>;
type TrustIdentity = Readonly<{issuer:string;keyId:string;verificationKey:KeyObject}>;
export type FamilyPilotSourceTrustV1 = Readonly<{
 audience:string;releaseRef:string;engineCommit:string;engineVersion:string;
 engine:TrustIdentity;release:TrustIdentity;
}>;
type RecordV = Record<string,unknown>;

const isRecord = (v:unknown):v is RecordV => v!==null&&typeof v==='object'&&!Array.isArray(v);
const match = (v:unknown,r:RegExp):v is string => typeof v==='string'&&r.test(v);
const exact = (v:RecordV,keys:readonly string[]) =>
 Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const digest = (v:string | Uint8Array) => createHash('sha256').update(v).digest('hex');
const ED = (k:KeyObject) => k.type==='public'&&k.asymmetricKeyType==='ed25519';
/** The wire formats have fixed flat fields; canonical key order prevents JSON
 * serialization choices from changing the cross-service signature protocol. */
export function familyPilotProofDigestV1(v:Readonly<RecordV>):string{
 return digest(JSON.stringify(Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]]))));
}

const common = ['version','purpose','issuer','audience','keyId','releaseRef','bindingHash','issuedAtMs','expiresAtMs'] as const;
const engineFields = [...common,'engineCommit','engineVersion','nativeSourceHash','preparedSourceHash'] as const;
const releaseFields = [...common,'engineProofHash','amountKrw','maxRecipients','maySell','mayPublish'] as const;

function usableWindow(p:RecordV,now:number):p is RecordV&{issuedAtMs:number;expiresAtMs:number}{
 const i=p.issuedAtMs,x=p.expiresAtMs;
 return typeof i==='number'&&Number.isSafeInteger(i)&&i>0&&
  typeof x==='number'&&Number.isSafeInteger(x)&&x>i&&x-i<=MAX_PROOF_AGE_MS&&
  now>=i-MAX_FUTURE_SKEW_MS&&now<x;
}
function readEnvelope(raw:unknown,t:TrustIdentity,version:string,fields:readonly string[],
 domain:string,trust:FamilyPilotSourceTrustV1,bindingHash:string,now:number){
 if(!isRecord(raw)||!exact(raw,['payload','signature'])||!isRecord(raw.payload)||!match(raw.signature,signatureRe))return null;
 const p=raw.payload;
 if(!exact(p,fields)||p.version!==version||p.purpose!==PURPOSE||p.issuer!==t.issuer||p.keyId!==t.keyId||
    p.audience!==trust.audience||p.releaseRef!==trust.releaseRef||p.bindingHash!==bindingHash||!usableWindow(p,now))return null;
 // Refuse structured/mutable signature payload values before canonicalizing.
 if(!Object.values(p).every(v=>typeof v==='string'&&v.length<=256||typeof v==='number'&&Number.isSafeInteger(v)||typeof v==='boolean'))return null;
 const bytes=Buffer.from(raw.signature,'base64url');
 if(bytes.length!==64||bytes.toString('base64url')!==raw.signature||
    !verify(null,Buffer.from(domain+familyPilotProofDigestV1(p)),t.verificationKey,bytes))return null;
 return {payload:p,signature:raw.signature};
}

export function verifyFamilyPilotPreparedSourceV1(input:Readonly<{
 trust:FamilyPilotSourceTrustV1;lease:FamilyPilotExactLeaseV1;nowMs:number;
 /** Exact private, minimal approved source bytes destined for writer projection.
  * The verifying process must use authenticated internal transport. */
 preparedSourceBytes:Uint8Array;
 engineProof:unknown;releaseProof:unknown;
}>):Readonly<{bindingHash:string;preparedSourceHash:string;nativeSourceHash:string;expiresAtMs:number;amountKrw:0}>|null{
 try {
  const {trust:t,lease:l,nowMs:now,preparedSourceBytes:b}=input;
  if(!Number.isSafeInteger(now)||now<=0||!(b instanceof Uint8Array)||!b.byteLength||
     b.byteLength>FAMILY_PILOT_PREPARED_SOURCE_MAX_BYTES_V1||
     ![t.audience,t.releaseRef,t.engineVersion,t.engine.issuer,t.engine.keyId,t.release.issuer,t.release.keyId].every(x=>match(x,token))||
     !match(t.engineCommit,sha1)||t.engine.issuer===t.release.issuer||t.engine.keyId===t.release.keyId||
     !ED(t.engine.verificationKey)||!ED(t.release.verificationKey)||
     t.engine.verificationKey.export({type:'spki',format:'der'}).equals(t.release.verificationKey.export({type:'spki',format:'der'}))||
     ![l.subjectId,l.readingId,l.attemptId,l.birthRevisionId].every(x=>match(x,uuid))||
     !PRODUCTS.has(l.productId)||!match(l.sourceRequestHash,hex))return null;
  const bindingHash=familyPilotProofDigestV1({subjectId:l.subjectId,readingId:l.readingId,attemptId:l.attemptId,
   birthRevisionId:l.birthRevisionId,productId:l.productId,sourceRequestHash:l.sourceRequestHash});
  const e=readEnvelope(input.engineProof,t.engine,FAMILY_PILOT_ENGINE_PROOF_V1,engineFields,
   FAMILY_PILOT_ENGINE_SIGNING_DOMAIN_V1,t,bindingHash,now);
  if(!e)return null;
  const preparedSourceHash=digest(b),ep=e.payload;
  if(ep.engineCommit!==t.engineCommit||ep.engineVersion!==t.engineVersion||!match(ep.nativeSourceHash,hex)||
     ep.preparedSourceHash!==preparedSourceHash)return null;
  const r=readEnvelope(input.releaseProof,t.release,FAMILY_PILOT_RELEASE_PROOF_V1,releaseFields,
   FAMILY_PILOT_RELEASE_SIGNING_DOMAIN_V1,t,bindingHash,now);
  if(!r)return null;
  const rp=r.payload;
  const engineProofHash=familyPilotProofDigestV1({payloadDigest:familyPilotProofDigestV1(ep),signature:e.signature});
  if(rp.engineProofHash!==engineProofHash||rp.amountKrw!==0||rp.maxRecipients!==1||
     rp.maySell!==false||rp.mayPublish!==false||rp.issuedAtMs<ep.issuedAtMs||rp.expiresAtMs>ep.expiresAtMs)return null;
  return Object.freeze({bindingHash,preparedSourceHash,nativeSourceHash:ep.nativeSourceHash,expiresAtMs:rp.expiresAtMs,amountKrw:0});
 }catch{return null;}
}
