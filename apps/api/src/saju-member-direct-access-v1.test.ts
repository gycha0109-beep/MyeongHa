import {describe,expect,it,vi} from 'vitest';
import {handleSajuNarrativeServiceHttpV1} from './saju-narrative-service-http-v1.js';
const identity={kind:'member',verifiedAuthUserId:'00000000-0000-4000-8000-000000000123'};
const req=(data:object)=>new Request('https://myeongha.invalid/api/saju/narrative/access',{method:'POST',
 headers:{'content-type':'application/json'},body:JSON.stringify(data)});
describe('retired separate report access route',()=>{
 it('rejects the retired route and does not initiate any order',async()=>{
  const paid=vi.fn(), free=vi.fn();
  const r=await handleSajuNarrativeServiceHttpV1(req({productId:'wealth.base'}),{identityVerifier:{verifyRequestIdentity:async()=>identity},checkout:{purchase:paid},zeroCheckout:{purchase:free}});
  expect(r.status).toBe(404);expect(free).not.toHaveBeenCalled();expect(paid).not.toHaveBeenCalled();
 });
});
