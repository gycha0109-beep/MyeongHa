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
   expect(api).toHaveBeenCalledTimes(5);
   expect(asset).not.toHaveBeenCalled();
 });
 it('maintains the private link in fresh browsers without relying on localStorage',async()=>{
   const asset=vi.fn(async()=>new Response('<html>same UI</html>'));
   const api=vi.fn(async req=>Response.json({bearer:req.headers.has('Authorization')},{status:req.url.includes('/member-orders')&&!req.headers.has('Authorization')?401:200}));
   const route=req=>serveSajuTrialRoute(req,{asset,api,accessKey});
   const entry=await route(new Request(origin+'/reading-trial.html?access='+accessKey));
   const setCookie=entry.headers.get('Set-Cookie');
   expect(setCookie).toContain('HttpOnly; Secure; SameSite=Lax');
   expect(setCookie).toContain('Path=/api/saju/trial/');
   expect(new URL(asset.mock.calls[0][0].url).searchParams.has('access')).toBe(false);
   const cookie=setCookie.split(';')[0];
   expect((await route(new Request(origin+'/api/saju/trial/catalog',{headers:{Cookie:cookie}}))).status).toBe(200);
   expect((await route(new Request(origin+'/api/saju/trial/member-orders',{headers:{Cookie:cookie}}))).status).toBe(401);
   expect((await route(new Request(origin+'/api/saju/trial/member-orders',{headers:{Cookie:cookie,Authorization:'Bearer fixture'}}))).status).toBe(200);
   expect((await route(new Request(origin+'/api/saju/trial/catalog',{headers:{Cookie:cookie.replace(accessKey,'b'.repeat(64))}}))).status).toBe(404);
   expect((await route(new Request(origin+'/reading-trial.html?access='+('b'.repeat(64))))).headers.has('Set-Cookie')).toBe(false);
   expect((await route(new Request(origin+'/reading-trial.html'))).headers.has('Set-Cookie')).toBe(false);
 });
});
