// Isolated card-window review only. No purchase, receipt, credit, or issuance writes.
import {getEditorialApprovedSinglePriceKrwV2,getEditorialProductV2} from '../packages/domain/src/saju-editorial-products-v2.ts';
import {SupabaseMemberIdentityEvidenceVerifierV1} from '../apps/api/src/supabase-member-identity-verifier.ts';
import {MYEONGHA_PRODUCTION_SUPABASE_ORIGIN} from '../apps/api/src/production-user-data-runtime-config.ts';
import {approvedCloudflareAuthOriginV1,approvedCloudflareSameOriginPostV1} from './cloudflare-auth-db-api.mjs';

const REVIEW_PATH='/api/pg-review';
const IDS=new Set(['wealth.base','career.base','romance.base']);
const UUID=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/iu;
const CHANNEL=/^channel-key-[a-f0-9-]{36}$/u;
const STORE=/^store-[a-f0-9-]{36}$/u;
// SHA-256 pin of the KICC V2 TEST channel verified in the merchant console.
// A production channel or the unrelated KCP sandbox can never be substituted.
const TEST_PIN='6887ec28228deec2dc3db1b1e751696448bced97ba9b6b288077643bb2d168b3';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
const response=(code,data)=>Response.json(data,{status:code,headers});
const denied=()=>response(404,{ok:false});
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');

const confirmedTestChannel=async channel=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(channel)))===TEST_PIN;
export async function validatedKiccReviewConfig(env, now=Date.now(),isConfirmedTestChannel=confirmedTestChannel){
 const user=env.MYEONGHA_KICC_REVIEW_USER_ID;
 const channel=env.MYEONGHA_KICC_TEST_CHANNEL_KEY;
 const store=env.Store_ID;
 const expiry=Date.parse(env.MYEONGHA_KICC_REVIEW_EXPIRES_AT??'');
 if(typeof user!=='string'||!UUID.test(user)||typeof channel!=='string'||!CHANNEL.test(channel)||
    typeof store!=='string'||!STORE.test(store)||!Number.isFinite(expiry)||now>=expiry||
    channel===env.MYEONGHA_PORTONE_V2_PRODUCTION_CHANNEL_KEY)return null;
 if(!await isConfirmedTestChannel(channel))return null;
 return {user,channel,store};
}

export async function tryHandleKiccPgReview(request,env,deps={}){
 const url=new URL(request.url);
 if(url.pathname!==REVIEW_PATH+'/access'&&!url.pathname.startsWith(REVIEW_PATH+'/checkout/'))return null;
 if(url.search||url.hash)return denied();
 const isAccess=url.pathname===REVIEW_PATH+'/access';
 const id=isAccess?null:url.pathname.slice((REVIEW_PATH+'/checkout/').length);
 if((isAccess&&request.method!=='GET')||(!isAccess&&(request.method!=='POST'||!IDS.has(id))))return denied();
 const origin=approvedCloudflareAuthOriginV1(request,env);
 if(!origin||(!isAccess&&!approvedCloudflareSameOriginPostV1(request,origin)))return denied();
 const match=/^Bearer ([^\s,]+)$/u.exec(request.headers.get('Authorization')??'');
 if(!match||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/u.test(match[1]))return denied();
 try{
   const config=await validatedKiccReviewConfig(env,deps.now?.()??Date.now(),deps.isConfirmedTestChannel);
   if(!config||env.MYEONGHA_SUPABASE_URL!==MYEONGHA_PRODUCTION_SUPABASE_ORIGIN||
      typeof env.MYEONGHA_SUPABASE_API_KEY!=='string')return denied();
   const verifier=deps.verifier??new SupabaseMemberIdentityEvidenceVerifierV1({
     supabaseOrigin:MYEONGHA_PRODUCTION_SUPABASE_ORIGIN,supabaseApiKey:env.MYEONGHA_SUPABASE_API_KEY});
   const identity=await verifier.verifyRequestIdentity(request);
   if(identity?.kind!=='member'||identity.verifiedAuthUserId!==config.user)return denied();
   if(isAccess)return response(200,{ok:true,mode:'sandbox'});
   if(request.headers.get('content-length')!==null&&request.headers.get('content-length')!=='0')return denied();
   if(request.body!==null){const reader=request.body.getReader();try{const chunk=await reader.read();if(!chunk.done&&chunk.value?.byteLength!==0)return denied();}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}}
   const p=getEditorialProductV2(id);
   const price=getEditorialApprovedSinglePriceKrwV2(p.id);
   if(!Number.isSafeInteger(price)||price<=0)return denied();
   const orderName=p.title+' 해설서';
   const paymentId='mha_kicc_test_'+hex(crypto.getRandomValues(new Uint8Array(12)));
   return response(200,{ok:true,mode:'sandbox',checkout:{
     storeId:config.store,channelKey:config.channel,paymentId,orderName,totalAmount:price,
     currency:'KRW',payMethod:'CARD',products:[{id:p.id,name:orderName,amount:price,quantity:1}],
     redirectUrl:origin+'/saju-product.html?review=1&returned=1',
   }});
 }catch{return denied();}
}

// Scope the hosted SDK policy to the explicit review page; public catalog
// requests and the existing owner sandbox retain their original policies.
export async function serveKiccReviewPage(r){
 if(r.status!==200)return r;
 const h=new Headers(r.headers);
 h.set('Content-Security-Policy',"default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; script-src 'self' https://cdn.portone.io; style-src 'self'; connect-src 'self' https://checkout-service.prod.iamport.co https://*.portone.io https://*.kicc.co.kr https://*.easypay.co.kr; img-src 'self' data: https:; font-src 'self'; frame-src https:; form-action 'self' https:");
 h.set('Referrer-Policy','no-referrer');h.set('Cache-Control','no-store');
 h.set('X-Robots-Tag','noindex, nofollow, noarchive');
 return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h});
}
