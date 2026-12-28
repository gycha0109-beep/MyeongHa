import { MyeongHaApiClientErrorV1, type MyeongHaApiClientV1, type MemberSessionV1 } from '@myeongha/api-client';

import { mobileMemberIdentityHintV1 } from '../../core/auth/mobile-member-identity-hint';

export const FREE_CHAT_PEOPLE = ['seyeon','seorin','yeoul','baekheon','rahyeon','mira','taegyeom','yunho','doyoon'] as const;
export type FreeChatPerson = typeof FREE_CHAT_PEOPLE[number];
export type FreeChatRequest = Readonly<{id:string;threadId:string;character:FreeChatPerson;text:string}>;
export type FreeChatMessage = Readonly<{role:'user'|'assistant';text:string;char:FreeChatPerson;engineHash?:string}>;
export type FreeChatThread = Readonly<{id:string;label:string;messages:FreeChatMessage[]}>;
export type FreeChatState = Readonly<{balance:number;threads:FreeChatThread[];creditPolicy:{answerCredits:number;newUserFreeCredits:number;packages:{credits:number;priceKrw:number}[];checkoutEnabled:false}}>;
type Client = Pick<MyeongHaApiClientV1,'requestData'>;
type Session = {read():Promise<MemberSessionV1|null>;withMemberBearer<T>(fn:(bearer:string)=>Promise<T>):Promise<T>};
const record=(v:unknown):Record<string,unknown>=>{if(typeof v!=='object'||v===null||Array.isArray(v))throw Error('INVALID_RESPONSE');return v as Record<string,unknown>};
const integer=(v:unknown)=>{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0)throw Error('INVALID_RESPONSE');return v};
const str=(v:unknown)=>{if(typeof v!=='string')throw Error('INVALID_RESPONSE');return v};
const person=(v:unknown):FreeChatPerson=>{const key=v==='doyun'?'doyoon':v;if(typeof key!=='string'||!FREE_CHAT_PEOPLE.includes(key as FreeChatPerson))throw Error('INVALID_RESPONSE');return key as FreeChatPerson};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const array=(v:unknown):unknown[]=>{if(!Array.isArray(v))throw Error('INVALID_RESPONSE');return v};
export function parseFreeChatThread(v:unknown):FreeChatThread{
 const t=record(v), id=str(t.id);if(!uuid.test(id))throw Error('INVALID_RESPONSE');
 return {id,label:str(t.label),messages:array(t.messages).map(v=>{const m=record(v);if(m.role!=='user'&&m.role!=='assistant')throw Error('INVALID_RESPONSE');return {role:m.role,text:str(m.text),char:person(m.char),...(typeof m.engineHash==='string'?{engineHash:m.engineHash}:{})}})};
}
export function parseFreeChatState(v:unknown):FreeChatState{
 const s=record(v),p=record(s.creditPolicy),answerCredits=integer(p.answerCredits);
 if(!answerCredits||p.checkoutEnabled!==false)throw Error('INVALID_RESPONSE');
 return {balance:integer(s.balance),threads:array(s.threads).map(parseFreeChatThread),creditPolicy:{answerCredits,newUserFreeCredits:integer(p.newUserFreeCredits),packages:array(p.packages).map(v=>{const o=record(v);return {credits:integer(o.credits),priceKrw:integer(o.priceKrw)}}),checkoutEnabled:false}};
}
export function reuseFreeChatRequest(pending:FreeChatRequest|null,threadId:string,character:FreeChatPerson,text:string,createId:()=>string):FreeChatRequest{
 const trimmed=text.trim();
 if(pending){if(pending.threadId!==threadId||pending.character!==character||pending.text!==trimmed)throw Error('PENDING_REQUEST');return pending;}
 if(!trimmed||trimmed.length>2000||!uuid.test(threadId))throw Error('INVALID_REQUEST');
 return {id:createId(),threadId,character,text:trimmed};
}
export function createNativeFreeChatService(client:Client,session:Session){
 async function call(owner:string,path:string,body?:Record<string,unknown>){
   const check=async(bearer?:string)=>{const current=await session.read();if(!owner||!current||mobileMemberIdentityHintV1(current)!==owner||(bearer!==undefined&&current.accessToken!==bearer))throw Error('OWNER_CHANGED')};
   await check();
   const data=await session.withMemberBearer(async bearer=>{await check(bearer);return client.requestData({path:'/api/free-chat'+path,method:body===undefined?'GET':'POST',credentials:'omit',bearer,...(body===undefined?{}:{body})})});
   await check();return data;
 }
 return {
  async resolveOwner(){
   const initial=await session.read();if(!initial)return null;
   const owner=mobileMemberIdentityHintV1(initial);if(!owner)throw Error('MEMBER_IDENTITY_UNAVAILABLE');
   if(initial.user.id===null){
    await session.withMemberBearer(async bearer=>{
     const current=await session.read();if(!current||mobileMemberIdentityHintV1(current)!==owner||current.accessToken!==bearer)throw Error('OWNER_CHANGED');
     const profile=record(await client.requestData({path:'/api/me',method:'GET',credentials:'omit',bearer}));
     if(profile.subjectKind!=='member'||profile.subjectStatus!=='active'||typeof profile.subjectId!=='string'||!profile.subjectId)throw Error('MEMBER_REQUIRED');
    });
    const after=await session.read();if(!after||mobileMemberIdentityHintV1(after)!==owner)throw Error('OWNER_CHANGED');
   }
   return owner;
  },
  async state(owner:string){return parseFreeChatState(await call(owner,'/state'))},
  async turn(owner:string,request:FreeChatRequest){const data=record(await call(owner,'/turn',{...request}));const thread=parseFreeChatThread(data.thread);if(thread.id!==request.threadId)throw Error('INVALID_RESPONSE');return {thread,balance:integer(data.balance)}},
  async rename(owner:string,id:string,title:string){return parseFreeChatState(await call(owner,'/thread/rename',{id,title}))},
  async remove(owner:string,id:string){return parseFreeChatState(await call(owner,'/thread/delete',{id}))}
 };
}
export function freeChatErrorCode(error:unknown):string{
 return error instanceof MyeongHaApiClientErrorV1?error.code:error instanceof Error?error.message:'UNKNOWN';
}
export function isConfirmedFreeChatRejection(code:string):boolean{
 return ['CREDIT_INSUFFICIENT','BIRTH_REQUIRED','BIRTH_CHANGED','CALCULATION_MISMATCH','SAJU_UNAVAILABLE','DELETED','CONFLICT','INVALID_REQUEST','RATE_LIMITED'].includes(code);
}
