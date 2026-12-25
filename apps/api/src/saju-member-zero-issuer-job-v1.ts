import {createHash} from 'node:crypto';
import {encryptSajuNarrativeArtifactBodyV1,type SajuNarrativeArtifactKeyProviderV1} from './saju-narrative-artifact-crypto-v1.js';
import {admitCustomerEditorialOutput,editorialFormatOnlySystem,writeAdmittedCustomerEditorialManuscript,type CustomerEditorialProvider,type prepareCustomerEditorialPrompt} from './saju-customer-editorial-writer-v1.js';
import {verifyFamilyPilotPreparedSourceV1,type FamilyPilotSourceTrustV1,type FamilyPilotExactLeaseV1} from './saju-family-pilot-prepared-proof-v1.js';
import {expertV11Digest} from './saju-expert-v11-service-adapter.js';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {reportLocaleOrKorean,SAJU_REPORT_LANGUAGE,type SajuReportLocale} from '../../../packages/domain/src/saju-report-locale.js';

type FamilyPilotLease=Omit<FamilyPilotExactLeaseV1,'sourceRequestHash'>;
type Prompt=ReturnType<typeof prepareCustomerEditorialPrompt>;
export type Birth=Readonly<{calendarType:'solar'|'lunar';birthDate:string;birthTime:string|null;timeKnown:boolean;isLeapMonth:boolean|null;sex:'male'|'female'|'unspecified'|null}>;
export type JobLease=FamilyPilotLease&Readonly<{releaseRef:string;providerBudgetMicroUsd:number;reportLocale?:SajuReportLocale}>;
type SourceRequest=Readonly<{version:'family-pilot-source-request-v1';lease:FamilyPilotLease;birth:Birth;referenceAt:string;period:Readonly<{startMonth:Readonly<{year:number;month:number}>;monthCount:12}>}>;
type SourceProof=Readonly<{preparedSourceBytes:Uint8Array;engineProof:unknown;releaseProof:unknown}>;
const idPattern=/^E[1-9]\d*$/u;
const sha256=/^[a-f0-9]{64}$/u;
const obj=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function requireValue(v:unknown):asserts v{if(!v)throw Error('FAMILY_PILOT_SOURCE_REJECTED');}

export function readMemberZeroCheckoutPromptV1(bytes:Uint8Array,lease:FamilyPilotLease):Prompt{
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
 const system=editorialFormatOnlySystem(wire.system);
 return {system,user:wire.user,promptHash:expertV11Digest({system,user:wire.user}),allowed,references,evidenceMetrics:undefined};
}

/** The signed evidence is unchanged; only the customer-facing prose language
 * is selected from the order's immutable, allowlisted locale. */
export function localizeMemberZeroPromptV1(prompt:Prompt,locale:SajuReportLocale):Prompt{
 if(locale==='ko-KR')return prompt;
 const language=SAJU_REPORT_LANGUAGE[locale];
 const system=prompt.system.replaceAll('자연스러운 한국어로',`${language}로`)+'\n\nOUTPUT LANGUAGE: Write all customer-facing prose (summary, keyPoint, reflectionQuestion, paragraphs, basis, and monthly reading values) in natural '+language+' exclusively. This supersedes any earlier instruction to write the output in Korean. Retain all JSON keys, section IDs, evidence IDs, month identifiers and the exact signed factual evidence. Preserve the character voice and analysis; do not invent new facts or change the interpretation. Use the appropriate local wording for technical terms without copying Korean prose.';
 const user=JSON.stringify({...JSON.parse(prompt.user),reportLocale:locale});
 return {...prompt,system,user,promptHash:expertV11Digest({system,user})};
}


/** Composition for a distinct operator-scoped runner. The browser calls only
 * checkout. It cannot select a subject, release, provider, cost, or signing key. */
