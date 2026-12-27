import {ApiCommandError} from '../apps/api/src/api-error.ts';
import {createCloudflareSubjectPoolV1} from './cloudflare-hyperdrive-subject-pool.mjs';
import {approvedCloudflareAuthOriginV1,approvedCloudflareStage5HandoffV1,approvedCloudflarePostgresTargetV1,approvedCloudflareSameOriginPostV1,CLOUDFLARE_APPROVED_RESPONSE_HEADERS_V1 as HEADERS} from './cloudflare-auth-db-api.mjs';
import {parseProductionUserDataRuntimeConfigV1} from '../apps/api/src/production-user-data-runtime-config.ts';
import {parseProductionSajuRuntimeConfigV1} from '../apps/api/src/production-saju-runtime-config.ts';
import {createProductionRequestIdentityVerifierV1} from '../apps/api/src/production-request-identity-verifier.ts';
import {executePostgresSubjectTransactionV1} from '../apps/api/src/postgres-subject-execution.ts';
import {readBoundCurrentBirthProfileV1} from '../apps/api/src/current-subject-saju-calculation-http.ts';
import {createSajuProductionCalculationHttpAdapterV1} from '../apps/api/src/saju-production-calculation-http-adapter.ts';
import {executeCurrentBirthProfileSajuCalculationV1} from '../apps/api/src/saju-production-calculation-execution.ts';
import {CLOUDFLARE_DIRECT_POSTGRES_CANDIDATE_LIMITS_V1} from '../apps/api/src/cloudflare-direct-postgres-candidate.ts';
import {readAuthenticatedJsonRequestBodyV1} from '../apps/api/src/authenticated-json-request-resource.ts';
import {isCloudflareSajuKilledV1} from './cloudflare-saju-kill-switch.mjs';
import {createFreeChatResponder,FREE_CHAT_CHARACTERS} from './free-chat-responder.mjs';
import {snapshot,getContext} from './free-chat-engine-pinned.mjs';

export const FREE_CHAT_ROUTES=Object.freeze(['/api/free-chat/state','/api/free-chat/turn','/api/free-chat/thread/rename','/api/free-chat/thread/delete']);
const policy=Object.freeze({answerCredits:10,newUserFreeCredits:30,packages:[{credits:100,priceKrw:1500},{credits:300,priceKrw:3900},{credits:500,priceKrw:5900}],checkoutEnabled:false});
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu;
const error=(status,code)=>Response.json({ok:false,error:{code}},{status,headers:HEADERS});
const success=data=>Response.json({ok:true,data},{headers:HEADERS});
const keys=(data,expected)=>data&&typeof data==='object'&&!Array.isArray(data)&&Object.keys(data).length===expected.length&&expected.every(k=>Object.hasOwn(data,k));
const safeThread=t=>({...t,label:t.title||'새 대화'});
const statePayload=s=>({balance:s.balance,threads:s.threads.map(safeThread),creditPolicy:policy});
const turnPayload=s=>({answer:s.answer,thread:safeThread(s.thread),balance:s.balance});
const failureCode=e=>['BIRTH_REQUIRED','CALCULATION_MISMATCH','BIRTH_CHANGED','SAJU_UNAVAILABLE'].includes(e?.message)?e.message:'ANSWER_UNAVAILABLE';

export function verifyChatChartV1(local,remote){
 if(typeof local.calculationHash!=='string'||local.calculationHash!==remote.snapshot.calculationHash)throw Error('CALCULATION_MISMATCH');
 // Compare exact authorized production schema/policy and pillar states, not fabricated facts.
 const extract=p=>p.status==='resolved'?{status:p.status,stem:p.value.stem.value,branch:p.value.branch.value}:{status:p.status};
 for(const k of ['year','month','day','hour']){
   const a=extract(local.pillars[k]),b=extract(remote.snapshot.pillars[k]);
   if(JSON.stringify(a)!==JSON.stringify(b))throw Error('CALCULATION_MISMATCH');
 }
 return true;
}

