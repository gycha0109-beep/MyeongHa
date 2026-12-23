import { randomUUID } from 'node:crypto';
import { ApiCommandError } from './api-error.js';
import { appendBirthProfileRevision, BirthProfileRevisionAppendAuthorityPortErrorV1 } from './birth-profile-revision-append-command.js';
import { readAuthenticatedJsonRequestBodyV1, AuthenticatedJsonRequestBodyTooLargeV1 } from './authenticated-json-request-resource.js';
import { createProductionBirthInputFingerprintPortV1 } from './production-birth-input-fingerprint.js';
import { createProductionRequestIdentityVerifierV1 } from './production-request-identity-verifier.js';
import { parseProductionUserDataRuntimeConfigV1, type ProductionUserDataRuntimeEnvV1 } from './production-user-data-runtime-config.js';
import { readCurrentSubjectProfileInTransactionV1 } from './current-subject-profile-http.js';
import { readCurrentSelfBirthInTransactionV1 } from './current-subject-birth-profile-http.js';
import { executePostgresSubjectTransactionV1, type PostgresSubjectPoolV1 } from './postgres-subject-execution.js';

export async function handleMyAccountRequest({request,env,pool}:{request:Request;env:ProductionUserDataRuntimeEnvV1;pool:PostgresSubjectPoolV1}):Promise<Response>{
 const path=new URL(request.url).pathname;
 const edit=path==='/api/me/birth-profile/edit';
 const dashboard=path==='/api/me/dashboard';
 const meta={apiContractVersion:'v0.9',requestId:randomUUID(),serverTime:new Date().toISOString()};
 const headers={'Cache-Control':'no-store'};
 const fail=(status:number,code:string)=>Response.json({ok:false,error:{code,messageKey:'request.'+code.toLowerCase(),retryable:false},meta},{status,headers});
 const verifier=createProductionRequestIdentityVerifierV1({config:parseProductionUserDataRuntimeConfigV1(env)});
 const evidence=await verifier.verifyRequestIdentity(request);
 if(!evidence)return fail(401,'AUTH_REQUIRED');
 let body:unknown;
 if(edit){
  try{body=await readAuthenticatedJsonRequestBodyV1(request);}
  catch(e){return fail(e instanceof AuthenticatedJsonRequestBodyTooLargeV1?413:400,'INVALID_REQUEST');}
  const b=body as {expectedRevisionId?:unknown;input?:{birthDate?:unknown;birthTime?:unknown}};
  if(!b||typeof b.expectedRevisionId!=='string'||!(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(b.expectedRevisionId))||
     typeof b.input?.birthDate!=='string'||!(/^\d{4}-\d{2}-\d{2}$/.test(b.input.birthDate))||
     (b.input.birthTime!==null&&(typeof b.input.birthTime!=='string'||!(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(b.input.birthTime)))))return fail(400,'INVALID_REQUEST');
 }
 try{
  const data=await executePostgresSubjectTransactionV1({pool,verifiedEvidence:evidence,execute:async({resolvedSubject,client})=>{
   const subject=resolvedSubject.subjectId;
   if(edit){
    const locator=await client.query<{birthProfileId:string}>('select birth_profile_id::text as "birthProfileId" from public.qry_self_birth_profile_current_v1($1::uuid)',[subject]);
    const profile=locator.rows[0]?.birthProfileId;
    if(!profile)throw new ApiCommandError('NOT_FOUND','No self birth profile.');
    return appendBirthProfileRevision({resolvedSubjectId:subject,birthProfileId:profile,request:body,idPort:{nextBirthRevisionId:randomUUID},
     fingerprintPort:createProductionBirthInputFingerprintPortV1(env.MYEONGHA_BIRTH_INPUT_HMAC_K1_SECRET??''),
     authorityPort:{async appendBirthProfileRevision(x){
      try{
       const r=await client.query<{birthProfileId:string;revisionId:string;revisionNo:number;replayed:boolean}>('select birth_profile_id::text as "birthProfileId",revision_id::text as "revisionId",revision_no as "revisionNo",replayed from public.cmd_edit_self_birth_runtime_v1($1::uuid,$2::uuid,$3::uuid,$4::text,$5::date,$6::time,$7::boolean,$8::boolean,$9::text,$10::text)',[subject,x.expectedCurrentRevisionId,x.revisionId,x.calendarType,x.birthDate,x.birthTime,x.timeKnown,x.isLeapMonth,x.sex,x.inputHash]);return r.rows;
      }catch(error){const e=error as {constraint?:string;code?:string};
       if(e.constraint==='cmd_birth_revision_revision_conflict')throw new BirthProfileRevisionAppendAuthorityPortErrorV1('REVISION_CONFLICT','Birth revision changed.');
       if(e.constraint==='cmd_birth_revision_profile_not_found')throw new BirthProfileRevisionAppendAuthorityPortErrorV1('PROFILE_NOT_FOUND','Birth profile unavailable.');
       if(['22007','22008','23514'].includes(e.code??''))throw new BirthProfileRevisionAppendAuthorityPortErrorV1('INVALID_INPUT','Invalid birth input.');
       throw error;
      }
     }}
    });
   }
   // One authenticated transaction, one principal preflight; reuse existing
   // profile/birth authorities instead of creating parallel identity paths.
   const profile=dashboard?await readCurrentSubjectProfileInTransactionV1(client,subject):null;
   const birthProfile=dashboard&&profile?.subjectStatus==='active'?await readCurrentSelfBirthInTransactionV1(client,subject):null;
   const result=await client.query<{history:unknown}>('select public.qry_my_commerce_history_v1($1::uuid) as history',[subject]);
   if(result.rows.length!==1||!result.rows[0]?.history)throw new Error('Commerce history not available.');
   return dashboard?{account:profile,birth:{birthProfile},history:result.rows[0].history}:result.rows[0].history;
  }});
  return Response.json({ok:true,data,meta},{headers});
 }catch(e){if(e instanceof ApiCommandError)return fail(e.code==='REVISION_CONFLICT'?409:e.code==='AUTH_REQUIRED'?401:e.code==='NOT_FOUND'?404:400,e.code);throw e;}
}