export function createSajuMemberZeroIssuerJobV1(input:{
  claimOne():Promise<JobLease|null>;
  readExactLeasedBirth(lease:JobLease):Promise<Birth|null>;
  fetchSignedSource(request:SourceRequest,wire:Uint8Array,authority:JobLease):Promise<SourceProof>;
  // Configure independently of the old single-subject QA signer.
  trust:Omit<FamilyPilotSourceTrustV1,'releaseRef'>;
  providerForBudget(budgetMicroUsd:number,timeoutMs:number,captureRaw:(raw:string)=>void):CustomerEditorialProvider;
  renderPdf(report:ReturnType<typeof admitCustomerEditorialOutput>,timing:{issuedAt:string;referenceAt:string;period:SourceRequest['period'];reportLocale:SajuReportLocale}):Promise<Uint8Array>;
  keyProvider:SajuNarrativeArtifactKeyProviderV1;
  persist(lease:JobLease,sealed:{sourceHash:string;encrypted:Awaited<ReturnType<typeof encryptSajuNarrativeArtifactBodyV1>>}):Promise<boolean>;
  hold(lease:JobLease):Promise<void>;
  observeFailure?(stage:string,code:string):void;
  now:()=>number;
}){
 if(input.trust.audience!=='myeongha-member-zero-live-v1')throw Error('SAJU_ZERO_ISSUER_AUDIENCE');
 return async ():Promise<'idle'|'ready'|'held'>=>{
  const job=await input.claimOne();if(!job)return 'idle';
  let stage='lease';let rawResponse:string|undefined;let diagnosticSourceHash:string|undefined;
  try{
   requireValue(job.releaseRef==='member-zero-v1:'+job.readingId&&Number.isSafeInteger(job.providerBudgetMicroUsd)&&
    job.providerBudgetMicroUsd>0&&job.providerBudgetMicroUsd<=250000);
   const {subjectId,readingId,attemptId,birthRevisionId,productId}=job;
   const lease={subjectId,readingId,attemptId,birthRevisionId,productId};
   const birth=await input.readExactLeasedBirth(job);requireValue(birth);
   const now=input.now(),civil=new Date(now+9*3600000);
   const request:SourceRequest={version:'family-pilot-source-request-v1',lease,birth,
    referenceAt:new Date(now).toISOString(),period:{startMonth:{year:civil.getUTCFullYear(),month:civil.getUTCMonth()+1},monthCount:12}};
   const wire=Buffer.from(JSON.stringify(request));
   const sourceRequestHash=createHash('sha256').update(wire).digest('hex');
   stage='source';
   const bundle=await input.fetchSignedSource(request,wire,job);
   const authority=verifyFamilyPilotPreparedSourceV1({...bundle,trust:{...input.trust,releaseRef:job.releaseRef},
    lease:{...lease,sourceRequestHash},nowMs:input.now()});
   requireValue(authority&&authority.expiresAtMs-input.now()>=150000);
   stage='prompt';
   const reportLocale=reportLocaleOrKorean(job.reportLocale);
   const prompt=localizeMemberZeroPromptV1(readMemberZeroCheckoutPromptV1(bundle.preparedSourceBytes,lease),reportLocale);
   const privateFields=/"(?:birthDate|birthTime|dateOfBirth|birthRevisionId|birthplace|personRef|subjectId)"\s*:/iu;
   requireValue(![prompt.user,prompt.system].some(text=>privateFields.test(text)||text.includes(birth.birthDate)));
   stage='writer';
   const timeoutMs=Math.min(300000,authority.expiresAtMs-input.now()-15000);
   requireValue(timeoutMs>=120000);
   const provider=input.providerForBudget(job.providerBudgetMicroUsd,timeoutMs,raw=>{rawResponse=raw});
   const sourceHash=authority.nativeSourceHash;diagnosticSourceHash=sourceHash;
   const report=await writeAdmittedCustomerEditorialManuscript({productId,source:{sourceHash}},prompt,provider,0);
   stage='pdf';
   const issuedAt=new Date(input.now()).toISOString();
   const pdf=Buffer.from(await input.renderPdf(report,{issuedAt,referenceAt:request.referenceAt,period:request.period,reportLocale}));
   requireValue(pdf.length>=12&&pdf.length<=650000&&pdf.subarray(0,5).toString()==='%PDF-'&&pdf.subarray(-128).includes(Buffer.from('%%EOF')));
   requireValue(input.now()<authority.expiresAtMs);
   stage='archive';
   const encrypted=await encryptSajuNarrativeArtifactBodyV1({identity:{
    subjectId,readingId,artifactId:readingId,originatingGrantId:readingId,target:{kind:'base'},sourcePayloadHash:sourceHash,editionRef:'member-zero-v1:'+productId,
   },plaintext:JSON.stringify({version:'member-zero-report-pdf-v1',reportLocale,sections:report.sections,pdfBase64:pdf.toString('base64')}),keyProvider:input.keyProvider});
   requireValue(await input.persist(job,{sourceHash,encrypted}));
   return 'ready';
  }catch(error){
   const message=error instanceof Error?error.message:'';
   const code=/^[A-Z][A-Z_0-9]{3,80}$/u.test(message)?message:error instanceof Error&&error.name==='TimeoutError'?'TIMEOUT':'UNCLASSIFIED';
   input.observeFailure?.(stage,code);
   // Preserve the exact failed output, never the input or credential. Use the existing
   // private artifact encryption and split the encrypted log into bounded records.
   if(rawResponse!==undefined&&diagnosticSourceHash){
    try{
     const bytes=Buffer.from(rawResponse,'utf8');
     const count=Math.max(1,Math.ceil(bytes.length/90000));
     for(let part=0;part<count;part++){
      const identity={subjectId:job.subjectId,readingId:job.readingId,artifactId:job.attemptId,originatingGrantId:job.readingId,target:{kind:'chapter' as const,chapterId:'failed-output-'+part},sourcePayloadHash:diagnosticSourceHash,editionRef:'member-zero-v1:'+job.productId};
      const encrypted=await encryptSajuNarrativeArtifactBodyV1({identity,plaintext:JSON.stringify({rawBase64:bytes.subarray(part*90000,(part+1)*90000).toString('base64')}),keyProvider:input.keyProvider});
      console.warn(JSON.stringify({event:'editorial-failed-output',stage,code,part,count,identity,encrypted}));
     }
    }catch{console.warn(JSON.stringify({event:'editorial-failed-output-encryption-error',stage,code}));}
   }
   await input.hold(job);return 'held';
  }
 };
}
