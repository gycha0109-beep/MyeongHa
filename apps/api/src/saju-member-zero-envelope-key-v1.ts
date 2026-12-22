import {DIRECT_TRIAL_PRODUCT_IDS} from '../../../packages/domain/src/saju-direct-trial-products.js';
import {randomBytes} from 'node:crypto';
import type {SajuNarrativeArtifactKeyProviderV1,SajuNarrativeArtifactCryptoIdentityV1} from './saju-narrative-artifact-crypto-v1.js';
const id=/^member-zero-[a-z0-9-]{1,56}$/u;
const prefix='member-zero-rsa-v1:';
const alg={name:'RSA-OAEP',hash:'SHA-256'} as const;
const products=new Set([...DIRECT_TRIAL_PRODUCT_IDS].map(id=>'member-zero-v1:'+id));
const fail=()=>{throw Error('MEMBER_ZERO_ARTIFACT_KEY_INVALID');};
function parse(raw:string,privateKey:boolean):JsonWebKey{
 const k=JSON.parse(raw) as JsonWebKey;
 if(!k||k.kty!=='RSA'||k.e!=='AQAB'||typeof k.n!=='string'||!/^[A-Za-z0-9_-]{342,683}$/u.test(k.n))return fail();
 if(privateKey?typeof k.d!=='string':['d','p','q','dp','dq','qi','oth'].some(x=>Object.hasOwn(k,x)))return fail();
 return k;
}
function label(i:SajuNarrativeArtifactCryptoIdentityV1){
 if(i.target.kind!=='base'||i.readingId!==i.artifactId||i.readingId!==i.originatingGrantId||!products.has(i.editionRef))return fail();
 return new TextEncoder().encode(JSON.stringify([i.subjectId,i.readingId,i.sourcePayloadHash,i.editionRef]));
}
export function createMemberZeroPublicWrapProviderV1(keyId:string,jwk:string):SajuNarrativeArtifactKeyProviderV1{
 if(!id.test(keyId))return fail();
 const imported=crypto.subtle.importKey('jwk',parse(jwk,false),alg,false,['encrypt']);
 return {async getKey({identity,keyRef}){
  if(keyRef!==undefined)return fail();
  const bytes=randomBytes(32);
  try{
   const wrapped=await crypto.subtle.encrypt({name:'RSA-OAEP',label:label(identity)},await imported,bytes);
   return {keyRef:prefix+keyId+':'+Buffer.from(wrapped).toString('base64url'),keyBytes:Buffer.from(bytes)};
  }finally{bytes.fill(0);}
 }};
}
export function createMemberZeroPrivateUnwrapProviderV1(keyId:string,jwk:string):SajuNarrativeArtifactKeyProviderV1{
 if(!id.test(keyId))return fail();
 const imported=crypto.subtle.importKey('jwk',parse(jwk,true),alg,false,['decrypt']);
 const expected=prefix+keyId+':';
 return {async getKey({identity,keyRef}){
  if(typeof keyRef!=='string'||!keyRef.startsWith(expected))return fail();
  const raw=keyRef.slice(expected.length);
  if(!/^[A-Za-z0-9_-]{342,683}$/u.test(raw))return fail();
  const wrapped=Buffer.from(raw,'base64url');
  if(wrapped.toString('base64url')!==raw)return fail();
  const bytes=await crypto.subtle.decrypt({name:'RSA-OAEP',label:label(identity)},await imported,wrapped);
  if(bytes.byteLength!==32)return fail();
  return {keyRef,keyBytes:new Uint8Array(bytes)};
 }};
}

