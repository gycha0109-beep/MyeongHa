import {createDirectTrialPortOneHandler} from '../apps/api/src/saju-direct-trial-portone-v1.ts';
import {createMemberZeroPrivateUnwrapProviderV1} from '../apps/api/src/saju-member-zero-envelope-key-v1.ts';
import {createMemberZeroExistingSajuTransportV1} from './cloudflare-saju-member-zero-existing-transport.mjs';
import {createSajuMemberZeroReaderV1} from '../apps/api/src/saju-member-zero-reader-v1.ts';
import {createSajuNarrativeEnvironmentKeyProviderV1} from '../apps/api/src/saju-narrative-keyring-v1.ts';
import {createCloudflareSubjectPoolV1} from './cloudflare-hyperdrive-subject-pool.mjs';
import {isCloudflareSajuKilledV1} from './cloudflare-saju-kill-switch.mjs';
import {approvedCloudflareAuthOriginV1,approvedCloudflareStage5HandoffV1,approvedCloudflarePostgresTargetV1,approvedCloudflareSameOriginPostV1} from './cloudflare-auth-db-api.mjs';
import {CLOUDFLARE_DIRECT_POSTGRES_CANDIDATE_LIMITS_V1} from '../apps/api/src/cloudflare-direct-postgres-candidate.ts';
import {parseProductionUserDataRuntimeConfigV1} from '../apps/api/src/production-user-data-runtime-config.ts';
import {createProductionRequestIdentityVerifierV1} from '../apps/api/src/production-request-identity-verifier.ts';
import {createSajuMemberZeroCheckoutV1} from '../apps/api/src/saju-member-zero-checkout-v1.ts';
import {handleSajuNarrativeServiceHttpV1} from '../apps/api/src/saju-narrative-service-http-v1.ts';

const contract='myeongha-member-zero-issuer-v1';
const off=()=>new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});
const unavailable=()=>Response.json({error:'SAJU_CHECKOUT_UNAVAILABLE'},{status:503,headers:{'Cache-Control':'private, no-store'}});
const products=new Set(["wealth.base","business.base","career.base","academic.base","romance.base","marriage.base","interpersonal.base","family.base","health.base","wealth.acquire","wealth.accumulate","wealth.manage","wealth.invest","business.aptitude","business.start","business.manage","business.partner","business.expand","career.aptitude","career.employment","career.change","career.promotion","career.honor","academic.learning","academic.exam","academic.admission","academic.major","romance.new","romance.develop","marriage.spouse","marriage.timing","marriage.conjugal","interpersonal.benefactor","interpersonal.support","interpersonal.cooperate","interpersonal.compete","family.parents","family.siblings","family.children","family.relations","health.seasonal"]);

export function memberZeroRouteV1(url){
 if(url.pathname==='/api/me'){
  if(url.search==='?__myeongha_narrative_route=catalog')return 'catalog';
  if(url.search==='?__myeongha_narrative_route=checkout')return 'checkout';
  return null;
 }
 if(url.search!=='')return null;
 return url.pathname==='/api/saju/narrative/catalog'?'catalog':url.pathname==='/api/saju/narrative/checkout'?'checkout':null;
}
export function createMemberZeroIssuerControlV1(service,now=Date.now,{directTrial=false}={}){
 const call=(path,method)=>service.fetch(new Request('https://member-zero-issuer.internal'+path,{method,signal:AbortSignal.timeout(directTrial?20000:path==='/wake'?6000:2500)}));
 async function list(){
  const r=await call('/offers','GET'),t=Date.parse(r.headers.get('X-Myeongha-Ready-Until')??'');
  if(r.status!==200||r.headers.get('X-Myeongha-Issuer-Contract')!==contract||!(t>now()&&t<=now()+300000))return [];
  const reader=r.body?.getReader();if(!reader)return [];
  let payload='',size=0;
  try{
   for(;;){
    const {value,done}=await reader.read();if(done)break;
    size+=value.byteLength;if(size>4096){await reader.cancel();return [];}
    // The exact protocol accepts ASCII product identifiers and JSON only.
    if(value.some(byte=>byte>127))return [];
    payload+=new TextDecoder('ascii').decode(value);
   }
  }finally{reader.releaseLock();}
  const ids=JSON.parse(payload);
  return Array.isArray(ids)&&ids.length>0&&ids.length<=products.size&&ids.every(id=>products.has(id))?[...new Set(ids)].filter(id=>directTrial||['wealth.base','business.base','romance.base'].includes(id)):[];
 }
 return {list,ready:async(productId)=> (await list()).includes(productId),wake:async()=>{
  const r=await call('/wake','POST');return r.status===202&&r.headers.get('X-Myeongha-Issuer-Contract')===contract;
 }};
}

