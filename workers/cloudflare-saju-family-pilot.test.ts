import {describe,expect,it,vi} from 'vitest';
import {createFamilyPilotIssuerControlV1,tryHandleCloudflareFamilyPilotV1} from './cloudflare-saju-family-pilot.mjs';
describe('private pilot control',()=>{
 it('fails closed unless the private job control reports a valid short readiness window',async()=>{
  const fetch=vi.fn(async()=>new Response(null,{status:204,headers:{'X-Family-Issuer-Contract':'family-pilot-live-v1','X-Family-Issuer-Ready-Until':new Date(Date.now()+5000).toISOString()}}));
  const o=createFamilyPilotIssuerControlV1({fetch});
  expect(await o.available()).toBe(true);
  const req=fetch.mock.calls[0]?.[0] as unknown as Request;
  expect(req.method).toBe('GET');expect(req.headers.has('authorization')).toBe(false);
  expect(await createFamilyPilotIssuerControlV1({fetch:async()=>new Response(null,{status:204})}).available()).toBe(false);
 });
 it('does not touch issuer controls or database for disabled, query or non-pilot paths',async()=>{
  const fetch=vi.fn(async()=>new Response(null,{status:204}));
  const env={MYEONGHA_FAMILY_PILOT_ISSUER_CONTROL:{fetch}};
  expect(await tryHandleCloudflareFamilyPilotV1(new Request('https://example.com/api/readings'),env)).toBeNull();
  expect((await tryHandleCloudflareFamilyPilotV1(new Request('https://example.com/api/saju/family-pilot/availability'),env))?.status).toBe(404);
  expect(fetch).not.toHaveBeenCalled();
 });
});
