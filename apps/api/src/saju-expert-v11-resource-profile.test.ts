import {describe,it,expect} from 'vitest';
import {v3ResourceProfile,EXPERT_V11_V3_REQUEST,type V3Request} from './saju-expert-v11-v3-adapter.js';
const q:V3Request={version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',requestId:'resource-fixture',attemptId:'fixture',requesterRef:'fixture',referenceDateTime:'2026-12-01T00:00:00.000Z',period:{startMonth:{year:2026,month:12},monthCount:12},subject:{personRef:'fixture',birthRevisionId:'fixture',birth:{calendarType:'solar',date:{year:1974,month:2,day:6},time:{known:true,hour:4,minute:30},sexForTraditionalCalculation:'male'}},domains:['wealth'],chapters:['wealth.invest']};
describe('bounded resource trial',()=>{
 it('reduces admission only for measured isolated business generation',()=>{
  const business={...q,domains:['business'],chapters:['business.aptitude']} as V3Request;
  expect(v3ResourceProfile(business,'generate',true,true)).toMatchObject({name:'indexed-business-local',startFreeBytes:3.25*2**30,runningFreeBytes:1.5*2**30,heapMiB:2560});
  expect(v3ResourceProfile(business,'generate',true,false).startFreeBytes).toBe(4*2**30);
  expect(v3ResourceProfile(q,'generate',true,true).startFreeBytes).toBe(4*2**30);
  expect(v3ResourceProfile(business,'replay',true,true).startFreeBytes).toBe(8*2**30);
 });

 it('keeps the default and limits the opt-in trial to one 12-month domain generation',()=>{
  expect(v3ResourceProfile(q,'generate',false)).toMatchObject({name:'legacy-conservative',startFreeBytes:8*2**30,heapMiB:9000});
  expect(v3ResourceProfile(q,'generate',true)).toMatchObject({name:'bounded-12m-trial',startFreeBytes:4*2**30,runningFreeBytes:2*2**30,heapMiB:3072});
  for(const operation of ['replay','field'] as const)expect(v3ResourceProfile(q,operation,true).name).toBe('legacy-conservative');
  for(const months of [1,36,60,120])expect(v3ResourceProfile({...q,period:{...q.period,monthCount:months}},'generate',true).name).toBe('legacy-conservative');
  expect(v3ResourceProfile({...q,target:{...q.subject,relationshipContext:'colleague'}},'generate',true).name).toBe('legacy-conservative');
  expect(v3ResourceProfile({...q,domains:['wealth','career']},'generate',true).name).toBe('legacy-conservative');
  expect(v3ResourceProfile({...q,chapters:[]},'generate',true).name).toBe('legacy-conservative');
  expect(v3ResourceProfile({...q,chapters:['wealth.invest','wealth.invest']},'generate',true).name).toBe('legacy-conservative');
  expect(v3ResourceProfile(undefined,'generate',true).name).toBe('legacy-conservative');
 });
});
