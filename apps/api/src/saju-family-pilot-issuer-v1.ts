import {
 encryptSajuNarrativeArtifactBodyV1,decryptSajuNarrativeArtifactBodyV1,
 type EncryptedSajuNarrativeArtifactBodyV1,type SajuNarrativeArtifactKeyProviderV1,
} from './saju-narrative-artifact-crypto-v1.js';
import {
 generatePreparedCustomerEditorialManuscript,
 type CustomerEditorialIdentity,type CustomerEditorialProvider,
 type prepareCustomerEditorialPrompt,
} from './saju-customer-editorial-writer-v1.js';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import type {FamilyPilotProduct} from './saju-family-pilot-v1.js';

export type FamilyPilotLease={subjectId:string;readingId:string;birthRevisionId:string;productId:FamilyPilotProduct;attemptId:string};
type Prepared={
  binding:Pick<FamilyPilotLease,'subjectId'|'readingId'|'birthRevisionId'|'productId'>;
  identity:CustomerEditorialIdentity;
  prompt:ReturnType<typeof prepareCustomerEditorialPrompt>;
  prepareMs:number;
};
export type FamilyPilotSealedArtifact={
  sourceHash:string;
  encrypted:EncryptedSajuNarrativeArtifactBodyV1;
};
interface IssuerQueue {
  /** CAS claim; only queued can be acquired. A stranded or ambiguous attempt is held
   * for operator inspection, never handed to a new provider dispatch automatically. */
  claimOne():Promise<FamilyPilotLease|null>;
  finish(lease:FamilyPilotLease,artifact:FamilyPilotSealedArtifact):Promise<boolean>;
  hold(lease:FamilyPilotLease):Promise<void>;
}
const sourceHashPattern=/^[a-f0-9]{64}$/u;
function artifactIdentity(binding:Pick<FamilyPilotLease,'subjectId'|'readingId'|'productId'>,sourceHash:string){
 return {subjectId:binding.subjectId,readingId:binding.readingId,artifactId:binding.readingId,
  originatingGrantId:binding.readingId,target:{kind:'base'} as const,sourcePayloadHash:sourceHash,editionRef:'family-pilot-v1:'+binding.productId};
}

export function createSajuFamilyPilotIssuerV1(deps:{
  queue:IssuerQueue;
  /** Trusted adapter returns the exact existing writer prompt only after checking
   * the signed engine receipt and authenticated member's pinned birth revision. */
  prepareVerified(lease:FamilyPilotLease):Promise<Prepared>;
  provider:CustomerEditorialProvider;
  keyProvider:SajuNarrativeArtifactKeyProviderV1;
}) {
 return async function runOne():Promise<'idle'|'held'|'ready'>{
  const lease=await deps.queue.claimOne();if(!lease)return 'idle';
  try{
   const p=await deps.prepareVerified(lease), b=p.binding, sourceHash=p.identity.source.sourceHash;
   if(b.subjectId!==lease.subjectId||b.readingId!==lease.readingId||b.birthRevisionId!==lease.birthRevisionId||
      b.productId!==lease.productId||p.identity.productId!==lease.productId||!sourceHashPattern.test(sourceHash))throw Error('FAMILY_PILOT_SOURCE_BINDING');
   const report=await generatePreparedCustomerEditorialManuscript(p.identity,p.prompt,deps.provider,p.prepareMs);
   const encrypted=await encryptSajuNarrativeArtifactBodyV1({identity:artifactIdentity(lease,sourceHash),plaintext:JSON.stringify(report.sections),keyProvider:deps.keyProvider});
   if(!await deps.queue.finish(lease,{sourceHash,encrypted}))throw Error('FAMILY_PILOT_ATTEMPT_FENCE');
   return 'ready';
  }catch{
   await deps.queue.hold(lease);
   return 'held';
  }
 };
}

export async function openSajuFamilyPilotArtifactV1(binding:Pick<FamilyPilotLease,'subjectId'|'readingId'|'productId'>,sealed:FamilyPilotSealedArtifact,keyProvider:SajuNarrativeArtifactKeyProviderV1){
 if(!sourceHashPattern.test(sealed.sourceHash))throw Error('FAMILY_PILOT_SOURCE_BINDING');
 const plaintext=await decryptSajuNarrativeArtifactBodyV1({identity:artifactIdentity(binding,sealed.sourceHash),encrypted:sealed.encrypted,keyProvider});
 const sections:unknown=JSON.parse(plaintext);
 const expected=getEditorialProductV2(binding.productId).sections;
 if(!Array.isArray(sections)||sections.length!==expected.length||
    !sections.every((r,i)=>r&&typeof r==='object'&&r.id===expected[i]?.id&&Array.isArray(r.paragraphs)&&r.paragraphs.every((s:unknown)=>typeof s==='string')))throw Error('FAMILY_PILOT_REPORT_OUTLINE');
 return {...binding,sections};
}
