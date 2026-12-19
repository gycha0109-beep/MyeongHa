import {describe,it,expect,vi} from 'vitest';
import {createMemberZeroIssuerControlV1,memberZeroRouteV1,tryHandleCloudflareSajuMemberZeroV1} from './cloudflare-saju-member-zero-checkout.mjs';

describe('existing production checkout routing, default closed',()=>{
 it('matches only the canonical existing checkout/catalog aliases',()=>{
  expect(memberZeroRouteV1(new URL('https://test.invalid/api/me?__myeongha_narrative_route=checkout'))).toBe('checkout');
  expect(memberZeroRouteV1(new URL('https://test.invalid/api/saju/narrative/access'))).toBe('access');
  expect(memberZeroRouteV1(new URL('https://test.invalid/api/saju/narrative/access?chargeKrw=0'))).toBe(null);
  expect(memberZeroRouteV1(new URL('https://test.invalid/api/me'))).toBe(null);
  expect(memberZeroRouteV1(new URL('https://test.invalid/api/me?__myeongha_narrative_route=checkout&price=0'))).toBe(null);
 });
 it('leaves existing worker behavior untouched when the campaign is disabled',async()=>{
  const r=await tryHandleCloudflareSajuMemberZeroV1(new Request('https://test.invalid/api/saju/narrative/checkout'),{});
  expect(r).toBeNull();
 });
 it('exposes only verified and current source offers, sends no member data to the control',async()=>{
  const now=1_800_000_000_000;
  const fetch=vi.fn(async (r:Request)=>new URL(r.url).pathname==='/offers'
   ? new Response(JSON.stringify(['wealth.base']),{headers:{
    'X-Myeongha-Issuer-Contract':'myeongha-member-zero-issuer-v1','X-Myeongha-Ready-Until':new Date(now+30_000).toUTCString(),
   }}) : new Response(null,{status:202,headers:{'X-Myeongha-Issuer-Contract':'myeongha-member-zero-issuer-v1'}}));
  const control=createMemberZeroIssuerControlV1({fetch},()=>now);
  expect(await control.list()).toEqual(['wealth.base']);
  expect(await control.ready('wealth.base')).toBe(true);
  expect(await control.ready('romance.base')).toBe(false);
  expect(await control.wake()).toBe(true);
  expect(fetch.mock.calls.map(([r])=>[r.method,r.headers.has('authorization'),r.body])).toEqual([['GET',false,null],['GET',false,null],['GET',false,null],['POST',false,null]]);
 });
 it('rejects expired readiness or uncontrolled offers',async()=>{
  const now=1_800_000_000_000;
  const ctl=createMemberZeroIssuerControlV1({fetch:async()=>new Response(JSON.stringify(['anything']),{headers:{
   'X-Myeongha-Issuer-Contract':'myeongha-member-zero-issuer-v1','X-Myeongha-Ready-Until':new Date(now-30_000).toUTCString(),
  }})},()=>now);
  expect(await ctl.ready('wealth.base')).toBe(false);
 });
});
