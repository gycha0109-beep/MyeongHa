import {describe,it,expect} from 'vitest';
import {generateKeyPairSync,randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {admitV3Spec} from './saju-expert-v11-v3-postgres.js';
import {EXPERT_V11_V3_VERSION,EXPERT_V11_V3_REQUEST,loadPinnedExpertV11V3,v3Trust,v3TemporaryRoot,v3Cleanup,executeV3Child,type V3Request} from './saju-expert-v11-v3-adapter.js';
import {SAJU_EXPERT_V11_PRODUCTS} from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import {projectCustomerSeasonalSourceV1} from './saju-customer-seasonal-source-v1.js';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
describe('season-specific native health source',()=>{
 it.skipIf(process.env.MYEONGHA_SEASONAL_REAL!=='explicit-local-only')('uses native solar-month boundaries and health records for all four seasons',()=>{
 const result=projectCustomerSeasonalSourceV1({personRef:'synthetic-seasonal',birth:{calendarType:'solar',date:{year:1974,month:2,day:6},time:{known:true,hour:4,minute:30},sexForTraditionalCalculation:'male'},referenceDateTime:'2026-12-01T00:00:00.000Z',period:{startMonth:{year:2026,month:12},monthCount:12}});
 expect(result.sections.map(s=>s.title)).toEqual(getEditorialProductV2('health.seasonal').sections.map(s=>s.title));
 for(const s of result.sections){
  if(['spring','summer','autumn','winter'].includes(s.season??'')){
   expect(s.selected.flatMap(r=>r.frames).length).toBeGreaterThan(0);
   expect(s.selected.flatMap(r=>r.frames).every(f=>f.season===s.season)).toBe(true);
  }
  for(const selected of s.selected){
   const r=result.sourceRows.find(r=>r.index===selected.scenario)!;
   expect(selected.healthClaimIds.every(id=>r.paragraphs.some(p=>p.claim.claimId===id))).toBe(true);
  }
 }
 expect(result.sections.find(s=>s.season==='transition')?.selected.flatMap(s=>s.transitions).length).toBeGreaterThan(0);
 console.log('SEASONAL_NATIVE_RESULT '+JSON.stringify(result.sections.map(s=>({title:s.title,season:s.season,coverage:s.coverage,frames:s.selected.reduce((n,r)=>n+r.frames.length,0),transitions:s.selected.reduce((n,r)=>n+r.transitions.length,0),claims:s.selected.reduce((n,r)=>n+r.healthClaimIds.length,0)}))));
 },240000)
});

describe('seasonal purchase and signed health source binding',()=>{
 it('admits only a distinct seasonal chapter purchase with the exact product ID',()=>{
  const spec={deliveryVersion:EXPERT_V11_V3_VERSION,readingId:randomUUID(),grantId:randomUUID(),specialtyId:'health' as const,target:{kind:'chapter' as const,chapterId:'health.seasonal'},birthRevisionId:randomUUID(),referenceDateTime:'2026-12-01T00:00:00.000Z',period:{startMonth:{year:2026,month:12},monthCount:12},editorialProductId:'health.seasonal'};
  expect(admitV3Spec(spec)).toEqual({domain:'health',chapterId:null});
  const {editorialProductId,...legacy}=spec;
  expect(()=>admitV3Spec(legacy)).toThrow();
  expect(()=>admitV3Spec({...spec,target:{kind:'base'}})).toThrow();
  expect(()=>admitV3Spec({...spec,target:{kind:'chapter',chapterId:'health.time'}})).toThrow();
  expect(()=>admitV3Spec({...spec,period:{...spec.period,monthCount:1}})).toThrow();
 });
 it.skipIf(process.env.MYEONGHA_SEASONAL_REAL!=='explicit-local-only')('matches the same signed health chart before admitting the seasonal source',async()=>{
  const engine=loadPinnedExpertV11V3(),engineKeys=generateKeyPairSync('ed25519'),requestKeys=generateKeyPairSync('ed25519');
  const trust=v3Trust(engineKeys.publicKey,requestKeys.publicKey);
  const q:V3Request={version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',requestId:randomUUID(),attemptId:randomUUID(),requesterRef:'seasonal-fixture',referenceDateTime:'2026-12-01T00:00:00.000Z',period:{startMonth:{year:2026,month:12},monthCount:12},subject:{personRef:randomUUID(),birthRevisionId:randomUUID(),birth:{calendarType:'solar',date:{year:1974,month:2,day:6},time:{known:true,hour:4,minute:30},sexForTraditionalCalculation:'male'}},domains:['health'],chapters:SAJU_EXPERT_V11_PRODUCTS.filter(p=>p.domain==='health').map(p=>p.id)};
  const authorization=engine.authorizeServiceRequest(q,trust,requestKeys.privateKey),root=v3TemporaryRoot();
  try{
   const directory=join(root,'delivery');
   const metrics=await executeV3Child({operation:'generate',directory,request:q,authorization},{trust,engineSigningKey:engineKeys.privateKey,heartbeat:async()=>{}});
   const delivery=engine.openStoredServiceDelivery(directory);
   expect(engine.verifyServiceReceipt(delivery.receipt,q,trust,authorization)).toBe(true);
   const seasonal=projectCustomerSeasonalSourceV1({personRef:q.subject.personRef,birth:q.subject.birth,referenceDateTime:q.referenceDateTime,period:q.period});
   expect(seasonal.snapshotId).toBe(metrics.projection.charts[0]?.snapshotId);
   expect(seasonal.calculationHash).toBe(metrics.projection.charts[0]?.calculationHash);
   expect(seasonal.sourceHash).toMatch(/^[a-f0-9]{64}$/u);
   expect(seasonal.sections.map(s=>s.id)).toEqual(getEditorialProductV2('health.seasonal').sections.map(s=>s.id));
  }finally{v3Cleanup(root)}
 },1200000);
});
