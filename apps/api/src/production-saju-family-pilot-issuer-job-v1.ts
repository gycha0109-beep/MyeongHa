import {createHash} from 'node:crypto';
import {encryptSajuNarrativeArtifactBodyV1,type SajuNarrativeArtifactKeyProviderV1} from './saju-narrative-artifact-crypto-v1.js';
import {admitCustomerEditorialOutput,type CustomerEditorialProvider,type prepareCustomerEditorialPrompt} from './saju-customer-editorial-writer-v1.js';
import {createPostgresFamilyPilotIssuerBirthSourceV1,createPostgresFamilyPilotIssuerQueueV1,type FamilyPilotLeasedBirthV1} from './saju-family-pilot-postgres-v1.js';
import {isFamilyPilotPdfV1,type FamilyPilotLease} from './saju-family-pilot-issuer-v1.js';
import type {PostgresTransactionQueryV1} from './postgres-subject-execution.js';
import {verifyFamilyPilotPreparedSourceV1,type FamilyPilotSourceTrustV1} from './saju-family-pilot-prepared-proof-v1.js';
import {expertV11Digest} from './saju-expert-v11-service-adapter.js';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';

type Prompt=ReturnType<typeof prepareCustomerEditorialPrompt>;
type ScopedSourceRequest=Readonly<{version:'family-pilot-source-request-v1';lease:FamilyPilotLease;birth:FamilyPilotLeasedBirthV1;referenceAt:string;period:Readonly<{startMonth:Readonly<{year:number;month:number}>;monthCount:12}>}>;
type SourceProof=Readonly<{preparedSourceBytes:Uint8Array;engineProof:unknown;releaseProof:unknown}>;
const idPattern=/^E[1-9]\d*$/u;
const sha256=/^[a-f0-9]{64}$/u;
const obj=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function requireValue(v:unknown):asserts v{if(!v)throw Error('FAMILY_PILOT_SOURCE_REJECTED');}

export function readProductionFamilyPilotPromptV1(bytes:Uint8Array,lease:FamilyPilotLease):Prompt{
 const wire=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 requireValue(obj(wire)&&Object.keys(wire).length===5&&wire.version==='myeongha-family-pilot-approved-source-v1'&&wire.productId===lease.productId&&typeof wire.system==='string'&&wire.system.length>0&&typeof wire.user==='string'&&Array.isArray(wire.chapters));
 const request=JSON.parse(wire.user),p=getEditorialProductV2(lease.productId);
 requireValue(obj(request)&&obj(request.product)&&request.product.id===p.id&&request.scope==='single'&&obj(request.period)&&request.period.monthCount===12&&Array.isArray(request.sections)&&request.sections.length===p.sections.length);
 requireValue(wire.chapters.length===p.sections.length);
 const allowed=new Map<string,string[]>(),references=new Map<string,Map<string,string[]>>();
 for(const [i,expected] of p.sections.entries()){
  const section=request.sections[i],metadata=wire.chapters[i];
  requireValue(obj(section)&&section.id===expected.id&&Array.isArray(section.evidenceIds)&&section.evidenceIds.every(id=>typeof id==='string'&&idPattern.test(id))&&new Set(section.evidenceIds).size===section.evidenceIds.length);
  requireValue(obj(metadata)&&Object.keys(metadata).length===2&&metadata.id===expected.id&&Array.isArray(metadata.references)&&metadata.references.length===section.evidenceIds.length);
  const refs=new Map<string,string[]>();
  for(const pair of metadata.references){
   requireValue(Array.isArray(pair)&&pair.length===2&&typeof pair[0]==='string'&&section.evidenceIds.includes(pair[0])&&!refs.has(pair[0])&&Array.isArray(pair[1])&&pair[1].length>0&&pair[1].every((x:unknown)=>typeof x==='string'&&sha256.test(x)));
   refs.set(pair[0],pair[1]);
  }
  allowed.set(expected.id,section.evidenceIds as string[]);references.set(expected.id,refs);
 }
 return {system:wire.system,user:wire.user,promptHash:expertV11Digest({system:wire.system,user:wire.user}),allowed,references,evidenceMetrics:undefined};
}