export async function tryHandleCloudflareSajuMemberZeroV1(request,bindings,{directTrial=false}={}){
 const url=new URL(request.url),order=url.search===''&&/^\/api\/saju\/narrative\/member-order\/([a-f0-9-]{36})(\/pdf)?$/u.exec(url.pathname);
 const library=url.search===''&&url.pathname==='/api/saju/narrative/member-orders';
 const paymentRoute=directTrial&&url.search===''&&['/api/saju/narrative/payment-confirm','/api/saju/narrative/payment-retry'].includes(url.pathname)?url.pathname.split('/').at(-1):null;
 const route=order||library?'read':paymentRoute??memberZeroRouteV1(url);
 // Default and kill-switch leave the existing site's routing as it was.
 if(route===null||(!directTrial&&bindings?.MYEONGHA_CLOUDFLARE_MEMBER_ZERO_MODE!==contract)||isCloudflareSajuKilledV1(bindings))return null;
 const origin=approvedCloudflareAuthOriginV1(request,bindings);
 if(!origin||!approvedCloudflareStage5HandoffV1(bindings,origin,false))return off();
 if((route==='checkout'||paymentRoute)&&request.method==='POST'&&!approvedCloudflareSameOriginPostV1(request,origin))return off();
 let service=bindings?.MYEONGHA_MEMBER_ZERO_ISSUER_CONTROL;
 if(route!=='read'&&directTrial){
  try{service=createMemberZeroExistingSajuTransportV1({...bindings,MYEONGHA_MEMBER_ZERO_CONTROL_TRANSPORT:'existing-saju-https-v1'},fetch,{directTrial:true});}catch{return unavailable();}
 }else if(route!=='read'&&bindings?.MYEONGHA_MEMBER_ZERO_CONTROL_TRANSPORT!==undefined){
  try{
   if(service!==undefined)return unavailable();
   service=createMemberZeroExistingSajuTransportV1(bindings);
  }catch{return unavailable();}
 }
 if(route!=='read'&&typeof service?.fetch!=='function')return unavailable();
 let pool;
 try{
  const config=parseProductionUserDataRuntimeConfigV1(bindings);
  if(!approvedCloudflarePostgresTargetV1(config,bindings))return unavailable();
  const identityVerifier=createProductionRequestIdentityVerifierV1({config});
  const delegatedPool={connect:()=>{
   pool??=createCloudflareSubjectPoolV1(config,bindings,CLOUDFLARE_DIRECT_POSTGRES_CANDIDATE_LIMITS_V1);
   return pool.connect();
  }};
  if(order||library){
   const keyProvider=bindings.MYEONGHA_MEMBER_ZERO_ARTIFACT_PRIVATE_JWK!==undefined
    ?createMemberZeroPrivateUnwrapProviderV1(bindings.MYEONGHA_MEMBER_ZERO_ARTIFACT_ACTIVE_KEY_REF,bindings.MYEONGHA_MEMBER_ZERO_ARTIFACT_PRIVATE_JWK)
    :createSajuNarrativeEnvironmentKeyProviderV1({
    MYEONGHA_SAJU_NARRATIVE_ARTIFACT_ACTIVE_KEY_REF:bindings.MYEONGHA_MEMBER_ZERO_ARTIFACT_ACTIVE_KEY_REF,
    MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEYRING_JSON:bindings.MYEONGHA_MEMBER_ZERO_ARTIFACT_KEYRING_JSON,
   });
   return await createSajuMemberZeroReaderV1({pool:delegatedPool,identityVerifier,keyProvider})(request,order?.[1]??null,!!order?.[2]);
  }
  const control=createMemberZeroIssuerControlV1(service,Date.now,{directTrial});
  // The existing control endpoint remains its original three-product readiness
  // heartbeat. The direct-only catalogue is read from its actual active DB offers.
  const listDirect=async()=>{
   if(!(await control.list()).length)return [];
   const client=await delegatedPool.connect();
   try{
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE myeongha_api_executor');
    const result=await client.query('select product_id from public.qry_saju_direct_trial_offers_v1()');
    await client.query('COMMIT');
    return result.rows.map(r=>r.product_id).filter(id=>products.has(id));
   }catch(error){try{await client.query('ROLLBACK');}catch{}throw error;}
   finally{client.release();}
  };
  const ctl=directTrial?{list:listDirect,ready:async id=>(await listDirect()).includes(id),wake:control.wake}:control;
  if(directTrial&&(route==='checkout'||paymentRoute))return await createDirectTrialPortOneHandler({pool:delegatedPool,identityVerifier,env:bindings,issuerReady:ctl.ready,wakeIssuer:ctl.wake})(request,route);
 const rewritten=new Request(new URL('/api/saju/narrative/'+route,origin),request);
  return await handleSajuNarrativeServiceHttpV1(rewritten,{
   identityVerifier,directTrial,
   zeroCheckout:createSajuMemberZeroCheckoutV1({pool:delegatedPool,issuerReady:ctl.ready,wakeIssuer:ctl.wake,directTrial}),
   zeroCheckoutProducts:ctl.list,
  });
 }catch{return unavailable();}finally{try{await pool?.close();}catch{/* transaction already decided */}}
}
