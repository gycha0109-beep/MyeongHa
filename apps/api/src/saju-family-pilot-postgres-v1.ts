import {executePostgresSubjectTransactionV1,type PostgresSubjectPoolV1} from './postgres-subject-execution.js';
import type {VerifiedSubjectIdentityEvidenceV1} from './subject-identity-resolver.js';
import type {SajuFamilyPilotStoreV1} from './saju-family-pilot-v1.js';
type VerifiedMember=Extract<VerifiedSubjectIdentityEvidenceV1,{kind:'member'}>;
type Row={reading_id:string;product_id:'business.base'|'romance.base'|'wealth.base';phase:'queued'|'generating'|'ready'|'held'};
function project(rows:ReadonlyArray<Row>){
 if(rows.length>1)throw Error('FAMILY_PILOT_SCOPE_INTEGRITY');
 const row=rows[0];return row?{readingId:row.reading_id,productId:row.product_id,phase:row.phase}:null;
}
/** Bind this adapter to one server-verified member request, never to a frontend selector. */
export function createPostgresSajuFamilyPilotStoreV1(pool:PostgresSubjectPoolV1,verifiedEvidence:VerifiedMember):SajuFamilyPilotStoreV1{
 return {
  async canRedeem(subjectId){
   return executePostgresSubjectTransactionV1({pool,verifiedEvidence,execute:async({client,resolvedSubject})=>{
    if(resolvedSubject.subjectKind!=='member'||resolvedSubject.subjectId!==subjectId)return false;
    const {rows}=await client.query<{available:boolean}>('select public.qry_saju_family_pilot_available_v1($1::uuid) as available',[subjectId]);
    return rows.length===1&&rows[0]?.available===true;
   }});
  },
  async redeem({subjectId,birthRevisionId,inviteHash}){
   return executePostgresSubjectTransactionV1({pool,verifiedEvidence,execute:async({client,resolvedSubject})=>{
    if(resolvedSubject.subjectKind!=='member'||resolvedSubject.subjectId!==subjectId)return null;
    const {rows}=await client.query<Row>('select reading_id::text,product_id,phase from public.cmd_saju_family_pilot_redeem_v1($1::uuid,$2::uuid,$3::text)',[subjectId,birthRevisionId,inviteHash]);
    return project(rows);
   }});
  },
  async read({subjectId,readingId}){
   return executePostgresSubjectTransactionV1({pool,verifiedEvidence,execute:async({client,resolvedSubject})=>{
    if(resolvedSubject.subjectKind!=='member'||resolvedSubject.subjectId!==subjectId)return null;
    const {rows}=await client.query<Row>('select reading_id::text,product_id,phase from public.qry_saju_family_pilot_read_v1($1::uuid,$2::uuid)',[subjectId,readingId]);
    return project(rows);
   }});
  },
 };
}

import {type PostgresTransactionQueryV1} from './postgres-subject-execution.js';
import {openSajuFamilyPilotArtifactV1,type FamilyPilotLease,type FamilyPilotSealedArtifact} from './saju-family-pilot-issuer-v1.js';
import {type SajuNarrativeArtifactKeyProviderV1} from './saju-narrative-artifact-crypto-v1.js';
import {type FamilyPilotProduct,type SajuFamilyPilotPortsV1} from './saju-family-pilot-v1.js';

