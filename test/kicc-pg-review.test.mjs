import {describe,it,expect,vi} from 'vitest';
import {tryHandleKiccPgReview,validatedKiccReviewConfig} from '../workers/cloudflare-kicc-pg-review.mjs';
const origin='https://myeongha.gycha0109.workers.dev';
const id='11111111-1111-4111-8111-111111111111';
const sandbox='channel-key-33333333-3333-4333-8333-333333333333';
const now=Date.parse('2026-12-30T08:00:00Z');
const env={
 MYEONGHA_CLOUDFLARE_AUTH_DB_MODE:'approved-auth-db-v1',
 MYEONGHA_CLOUDFLARE_AUTH_ORIGIN:origin,
 MYEONGHA_CLOUDFLARE_WORKERS_DEV_ORIGIN:origin,
 MYEONGHA_SUPABASE_URL:'https://cnsfpcdiyofqvhpcegfc.supabase.co',
 MYEONGHA_SUPABASE_API_KEY:'fixture',
 MYEONGHA_KICC_REVIEW_USER_ID:id,
 MYEONGHA_KICC_TEST_CHANNEL_KEY:sandbox,
 MYEONGHA_KICC_REVIEW_EXPIRES_AT:'2027-02-01T00:00:00Z',
 Store_ID:'store-11111111-1111-4111-8111-111111111111',
};
const verify=vi.fn(async()=>({kind:'member',verifiedAuthUserId:id}));
const isConfirmedTestChannel=async channel=>channel===sandbox;
const deps={now:()=>now,isConfirmedTestChannel,verifier:{verifyRequestIdentity:verify}};
const request=(path,method='GET',headers={Authorization:'Bearer a.b.c',Origin:origin})=>new Request(origin+path,{method,headers});
describe('KICC institutional review',()=>{
 it('uses only the console-verified test channel and rejects expiration or replacement',async()=>{
  expect(await validatedKiccReviewConfig(env,now)).toBeNull();
  expect(await validatedKiccReviewConfig(env,now,isConfirmedTestChannel)).toMatchObject({user:id,channel:sandbox});
  expect(await validatedKiccReviewConfig({...env,MYEONGHA_KICC_TEST_CHANNEL_KEY:'channel-key-11111111-1111-4111-8111-111111111111'},now,isConfirmedTestChannel)).toBeNull();
  expect(await validatedKiccReviewConfig({...env,MYEONGHA_PORTONE_V2_PRODUCTION_CHANNEL_KEY:sandbox},now,isConfirmedTestChannel)).toBeNull();
  expect(await validatedKiccReviewConfig(env,Date.parse(env.MYEONGHA_KICC_REVIEW_EXPIRES_AT),isConfirmedTestChannel)).toBeNull();
 });
 it('rejects guests, other members, cross-origin, query overrides and noncatalog products',async()=>{
  expect((await tryHandleKiccPgReview(request('/api/pg-review/access','GET',{}),env,deps)).status).toBe(404);
  const other={...deps,verifier:{verifyRequestIdentity:async()=>({kind:'member',verifiedAuthUserId:'22222222-2222-4222-8222-222222222222'})}};
  expect((await tryHandleKiccPgReview(request('/api/pg-review/access'),env,other)).status).toBe(404);
  expect((await tryHandleKiccPgReview(request('/api/pg-review/checkout/wealth.base','POST',{Authorization:'Bearer a.b.c',Origin:'https://elsewhere.com'}),env,deps)).status).toBe(404);
  expect((await tryHandleKiccPgReview(request('/api/pg-review/checkout/wealth.base?amount=1','POST'),env,deps)).status).toBe(404);
  expect((await tryHandleKiccPgReview(request('/api/pg-review/checkout/other','POST'),env,deps)).status).toBe(404);
  expect((await tryHandleKiccPgReview(new Request(origin+'/api/pg-review/checkout/wealth.base',{method:'POST',headers:{Authorization:'Bearer a.b.c',Origin:origin},body:'{"amount":1}'}),env,deps)).status).toBe(404);
 });
 it('returns only test configuration for 3 real approved items, never grants credits or reports',async()=>{
  for(const product of ['wealth.base','career.base','romance.base']){
   const r=await tryHandleKiccPgReview(request('/api/pg-review/checkout/'+product,'POST'),env,deps);
   expect(r.status).toBe(200);
   const data=await r.json();
   expect(data).toMatchObject({ok:true,mode:'sandbox',checkout:{channelKey:sandbox,totalAmount:8900,currency:'KRW',payMethod:'CARD',products:[{id:product,amount:8900,quantity:1}]}});
   expect(data.checkout.paymentId).toMatch(/^mha_kicc_test_[a-f0-9]{24}$/u);
   expect(data).not.toHaveProperty('receipt');
  }
  expect((await tryHandleKiccPgReview(new Request(origin+'/api/pg-review/checkout/wealth.base',{method:'POST',headers:{Authorization:'Bearer a.b.c',Origin:origin},body:''}),env,deps)).status).toBe(200);\n  expect(await tryHandleKiccPgReview(request('/api/commerce/purchase-intents','POST'),env,deps)).toBeNull();
 });
});
