import {describe,expect,it,vi} from 'vitest';
import {createNativeFreeChatService,parseFreeChatState,reuseFreeChatRequest} from '../apps/mobile/src/features/chat/native-free-chat-service';
const owner='test-owner',threadId='11111111-1111-4111-8111-111111111111',id='22222222-2222-4222-8222-222222222222';
const thread={id:threadId,label:'테스트',messages:[{role:'user',text:'질문',char:'doyun'},{role:'assistant',text:'응답',char:'doyoon',engineHash:'hash'}]};
const state={balance:20,threads:[thread],creditPolicy:{answerCredits:10,newUserFreeCredits:30,packages:[{credits:100,priceKrw:1500}],checkoutEnabled:false}};
const session=(userId:string)=>({user:{id:userId,email:null},accessToken:'test-token',refreshToken:'test-refresh',expiresAt:'2099-01-01T00:00:00Z',tokenType:'bearer' as const});
describe('native free chat server contract',()=>{
 it('uses member bearer without cookies, exact route and server balance/history',async()=>{
   const requestData=vi.fn().mockResolvedValueOnce(state).mockResolvedValueOnce({thread,balance:10});
   const auth={read:vi.fn().mockResolvedValue(session(owner)),withMemberBearer:async<T>(fn:(b:string)=>Promise<T>)=>fn('test-token')};
   const svc=createNativeFreeChatService({requestData},auth);
   expect((await svc.state(owner)).threads[0]?.messages[0]?.char).toBe('doyoon');
   const request={id,threadId,character:'seorin' as const,text:'질문'};
   expect((await svc.turn(owner,request)).balance).toBe(10);
   expect(requestData.mock.calls[1]?.[0]).toEqual({path:'/api/free-chat/turn',method:'POST',credentials:'omit',bearer:'test-token',body:request});
 });
 it('discards response when user changes during request', async()=>{
   const auth={read:vi.fn().mockResolvedValueOnce(session(owner)).mockResolvedValueOnce(session(owner)).mockResolvedValueOnce(session('other')),withMemberBearer:async<T>(fn:(b:string)=>Promise<T>)=>fn('test-token')};
   const svc=createNativeFreeChatService({requestData:vi.fn().mockResolvedValue(state)},auth);
   await expect(svc.state(owner)).rejects.toThrow('OWNER_CHANGED');
 });
 it('does not call API for a mismatched owner', async()=>{
   const requestData=vi.fn();
   const svc=createNativeFreeChatService({requestData},{read:async()=>session('other'),withMemberBearer:async<T>(fn:(b:string)=>Promise<T>)=>fn('test-token')});
   await expect(svc.state(owner)).rejects.toThrow('OWNER_CHANGED');expect(requestData).not.toHaveBeenCalled();
 });
 it('retries the exact request and blocks payload mutation',()=>{
   const make=vi.fn(()=>id),r=reuseFreeChatRequest(null,threadId,'seorin',' 질문 ',make);
   expect(reuseFreeChatRequest(r,threadId,'seorin','질문',make)).toBe(r);expect(make).toHaveBeenCalledTimes(1);
   expect(()=>reuseFreeChatRequest(r,threadId,'mira','질문',make)).toThrow('PENDING_REQUEST');
 });
 it('fails closed on malformed or unexpectedly enabled purchase policy',()=>{
   expect(()=>parseFreeChatState({...state,balance:-1})).toThrow('INVALID_RESPONSE');
   expect(()=>parseFreeChatState({...state,creditPolicy:{...state.creditPolicy,checkoutEnabled:true}})).toThrow('INVALID_RESPONSE');
 });
});
import {mobileMemberIdentityHintV1} from '../apps/mobile/src/core/auth/mobile-member-identity-hint';
const synthId='11111111-1111-4111-8111-111111111111',synthId2='22222222-2222-4222-8222-222222222222';
const jwt=(sub:string)=>'eyJhbGciOiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({sub,email:'fixture@example.test'})).toString('base64url')+'.fixtureSignature';
describe('nullable native member identity',()=>{
 it('keeps a previously authenticated Supabase session usable when user.id is omitted',async()=>{
   const token=jwt(synthId);
   const member={...session(owner),user:{id:null,email:null},accessToken:token};
   expect(mobileMemberIdentityHintV1(member)).toBe(synthId);
   const requestData=vi.fn().mockResolvedValue(state);
   const svc=createNativeFreeChatService({requestData},{read:async()=>member,withMemberBearer:async<T>(fn:(b:string)=>Promise<T>)=>fn(token)});
   expect((await svc.state(synthId)).balance).toBe(20);
   expect(requestData.mock.calls[0]?.[0]).toMatchObject({path:'/api/free-chat/state',bearer:token,credentials:'omit'});
 });
 it('rejects mismatching declared identity and token subject without disclosing token',()=>{
   expect(mobileMemberIdentityHintV1({...session(synthId2),accessToken:jwt(synthId)})).toBeNull();
   expect(mobileMemberIdentityHintV1({...session(owner),user:{id:null,email:null},accessToken:'not-a-jwt'})).toBeNull();
 });
 it('prevents accidentally sending a different bearer after a stored account switch',async()=>{
   const member={...session(owner),user:{id:null,email:null},accessToken:jwt(synthId)};
   const requestData=vi.fn();
   const svc=createNativeFreeChatService({requestData},{read:async()=>member,withMemberBearer:async<T>(fn:(b:string)=>Promise<T>)=>fn(jwt(synthId2))});
   await expect(svc.state(synthId)).rejects.toThrow('OWNER_CHANGED');
   expect(requestData).not.toHaveBeenCalled();
 });
});
describe('server verification for a member with omitted user.id',()=>{
 it('verifies member authority on /api/me before loading shared credits, accepting 100 million',async()=>{
  const token=jwt(synthId),member={...session(owner),accessToken:token,user:{id:null,email:null}};
  const requestData=vi.fn().mockResolvedValueOnce({subjectId:synthId2,subjectKind:'member',subjectStatus:'active'}).mockResolvedValueOnce({...state,balance:100_000_000});
  const svc=createNativeFreeChatService({requestData},{read:async()=>member,withMemberBearer:async<T>(fn:(b:string)=>Promise<T>)=>fn(token)});
  const resolved=await svc.resolveOwner();expect(resolved).toBe(synthId);
  expect((await svc.state(resolved!)).balance).toBe(100_000_000);
  expect(requestData.mock.calls.map(c=>c[0].path)).toEqual(['/api/me','/api/free-chat/state']);
 });
 it('rejects a server profile that is not an active member',async()=>{
  const token=jwt(synthId),member={...session(owner),accessToken:token,user:{id:null,email:null}};
  const requestData=vi.fn().mockResolvedValue({subjectId:synthId2,subjectKind:'guest',subjectStatus:'active'});
  const svc=createNativeFreeChatService({requestData},{read:async()=>member,withMemberBearer:async<T>(fn:(b:string)=>Promise<T>)=>fn(token)});
  await expect(svc.resolveOwner()).rejects.toThrow('MEMBER_REQUIRED');
 });
});
