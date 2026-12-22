import { describe, expect, it, vi } from 'vitest';
import { serveSajuTrialRoute } from '../cloudflare/saju-trial-routes.mjs';

const origin='https://myeongha.example';
describe('temporary Saju experience',()=>{
 it('reuses existing HTML and does not index trial aliases',async()=>{
   const asset=vi.fn(async()=>new Response('<html>same UI</html>',{headers:{'Content-Type':'text/html'}}));
   const api=vi.fn();
   const response=await serveSajuTrialRoute(new Request(origin+'/reading-trial-detail.html?topic=money'),{asset,api});
   expect(await response.text()).toBe('<html>same UI</html>');
   expect(new URL(asset.mock.calls[0][0].url).pathname).toBe('/reading-detail.html');
   expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
   expect(await serveSajuTrialRoute(new Request(origin+'/reading.html'),{asset,api})).toBeNull();
   expect(api).not.toHaveBeenCalled();
 });
 it('passes only trial POST into the existing verified preview API',async()=>{
   const api=vi.fn(async(req)=>{expect(req.headers.get('Authorization')).toBe('Bearer fixture');expect(await req.json()).toEqual({readingText:'재물운'});return Response.json({ok:true});});
   const asset=vi.fn();
   const req=new Request(origin+'/api/saju/trial/reading',{method:'POST',headers:{Authorization:'Bearer fixture','Content-Type':'application/json'},body:JSON.stringify({readingText:'재물운'})});
   const result=await serveSajuTrialRoute(req,{api,asset});
   expect(result.status).toBe(200);
   expect(new URL(api.mock.calls[0][0].url).pathname).toBe('/api/me/saju/preview-reading');
   expect(await serveSajuTrialRoute(new Request(origin+'/api/me/saju/preview-reading'),{api,asset})).toBeNull();
   expect((await serveSajuTrialRoute(new Request(origin+'/api/saju/trial/reading'),{api,asset})).status).toBe(404);
   expect(asset).not.toHaveBeenCalled();
 });
});
