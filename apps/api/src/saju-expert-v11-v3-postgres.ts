import {v3CapacityTrialJobSlots} from './saju-expert-v11-capacity-policy.js';
import { randomUUID } from 'node:crypto';
import { getEditorialProductV2 } from '../../../packages/domain/src/saju-editorial-products-v2.js';
import type { Pool,PoolClient } from 'pg';
import { expertV11Digest,type VerifiedPerson,type ExpertV11Binding } from './saju-expert-v11-service-adapter.js';
import { requireExpertV11 } from './saju-expert-v11-consumption.js';
import { ExpertV11FoundationPostgres,expertV11FoundationSchema as schema,type ExpertV11Spec,type ExpertV11Job } from './saju-expert-v11-foundation-postgres.js';
import { assertV3Isolated,expertV11V3RequestFor,v3EngineProductFor,v3PeriodPolicy,EXPERT_V11_V3_VERSION,type V3Scope } from './saju-expert-v11-v3-adapter.js';
import type { ExpertV11Purchase } from './saju-expert-v11-issuance.js';

export type V3Spec=ExpertV11Spec & {deliveryVersion:typeof EXPERT_V11_V3_VERSION};
export type V3Job=Omit<ExpertV11Job,'spec'> & {spec:V3Spec};
export type V3Identity={userId:string;subjectId:string};
export type V3WorkPhase='all'|'calculate'|'generate'|'store'|'finish';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const version=EXPERT_V11_V3_VERSION;
const leaseMs=180000;
export function admitV3Spec(spec:V3Spec){
 requireExpertV11(spec&&typeof spec==='object'&&spec.deliveryVersion===version
 && Object.keys(spec).every(k=>['deliveryVersion','readingId','grantId','specialtyId','target','birthRevisionId','referenceDateTime','period','counterpartRevisionId','relationshipContext','consentId','editorialProductId'].includes(k))
 &&spec.target&&Object.keys(spec.target).every(k=>k==='kind'||spec.target.kind==='chapter'&&k==='chapterId')
 &&[spec.readingId,spec.grantId,spec.birthRevisionId].every(x=>typeof x==='string'&&uuid.test(x))
 &&spec.period&&Object.keys(spec.period).sort().join('|')==='monthCount|startMonth'
 &&spec.period.startMonth&&Object.keys(spec.period.startMonth).sort().join('|')==='month|year'
 &&Number.isInteger(spec.period.startMonth.year)&&spec.period.startMonth.year>=1801&&spec.period.startMonth.year<=2299
 &&Number.isInteger(spec.period.startMonth.month)&&spec.period.startMonth.month>=1&&spec.period.startMonth.month<=12
 &&typeof spec.referenceDateTime==='string'&&Number.isFinite(Date.parse(spec.referenceDateTime))&&new Date(spec.referenceDateTime).toISOString()===spec.referenceDateTime,
 'EXPERT_V11_V3_SPEC_INVALID');
 requireExpertV11(spec.target.kind==='base'||spec.target.kind==='chapter','EXPERT_V11_PRODUCT_INVALID');
 const product=v3EngineProductFor(spec);
 if(spec.editorialProductId!==undefined){
  const exactId=spec.target.kind==='base'?spec.specialtyId+'.base':spec.target.chapterId;
  requireExpertV11(typeof spec.editorialProductId==='string'&&spec.editorialProductId===exactId&&spec.period.monthCount===12&&!spec.counterpartRevisionId&&!spec.consentId,'EXPERT_V11_EDITORIAL_SCOPE_HELD');
  const editorial=getEditorialProductV2(spec.editorialProductId);
  requireExpertV11((editorial.route==='specialist'||editorial.route==='seasonal')&&editorial.domain===product.domain,'EXPERT_V11_EDITORIAL_SCOPE_HELD');
 }
 requireExpertV11(v3PeriodPolicy(product,spec.relationshipContext,spec.period.monthCount,spec.editorialProductId).isolatedCandidate,'EXPERT_V11_V3_PERIOD_NOT_VERIFIED');
 requireExpertV11(spec.counterpartRevisionId===undefined?spec.relationshipContext===undefined&&spec.consentId===undefined:
 uuid.test(spec.counterpartRevisionId)&&spec.counterpartRevisionId!==spec.birthRevisionId&&typeof spec.consentId==='string'&&uuid.test(spec.consentId)&&typeof spec.relationshipContext==='string',
 'EXPERT_V11_PAIR_CONSENT_REQUIRED');
 return product;
}
function person(p:any,subjectId:string):VerifiedPerson{
 return {subjectId,profile:{birthProfileId:p.id,profileKind:p.profile_kind,label:null,archivedAt:null,currentRevision:{revisionId:p.revision_id,revisionNo:p.revision_no,input:{
 calendarType:p.calendar_type,birthDate:p.birth_date,birthTime:p.birth_time,timeKnown:p.time_known,isLeapMonth:p.is_leap_month,sex:p.sex}},revisions:[]}};
}
export class ExpertV11V3Postgres {
 readonly foundation:ExpertV11FoundationPostgres;
 constructor(pool:Pool,private readonly role:'api'|'worker'){
  this.foundation=new ExpertV11FoundationPostgres(pool,role);
 }
 transaction<T>(fn:(c:PoolClient)=>Promise<T>){assertV3Isolated();return this.foundation.transaction(fn)}
 private async actor(c:PoolClient,id:V3Identity){
  requireExpertV11(this.role==='api'&&uuid.test(id.userId)&&uuid.test(id.subjectId),'EXPERT_V11_AUTH_REQUIRED');
  await c.query("select set_config('myeongha.expert_v11_user',$1,true),set_config('myeongha.expert_v11_subject',$2,true)",[id.userId,id.subjectId]);
 }
 async scope(c:PoolClient,job:Pick<V3Job,'id'|'user_id'|'subject_id'|'spec'>):Promise<V3Scope>{
  const product=admitV3Spec(job.spec);
  const {rows:[row]}=await c.query("select "+schema+".resolve_scope($1,$2,$3,$4::jsonb) scope",[job.id,job.user_id,job.subject_id,JSON.stringify(job.spec)]);
  const data=row.scope;
  if(job.spec.editorialProductId==='health.seasonal')requireExpertV11(data.purchase.edition_ref==='saju-specialty-health-base-v1:chapter:health.seasonal','EXPERT_V11_EDITORIAL_SCOPE_HELD');
  const {deliveryVersion,consentId,...plain}=job.spec;
  const binding:ExpertV11Binding & {editorialProductId?:string}={...plain,subjectId:job.subject_id,attemptId:job.id};
  const purchase:ExpertV11Purchase={userId:job.user_id,recordId:data.purchase.record_id,intentId:data.purchase.purchase_intent_id,receiptId:data.purchase.receipt_id,editionRef:data.purchase.edition_ref,counterpartConsentId:consentId??null};
  const request=expertV11V3RequestFor(binding,purchase,person(data.person,job.subject_id),data.counterpart?person(data.counterpart,job.subject_id):undefined);
  return {binding,purchase,product,request};
 }
 async enqueue(identity:V3Identity,spec:V3Spec){
  admitV3Spec(spec);
  return this.transaction(async c=>{
   await this.actor(c,identity);
   const job={id:randomUUID(),user_id:identity.userId,subject_id:identity.subjectId,spec};
   await this.scope(c,job);
   await c.query("select pg_advisory_xact_lock(hashtext('myeongha-expert-v11-queue-v1'))");
   const dedupe=expertV11Digest({identity,spec});
   const {rows:[old]}=await c.query("select id,state,dedupe_hash from "+schema+".job where subject_id=$1 and reading_id=$2 and grant_id=$3",[identity.subjectId,spec.readingId,spec.grantId]);
   if(old){requireExpertV11(old.dedupe_hash===dedupe,'EXPERT_V11_REQUEST_ALREADY_BOUND');return {jobId:old.id as string,state:old.state as V3Job['state']}}
   const {rows:[cap]}=await c.query("select "+schema+".queue_count() n");
   requireExpertV11(cap.n<32,'EXPERT_V11_QUEUE_FULL');
   await c.query("insert into "+schema+".job(id,user_id,subject_id,reading_id,grant_id,consent_id,spec,dedupe_hash) values($1,$2,$3,$4,$5,$6,$7,$8)",[job.id,identity.userId,identity.subjectId,spec.readingId,spec.grantId,spec.consentId??null,JSON.stringify(spec),dedupe]);
   return {jobId:job.id,state:'queued' as const};
  });
 }
 async owned(c:PoolClient,identity:V3Identity,id:string){
  await this.actor(c,identity);requireExpertV11(uuid.test(id),'EXPERT_V11_JOB_UNAVAILABLE');
  const {rows:[job]}=await c.query<V3Job>("select id,user_id,subject_id,spec,lease,state from "+schema+".job where id=$1 and user_id=$2 and subject_id=$3 and spec->>'deliveryVersion'=$4",[id,identity.userId,identity.subjectId,version]);
  requireExpertV11(job,'EXPERT_V11_JOB_UNAVAILABLE');
  return {job,scope:await this.scope(c,job)};
 }
 claim(bounded=false,phase:V3WorkPhase='all'){
  if(phase==='generate'||phase==='store')requireExpertV11(process.env.MYEONGHA_V3_PRESTORE_HANDOFF_TRIAL==='explicit-local-only','EXPERT_V11_PRESTORE_TRIAL_ONLY');
  if(phase!=='all')requireExpertV11(process.env.MYEONGHA_V3_DURABLE_HANDOFF_TRIAL==='explicit-local-only'&&process.env.MYEONGHA_V3_CAPACITY_TRIAL==='explicit-local-only','EXPERT_V11_HANDOFF_TRIAL_ONLY');
  requireExpertV11(this.role==='worker','EXPERT_V11_RUNTIME_ROLE_MISMATCH');
  if(bounded)requireExpertV11(process.env.MYEONGHA_V3_PARALLEL_TRIAL==='explicit-local-only'&&process.env.MYEONGHA_V3_BOUNDED_RESOURCE_TRIAL==='explicit-local-only','EXPERT_V11_PARALLEL_TRIAL_ONLY');
  return this.transaction(async c=>{
   await c.query("select pg_advisory_xact_lock(hashtext('myeongha-expert-v11-queue-v1'))");
   // Keep the historical exclusive path unchanged. Trial claims only new, paid
   // single-person editorial jobs; recovery and independent/pair/long jobs remain serial.
   const eligibility=(alias:string)=>alias+".spec->>'deliveryVersion'=$3 and "+alias+".spec ? 'editorialProductId' and "+alias+".spec#>>'{period,monthCount}'='12' and not ("+alias+".spec ?| array['counterpartRevisionId','consentId','relationshipContext'])";
   const maxRunning=v3CapacityTrialJobSlots();
   // Calculation-only work cannot consume a reserved or completed purchase. A
   // finishing worker can only claim a durably published, verified archive.
   const phaseFilter=phase==='calculate'||phase==='generate'?" and not exists(select 1 from "+schema+".v3_attempt p where p.job_id=j.id) and not exists(select 1 from "+schema+".v3_archive p where p.job_id=j.id) and not exists(select 1 from "+schema+".dispatch p where p.job_id=j.id) and not exists(select 1 from "+schema+".artifact p where p.job_id=j.id)":phase==='store'?" and exists(select 1 from "+schema+".v3_archive p where p.job_id=j.id and p.state='pending') and not exists(select 1 from "+schema+".dispatch p where p.job_id=j.id) and not exists(select 1 from "+schema+".artifact p where p.job_id=j.id)":phase==='finish'?" and exists(select 1 from "+schema+".v3_archive p where p.job_id=j.id and p.state='ready')":process.env.MYEONGHA_V3_PRESTORE_HANDOFF_TRIAL==='explicit-local-only'?" and not exists(select 1 from "+schema+".v3_archive p where p.job_id=j.id and p.state='pending')":"";
   const selector=bounded
    ? "j.state='queued' and "+eligibility('j')+" and (select count(*) from "+schema+".job a where a.state='running' and a.lease_until>clock_timestamp())<"+maxRunning+" and not exists(select 1 from "+schema+".job a where a.state='running' and a.lease_until>clock_timestamp() and (a.subject_id=j.subject_id or not coalesce(("+eligibility('a')+"),false)))"
    : "j.spec->>'deliveryVersion'=$3 and (j.state='queued' or (j.state='running' and j.lease_until<=clock_timestamp())) and not exists(select 1 from "+schema+".job a where a.state='running' and a.lease_until>clock_timestamp())";
   const {rows:[job]}=await c.query<V3Job>("update "+schema+".job set state='running',lease=$1,lease_until=clock_timestamp()+($2::integer*interval '1 millisecond') where id=(select j.id from "+schema+".job j where "+selector+phaseFilter+" order by j.created_at,j.id limit 1 for update skip locked) returning id,user_id,subject_id,spec,lease,state",[randomUUID(),leaseMs,version]);
   return job;
  });
 }
 /** Archive publication is the durable handoff. No new payload is stored.
  * The next worker must acquire a fresh lease and reopen the signed archive. */
 async releaseCalculated(c:PoolClient,job:V3Job,scope:V3Scope,manifestHash:string){
  requireExpertV11(process.env.MYEONGHA_V3_DURABLE_HANDOFF_TRIAL==='explicit-local-only'&&process.env.MYEONGHA_V3_CAPACITY_TRIAL==='explicit-local-only','EXPERT_V11_HANDOFF_TRIAL_ONLY');
  await this.refresh(c,job,scope);
  const r=await c.query("update "+schema+".job j set state='queued',lease=null,lease_until=null where j.id=$1 and exists(select 1 from "+schema+".v3_attempt a where a.job_id=j.id and a.request_hash=$2) and exists(select 1 from "+schema+".v3_archive a where a.job_id=j.id and a.state='ready' and a.manifest_hash=$3) and not exists(select 1 from "+schema+".dispatch d where d.job_id=j.id) and not exists(select 1 from "+schema+".artifact a where a.job_id=j.id)",[job.id,expertV11Digest(scope.request),manifestHash]);
  requireExpertV11(r.rowCount===1,'EXPERT_V11_HANDOFF_FENCE');
 }
 /** The already verified signed pending manifest and released spool identify
  * a separate storage job. Publication and release occur in the same transaction. */
 async releaseGenerated(c:PoolClient,job:V3Job,scope:V3Scope,manifestHash:string){
  requireExpertV11(process.env.MYEONGHA_V3_PRESTORE_HANDOFF_TRIAL==='explicit-local-only'&&process.env.MYEONGHA_V3_DURABLE_HANDOFF_TRIAL==='explicit-local-only'&&process.env.MYEONGHA_V3_CAPACITY_TRIAL==='explicit-local-only','EXPERT_V11_PRESTORE_TRIAL_ONLY');
  await this.refresh(c,job,scope);
  const r=await c.query("update "+schema+".job j set state='queued',lease=null,lease_until=null where j.id=$1 and exists(select 1 from "+schema+".v3_attempt a where a.job_id=j.id and a.request_hash=$2) and exists(select 1 from "+schema+".v3_archive a where a.job_id=j.id and a.state='pending' and a.manifest_hash=$3) and not exists(select 1 from "+schema+".dispatch d where d.job_id=j.id) and not exists(select 1 from "+schema+".artifact a where a.job_id=j.id)",[job.id,expertV11Digest(scope.request),manifestHash]);
  requireExpertV11(r.rowCount===1,'EXPERT_V11_HANDOFF_FENCE');
 }
 async deferUnstarted(c:PoolClient,job:V3Job){
  await this.foundation.fence(c,job);
  const r=await c.query("update "+schema+".job j set state='queued',lease=null,lease_until=null where j.id=$1 and not exists(select 1 from "+schema+".v3_attempt a where a.job_id=j.id) and not exists(select 1 from "+schema+".v3_archive a where a.job_id=j.id) and not exists(select 1 from "+schema+".dispatch a where a.job_id=j.id) and not exists(select 1 from "+schema+".artifact a where a.job_id=j.id)",[job.id]);
  return r.rowCount===1;
 }
 async refresh(c:PoolClient,job:V3Job,expected?:V3Scope){
  const scope=await this.scope(c,job);
  if(expected)requireExpertV11(expertV11Digest(scope)===expertV11Digest(expected),'EXPERT_V11_V3_SCOPE_CHANGED');
  await this.foundation.fence(c,job);
  await c.query("update "+schema+".job set lease_until=clock_timestamp()+($2::integer*interval '1 millisecond') where id=$1",[job.id,leaseMs]);
  return scope;
 }
 async reserve(c:PoolClient,job:V3Job,scope:V3Scope){
  await this.refresh(c,job,scope);
  const r=await c.query("insert into "+schema+".v3_attempt(job_id,request_id,request_hash) values($1,$2,$3) on conflict do nothing",[job.id,scope.request.requestId,expertV11Digest(scope.request)]);
  requireExpertV11(r.rowCount===1,'EXPERT_V11_V3_ATTEMPT_ALREADY_RESERVED');
 }
}
