// Production PortOne ingress. No browser-supplied amount, environment or receipt authority.
import {randomUUID} from 'node:crypto';
import {handlePurchaseIntentCreateRequestV3} from '../apps/api/src/purchase-intent-create-http-v3.ts';
import {handlePaymentAttemptCreateRequestV1} from '../apps/api/src/payment-attempt-create-http.ts';
import {handlePaymentAttemptHandoffContextRequestV1} from '../apps/api/src/payment-attempt-handoff-context-http.ts';
import {derivePaymentAttemptProviderRequestIdV1} from '../apps/api/src/payment-attempt-create-command.ts';
import {SAJU_NARRATIVE_RELEASE_GATE_V1} from '../apps/api/src/saju-narrative-generation-v1.ts';
import {createPortOneV2WebhookRuntimeV1} from '../apps/api/src/portone-v2-webhook-runtime.ts';
import {handlePaymentAttemptServerVerificationRequestV1} from '../apps/api/src/payment-attempt-server-verification-http.ts';
import {createPortOneV2PaymentVerificationAdapterV1} from '../apps/api/src/portone-v2-payment-verification-adapter.ts';
import {parseProductionUserDataRuntimeConfigV1} from '../apps/api/src/production-user-data-runtime-config.ts';
import {createProductionRequestIdentityVerifierV1} from '../apps/api/src/production-request-identity-verifier.ts';
import {CLOUDFLARE_DIRECT_POSTGRES_CANDIDATE_LIMITS_V1} from '../apps/api/src/cloudflare-direct-postgres-candidate.ts';
import {createCloudflareSubjectPoolV1} from './cloudflare-hyperdrive-subject-pool.mjs';
import {approvedCloudflareAuthOriginV1,approvedCloudflareStage5HandoffV1,approvedCloudflarePostgresTargetV1,approvedCloudflareSameOriginPostV1} from './cloudflare-auth-db-api.mjs';

export const PORTONE_PAID_WEBHOOK_PATH='/api/commerce/webhooks/portone-v2';
export const PORTONE_PAID_VERIFY_PATH='/api/commerce/receipts/verify';
const PURCHASE='/api/commerce/purchase-intents';
const ATTEMPT='/api/commerce/payment-attempts';
const HANDOFF='/api/commerce/payment-attempts/handoff-context';
const paidRoutes=new Set([PORTONE_PAID_WEBHOOK_PATH,PORTONE_PAID_VERIFY_PATH,PURCHASE,ATTEMPT,HANDOFF]);
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const error=(status,code,retryable=false)=>Response.json({ok:false,error:{code,retryable}},{status,headers});
const unavailable=()=>error(503,'TEMPORARILY_UNAVAILABLE',true);

// Existing production bindings are injected by Cloudflare, not the browser.
export function portOnePaidVerificationConfigV1(bindings){
 return {apiSecret:bindings.V2_API_Secret,evidenceHmacSecret:bindings.MYEONGHA_COMMERCE_EVIDENCE_HMAC_K1_SECRET};
}

export async function tryHandleCloudflarePortOnePaidV1(request,bindings,deps={}){
 const url=new URL(request.url);
 if(!paidRoutes.has(url.pathname))return null;
 if(url.search!==''||url.hash!=='')return error(404,'NOT_FOUND');
 if(request.method!=='POST')return new Response(null,{status:405,headers:{...headers,Allow:'POST'}});
 const webhook=url.pathname===PORTONE_PAID_WEBHOOK_PATH;
 // Provider delivery is intentionally independent of browser Origin and Member Auth.
 // Invalid unsigned requests must never connect to PostgreSQL or contact PortOne.
 let pool, runtime;
 const verificationConfig=portOnePaidVerificationConfigV1(bindings);
 const getPool=()=>{
  if(pool)return pool;
  const origin=approvedCloudflareAuthOriginV1(request,bindings);
  if(origin===null||!approvedCloudflareStage5HandoffV1(bindings,origin,false))throw Error('DB authority unavailable');
  const config=parseProductionUserDataRuntimeConfigV1(bindings);
  if(!approvedCloudflarePostgresTargetV1(config,bindings))throw Error('DB origin unavailable');
  pool=(deps.createPool??createCloudflareSubjectPoolV1)(config,bindings,CLOUDFLARE_DIRECT_POSTGRES_CANDIDATE_LIMITS_V1);
  return pool;
 };
 const lazyPool={connect:()=>getPool().connect()};
 try{
  if(webhook){
   runtime=createPortOneV2WebhookRuntimeV1({pool:lazyPool,config:{
    environment:'production',webhookSecrets:[bindings.MYEONGHA_PORTONE_V2_WEBHOOK_SECRET],
    ...verificationConfig,
   }});
   return await runtime.handleRequest(request);
  }
  const origin=approvedCloudflareAuthOriginV1(request,bindings);
  if(origin===null||!approvedCloudflareStage5HandoffV1(bindings,origin,false))return unavailable();
  if(!approvedCloudflareSameOriginPostV1(request,origin))return error(403,'CROSS_ORIGIN_DENIED');
  const config=parseProductionUserDataRuntimeConfigV1(bindings);
  const identityVerifier=createProductionRequestIdentityVerifierV1({config});
  const identity=await identityVerifier.verifyRequestIdentity(request);
  if(identity?.kind!=='member')return error(401,'AUTH_REQUIRED');
  const common={request,requestId:randomUUID(),serverTime:new Date().toISOString(),identityEvidenceVerifier:{verifyRequestIdentity:async()=>identity},pool:lazyPool};
  if(url.pathname!==PORTONE_PAID_VERIFY_PATH){
   // Restore the actual server-owned checkout stages without opening held sales
   // or accidentally handing a customer the legacy TEST channel.
   const channelKey=bindings.MYEONGHA_PORTONE_V2_PRODUCTION_CHANNEL_KEY;
   const storeId=bindings.Store_ID;
   if(!SAJU_NARRATIVE_RELEASE_GATE_V1.salesEnabled||!SAJU_NARRATIVE_RELEASE_GATE_V1.officialIssuanceEnabled||
     typeof channelKey!=='string'||!/^channel-key-[a-f0-9-]{36}$/u.test(channelKey)||
     typeof storeId!=='string'||!/^store-[a-f0-9-]{36}$/u.test(storeId))return error(503,'PAID_CHECKOUT_UNAVAILABLE',true);
   if(url.pathname===PURCHASE)return await handlePurchaseIntentCreateRequestV3({...common,idPort:{nextPurchaseIntentId:randomUUID}});
   if(url.pathname===ATTEMPT)return await handlePaymentAttemptCreateRequestV1({...common,environment:'production',identityPort:{nextPaymentAttemptId:randomUUID,providerRequestIdFor:derivePaymentAttemptProviderRequestIdV1}});
   const response=await handlePaymentAttemptHandoffContextRequestV1(common);
   if(!response.ok)return response;
   const envelope=await response.json();
   if(envelope?.data?.environment!=='production'||envelope?.data?.provider!=='portone_v2')return error(409,'PRODUCTION_PAYMENT_REQUIRED');
   return Response.json({...envelope,data:{...envelope.data,storeId,channelKey}},{status:response.status,headers:response.headers});
  }
  const adapter=createPortOneV2PaymentVerificationAdapterV1(verificationConfig);
  return await handlePaymentAttemptServerVerificationRequestV1({...common,
   verificationAdapter:{verify:context=>{
    if(context.environment!=='production')throw Error('Production payment required');
    return adapter.verify(context);
   }},
  });
 }catch{return unavailable();}
 finally{try{await runtime?.close?.();}catch{}try{await pool?.close();}catch{}}
}
