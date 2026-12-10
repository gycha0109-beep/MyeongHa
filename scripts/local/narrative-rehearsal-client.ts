import type { NarrativeRehearsalPort, NarrativePairOptions } from '../../packages/api-client/src/narrative-rehearsal.js';
import { projectNarrativeReaderForAuthority, projectExpertV11Preview, EXPERT_V11_PREVIEW } from '../../packages/api-client/src/saju-narrative-surface.js';
declare const __MYEONGHA_EDITORIAL_REHEARSAL__:boolean;
export const narrativeRehearsal: NarrativeRehearsalPort = {
 editorialEnabled:typeof __MYEONGHA_EDITORIAL_REHEARSAL__!=='undefined'&&__MYEONGHA_EDITORIAL_REHEARSAL__,
 enabled:true,
 async purchase(client,bearer,specialtyId,chapterId,readingId,consentId){
  await client.requestData({method:'POST',path:'/__narrative_rehearsal/purchase',bearer,body:{specialtyId,chapterId,readingId,...(consentId?{consentId}:{})},credentials:'omit'});
 },
 async pairOptions(client,bearer){
  try{
   const v=await client.requestData({method:'GET',path:'/__narrative_rehearsal/pair-options',bearer,credentials:'omit'}) as NarrativePairOptions;
   if(!v||typeof v.canConsent!=='boolean'||typeof v.canRevoke!=='boolean'||v.relationshipContext!=='romantic_partner'||(v.consentId!==null&&!(typeof v.consentId==='string'&&/^[a-f0-9-]{36}$/u.test(v.consentId))))return null;
   return v;
  }catch{return null}
 },
 async pairConsent(client,bearer,accept){
  await client.requestData({method:'POST',path:accept?'/__narrative_rehearsal/pair-consent':'/__narrative_rehearsal/pair-revoke',bearer,body:accept?{accept:true}:{},credentials:'omit'});
 },
 project(data,item){return item.engineVersion===EXPERT_V11_PREVIEW?projectExpertV11Preview(data,item):projectNarrativeReaderForAuthority(data,item,'preview_only')},
};