export async function tryHandleFreeChatV1(request,env){
 const u=new URL(request.url);
 if(!FREE_CHAT_ROUTES.includes(u.pathname))return null;
 if(u.search!==''||u.hash!=='')return error(404,'NOT_FOUND');
 const state=u.pathname.endsWith('/state'),turn=u.pathname.endsWith('/turn');
 if(request.method!==(state?'GET':'POST'))return error(405,'METHOD_NOT_ALLOWED');
 const origin=approvedCloudflareAuthOriginV1(request,env);
 if(origin===null||!approvedCloudflareStage5HandoffV1(env,origin,false)||!state&&!approvedCloudflareSameOriginPostV1(request,origin))return error(404,'NOT_FOUND');
 if(!request.headers.has('authorization'))return error(401,'AUTH_REQUIRED');
 let pool,started=false,leaseId,requestBody,sql,profileRevision=null;
 try{
   const config=parseProductionUserDataRuntimeConfigV1(env);
   if(!approvedCloudflarePostgresTargetV1(config,env))return error(503,'SERVICE_UNAVAILABLE');
   const evidence=await createProductionRequestIdentityVerifierV1({config}).verifyRequestIdentity(request);
   if(!evidence)return error(401,'AUTH_REQUIRED');
   if(evidence.kind!=='member')return error(403,'MEMBER_REQUIRED');
   pool=createCloudflareSubjectPoolV1(config,env,CLOUDFLARE_DIRECT_POSTGRES_CANDIDATE_LIMITS_V1);
   sql=(name,args=[],casts=[])=>executePostgresSubjectTransactionV1({pool,verifiedEvidence:evidence,execute:async({client,resolvedSubject})=>{
     if(resolvedSubject.subjectKind!=='member')throw Error('MEMBER_REQUIRED');
     const rs=await client.query("select public."+name+"($1::uuid"+casts.map((c,i)=>",$"+(i+2)+"::"+c).join('')+") as value",[resolvedSubject.subjectId,...args]);
     if(rs.rows.length!==1||!rs.rows[0].value)throw Error('DB_UNAVAILABLE');
     return rs.rows[0].value;
   }});
   if(state){return success(statePayload(await sql('internal_free_chat_state_v1')))}
   // Use existing byte-bounded, authenticated JSON ingress; never trust caller subject/profile.
   try{requestBody=await readAuthenticatedJsonRequestBodyV1(request)}catch{return error(400,'INVALID_REQUEST')}
   if(!turn){
     const rename=u.pathname.endsWith('/rename');
     if(!keys(requestBody,rename?['id','title']:['id'])||!uuid.test(requestBody.id??'')||(rename&&(typeof requestBody.title!=='string'||!requestBody.title.trim()||requestBody.title.length>80)))return error(400,'INVALID_REQUEST');
     const r=await sql('internal_free_chat_edit_v1',[requestBody.id,rename?requestBody.title.trim():null],['uuid','text']);
     return r.outcome==='ok'?success(statePayload(r)):error(404,'NOT_FOUND');
   }
   if(!keys(requestBody,['id','threadId','character','text'])||!uuid.test(requestBody.id??'')||!uuid.test(requestBody.threadId??'')||!FREE_CHAT_CHARACTERS.includes(requestBody.character)||typeof requestBody.text!=='string'||!requestBody.text.trim()||requestBody.text.trim().length>2000)return error(400,'INVALID_REQUEST');
   const {id,threadId,character}=requestBody,text=requestBody.text.trim();
   if(typeof env.OPENROUTER_API_KEY!=='string'||!env.OPENROUTER_API_KEY.trim())return error(503,'SERVICE_UNAVAILABLE');
   const begin=await sql('internal_free_chat_begin_v1',[threadId,id,character,text],['uuid','uuid','text','text']);
   if(begin.outcome==='replay')return success(turnPayload(begin));
   if(begin.outcome!=='started')return error(begin.outcome==='insufficient'?402:409,({insufficient:'CREDIT_INSUFFICIENT',busy:'BUSY',deleted:'DELETED',conflict:'CONFLICT'})[begin.outcome]||'CONFLICT');
   started=true;leaseId=begin.leaseId;
   const reply=await createFreeChatResponder({key:env.OPENROUTER_API_KEY})({character,text,history:begin.history,getSource:async route=>{
      if(isCloudflareSajuKilledV1(env))throw Error('SAJU_UNAVAILABLE');
      let profile;try{profile=await readBoundCurrentBirthProfileV1({pool,verifiedEvidence:evidence})}catch{throw Error('BIRTH_REQUIRED')}
      const p=profile.currentRevision.input;profileRevision=profile.currentRevision.revisionId;
      if(!['male','female'].includes(p.sex))throw Error('BIRTH_REQUIRED');
      const cfg=parseProductionSajuRuntimeConfigV1(env);
      const adapter=createSajuProductionCalculationHttpAdapterV1({baseUrl:cfg.serviceOrigin,bearerToken:cfg.serviceBearer});
      const authority=await executeCurrentBirthProfileSajuCalculationV1({profile,adapter});
      const chart=snapshot({date:p.birthDate,time:p.birthTime||'',sex:p.sex,calendar:p.calendarType,leap:p.isLeapMonth===true});
      verifyChatChartV1(chart,authority);
      return getContext(chart,route);
   }});
   // Do not save a response based on a profile that changed while the model was running.
   if(profileRevision!==null){
     const current=await readBoundCurrentBirthProfileV1({pool,verifiedEvidence:evidence});
     if(current.currentRevision.revisionId!==profileRevision)throw Error('BIRTH_CHANGED');
   }
   const final=await sql('internal_free_chat_finish_v1',[threadId,id,leaseId,reply.answer,reply.engineHash],['uuid','uuid','uuid','text','text']);
   started=false;
   if(final.outcome!=='committed')return error(409,'ANSWER_UNAVAILABLE');
   return success({...turnPayload(final),answer:final.thread.messages.at(-1)?.text||reply.answer});
 }catch(e){
   // A release is idempotent; if a commit was successful but response delivery failed,
   // subsequent replay recovers the committed reply instead of double-charging it.
   if(started&&sql){try{await sql('internal_free_chat_finish_v1',[requestBody.threadId,requestBody.id,leaseId,null,null],['uuid','uuid','uuid','text','text'])}catch{}}
   if(state&&e instanceof ApiCommandError&&e.code==='AUTH_REQUIRED')return error(409,'MEMBER_SETUP_REQUIRED');
   if(turn)console.warn(JSON.stringify({event:'FREE_CHAT_TURN_FAILURE',phase:started?'generation_or_commit':'admission',category:['PROVIDER_CREDENTIAL_FORMAT','PROVIDER_NETWORK_FAILED','PROVIDER_HTTP_FAILED','PROVIDER_COMPLETION_FAILED','PROVIDER_JSON_FAILED','ROUTE_FAILED','BIRTH_REQUIRED','CALCULATION_MISMATCH','BIRTH_CHANGED','SAJU_UNAVAILABLE','ANSWER_FAILED','UNSUPPORTED_TIMING_PRECISION'].includes(e?.message)?e.message:'UNCLASSIFIED',name:e instanceof Error?e.name:'Unknown'}));
   return error(503,failureCode(e));
 }finally{try{await pool?.close()}catch{}}
}