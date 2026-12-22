import {describe,it,expect,vi} from 'vitest';
import {createDirectTrialPortOneHandler} from './saju-direct-trial-portone-v1.js';
const uuid=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const key='channel-key-'+uuid(10),store='store-'+uuid(11),pid='mha_tp_'+'1'.repeat(32);
function setup(overrides:Record<string,unknown>={},probeType='TEST'){
 const calls:string[]=[];
 const pay={attempt_id:uuid(3),payment_id:pid,product_id:'academic.base',amount_krw:9900,verified:false,reading_id:null};
 const query=vi.fn(async(sql:string)=>{
  calls.push(sql);
  if(sql.includes('begin_member_subject_context'))return {rows:[{subjectId:uuid(2),subjectKind:'member'}]};
  if(sql.includes('qry_saju_direct_trial_test_channel_probe'))return {rows:[{payment_id:'previous-sandbox'}]};
  if(sql.includes('qry_self_birth_profile'))return {rows:[{revision:uuid(4)}]};
  if(sql.includes('cmd_saju_direct_trial_payment_prepare')||sql.includes('qry_saju_direct_trial_payment_v1'))return {rows:[pay]};
  if(sql.includes('cmd_saju_direct_trial_payment_finish'))return {rows:[{reading_id:uuid(5),product_id:'academic.base',phase:'queued',amount_krw:0}]};
  return {rows:[]};
 });
 const fetcher=vi.fn(async(url: string)=>{
  if(url.endsWith('previous-sandbox'))return Response.json({id:'previous-sandbox',channel:{type:probeType,key},storeId:store});
  return Response.json({status:'PAID',id:pid,transactionId:'test-transaction',storeId:store,currency:'KRW',amount:{total:9900},products:[{id:'myeongha-trial-academic.base',amount:9900,quantity:1}],channel:{type:'TEST',key},paidAt:'2026-12-23T00:00:00Z',...overrides});
 });
 const wake=vi.fn(async()=>{calls.push('WAKE');return true;});
 const h=createDirectTrialPortOneHandler({pool:{connect:async()=>({query,release:vi.fn()}) as never},identityVerifier:{verifyRequestIdentity:async()=>({kind:'member',verifiedAuthUserId:uuid(1)})},env:{Store_ID:store,Channel_Key:key,V2_API_Secret:'test-config',MYEONGHA_COMMERCE_EVIDENCE_HMAC_K1_SECRET:'h'.repeat(32)},issuerReady:async()=>true,wakeIssuer:wake,transport:fetcher as unknown as typeof fetch});
 const req=(route:'checkout'|'payment-confirm'|'payment-retry',body:object)=>h(new Request('https://myeongha.invalid/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),route);
 return {req,wake,calls,query,fetcher};
}
describe('official direct trial PortOne test checkout',()=>{
 it('prepares existing test channel and exact displayed price, never issues before payment',async()=>{
  const x=setup();const r=await x.req('checkout',{productId:'academic.base',cardCompany:'SHINHAN_CARD'});expect(r.status).toBe(200);
  const j=await r.json();expect(j.data.checkout).toMatchObject({paymentId:pid,storeId:store,channelKey:key,totalAmount:9900,currency:'CURRENCY_KRW',payMethod:'CARD',card:{cardCompany:'SHINHAN_CARD'}});
  expect(x.wake).not.toHaveBeenCalled();expect(x.calls.some(c=>c.includes('payment_finish'))).toBe(false);
 });
 it('refuses to open a live channel even if configured',async()=>{
  const x=setup({},'LIVE');expect((await x.req('checkout',{productId:'academic.base',cardCompany:'SHINHAN_CARD'})).status).toBe(503);expect(x.wake).not.toHaveBeenCalled();
 });
 it('verifies paid TEST response and then atomically admits and wakes issuance',async()=>{
  const x=setup();const r=await x.req('payment-confirm',{paymentId:pid});expect(r.status).toBe(200);expect((await r.json()).data).toMatchObject({readingId:uuid(5),paymentVerified:true,phase:'queued',environment:'sandbox'});
  expect(x.calls.slice(-2)).toEqual(['COMMIT','WAKE']);expect(x.wake).toHaveBeenCalledTimes(1);
 });
 for(const [name,body] of [['wrong amount',{amount:{total:1}}],['wrong product',{products:[{id:'myeongha-trial-career.base'}]}],['failed',{status:'FAILED'}],['live',{channel:{type:'LIVE',key}}],['wrong channel',{channel:{type:'TEST',key:'wrong'}}]] as const){
  it('does not issue on '+name,async()=>{const x=setup(body);expect((await x.req('payment-confirm',{paymentId:pid})).status).toBe(409);expect(x.wake).not.toHaveBeenCalled();expect(x.calls.some(c=>c.includes('payment_finish'))).toBe(false);});
 }
 it('refuses old hub checkout and unsupported payment methods',async()=>{const x=setup();expect((await x.req('checkout',{productId:'academic.base'})).status).toBe(400);expect((await x.req('checkout',{productId:'academic.base',cardCompany:'KAKAOPAY'})).status).toBe(400);expect(x.fetcher).not.toHaveBeenCalled();});
 it('never permits free retry or client amount injection',async()=>{const x=setup();expect((await x.req('payment-retry',{paymentId:pid})).status).toBe(409);expect((await x.req('checkout',{productId:'academic.base',amount:0})).status).toBe(400);expect(x.wake).not.toHaveBeenCalled();});
});
