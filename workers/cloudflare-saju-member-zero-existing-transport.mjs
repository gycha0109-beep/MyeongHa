import {parseProductionSajuRuntimeConfigV1} from '../apps/api/src/production-saju-runtime-config.ts';
const contract='existing-saju-https-v1';
const origin='https://saju-production-anh2svf5aa-as.a.run.app';
export function createMemberZeroExistingSajuTransportV1(bindings, transport=fetch,{directTrial=false}={}){
 if(bindings?.MYEONGHA_MEMBER_ZERO_CONTROL_TRANSPORT!==contract)throw Error('MEMBER_ZERO_TRANSPORT_NOT_CONFIGURED');
 const c=parseProductionSajuRuntimeConfigV1(bindings);
 if(c.serviceOrigin!==origin)throw Error('MEMBER_ZERO_TRANSPORT_ORIGIN');
 return {async fetch(request){
  const u=new URL(request.url);
  const offer=u.pathname==='/offers'&&request.method==='GET';
  const wake=u.pathname==='/wake'&&request.method==='POST';
  if(u.origin!=='https://member-zero-issuer.internal'||u.search||u.hash||request.body!==null||
    request.headers.has('authorization')||request.headers.has('cookie')||!(offer||wake))throw Error('MEMBER_ZERO_TRANSPORT_REQUEST');
  const target=directTrial?'https://candidate-a0730c9924d1---saju-production-anh2svf5aa-as.a.run.app':origin;
  return transport(target+'/internal/member-zero/v1'+u.pathname,{
   method:request.method,headers:{authorization:'Bearer '+c.serviceBearer},
   redirect:directTrial?'manual':'error',signal:request.signal
  });
 }};
}

