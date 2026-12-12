import {createHash,randomUUID,sign,verify,type KeyObject} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import type {Pool,PoolClient} from 'pg';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {CHARACTER_RUNTIME_AUTHORING_V1} from '../../../packages/character-content/src/runtime-authoring-v1.js';
import {expertV11Birth,expertV11Digest,type Birth,type Period,type VerifiedPerson} from './saju-expert-v11-service-adapter.js';
import {assertV3Isolated,EXPERT_V11_V3_PIN} from './saju-expert-v11-v3-adapter.js';
import type {V3Identity} from './saju-expert-v11-v3-postgres.js';
import {ExpertV11FoundationPostgres,expertV11FoundationSchema as schema,type ExpertV11Job} from './saju-expert-v11-foundation-postgres.js';
import {requireExpertV11} from './saju-expert-v11-consumption.js';
import {independentEditorialEditionRef,isIndependentEditorialProductId,type IndependentEditorialProductId} from './saju-independent-editorial-purchase-v1.js';
import {admitIndependentEditorialRequestV1,independentEditorialTemporalPeriodV1,projectCustomerIndependentReadingSourceV1} from './saju-customer-independent-reading-source-v1.js';
import {projectCustomerReadingSourceV1} from './saju-customer-reading-source-v1.js';
import {buildCustomerCharacterFirstPreviewV1} from './saju-customer-character-writing-v1.js';
import {generateCustomerEditorialManuscript,type CustomerEditorialProvider,type CustomerEditorialManuscript} from './saju-customer-editorial-writer-v1.js';
import {encryptSajuNarrativeArtifactBodyV1,decryptSajuNarrativeArtifactBodyV1,type SajuNarrativeArtifactCryptoIdentityV1,type SajuNarrativeArtifactKeyProviderV1,type EncryptedSajuNarrativeArtifactBodyV1} from './saju-narrative-artifact-crypto-v1.js';
import {renderPersonalReadingPdf,readIsolatedPdfFont} from './saju-personal-reading-pdf.js';