/** Private one-claim job. Issuer identity is deliberately a different executor
 * from the browser API role. No sandbox runtime or public checkout is called. */
export function createProductionFamilyPilotIssuerJobV1(input:{
 executeIssuer:<T>(f:(client:PostgresTransactionQueryV1)=>Promise<T>)=>Promise<T>;
 trust:FamilyPilotSourceTrustV1;
 fetchApprovedSource(request:ScopedSourceRequest,serialized:Uint8Array):Promise<SourceProof>;
 /** Construct a dedicated, production-authorized provider for this one attempt. */
 providerForAttempt(lease:FamilyPilotLease):CustomerEditorialProvider;
 keyProvider:SajuNarrativeArtifactKeyProviderV1;
 renderPdf?:(report:ReturnType<typeof admitCustomerEditorialOutput>,timing:{issuedAt:string;referenceAt:string;period:ScopedSourceRequest['period']})=>Promise<Uint8Array>;
 now:()=>number;
}){
 const queue=createPostgresFamilyPilotIssuerQueueV1(input.executeIssuer);
 const readBirth=createPostgresFamilyPilotIssuerBirthSourceV1(input.executeIssuer);
 return async():Promise<'idle'|'held'|'ready'>=>{
  const lease=await queue.claimOne();if(!lease)return 'idle';
  try{
   const birth=await readBirth(lease);requireValue(birth);
   const now=input.now();const civil=new Date(now+9*60*60*1000);
   const request:ScopedSourceRequest={version:'family-pilot-source-request-v1',lease,birth,referenceAt:new Date(now).toISOString(),
    period:{startMonth:{year:civil.getUTCFullYear(),month:civil.getUTCMonth()+1},monthCount:12}};
   const serialized=Buffer.from(JSON.stringify(request));
   const sourceRequestHash=createHash('sha256').update(serialized).digest('hex');
   const bundle=await input.fetchApprovedSource(request,serialized);
   const authority=verifyFamilyPilotPreparedSourceV1({...bundle,trust:input.trust,lease:{...lease,sourceRequestHash},nowMs:input.now()});
   requireValue(authority&&authority.expiresAtMs-input.now()>=150000);
   const prompt=readProductionFamilyPilotPromptV1(bundle.preparedSourceBytes,lease);
   const rawBirthKeys=/"(?:birthDate|birthTime|dateOfBirth|birthRevisionId|birthplace|personRef|subjectId)"\s*:/iu;
   requireValue(!rawBirthKeys.test(prompt.user)&&!prompt.user.includes(birth.birthDate)&&!prompt.system.includes(birth.birthDate));
   const raw=await input.providerForAttempt(lease)({system:prompt.system,user:prompt.user,promptHash:prompt.promptHash});
   const sourceHash=authority.nativeSourceHash;
   const report=admitCustomerEditorialOutput({productId:lease.productId,source:{sourceHash}},prompt,raw);
   const issuedAt=new Date(input.now()).toISOString();
   const pdf=input.renderPdf?await input.renderPdf(report,{issuedAt,referenceAt:request.referenceAt,period:request.period}):undefined;
   requireValue(!pdf||isFamilyPilotPdfV1(pdf));
   requireValue(input.now()<authority.expiresAtMs);
   const contents=pdf?{version:'family-pilot-report-pdf-v1',sections:report.sections,pdfBase64:Buffer.from(pdf).toString('base64')}:report.sections;
   const encrypted=await encryptSajuNarrativeArtifactBodyV1({identity:{subjectId:lease.subjectId,readingId:lease.readingId,artifactId:lease.readingId,originatingGrantId:lease.readingId,target:{kind:'base'},sourcePayloadHash:sourceHash,editionRef:'family-pilot-v1:'+lease.productId},plaintext:JSON.stringify(contents),keyProvider:input.keyProvider});
   if(!await queue.finish(lease,{sourceHash,encrypted}))throw Error('FAMILY_PILOT_ATTEMPT_FENCE');
   return 'ready';
  }catch{
   await queue.hold(lease);return 'held';
  }
 };
}
