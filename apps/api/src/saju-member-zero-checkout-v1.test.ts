import {describe,expect,it,vi} from 'vitest';
import {createSajuMemberZeroCheckoutV1} from './saju-member-zero-checkout-v1.js';
import {handleSajuNarrativeServiceHttpV1} from './saju-narrative-service-http-v1.js';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const setup=({ready=true,revision=id(3),amount=0,rows=true,phase='queued',directTrial=false}={})=>{
 const calls:string[]=[];
 const query=vi.fn(async(sql:string)=>{
  calls.push(sql);
  if(sql.includes('begin_member_subject_context'))return {rows:[{subjectId:id(2),subjectKind:'member'}]};
  if(sql.includes('qry_self_birth_profile'))return {rows:[{revision}]};
  if(sql.includes('cmd_saju_member_zero_checkout')||sql.includes('cmd_saju_direct_trial_checkout'))return {rows:rows?[{reading_id:id(4),product_id:'wealth.base',phase,amount_krw:amount}]:[]};
  return {rows:[]};
 });
 const release=vi.fn(),wake=vi.fn(async()=>{calls.push('WAKE');return true;});
 const issuerReady=vi.fn(async()=>ready);
 const checkout=createSajuMemberZeroCheckoutV1({pool:{connect:async()=>({query,release}) as never},issuerReady,wakeIssuer:wake,directTrial});
 const valid={kind:'member',verifiedAuthUserId:id(1)};
 const run=(body:object,identity:unknown=valid)=>handleSajuNarrativeServiceHttpV1(new Request('https://myeongha.invalid/api/saju/narrative/checkout',{
  method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chargeMode:'zero-krw',...body}),
 }),{zeroCheckout:checkout,identityVerifier:{verifyRequestIdentity:async()=>identity}});
 return {run,query,calls,wake,issuerReady,release};
};
describe('ordinary member temporarily receives a real 0 KRW quote',()=>{
 it('uses the normal member checkout with server-selected zero amount and no client charge field',async()=>{
  const free=vi.fn(async()=>Response.json({ok:true}));
  const identity={kind:'member',verifiedAuthUserId:id(1)};
  const r=await handleSajuNarrativeServiceHttpV1(new Request('https://myeongha.invalid/api/saju/narrative/checkout',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({productId:'wealth.base'})}),{zeroCheckout:{purchase:free},identityVerifier:{verifyRequestIdentity:async()=>identity}});
  expect(r.status).toBe(200);expect(free).toHaveBeenCalledExactlyOnceWith(identity,{productId:'wealth.base',chargeMode:'zero-krw'});
 });
 it('never falls through to paid checkout for a stale zero quote',async()=>{
  const paid=vi.fn();
  const r=await handleSajuNarrativeServiceHttpV1(new Request('https://myeongha.invalid/api/saju/narrative/checkout',{
   method:'POST',headers:{'content-type':'application/json'},
   body:JSON.stringify({productId:'wealth.base',chargeMode:'zero-krw'}),
  }),{checkout:{purchase:paid},identityVerifier:{verifyRequestIdentity:async()=>({kind:'member',verifiedAuthUserId:id(1)})}});
  expect(r.status).toBe(503);expect(paid).not.toHaveBeenCalled();
 });
 it('only advertises temporary zero charge when a checkout and availability port both exist',async()=>{
  const request=()=>new Request('https://myeongha.invalid/api/saju/narrative/catalog');
  const identityVerifier={verifyRequestIdentity:async()=>null};
  const quote=async()=>['wealth.base','bogus','wealth.base'];
  const a=await handleSajuNarrativeServiceHttpV1(request(),{identityVerifier,zeroCheckoutProducts:quote});
  expect((await a.json()).temporaryCheckout).toBeUndefined();
  const b=await handleSajuNarrativeServiceHttpV1(request(),{identityVerifier,zeroCheckoutProducts:quote,
   zeroCheckout:{purchase:vi.fn()}});
  const json=await b.json();
  expect(json.temporaryCheckout).toEqual({chargeKrw:0,productIds:['wealth.base']});
  expect(json.release.salesEnabled).toBe(false);
 });
 it('accepts normal product selection without an invitation and dispatches only after commit',async()=>{
  const x=setup();const r=await x.run({productId:'wealth.base'});
  expect(x.issuerReady).toHaveBeenCalledWith('wealth.base');
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ok:true,data:{readingId:id(4),productId:'wealth.base',phase:'queued',amountKrw:0}});
  expect(x.query).toHaveBeenCalledWith(expect.stringContaining('cmd_saju_member_zero_checkout'),[id(2),id(3),'wealth.base']);
  expect(x.calls.slice(-2)).toEqual(['COMMIT','WAKE']);
  expect(r.headers.get('cache-control')).toContain('no-store');
 });
 it('sets the selected report language only inside the authenticated checkout transaction',async()=>{
  const x=setup({directTrial:true});const r=await x.run({productId:'wealth.base',reportLocale:'ja-JP'});
  expect(r.status).toBe(200);
  expect(x.query).toHaveBeenCalledWith("select pg_catalog.set_config('myeongha.report_locale',$1,true)",['ja-JP']);
  expect(x.calls.slice(-2)).toEqual(['COMMIT','WAKE']);
 });
 it('uses the separate trial transaction without changing ordinary checkout',async()=>{
  const x=setup({directTrial:true}); const r=await x.run({productId:'wealth.base'});
  expect(r.status).toBe(200);
  expect(x.query).toHaveBeenCalledWith(expect.stringContaining('cmd_saju_direct_trial_checkout'),[id(2),id(3),'wealth.base']);
  expect(x.calls.some(s=>s.includes('cmd_saju_member_zero_checkout'))).toBe(false);
  expect(x.calls.slice(-2)).toEqual(['COMMIT','WAKE']);
 });
 it('does not accept client amount or an invitation field',async()=>{
  const x=setup();
  for(const extra of [{amountKrw:0},{inviteCode:'x'}])
   expect((await x.run({productId:'wealth.base',...extra})).status).toBe(400);
  expect(x.query).not.toHaveBeenCalled();
 });
 it('does not open to guest or unauthenticated requests',async()=>{
  const x=setup();
  expect((await x.run({productId:'wealth.base'},{kind:'guest'})).status).toBe(401);
  expect((await x.run({productId:'wealth.base'},null)).status).toBe(401);
  expect(x.query).not.toHaveBeenCalled();
 });
 it('refuses checkout while the live issuer is unavailable',async()=>{
  const x=setup({ready:false});
  expect((await x.run({productId:'wealth.base'})).status).toBe(503);
  expect(x.query).not.toHaveBeenCalled();expect(x.wake).not.toHaveBeenCalled();
 });
 it('does not commit a real order for an offer that lost its own issuer readiness',async()=>{
  const x=setup(); x.issuerReady.mockResolvedValueOnce(false);
  expect((await x.run({productId:'romance.base'})).status).toBe(503);
  expect(x.issuerReady).toHaveBeenCalledWith('romance.base');
  expect(x.query).not.toHaveBeenCalled(); expect(x.wake).not.toHaveBeenCalled();
 });
 it('never passes an ineligible selection or unavailable quote to a paid provider',async()=>{
  const x=setup({rows:false});
  expect((await x.run({productId:'wealth.base'})).status).toBe(404);
  expect(x.wake).not.toHaveBeenCalled();
 });
 it('requires the canonical self birth revision',async()=>{
  const x=setup({revision:''});
  expect((await x.run({productId:'wealth.base'})).status).toBe(409);
  expect(x.calls.some(s=>s.includes('cmd_saju_member_zero_checkout'))).toBe(false);
 });
 it('rolls back if persistence reports a nonzero amount',async()=>{
  const x=setup({amount:1});expect((await x.run({productId:'wealth.base'})).status).toBe(503);
  expect(x.calls).toContain('ROLLBACK');expect(x.wake).not.toHaveBeenCalled();
 });
 it('does not rerun an owned ready order',async()=>{
  const x=setup({phase:'ready'});expect((await x.run({productId:'wealth.base'})).status).toBe(200);
  expect(x.wake).not.toHaveBeenCalled();
 });
});