export const INDEPENDENT_EDITORIAL_DELIVERY='myeongha-independent-editorial-v1' as const;
const issuanceVersion='myeongha-independent-editorial-issuance-v1' as const;
const manifestVersion='myeongha-independent-editorial-manifest-v1' as const;
const authority='isolated_research_preview' as const;
const hash=/^[a-f0-9]{64}$/u,uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
type Context=NonNullable<Parameters<typeof projectCustomerIndependentReadingSourceV1>[0]['relationshipContext']>;
type Spec={deliveryVersion:typeof INDEPENDENT_EDITORIAL_DELIVERY;readingId:string;grantId:string;specialtyId:IndependentEditorialProductId;target:{kind:'base'};birthRevisionId:string;editorialProductId:IndependentEditorialProductId;referenceDateTime:string;period:Period;consentId?:string;counterpartRevisionId?:string;relationshipContext?:Context};
type Job=Omit<ExpertV11Job,'spec'>&{spec:Spec};
type Selector={readingId:string;grantId:string;productId:IndependentEditorialProductId};
type PaidScope={spec:Spec;subjectId:string;userId:string;jobId:string;purchase:{recordId:string;intentId:string;receiptId:string;editionRef:string};subject:{personRef:string;birth:Birth};counterpart?:{personRef:string;birth:Birth}};
type Issuer={id:string;verificationKey:KeyObject};
type Signer=Issuer&{signingKey:KeyObject};
type Signed<T>={payload:T;signature:string};
type Manifest={version:typeof manifestVersion;authority:typeof authority;issuer:string;jobId:string;productId:IndependentEditorialProductId;scopeHash:string;sourceHash:string;engineCommit:string;compressedHash:string;partHashes:string[];officialIssueAuthorized:false;maySell:false};
type Issuance={version:typeof issuanceVersion;authority:typeof authority;issuer:string;jobId:string;productId:IndependentEditorialProductId;scopeHash:string;sourceHash:string;sourceManifestHash:string;artifactHash:string;officialIssueAuthorized:false;maySell:false};
export type IndependentEditorialArtifact={version:typeof INDEPENDENT_EDITORIAL_DELIVERY;authority:'preview_only';productId:IndependentEditorialProductId;scope:'single'|'pair';period:Period;editorial:CustomerEditorialManuscript;sections:[]};
function digestBytes(b:Buffer){return createHash('sha256').update(b).digest('hex')}
function same(a:unknown,b:unknown){return expertV11Digest(a)===expertV11Digest(b)}
function signed<T>(domain:string,payload:T,issuer:Signer):Signed<T>{return {payload,signature:sign(null,Buffer.from(domain+'\0'+expertV11Digest(payload)),issuer.signingKey).toString('base64url')}}
function verified<T>(domain:string,proof:Signed<T>,issuer:Issuer){
 return typeof proof?.signature==='string'&&/^[A-Za-z0-9_-]{86}$/u.test(proof.signature)&&verify(null,Buffer.from(domain+'\0'+expertV11Digest(proof.payload)),issuer.verificationKey,Buffer.from(proof.signature,'base64url'));
}
function assertIssuer(issuer:Issuer){requireExpertV11(issuer.id.startsWith('isolated-')&&issuer.verificationKey.type==='public'&&issuer.verificationKey.asymmetricKeyType==='ed25519','INDEPENDENT_ISSUER_INVALID')}
function cryptoIdentity(s:PaidScope,sourceHash:string,part?:number):SajuNarrativeArtifactCryptoIdentityV1{
 return {subjectId:s.subjectId,readingId:s.spec.readingId,originatingGrantId:s.spec.grantId,artifactId:part===undefined?s.jobId:s.jobId+':evidence:'+part,target:s.spec.target,editionRef:s.purchase.editionRef,sourcePayloadHash:sourceHash};
}
function birthFromRow(p:any,subjectId:string,kind:'self'|'target',revisionId:string){
 requireExpertV11(p&&p.profile_kind===kind&&p.revision_id===revisionId&&uuid.test(p.id),'INDEPENDENT_BIRTH_SCOPE');
 const person:VerifiedPerson={subjectId,profile:{birthProfileId:p.id,profileKind:kind,label:null,archivedAt:null,currentRevision:{revisionId:p.revision_id,revisionNo:p.revision_no,input:{calendarType:p.calendar_type,birthDate:p.birth_date,birthTime:p.birth_time,timeKnown:p.time_known,isLeapMonth:p.is_leap_month,sex:p.sex}},revisions:[]}};
 return {personRef:kind==='self'?subjectId:p.revision_id,birth:expertV11Birth(person.profile)};
}
function sourceRequest(s:PaidScope):Parameters<typeof projectCustomerIndependentReadingSourceV1>[0]{
 return {productId:s.spec.editorialProductId,subject:s.subject,referenceDateTime:s.spec.referenceDateTime,period:s.spec.period,requestId:s.jobId,...(s.counterpart?{target:s.counterpart,relationshipContext:s.spec.relationshipContext}:{})};
}
function assertScope(s:PaidScope){
 const q=s.spec;
 requireExpertV11(isIndependentEditorialProductId(q.editorialProductId)&&q.editorialProductId===q.specialtyId&&q.deliveryVersion===INDEPENDENT_EDITORIAL_DELIVERY&&same(q.target,{kind:'base'})&&[s.subjectId,s.userId,s.jobId,q.readingId,q.grantId,q.birthRevisionId,s.purchase.recordId,s.purchase.intentId,s.purchase.receiptId].every(v=>uuid.test(v))&&s.purchase.editionRef===independentEditorialEditionRef(q.editorialProductId),'INDEPENDENT_PAID_SCOPE');
 const product=admitIndependentEditorialRequestV1(sourceRequest(s));
 if(product.route==='pair')requireExpertV11(s.counterpart&&q.consentId&&uuid.test(q.consentId)&&q.counterpartRevisionId&&uuid.test(q.counterpartRevisionId)&&q.period.monthCount===12,'INDEPENDENT_PAID_PAIR_SCOPE');
 else requireExpertV11(!s.counterpart&&!q.consentId&&!q.counterpartRevisionId&&same(q.period,independentEditorialTemporalPeriodV1(q.editorialProductId as 'year'|'month',q.referenceDateTime)),'INDEPENDENT_PAID_PERIOD');
 return s;
}
function decodeScope(data:any,id:V3Identity,jobId:string,selector:Selector):PaidScope{
 const spec=data?.spec as Spec,scope=data?.authority,p=scope?.purchase;
 requireExpertV11(spec&&p&&spec.readingId===selector.readingId&&spec.grantId===selector.grantId&&spec.editorialProductId===selector.productId,'INDEPENDENT_PAID_SCOPE');
 return assertScope({spec,subjectId:id.subjectId,userId:id.userId,jobId,purchase:{recordId:p.record_id,intentId:p.purchase_intent_id,receiptId:p.receipt_id,editionRef:p.edition_ref},subject:birthFromRow(scope.person,id.subjectId,'self',spec.birthRevisionId),...(scope.counterpart?{counterpart:birthFromRow(scope.counterpart,id.subjectId,'target',spec.counterpartRevisionId!)}:{})});
}
export class IndependentEditorialRepository{
 readonly foundation:ExpertV11FoundationPostgres;
 constructor(pool:Pool,readonly role:'api'|'worker'){
  this.foundation=new ExpertV11FoundationPostgres(pool,role);
 }
 transaction<T>(fn:(c:PoolClient)=>Promise<T>){assertV3Isolated();return this.foundation.transaction(fn)}
 private async actor(c:PoolClient,id:V3Identity){
  requireExpertV11(this.role==='api'&&uuid.test(id.userId)&&uuid.test(id.subjectId),'EXPERT_V11_AUTH_REQUIRED');
  await c.query("select set_config('myeongha.expert_v11_user',$1,true),set_config('myeongha.expert_v11_subject',$2,true)",[id.userId,id.subjectId]);
 }
 async scope(c:PoolClient,id:V3Identity,jobId:string,selector:Selector){
  requireExpertV11(uuid.test(jobId)&&uuid.test(selector.readingId)&&uuid.test(selector.grantId)&&isIndependentEditorialProductId(selector.productId),'INDEPENDENT_SELECTOR_INVALID');
  const {rows:[r]}=await c.query("select "+schema+".resolve_independent_editorial_scope_v1($1,$2,$3,$4,$5,$6) scope",[jobId,id.userId,id.subjectId,selector.readingId,selector.grantId,selector.productId]);
  return decodeScope(r?.scope,id,jobId,selector);
 }
 async enqueue(id:V3Identity,selector:Selector){
  return this.transaction(async c=>{
   await this.actor(c,id);
   const jobId=randomUUID(),scope=await this.scope(c,id,jobId,selector);
   const dedupe=expertV11Digest({id,spec:scope.spec});
   await c.query("select pg_advisory_xact_lock(hashtext('myeongha-expert-v11-queue-v1'))");
   const {rows:[old]}=await c.query("select id,state,dedupe_hash from "+schema+".job where subject_id=$1 and reading_id=$2 and grant_id=$3",[id.subjectId,selector.readingId,selector.grantId]);
   if(old){requireExpertV11(old.dedupe_hash===dedupe,'EXPERT_V11_REQUEST_ALREADY_BOUND');return {jobId:old.id as string,state:old.state as Job['state']}}
   const {rows:[cap]}=await c.query("select "+schema+".queue_count() n");requireExpertV11(cap.n<32,'EXPERT_V11_QUEUE_FULL');
   await c.query("insert into "+schema+".job(id,user_id,subject_id,reading_id,grant_id,consent_id,spec,dedupe_hash) values($1,$2,$3,$4,$5,$6,$7,$8)",[jobId,id.userId,id.subjectId,selector.readingId,selector.grantId,scope.spec.consentId??null,JSON.stringify(scope.spec),dedupe]);
   return {jobId,state:'queued' as const};
  });
 }
 async owned(c:PoolClient,id:V3Identity,jobId:string){
  await this.actor(c,id);
  const {rows:[job]}=await c.query<Job>("select id,user_id,subject_id,spec,lease,state from "+schema+".job where id=$1 and user_id=$2 and subject_id=$3 and spec->>'deliveryVersion'=$4",[jobId,id.userId,id.subjectId,INDEPENDENT_EDITORIAL_DELIVERY]);
  requireExpertV11(job,'EXPERT_V11_JOB_UNAVAILABLE');
  const scope=await this.scope(c,id,job.id,{readingId:job.spec.readingId,grantId:job.spec.grantId,productId:job.spec.editorialProductId});
  requireExpertV11(same(scope.spec,job.spec),'INDEPENDENT_SCOPE_CHANGED');
  return {job,scope};
 }
 claim(){
  requireExpertV11(this.role==='worker','EXPERT_V11_RUNTIME_ROLE_MISMATCH');
  return this.transaction(async c=>{
   await c.query("select pg_advisory_xact_lock(hashtext('myeongha-expert-v11-queue-v1'))");
   const {rows:[job]}=await c.query<Job>("update "+schema+".job set state='running',lease=$1,lease_until=clock_timestamp()+interval '10 minutes' where id=(select id from "+schema+".job where spec->>'deliveryVersion'=$2 and (state='queued' or (state='running' and lease_until<=clock_timestamp())) and not exists(select 1 from "+schema+".job where state='running' and lease_until>clock_timestamp()) order by created_at,id limit 1 for update skip locked) returning id,user_id,subject_id,spec,lease,state",[randomUUID(),INDEPENDENT_EDITORIAL_DELIVERY]);
   return job;
  });
 }
 async refresh(c:PoolClient,job:Job,expected?:PaidScope){
  const scope=await this.scope(c,{userId:job.user_id,subjectId:job.subject_id},job.id,{readingId:job.spec.readingId,grantId:job.spec.grantId,productId:job.spec.editorialProductId});
  requireExpertV11(same(scope.spec,job.spec)&&(!expected||same(scope,expected)),'INDEPENDENT_SCOPE_CHANGED');
  await this.foundation.fence(c,job);
  await c.query("update "+schema+".job set lease_until=clock_timestamp()+interval '10 minutes' where id=$1",[job.id]);
  return scope;
 }
}
function checkManifest(scope:PaidScope,proof:Signed<Manifest>,issuer:Issuer){
 const p=proof?.payload;
 requireExpertV11(p?.version===manifestVersion&&p.authority===authority&&p.issuer===issuer.id&&p.jobId===scope.jobId&&p.productId===scope.spec.editorialProductId&&p.scopeHash===expertV11Digest(scope)&&p.engineCommit===EXPERT_V11_V3_PIN&&hash.test(p.sourceHash)&&hash.test(p.compressedHash)&&Array.isArray(p.partHashes)&&p.partHashes.length>0&&p.partHashes.length<=1024&&p.partHashes.every(h=>hash.test(h))&&p.officialIssueAuthorized===false&&p.maySell===false&&verified(manifestVersion,proof,issuer),'INDEPENDENT_MANIFEST_INVALID');
}
function checkIssue(scope:PaidScope,proof:Signed<Issuance>,issuer:Issuer,manifest?:Signed<Manifest>){
 const p=proof?.payload;
 requireExpertV11(p?.version===issuanceVersion&&p.authority===authority&&p.issuer===issuer.id&&p.jobId===scope.jobId&&p.productId===scope.spec.editorialProductId&&p.scopeHash===expertV11Digest(scope)&&[p.sourceHash,p.sourceManifestHash,p.artifactHash].every(h=>hash.test(h))&&p.officialIssueAuthorized===false&&p.maySell===false&&verified(issuanceVersion,proof,issuer),'INDEPENDENT_ISSUANCE_INVALID');
 if(manifest){checkManifest(scope,manifest,issuer);requireExpertV11(p.sourceHash===manifest.payload.sourceHash&&p.sourceManifestHash===expertV11Digest(manifest),'INDEPENDENT_ISSUANCE_INVALID')}
 return p;
}
async function readBody(scope:PaidScope,issue:Signed<Issuance>,encrypted:EncryptedSajuNarrativeArtifactBodyV1,issuer:Issuer,keys:SajuNarrativeArtifactKeyProviderV1,manifest?:Signed<Manifest>){
 const p=checkIssue(scope,issue,issuer,manifest);
 const body=JSON.parse(await decryptSajuNarrativeArtifactBodyV1({identity:cryptoIdentity(scope,p.sourceHash),encrypted,keyProvider:keys})) as IndependentEditorialArtifact;
 const catalog=getEditorialProductV2(scope.spec.editorialProductId);
 requireExpertV11(expertV11Digest(body)===p.artifactHash&&body.version===INDEPENDENT_EDITORIAL_DELIVERY&&body.authority==='preview_only'&&body.productId===catalog.id&&body.scope===(catalog.route==='pair'?'pair':'single')&&same(body.period,scope.spec.period)&&body.sections.length===0&&body.editorial.productId===catalog.id&&body.editorial.character===catalog.character&&body.editorial.sourceHash===p.sourceHash&&body.editorial.previewOnly&&body.editorial.maySell===false&&body.editorial.sections.length===catalog.sections.length&&body.editorial.sections.every((s,i)=>s.id===catalog.sections[i]?.id&&s.title===catalog.sections[i]?.title),'INDEPENDENT_ARTIFACT_INVALID');
 return body;
}
async function archiveManifest(c:PoolClient,scope:PaidScope,issuer:Issuer){
 const {rows:[a]}=await c.query("select manifest_hash,proof,part_count from "+schema+".independent_editorial_archive where job_id=$1",[scope.jobId]);
 if(!a)return undefined;
 checkManifest(scope,a.proof,issuer);
 requireExpertV11(a.manifest_hash===expertV11Digest(a.proof)&&a.part_count===a.proof.payload.partHashes.length,'INDEPENDENT_ARCHIVE_INVALID');
 return a.proof as Signed<Manifest>;
}
export class IndependentEditorialWorker{
 constructor(private readonly db:IndependentEditorialRepository,private readonly config:{issuer:Signer;keys:SajuNarrativeArtifactKeyProviderV1;provider:CustomerEditorialProvider}){
  assertIssuer(config.issuer);requireExpertV11(config.issuer.signingKey.type==='private'&&config.issuer.signingKey.asymmetricKeyType==='ed25519','INDEPENDENT_ISSUER_INVALID');
 }
 async runOnce(){
  return this.db.foundation.withWorkerSlot(async()=>{
   const job=await this.db.claim();if(!job)return 'idle' as const;
   const {issuer,keys,provider}=this.config;
   try{
    const state=await this.db.transaction(async c=>{
     const scope=await this.db.refresh(c,job);
     const manifest=await archiveManifest(c,scope,issuer);
     const {rows:[dispatch]}=await c.query("select state from "+schema+".dispatch where job_id=$1",[job.id]);
     const {rows:[artifact]}=await c.query("select issuance,encrypted from "+schema+".artifact where job_id=$1",[job.id]);
     return {scope,manifest,dispatch,artifact};
    });
    const scope=state.scope;
    const tx=<T>(fn:(c:PoolClient)=>Promise<T>)=>this.db.transaction(async c=>{await this.db.refresh(c,job,scope);return fn(c)});
    if(state.dispatch||state.artifact||state.manifest){
     requireExpertV11(state.manifest&&state.artifact&&['observed','settled'].includes(state.dispatch?.state),'INDEPENDENT_DISPATCH_UNKNOWN');
     await readBody(scope,state.artifact.issuance,state.artifact.encrypted,issuer,keys,state.manifest);
     await tx(async c=>{await c.query("update "+schema+".dispatch set state='settled' where job_id=$1 and state in ('observed','settled')",[job.id]);await this.db.foundation.finish(c,job,'ready')});
     return 'ready' as const;
    }
    const {productId,...independent}=sourceRequest(scope);
    const source=projectCustomerReadingSourceV1({productId,independent});
    requireExpertV11(source.sourceAuthority===authority&&source.engineCommit===EXPERT_V11_V3_PIN&&hash.test(source.sourceHash),'INDEPENDENT_SOURCE_INVALID');
    const preview=buildCustomerCharacterFirstPreviewV1(source);
    const raw=Buffer.from(JSON.stringify(source));
    let compressedProbe:Buffer|undefined;
    // Measure the annual source before enforcing unchanged archival admission.
    // This worker is isolated; do not log evidence, birth values or hashes.
    if(productId==='year'&&raw.length<=512*1024*1024){
     const data=source.sourceData as {sources?:readonly {id:string;scenario?:number;value?:unknown}[]};
     const fields:{source:string;scenario:number|null;field:string;bytes:number;duplicateOf:string|null}[]=[];
     const first=new Map<string,string>();
     let repeatedBytes=0;
     for(const row of data.sources??[]){
      if(!row.value||typeof row.value!=='object')continue;
      for(const [field,value] of Object.entries(row.value)){
       const encoded=JSON.stringify(value);
       if(encoded===undefined)continue;
       const bytes=Buffer.byteLength(encoded),key=createHash('sha256').update(encoded).digest('hex');
       const location=row.id+':'+String(row.scenario??0)+':'+field;
       const duplicateOf=first.get(key)??null;
       if(duplicateOf!==null)repeatedBytes+=bytes;else first.set(key,location);
       fields.push({source:row.id,scenario:row.scenario??null,field,bytes,duplicateOf});
      }
     }
     compressedProbe=gzipSync(raw);
     console.log('INDEPENDENT_ANNUAL_ARCHIVE_PROFILE '+JSON.stringify({rawBytes:raw.length,gzipBytes:compressedProbe.length,exactRepeatedFieldBytes:repeatedBytes,fields,rawLimitBytes:128*1024*1024,gzipLimitBytes:64*1024*1024}));
    }else if(productId==='year'){
     console.log('INDEPENDENT_ANNUAL_ARCHIVE_PROFILE '+JSON.stringify({rawBytes:raw.length,gzipBytes:null,reason:'diagnostic_bound_exceeded'}));
    }
    if(raw.length>128*1024*1024){raw.fill(0);compressedProbe?.fill(0);throw Error('INDEPENDENT_ARCHIVE_LIMIT');}
    const compressed=compressedProbe??gzipSync(raw);raw.fill(0);
    if(compressed.length===0||compressed.length>64*1024*1024){compressed.fill(0);throw Error('INDEPENDENT_ARCHIVE_LIMIT');}
    const parts:Buffer[]=[];for(let i=0;i<compressed.length;i+=480000)parts.push(compressed.subarray(i,i+480000));
    const manifest=signed<Manifest>(manifestVersion,{version:manifestVersion,authority,issuer:issuer.id,jobId:job.id,productId,scopeHash:expertV11Digest(scope),sourceHash:source.sourceHash,engineCommit:source.engineCommit,compressedHash:digestBytes(compressed),partHashes:parts.map(digestBytes),officialIssueAuthorized:false as const,maySell:false as const},issuer);
    checkManifest(scope,manifest,issuer);
    await tx(async c=>{
     await c.query("insert into "+schema+".independent_editorial_archive(job_id,manifest_hash,proof,part_count) values($1,$2,$3,$4)",[job.id,expertV11Digest(manifest),JSON.stringify(manifest),parts.length]);
     for(const [i,part] of parts.entries()){
      const encrypted=await encryptSajuNarrativeArtifactBodyV1({identity:cryptoIdentity(scope,source.sourceHash,i),plaintext:part.toString('base64'),keyProvider:keys});
      await c.query("insert into "+schema+".independent_editorial_archive_part(job_id,part_no,encrypted) values($1,$2,$3)",[job.id,i,JSON.stringify(encrypted)]);
     }
     await c.query("insert into "+schema+".dispatch(job_id,attempt_hash,state) values($1,$2,'unknown')",[job.id,expertV11Digest({productId,sourceHash:source.sourceHash,scopeHash:expertV11Digest(scope)})]);
    });
    compressed.fill(0);
    const editorial=await generateCustomerEditorialManuscript(preview,provider);
    const body:IndependentEditorialArtifact={version:INDEPENDENT_EDITORIAL_DELIVERY,authority:'preview_only',productId,scope:source.scope,period:source.period,editorial,sections:[]};
    const issue=signed<Issuance>(issuanceVersion,{version:issuanceVersion,authority,issuer:issuer.id,jobId:job.id,productId,scopeHash:expertV11Digest(scope),sourceHash:source.sourceHash,sourceManifestHash:expertV11Digest(manifest),artifactHash:expertV11Digest(body),officialIssueAuthorized:false as const,maySell:false as const},issuer);
    const encrypted=await encryptSajuNarrativeArtifactBodyV1({identity:cryptoIdentity(scope,source.sourceHash),plaintext:JSON.stringify(body),keyProvider:keys});
    await readBody(scope,issue,encrypted,issuer,keys,manifest);
    await tx(async c=>{
     await c.query("insert into "+schema+".artifact(job_id,encrypted,issuance) values($1,$2,$3)",[job.id,JSON.stringify(encrypted),JSON.stringify(issue)]);
     const d=await c.query("update "+schema+".dispatch set state='observed' where job_id=$1 and state='unknown'",[job.id]);requireExpertV11(d.rowCount===1,'INDEPENDENT_DISPATCH_FENCE');
    });
    await tx(async c=>{
     const d=await c.query("update "+schema+".dispatch set state='settled' where job_id=$1 and state='observed'",[job.id]);requireExpertV11(d.rowCount===1,'INDEPENDENT_DISPATCH_FENCE');
     await this.db.foundation.finish(c,job,'ready');
    });
    return 'ready' as const;
   }catch(e){
    await this.db.transaction(c=>this.db.foundation.finish(c,job,e instanceof Error&&['EXPERT_V11_CURRENT_PURCHASE_REQUIRED','EXPERT_V11_PAIR_CONSENT_REQUIRED','EXPERT_V11_BIRTH_REVISION_UNAVAILABLE','INDEPENDENT_SCOPE_CHANGED'].includes(e.message)?'denied':'held'));
    throw e;
   }
  });
 }
}
export class IndependentEditorialReader{
 constructor(private readonly db:IndependentEditorialRepository,private readonly config:{issuer:Issuer;keys:SajuNarrativeArtifactKeyProviderV1}){assertIssuer(config.issuer)}
 async metadata(actor:V3Identity,id:string){
  return this.db.transaction(async c=>{
   const {job}=await this.db.owned(c,actor,id);
   const {rows:[r]}=await c.query("select issued_at,report_expires_at,report_deleted_at,report_expires_at<=clock_timestamp() expired from "+schema+".v3_retention where job_id=$1",[id]);
   if(!r?.issued_at)return null;
   const notices=await c.query("select days_before,delivered_at from "+schema+".v3_expiry_notice where job_id=$1 and channel='in_app' and delivered_at is not null order by delivered_at desc",[id]);
   return {issuedAt:r.issued_at.toISOString(),expiresAt:r.report_expires_at.toISOString(),expired:!!r.expired||!!r.report_deleted_at,pdfAvailable:job.state==='ready'&&!r.expired&&!r.report_deleted_at,notices:notices.rows.map(n=>({daysBefore:n.days_before,deliveredAt:n.delivered_at.toISOString()}))};
  });
 }
 private async current(c:PoolClient,actor:V3Identity,id:string){
  const {job,scope}=await this.db.owned(c,actor,id);requireExpertV11(job.state==='ready','EXPERT_V11_ARTIFACT_NOT_READY');
  const {rows:[r]}=await c.query("select issued_at,evidence_deleted_at,issuance_proof,report_deleted_at,report_expires_at<=clock_timestamp() expired from "+schema+".v3_retention where job_id=$1",[id]);
  requireExpertV11(r?.issued_at&&r.issuance_proof&&!r.expired&&!r.report_deleted_at,'EXPERT_V11_REPORT_EXPIRED');
  const {rows:[a]}=await c.query("select encrypted,issuance from "+schema+".artifact where job_id=$1",[id]);
  requireExpertV11(a&&same(a.issuance,r.issuance_proof),'INDEPENDENT_ARTIFACT_INVALID');
  const manifest=r.evidence_deleted_at?undefined:await archiveManifest(c,scope,this.config.issuer);
  requireExpertV11(manifest||r.evidence_deleted_at,'INDEPENDENT_ARCHIVE_INVALID');
  const body=await readBody(scope,a.issuance,a.encrypted,this.config.issuer,this.config.keys,manifest);
  return {body,scope,issuedAt:r.issued_at.toISOString()};
 }
 async read(actor:V3Identity,id:string){return this.db.transaction(async c=>(await this.current(c,actor,id)).body)}
 async pdf(actor:V3Identity,id:string){
  return this.db.transaction(async c=>{
   const x=await this.current(c,actor,id);
   const catalog=getEditorialProductV2(x.body.productId),character=CHARACTER_RUNTIME_AUTHORING_V1.find(p=>p.characterId===catalog.character)?.displayName;
   requireExpertV11(character,'INDEPENDENT_PDF_CHARACTER');
   const {year,month}=x.body.period.startMonth,end=new Date(Date.UTC(year,month-1+x.body.period.monthCount-1,1));
   const periodLabel=x.body.productId==='year'?year+'년':x.body.productId==='month'?year+'년 '+month+'월':year+'년 '+month+'월 ~ '+end.getUTCFullYear()+'년 '+(end.getUTCMonth()+1)+'월';
   const bytes=await renderPersonalReadingPdf({title:catalog.title,character,issuedAt:x.issuedAt,referenceAt:x.scope.spec.referenceDateTime,periodLabel,preview:true,sections:x.body.editorial.sections.map(s=>({title:s.title,paragraphs:[s.summary,...s.paragraphs,s.keyPoint,s.reflectionQuestion]}))},await readIsolatedPdfFont());
   const again=await this.current(c,actor,id);requireExpertV11(same(again,x),'INDEPENDENT_SCOPE_CHANGED');return bytes;
  });
 }
}
