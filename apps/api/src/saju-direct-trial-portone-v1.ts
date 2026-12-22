import {isDirectTrialCard} from '../../../packages/domain/src/saju-direct-trial-cards.js';
import {DIRECT_TRIAL_PRODUCT_IDS} from '../../../packages/domain/src/saju-direct-trial-products.js';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {executePostgresSubjectTransactionV1,type PostgresSubjectPoolV1,type PostgresTransactionQueryV1} from './postgres-subject-execution.js';
import {createPortOneV2PaymentVerificationAdapterV1} from './portone-v2-payment-verification-adapter.js';
import {executeCommercePaymentVerificationV1} from './commerce-payment-verification-execution.js';
import {requireProductionCommerceEvidenceHmacK1SecretV1} from './production-commerce-evidence-fingerprint.js';
import type {SajuNarrativeServiceIdentityVerifierV1} from './saju-narrative-service-http-v1.js';

const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const paymentId=/^mha_tp_[a-f0-9]{32}$/u;
const reply=(status:number,body:object)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Authorization','X-Content-Type-Options':'nosniff'}});
const price=(id:string)=>getEditorialProductV2(id).kind==='base'?9900:4900;
const ext=(id:string)=>'myeongha-trial-'+id;
type PaymentRow={attempt_id:string;payment_id:string;product_id:string;amount_krw:number;birth_revision_id?:string;verified:boolean;reading_id:string|null};
export function validateTrialPortOneChannel(payment:unknown,expected:{storeId:string;channelKey:string},id:string){
 const p=payment as {id?:unknown;storeId?:unknown;channel?:{type?:unknown;key?:unknown}}|null;
 return !!p&&p.id===id&&p.channel?.type==='TEST'&&p.channel.key===expected.channelKey&&(p.storeId===undefined||p.storeId===expected.storeId);
}
export function createDirectTrialPortOneHandler(input:{
 pool:PostgresSubjectPoolV1;identityVerifier:SajuNarrativeServiceIdentityVerifierV1;env:Readonly<Record<string,unknown>>;
 issuerReady:(id:string)=>Promise<boolean>;wakeIssuer:()=>Promise<boolean>;transport?:typeof fetch;
}){
 const transport=input.transport??fetch;
 const storeId=input.env.Store_ID,channelKey=input.env.Channel_Key,apiSecret=input.env.V2_API_Secret;
 return async function handle(req:Request,route:'checkout'|'payment-confirm'|'payment-retry'){
  if(req.method!=='POST')return reply(405,{error:'METHOD_NOT_ALLOWED'});
  if(typeof storeId!=='string'||!/^store-[a-f0-9-]{36}$/u.test(storeId)||typeof channelKey!=='string'||!/^channel-key-[a-f0-9-]{36}$/u.test(channelKey)||typeof apiSecret!=='string'||!apiSecret.trim())return reply(503,{error:'PORTONE_TEST_CHANNEL_UNAVAILABLE'});
  const channel={storeId,channelKey};
  try{
   const identity=await input.identityVerifier.verifyRequestIdentity(req);
   if(!identity||typeof identity!=='object'||!('kind' in identity)||identity.kind!=='member'||!('verifiedAuthUserId' in identity)||typeof identity.verifiedAuthUserId!=='string'||!uuid.test(identity.verifiedAuthUserId))return reply(401,{error:'AUTHENTICATION_REQUIRED'});
   const actor={kind:'member' as const,verifiedAuthUserId:identity.verifiedAuthUserId};
   const txn=<T>(exec:(client:PostgresTransactionQueryV1,subject:string)=>Promise<T>)=>executePostgresSubjectTransactionV1({pool:input.pool,verifiedEvidence:actor,execute:({client,resolvedSubject})=>exec(client,resolvedSubject.subjectId)});
   if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return reply(400,{error:'INVALID_REQUEST'});
   const raw=await req.text();if(raw.length>1024)return reply(400,{error:'INVALID_REQUEST'});
   let body:Record<string,unknown>;try{body=JSON.parse(raw);}catch{return reply(400,{error:'INVALID_REQUEST'});}
   if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==(route==='checkout'?2:1))return reply(400,{error:'INVALID_REQUEST'});
   if(route==='checkout'){
    const productId=body.productId;
    const cardCompany=body.cardCompany;
    if(!isDirectTrialCard(cardCompany))return reply(400,{error:'TRIAL_STANDARD_CARD_REQUIRED'});
    if(typeof productId!=='string'||!DIRECT_TRIAL_PRODUCT_IDS.has(productId))return reply(404,{error:'SAJU_OFFER_UNAVAILABLE'});
    if(!await input.issuerReady(productId))return reply(503,{error:'SAJU_ISSUER_UNAVAILABLE'});
    // Prove the configured key belongs to an actual previously verified TEST
    // channel before ever returning SDK arguments. The old receipt is internal.
    const probe=await txn(async client=>(await client.query<{payment_id:string|null}>('select public.qry_saju_direct_trial_test_channel_probe_v1() as payment_id')).rows[0]?.payment_id);
    if(!probe)return reply(503,{error:'PORTONE_TEST_CHANNEL_UNVERIFIED'});
    const check=await transport('https://api.portone.io/payments/'+encodeURIComponent(probe),{method:'GET',headers:{Authorization:'PortOne '+apiSecret,Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(10000)});
    if(!check.ok||!validateTrialPortOneChannel(await check.json(),channel,probe))return reply(503,{error:'PORTONE_TEST_CHANNEL_UNVERIFIED'});
    const row=await txn(async(client,subject)=>{
     const birth=(await client.query<{revision:string|null}>('select current_revision_id::text as revision from public.qry_self_birth_profile_current_v1($1::uuid)',[subject])).rows[0]?.revision;
     if(!birth)return null;
     return (await client.query<PaymentRow>('select * from public.cmd_saju_direct_trial_payment_prepare_v1($1::uuid,$2::uuid,$3::text)',[subject,birth,productId])).rows[0];
    });
    if(row===null)return reply(409,{error:'BIRTH_PROFILE_REQUIRED'});
    if(!row||row.product_id!==productId||row.amount_krw!==price(productId)||!paymentId.test(row.payment_id))return reply(409,{error:'SAJU_OFFER_UNAVAILABLE'});
    return reply(200,{ok:true,data:{productId,verified:row.verified,readingId:row.reading_id,environment:'sandbox',checkout:{...channel,paymentId:row.payment_id,orderName:getEditorialProductV2(productId).title,totalAmount:row.amount_krw,currency:'CURRENCY_KRW',payMethod:'CARD',card:{cardCompany},bypass:{kcp_v2:{site_name:'명하',shop_user_id:actor.verifiedAuthUserId}},products:[{id:ext(productId),name:getEditorialProductV2(productId).title,amount:row.amount_krw,quantity:1}]}}});
   }
   const id=body.paymentId;if(typeof id!=='string'||!paymentId.test(id))return reply(400,{error:'INVALID_PAYMENT_ID'});
   const row=await txn(async(client,subject)=>(await client.query<PaymentRow>('select * from public.qry_saju_direct_trial_payment_v1($1::uuid,$2::text)',[subject,id])).rows[0]);
   if(!row||!uuid.test(row.attempt_id)||row.payment_id!==id||!DIRECT_TRIAL_PRODUCT_IDS.has(row.product_id)||row.amount_krw!==price(row.product_id))return reply(404,{error:'PAYMENT_NOT_FOUND'});
   if(route==='payment-retry'&&(!row.verified||!row.reading_id))return reply(409,{error:'PAYMENT_REQUIRED'});
   const adapter=createPortOneV2PaymentVerificationAdapterV1({
    apiSecret,evidenceHmacSecret:requireProductionCommerceEvidenceHmacK1SecretV1(input.env.MYEONGHA_COMMERCE_EVIDENCE_HMAC_K1_SECRET),timeoutMs:10000,
    async fetchImpl(url,init){
     const r=await transport(url,init);
     if(!r.ok)return r;
     const parsed=await r.clone().json();
     if(!validateTrialPortOneChannel(parsed,channel,id))throw Error('PORTONE_TEST_CHANNEL_MISMATCH');
     return r;
    }
   });
   let evidence;
   try{evidence=await executeCommercePaymentVerificationV1({context:{provider:'portone_v2',platform:'web',environment:'sandbox',providerRequestId:id,purchaseIntentId:row.attempt_id,expectedExternalProductId:ext(row.product_id),expectedAmountMinor:row.amount_krw,expectedCurrency:'KRW'},adapter});}
   catch{return reply(409,{error:'PORTONE_TEST_PAYMENT_NOT_VERIFIED'});}
   const accepted=await txn(async(client,subject)=>(await client.query<{reading_id:string;product_id:string;phase:string;amount_krw:number}>('select * from public.cmd_saju_direct_trial_payment_finish_v1($1::uuid,$2::text,$3::text,$4::text,$5::boolean)',[subject,id,evidence.externalTransactionId,evidence.evidenceFingerprint,route==='payment-retry'])).rows[0]);
   if(!accepted||!uuid.test(accepted.reading_id)||accepted.product_id!==row.product_id||accepted.amount_krw!==0)return reply(409,{error:'TEST_PAYMENT_VERIFIED_ISSUANCE_PENDING'});
   if(accepted.phase==='queued'){try{await input.wakeIssuer();}catch{/* durable queued order */}}
   return reply(200,{ok:true,data:{readingId:accepted.reading_id,productId:accepted.product_id,phase:accepted.phase,amountKrw:0,paymentVerified:true,environment:'sandbox'}});
  }catch{return reply(503,{error:'PORTONE_TEST_CHECKOUT_UNAVAILABLE'});}
 };
}
