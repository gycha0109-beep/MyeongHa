import {createHmac} from 'node:crypto';
import {describe,it,expect,vi} from 'vitest';
import {tryHandleCloudflarePortOnePaidV1,PORTONE_PAID_WEBHOOK_PATH,PORTONE_PAID_VERIFY_PATH} from '../workers/cloudflare-portone-paid-checkout.mjs';
const origin='https://myeongha.gycha0109.workers.dev';
const key=Buffer.from('0123456789abcdef0123456789abcdef');
const testKey=Buffer.from('abcdef0123456789abcdef0123456789');
const env={V2_API_Secret:'fixture-portone-api-secret',MYEONGHA_COMMERCE_EVIDENCE_HMAC_K1_SECRET:'fixture-evidence-hmac-secret-0123456789abcdef',MYEONGHA_PORTONE_V2_WEBHOOK_SECRET:`whsec_${key.toString('base64')}`,MYEONGHA_PORTONE_V2_WEBHOOK_SECRET_TEST:`whsec_${testKey.toString('base64')}`};
const req=(path,method='POST',body='{}',extra={})=>new Request(origin+path,{method,headers:{'content-type':'application/json',...extra},...(method==='POST'?{body}:{})});
const signature=(key,body)=>{const ts=String(Math.floor(Date.now()/1000));return {'webhook-id':'msg_fixture','webhook-timestamp':ts,'webhook-signature':`v1,${createHmac('sha256',key).update(`msg_fixture.${ts}.${body}`).digest('base64')}`}};
describe('Cloudflare production checkout ingress',()=>{
 it('routes only exact endpoints; leaves unrelated production paths intact',async()=>{
  expect(await tryHandleCloudflarePortOnePaidV1(req('/api/me'),env)).toBeNull();
  expect((await tryHandleCloudflarePortOnePaidV1(req(PORTONE_PAID_WEBHOOK_PATH+'?x=1'),env)).status).toBe(404);
  expect((await tryHandleCloudflarePortOnePaidV1(req(PORTONE_PAID_WEBHOOK_PATH,'GET'),env)).status).toBe(405);
 });
 it('rejects unsigned, wrong signature and test secret requests without DB/provider calls',async()=>{
  const createPool=vi.fn(()=>{throw Error('should not connect')});
  const body=JSON.stringify({type:'Transaction.Paid',timestamp:new Date().toISOString(),data:{paymentId:'fixture',transactionId:'fixture'}});
  for(const extra of [{},signature(testKey,body)]){
   const r=await tryHandleCloudflarePortOnePaidV1(req(PORTONE_PAID_WEBHOOK_PATH,'POST',body,extra),env,{createPool});
   expect(r.status).toBe(400);expect((await r.json()).error.code).toBe('INVALID_WEBHOOK');
  }
  expect(createPool).not.toHaveBeenCalled();
 });
 it('actually authenticates signed ignored events, not a placeholder 400 handler',async()=>{
  const body=JSON.stringify({type:'Future.NewEvent',timestamp:new Date().toISOString(),data:{paymentId:'fixture',transactionId:'fixture'}});
  const r=await tryHandleCloudflarePortOnePaidV1(req(PORTONE_PAID_WEBHOOK_PATH,'POST',body,signature(key,body)),env);
  expect(r.status).toBe(204);
 });
 it('does not acknowledge real paid activity when the DB authority is unavailable',async()=>{
  const body=JSON.stringify({type:'Transaction.Paid',timestamp:new Date().toISOString(),data:{paymentId:'fixture',transactionId:'fixture'}});
  const r=await tryHandleCloudflarePortOnePaidV1(req(PORTONE_PAID_WEBHOOK_PATH,'POST',body,signature(key,body)),env);
  expect(r.status).toBe(503);
 });
 it('fails closed for browser verification without configured origin/auth',async()=>{
  expect((await tryHandleCloudflarePortOnePaidV1(req(PORTONE_PAID_VERIFY_PATH),env)).status).toBe(503);
 });
});

// Verify the actual production entry point, not just the adapter in isolation.
it('production Worker mounts the canonical webhook and keeps malformed aliases closed',async()=>{
 const {default:worker}=await import('../cloudflare/myeongha-worker.mjs');
 const response=await worker.fetch(req(PORTONE_PAID_WEBHOOK_PATH),env,{});
 expect(response.status).toBe(400);
 expect((await response.json()).error.code).toBe('INVALID_WEBHOOK');
 expect((await worker.fetch(req(PORTONE_PAID_WEBHOOK_PATH+'?test=1'),env,{})).status).toBe(404);
});
