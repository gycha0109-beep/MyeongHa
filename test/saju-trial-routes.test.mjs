import { describe, expect, it, vi } from 'vitest';
import { serveSajuTrialRoute } from '../cloudflare/saju-trial-routes.mjs';

const origin='https://myeongha.example';
const accessKey='a'.repeat(64);
describe('temporary Saju experience',()=>{
 it('reuses existing HTML and does not index trial aliases',async()=>{
   const asset=vi.fn(async()=>new Response('<html>same UI</html>',{headers:{'Content-Type':'text/html'}}));
   const api=vi.fn();
   const response=await serveSajuTrialRoute(new Request(origin+'/reading-trial-detail.html?topic=money'),{asset,api});
   expect(await response.text()).toBe('<html>same UI</html>');
   expect(new URL(asset.mock.calls[0][0].url).pathname).toBe('/reading-detail.html');
   expect((await serveSajuTrialRoute(new Request(origin+'/records-trial.html'),{asset,api})).status).toBe(200);
   expect(new URL(asset.mock.calls[1][0].url).pathname).toBe('/records.html');
   expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
   expect(await serveSajuTrialRoute(new Request(origin+'/reading.html'),{asset,api})).toBeNull();
   expect(api).not.toHaveBeenCalled();
 });
 it('routes only official catalog, checkout, owner reading and PDF aliases',async()=>{
   const api=vi.fn(async(req)=>{expect(req.headers.get('Authorization')).toBe('Bearer fixture');return Response.json({ok:true});});
   const asset=vi.fn();
   for(const [method,path,canonical] of [
     ['GET','catalog','catalog'],
     ['GET','member-orders','member-orders'],
     ['POST','checkout','checkout'],
     ['POST','payment-confirm','payment-confirm'],
     ['POST','payment-retry','payment-retry'],
     ['GET','member-order/11111111-1111-1111-1111-111111111111','member-order/11111111-1111-1111-1111-111111111111'],
     ['GET','member-order/11111111-1111-1111-1111-111111111111/pdf','member-order/11111111-1111-1111-1111-111111111111/pdf'],
   ]){
     const req=new Request(origin+'/api/saju/trial/'+path,{method,headers:{Authorization:'Bearer fixture','Content-Type':'application/json','X-Myeongha-Trial-Key':accessKey},...(method==='POST'?{body:JSON.stringify({productId:'wealth.base'})}:{})});
     const result=await serveSajuTrialRoute(req,{api,asset,accessKey});
     expect(result.status).toBe(200);
     expect(new URL(api.mock.calls.at(-1)[0].url).pathname).toBe('/api/saju/narrative/'+canonical);
   }
   expect(await serveSajuTrialRoute(new Request(origin+'/api/saju/narrative/checkout'),{api,asset})).toBeNull();
   expect((await serveSajuTrialRoute(new Request(origin+'/api/saju/trial/reading',{method:'POST'}),{api,asset})).status).toBe(404);
   expect((await serveSajuTrialRoute(new Request(origin+'/api/saju/trial/catalog'),{api,asset,accessKey})).status).toBe(404);
   expect(api).toHaveBeenCalledTimes(7);
   expect(asset).not.toHaveBeenCalled();
 });
});