export function createPostgresSajuFamilyPilotReaderV1(pool:PostgresSubjectPoolV1,verifiedEvidence:VerifiedMember,keyProvider:SajuNarrativeArtifactKeyProviderV1):SajuFamilyPilotPortsV1['readArtifact']{
 return async binding=>executePostgresSubjectTransactionV1({pool,verifiedEvidence,execute:async({client,resolvedSubject})=>{
  if(resolvedSubject.subjectKind!=='member'||resolvedSubject.subjectId!==binding.subjectId)return null;
  const {rows}=await client.query<{source_hash:string;ciphertext:Buffer}>('select source_hash,ciphertext from public.qry_saju_family_pilot_artifact_v1($1::uuid,$2::uuid,$3::text)',[binding.subjectId,binding.readingId,binding.productId]);
  if(rows.length!==1)return null;
  const row=rows[0]!;
  const bytes=row.ciphertext;
  return openSajuFamilyPilotArtifactV1(binding,{sourceHash:row.source_hash,encrypted:JSON.parse(Buffer.from(bytes).toString('utf8'))},keyProvider);
 }});
}
/** The caller is the private issuer service with a dedicated executor, not the web pool. */
export function createPostgresFamilyPilotIssuerQueueV1(execute:<T>(operation:(client:PostgresTransactionQueryV1)=>Promise<T>)=>Promise<T>){
 return {
  async claimOne():Promise<FamilyPilotLease|null>{
   return execute(async client=>{
    const {rows}=await client.query<{subject_id:string;reading_id:string;birth_revision_id:string;product_id:FamilyPilotProduct;attempt_id:string}>('select * from public.internal_saju_family_pilot_claim_v1()',[]);
    if(rows.length>1)throw Error('FAMILY_PILOT_SCOPE_INTEGRITY');
    const r=rows[0];return r?{subjectId:r.subject_id,readingId:r.reading_id,birthRevisionId:r.birth_revision_id,productId:r.product_id,attemptId:r.attempt_id}:null;
   });
  },
  async finish(lease:FamilyPilotLease,sealed:FamilyPilotSealedArtifact):Promise<boolean>{
   return execute(async client=>{
    const {rows}=await client.query<{committed:boolean}>('select public.internal_saju_family_pilot_finish_v1($1::uuid,$2::uuid,$3::text,$4::bytea) as committed',[lease.readingId,lease.attemptId,sealed.sourceHash,Buffer.from(JSON.stringify(sealed.encrypted),'utf8')]);
    return rows.length===1&&rows[0]?.committed===true;
   });
  },
  async hold(lease:FamilyPilotLease):Promise<void>{
   await execute(async client=>{await client.query('select public.internal_saju_family_pilot_hold_v1($1::uuid,$2::uuid)',[lease.readingId,lease.attemptId]);});
  },
 };
}

/** This value stays within the purpose-scoped issuer, never the route payload or
 * model request. An approved engine adapter has to convert it to its own input. */
export type FamilyPilotLeasedBirthV1=Readonly<{
 calendarType:'solar'|'lunar';birthDate:string;birthTime:string|null;
 timeKnown:boolean;isLeapMonth:boolean|null;sex:'male'|'female'|'unspecified'|null;
}>;
const birthDay=/^\d{4}-\d\d-\d\d$/u;
const birthClock=/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?$/u;
export function createPostgresFamilyPilotIssuerBirthSourceV1(
 execute:<T>(operation:(client:PostgresTransactionQueryV1)=>Promise<T>)=>Promise<T>
){
 return async(lease:FamilyPilotLease):Promise<FamilyPilotLeasedBirthV1|null>=>execute(async client=>{
  const {rows}=await client.query<{
   calendar_type:unknown;birth_date:unknown;birth_time:unknown;time_known:unknown;is_leap_month:unknown;sex:unknown;
  }>('select * from public.internal_saju_family_pilot_birth_for_lease_v1($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::text)',
   [lease.readingId,lease.attemptId,lease.subjectId,lease.birthRevisionId,lease.productId]);
  if(rows.length>1)throw Error('FAMILY_PILOT_SCOPE_INTEGRITY');
  const row=rows[0];if(!row)return null;
  const {calendar_type:c,birth_date:d,birth_time:t,time_known:k,is_leap_month:l,sex:s}=row;
  if((c!=='solar'&&c!=='lunar')||typeof d!=='string'||!birthDay.test(d)||typeof k!=='boolean'||
     (k?(typeof t!=='string'||!birthClock.test(t)):t!==null)||
     (l!==null&&typeof l!=='boolean')||(c==='solar'&&l===true)||
     (s!==null&&s!=='male'&&s!=='female'&&s!=='unspecified'))throw Error('FAMILY_PILOT_BIRTH_SHAPE');
  return Object.freeze({calendarType:c,birthDate:d,birthTime:typeof t==='string'?t:null,timeKnown:k,isLeapMonth:l,sex:s});
 });
}
