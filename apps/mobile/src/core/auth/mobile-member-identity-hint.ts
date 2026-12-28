import type { MemberSessionV1 } from '@myeongha/api-client';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** Identity hints from a securely stored session, only for local cache separation.
 * Never used as proof of identity or sent as a subject selector. Each API still
 * requires the server-verified bearer. Native engines need not expose atob. */
function tokenSubject(token:string):string|null {
 try {
  const segments=token.split('.');
  if(segments.length!==3||!segments[0]||!segments[2])return null;
  const part=segments[1];
  if(!part||part.length>8192||!/^[A-Za-z0-9_-]+$/.test(part)||part.length%4===1)return null;
  const encoded=part.replace(/-/g,'+').replace(/_/g,'/');
  let buffer=0,bits=0,decoded='';
  for(const char of encoded){const n=alphabet.indexOf(char);if(n<0)return null;buffer=(buffer<<6)|n;bits+=6;if(bits>=8){bits-=8;decoded+=String.fromCharCode((buffer>>>bits)&255);buffer&=(1<<bits)-1}}
  const claims:unknown=JSON.parse(decoded);
  if(typeof claims!=='object'||claims===null||Array.isArray(claims))return null;
  const sub=(claims as {sub?:unknown}).sub;
  return typeof sub==='string'&&uuid.test(sub)?sub.toLowerCase():null;
 }catch{return null}
}
export function mobileMemberIdentityHintV1(session:MemberSessionV1|null):string|null{
 if(!session)return null;
 const declared=session.user.id;
 const tokenId=tokenSubject(session.accessToken);
 if(typeof declared==='string'&&declared.length>0){
  const id=uuid.test(declared)?declared.toLowerCase():declared;
  return tokenId&&id!==tokenId?null:id;
 }
 return tokenId;
}
