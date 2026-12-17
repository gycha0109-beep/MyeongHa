import {purchaseNarrativeProductV1} from '../../packages/api-client/src/saju-narrative.js';
import type { NarrativeRehearsalPort, NarrativePairOptions } from '../../packages/api-client/src/narrative-rehearsal.js';
import { projectNarrativeReaderForAuthority, projectExpertV11Preview, EXPERT_V11_PREVIEW } from '../../packages/api-client/src/saju-narrative-surface.js';
import {projectIndependentLibrary,projectIndependentReader,projectIndependentOptions,type IndependentNarrativePort} from '../../packages/api-client/src/saju-independent-editorial-surface.js';
declare const __MYEONGHA_INDEPENDENT_EDITORIAL_UI__:boolean;
const independent:IndependentNarrativePort={
 async library(client,bearer){return projectIndependentLibrary(await client.requestData({method:'GET',path:'/__narrative_rehearsal/independent/library',bearer,credentials:'omit'}))},
 async options(client,bearer,id){return projectIndependentOptions(await client.requestData({method:'GET',path:'/__narrative_rehearsal/independent/options?productId='+id,bearer,credentials:'omit'}),id)},
 async consent(client,bearer,id,accept){await client.requestData({method:'POST',path:'/__narrative_rehearsal/independent/consent',bearer,body:{productId:id,accept},credentials:'omit'})},
 async purchase(client,bearer,id,consentId){await purchaseNarrativeProductV1(client,bearer,{productId:id,...(consentId?{consentId}:{})})},
 async generate(client,bearer,item){await client.requestData({method:'POST',path:'/__narrative_rehearsal/independent/'+(item.status==='retryable_failed'?'retry':'generate'),bearer,body:{productId:item.productId,readingId:item.readingId,...(item.status==='retryable_failed'?{jobId:item.jobId}:{})},credentials:'omit'})},
 async read(client,bearer,item){return projectIndependentReader(await client.requestData({method:'GET',path:'/__narrative_rehearsal/independent/reader?'+new URLSearchParams({productId:item.productId,readingId:item.readingId}),bearer,credentials:'omit'}),item)},
 async pdf(client,bearer,item){if(item.status!=='ready'||!item.retention?.pdfAvailable||item.retention.expired)throw Error('INDEPENDENT_PDF_UNAVAILABLE');return client.requestReadingPdf('/api/me?__myeongha_narrative_route=pdf&'+new URLSearchParams({productId:item.productId,readingId:item.readingId}),bearer)}
};
declare const __MYEONGHA_EDITORIAL_REHEARSAL__:boolean;
declare const __MYEONGHA_MANUAL_EDITORIAL_UI__:boolean;
export const narrativeRehearsal: NarrativeRehearsalPort = {
 manualReview:typeof __MYEONGHA_MANUAL_EDITORIAL_UI__!=='undefined'&&__MYEONGHA_MANUAL_EDITORIAL_UI__,
 editorialEnabled:typeof __MYEONGHA_EDITORIAL_REHEARSAL__!=='undefined'&&__MYEONGHA_EDITORIAL_REHEARSAL__,
 ...(typeof __MYEONGHA_INDEPENDENT_EDITORIAL_UI__!=='undefined'&&__MYEONGHA_INDEPENDENT_EDITORIAL_UI__?{independent}:{}),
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
