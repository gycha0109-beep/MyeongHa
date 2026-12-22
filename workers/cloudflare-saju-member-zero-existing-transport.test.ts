import {describe,it,expect,vi} from 'vitest';
import {createMemberZeroExistingSajuTransportV1} from './cloudflare-saju-member-zero-existing-transport.mjs';
const bindings={MYEONGHA_MEMBER_ZERO_CONTROL_TRANSPORT:'existing-saju-https-v1',
 MYEONGHA_SAJU_SERVICE_ORIGIN:'https://saju-production-anh2svf5aa-as.a.run.app',
 MYEONGHA_SAJU_SERVICE_BEARER:'fixture-service-bearer'};
describe('existing Saju service member zero transport',()=>{
 it('does not accept missing or unapproved configuration',()=>{
  expect(()=>createMemberZeroExistingSajuTransportV1({})).toThrow();
  expect(()=>createMemberZeroExistingSajuTransportV1({...bindings,MYEONGHA_SAJU_SERVICE_ORIGIN:'https://other.example'})).toThrow();
 });
 it('uses the exact existing candidate only for trial requests',async()=>{
  const send=vi.fn(async (_url:string,_init:RequestInit)=>new Response(null,{status:200}));
  const ctl=createMemberZeroExistingSajuTransportV1(bindings,send,{directTrial:true});
  await ctl.fetch(new Request('https://member-zero-issuer.internal/offers'));
  expect(send.mock.calls[0][0]).toBe('https://candidate-a0730c9924d1---saju-production-anh2svf5aa-as.a.run.app/internal/member-zero/v1/offers');
  expect(send.mock.calls[0][1].redirect).toBe('manual');
 });
 it('uses only fixed operations and the existing service authorization, without customer data',async()=>{
  const send=vi.fn(async (_url:string,_init:RequestInit)=>new Response(null,{status:202}));
  const ctl=createMemberZeroExistingSajuTransportV1(bindings,send);
  await ctl.fetch(new Request('https://member-zero-issuer.internal/offers'));
  await ctl.fetch(new Request('https://member-zero-issuer.internal/wake',{method:'POST'}));
  expect(send.mock.calls.map(([url,init])=>[url,init.method,init.headers,init.redirect,init.body])).toEqual([
   [bindings.MYEONGHA_SAJU_SERVICE_ORIGIN+'/internal/member-zero/v1/offers','GET',{authorization:'Bearer fixture-service-bearer'},'error',undefined],
   [bindings.MYEONGHA_SAJU_SERVICE_ORIGIN+'/internal/member-zero/v1/wake','POST',{authorization:'Bearer fixture-service-bearer'},'error',undefined]
  ]);
  for(const request of [
   new Request('https://member-zero-issuer.internal/wake?target=other',{method:'POST'}),
   new Request('https://member-zero-issuer.internal/wake',{method:'POST',body:'{}'}),
   new Request('https://member-zero-issuer.internal/offers',{headers:{cookie:'fixture'}}),
   new Request('https://other.example/offers')])await expect(ctl.fetch(request)).rejects.toThrow();
  expect(send).toHaveBeenCalledTimes(2);
 });
});

