import {describe,expect,it,vi} from 'vitest';
import {handleSajuNarrativeServiceHttpV1} from './saju-narrative-service-http-v1.js';
const identity={kind:'member',verifiedAuthUserId:'00000000-0000-4000-8000-000000000123'};
const req=(data:object)=>new Request('https://myeongha.invalid/api/saju/narrative/access',{method:'POST',
 headers:{'content-type':'application/json'},body:JSON.stringify(data)});
describe('member report access without a payment flow',()=>{
 it('takes a product and sends only the server-selected zero-charge order',async()=>{
  const paid=vi.fn(), free=vi.fn(async()=>Response.json({ok:true}));
  const r=await handleSajuNarrativeServiceHttpV1(req({productId:'wealth.base'}),{
   identityVerifier:{verifyRequestIdentity:async()=>identity},checkout:{purchase:paid},zeroCheckout:{purchase:free}});
  expect(r.status).toBe(200);expect(free).toHaveBeenCalledExactlyOnceWith(identity,{productId:'wealth.base',chargeMode:'zero-krw'});
  expect(paid).not.toHaveBeenCalled();
 });
 it('never sends a paid order if direct access is unavailable',async()=>{
  const paid=vi.fn();
  const r=await handleSajuNarrativeServiceHttpV1(req({productId:'wealth.base'}),{
   identityVerifier:{verifyRequestIdentity:async()=>identity},checkout:{purchase:paid}});
  expect(r.status).toBe(503);expect(paid).not.toHaveBeenCalled();
 });
 it('does not take a client price, charge mode, or unauthenticated order',async()=>{
  const free=vi.fn(), zeroCheckout={purchase:free};
  for(const data of [{amountKrw:0},{chargeMode:'zero-krw'},{testInvite:'any'}]){
   const r=await handleSajuNarrativeServiceHttpV1(req({productId:'wealth.base',...data}),{
    identityVerifier:{verifyRequestIdentity:async()=>identity},zeroCheckout});
   expect(r.status).toBe(400);
  }
  const r=await handleSajuNarrativeServiceHttpV1(req({productId:'wealth.base'}),{
    identityVerifier:{verifyRequestIdentity:async()=>null},zeroCheckout});
  expect(r.status).toBe(401);expect(free).not.toHaveBeenCalled();
 });
});
