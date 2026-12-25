import {DIRECT_TRIAL_PRODUCT_IDS} from '../../../packages/domain/src/saju-direct-trial-products.js';
import {executePostgresSubjectTransactionV1,type PostgresSubjectPoolV1} from './postgres-subject-execution.js';
import type {NarrativeCheckoutPortV1} from './saju-narrative-service-http-v1.js';

const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const products=new Set(['wealth.base','business.base','romance.base']);
const phases=new Set(['queued','generating','ready','held']);
const reply=(status:number,body:object)=>Response.json(body,{status,headers:{
 'Cache-Control':'private, no-store, max-age=0','Vary':'Authorization','X-Content-Type-Options':'nosniff',
}});

export function createSajuMemberZeroCheckoutV1(input:{
 pool:PostgresSubjectPoolV1;
 // A separately deployed, authenticated issuer control confirms readiness.
 // There is intentionally no default, test key, or environment-only bypass.
 issuerReady:(productId:string)=>Promise<boolean>;
 wakeIssuer:()=>Promise<boolean>;
 directTrial?: boolean;
}):NarrativeCheckoutPortV1{
 return {async purchase(identity,selection){
  if(!identity||typeof identity!=='object'||!('kind' in identity)||identity.kind!=='member'||
    !('verifiedAuthUserId' in identity)||typeof identity.verifiedAuthUserId!=='string'||
    !UUID.test(identity.verifiedAuthUserId))return reply(401,{error:'AUTHENTICATION_REQUIRED'});
  if(selection.chargeMode!=='zero-krw'||!(input.directTrial?DIRECT_TRIAL_PRODUCT_IDS:products).has(selection.productId)||selection.readingId!==undefined||selection.consentId!==undefined)
   return reply(404,{error:'SAJU_OFFER_UNAVAILABLE'});
  try{
   if(!await input.issuerReady(selection.productId))return reply(503,{error:'SAJU_ISSUER_UNAVAILABLE'});
   const accepted=await executePostgresSubjectTransactionV1({pool:input.pool,
    verifiedEvidence:{kind:'member',verifiedAuthUserId:identity.verifiedAuthUserId},execute:async({client,resolvedSubject})=>{
     if(resolvedSubject.subjectKind!=='member')return {kind:'unavailable' as const};
     const id=resolvedSubject.subjectId;
     const {rows:profiles}=await client.query<{revision:string|null}>(
      'select current_revision_id::text as revision from public.qry_self_birth_profile_current_v1($1::uuid)',[id]);
     if(profiles.length>1)throw Error('SAJU_PROFILE_INTEGRITY');
     const birth=profiles[0]?.revision;
     if(!birth||!UUID.test(birth))return {kind:'birth_required' as const};
     if(selection.reportLocale!==undefined)await client.query("select pg_catalog.set_config('myeongha.report_locale',$1,true)",[selection.reportLocale]);
     const {rows}=await client.query<{reading_id:string;product_id:string;phase:string;amount_krw:number}>(
      input.directTrial?'select * from public.cmd_saju_direct_trial_checkout_v1($1::uuid,$2::uuid,$3::text)':
      'select * from public.cmd_saju_member_zero_checkout_v1($1::uuid,$2::uuid,$3::text)',[id,birth,selection.productId]);
     if(rows.length===0)return {kind:'unavailable' as const};
     const row=rows[0];
     if(rows.length!==1||!row||!UUID.test(row.reading_id)||row.product_id!==selection.productId||
      row.amount_krw!==0||!phases.has(row.phase))throw Error('SAJU_ZERO_CHECKOUT_INTEGRITY');
     return {kind:'accepted' as const,row};
   }});
   if(accepted.kind==='birth_required')return reply(409,{error:'BIRTH_PROFILE_REQUIRED'});
   if(accepted.kind!=='accepted')return reply(404,{error:'SAJU_OFFER_UNAVAILABLE'});
   const {row}=accepted;
   // The exact DB order is committed before any dispatch. Never pass member
   // details to the wake control. Never call PortOne or mark a paid receipt.
   if(row.phase==='queued'){try{await input.wakeIssuer();}catch{/* durable queued order */}}
   return reply(200,{ok:true,data:{readingId:row.reading_id,productId:row.product_id,phase:row.phase,amountKrw:0}});
  }catch{return reply(503,{error:'SAJU_ZERO_CHECKOUT_UNAVAILABLE'});}
 }};
}
