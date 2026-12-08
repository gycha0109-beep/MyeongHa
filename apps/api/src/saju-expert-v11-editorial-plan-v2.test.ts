import { describe,it,expect } from 'vitest';
import {generateKeyPairSync,randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {SAJU_EDITORIAL_PRODUCTS_V2,getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {SAJU_EXPERT_V11_PRODUCTS} from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import {admitExpertV11Product} from './saju-expert-v11-consumption.js';
import {assertEditorialScopeV2,editorialCoverageStateV2,editorialGroupHasSourceV2,editorialNativePathsV2,editorialReviewDayunPathsV2,editorialSourceRefAllowedV2,readStoredEditorialPlanV2} from './saju-expert-v11-editorial-plan-v2.js';
import {loadPinnedExpertV11V3,v3Trust,executeV3Child,v3TemporaryRoot,v3Cleanup,EXPERT_V11_V3_REQUEST,type V3Request} from './saju-expert-v11-v3-adapter.js';
import type {ChapterId,FieldRef} from './saju-expert-v11-service-adapter.js';

const products=SAJU_EDITORIAL_PRODUCTS_V2;
describe('approved editorial catalog',()=>{
 it('contains 45 products and 253 fixed headings, without legacy health duplicates or reunion',()=>{
  expect(products).toHaveLength(45);
  expect(products.filter(p=>p.kind==='base')).toHaveLength(9);
  expect(products.filter(p=>p.kind==='deep')).toHaveLength(32);
  expect(products.filter(p=>p.kind==='separate')).toHaveLength(4);
  const sections=products.flatMap(p=>p.sections);
  expect(sections).toHaveLength(253);
  expect(new Set(sections.map(s=>s.id)).size).toBe(253);
  expect(new Set(products.map(p=>p.id)).size).toBe(45);
  expect(products.filter(p=>['health.historical','health.balance','health.time','romance.reunion'].includes(p.id))).toHaveLength(0);
  for(const p of products){
   expect(p.sections.length).toBeGreaterThan(0);
   for(const s of p.sections){
    expect(s.title.trim()).not.toBe('');
    expect(s.sources.length).toBeGreaterThan(0);
    expect(s.engineIds.every(id=>p.engineIds.includes(id))).toBe(true);
   }
   expect(p.engineIds.every(id=>SAJU_EXPERT_V11_PRODUCTS.some(r=>r.id===id))).toBe(true);
   if(p.kind==='deep')expect(p.character).toBe(getEditorialProductV2(p.domain+'.base').character);
  }
  expect(getEditorialProductV2('relationship').character).toBe('doyun');
  expect(getEditorialProductV2('compatibility').character).toBe('rahyeon');
  expect(getEditorialProductV2('year').character).toBe('baekheon');
  expect(getEditorialProductV2('month').character).toBe('seyeon');
 });
 it('keeps internal engine product identifiers intact and isolates new seasonal and separate products',()=>{
  expect(SAJU_EXPERT_V11_PRODUCTS).toHaveLength(34);
  expect(getEditorialProductV2('health.seasonal').engineIds).toEqual(['health.historical','health.balance','health.time']);
  expect(getEditorialProductV2('health.seasonal').sections.map(s=>s.season)).toEqual(['all','spring','summer','autumn','winter','transition']);
  const req={domains:['wealth'],chapters:['wealth.acquire']} as V3Request;
  expect(()=>assertEditorialScopeV2(getEditorialProductV2('wealth.acquire'),{domain:'wealth',chapterId:'wealth.acquire'},req)).not.toThrow();
  expect(()=>assertEditorialScopeV2(getEditorialProductV2('wealth.manage'),{domain:'wealth',chapterId:'wealth.acquire'},req)).toThrow();
  expect(()=>assertEditorialScopeV2(getEditorialProductV2('compatibility'),{domain:'wealth',chapterId:'wealth.acquire'},req)).toThrow('EDITORIAL_SEPARATE_SOURCE_REQUIRED');
 });
});
describe('chapter evidence coverage',()=>{
 it('uses original selected chapter axis paths and only independent dayun records',()=>{
  const v={chapterId:'academic.learning',axes:[{paths:[{factPath:'natal:year:stem'}],records:[{layers:[{kind:'dayun'}],record:{recordRefs:['r']}},{layers:[{kind:'annual'}],record:{recordRefs:['a']}},{layers:[{kind:'dayun'},{kind:'annual'}],record:{recordRefs:['m']}}]}],edges:[]};
  const base={engineChapter:'academic.learning' as ChapterId,claimType:'EXPERT_CHAPTER_MEANING_REVIEW',value:v};
  expect(editorialNativePathsV2({...base,sourceGroup:'natal-structure'})).toEqual([['axes','0','paths']]);
  expect(editorialNativePathsV2({...base,sourceGroup:'dayun-changes'})).toEqual([['axes','0','records','0']]);
  expect(editorialNativePathsV2({...base,engineChapter:'academic.major',sourceGroup:'natal-structure'})).toEqual([]);
  expect(editorialNativePathsV2({...base,claimType:'EXPERT_HEALTH_CHAPTER',value:{chapter:'learning',stage:'core',text:'unrelated'},sourceGroup:'domain-judgment'})).toEqual([]);
 });
 it('uses the existing product relationship scope rather than accepting an arbitrary counterpart',()=>{
  const product=getEditorialProductV2('marriage.conjugal');
  const engineProduct={domain:'marriage',chapterId:'marriage.conjugal'} as const;
  const q={domains:['marriage'],chapters:['marriage.conjugal'],target:{relationshipContext:'married_couple'}} as V3Request;
  expect(()=>assertEditorialScopeV2(product,engineProduct,q)).not.toThrow();
  expect(()=>assertEditorialScopeV2(product,engineProduct,{...q,target:{...q.target!,relationshipContext:'colleague'}})).toThrow('EXPERT_V11_PAIR_SCOPE');
 });
 it('distinguishes a connected source, an explicit engine withholding and a missing connection',()=>{
  expect(editorialCoverageStateV2([])).toBe('needs_source');
  expect(editorialCoverageStateV2([
   {fieldIds:['a'],state:'source_linked_conditional',reason:null},
   {fieldIds:[],state:'source_linked_conditional',reason:null}
  ])).toBe('partial_source');
  expect(editorialCoverageStateV2([
   {fieldIds:['a'],state:'source_linked_conditional',reason:null},
   {fieldIds:['b'],state:'source_linked_conditional',reason:null}
  ])).toBe('source_available');
  expect(editorialGroupHasSourceV2({fieldIds:[],state:'withheld',reason:'Native evaluator recorded no confirmed relation; preserve withheld'})).toBe(false);
  expect(editorialCoverageStateV2([
   {fieldIds:['verified-withholding'],state:'withheld',reason:'Native evaluator recorded no confirmed relation; preserve withheld'}
  ])).toBe('source_available');
  expect(editorialCoverageStateV2([{fieldIds:[],state:'withheld',reason:'Native evaluator recorded no confirmed relation; preserve withheld'}])).toBe('needs_source');
  expect(editorialCoverageStateV2([
   {fieldIds:[],state:'withheld',reason:'No domain-specific native field supporting this section; do not infer'}
  ])).toBe('needs_source');
  expect(editorialCoverageStateV2([
   {fieldIds:['a'],state:'source_linked_conditional',reason:null},
   {fieldIds:[],state:'withheld',reason:'No domain-specific native field supporting this section; do not infer'}
  ])).toBe('partial_source');
 });
 it('allows chapterless source references only when they belong to the selected deep chapter',()=>{
  const ref={role:'subject',claimId:'claim-1',path:[],nativeClaimIndex:0,tokenHash:'0'.repeat(64),metadataHash:'1'.repeat(64)} as unknown as FieldRef;
  const deep=getEditorialProductV2('wealth.acquire');
  const base=getEditorialProductV2('wealth.base');
  const chapter='wealth.acquire' as ChapterId;
  expect(editorialSourceRefAllowedV2(ref,chapter,deep,new Set())).toBe(false);
  expect(editorialSourceRefAllowedV2(ref,chapter,deep,new Set(['subject:claim-1']))).toBe(true);
  expect(editorialSourceRefAllowedV2(ref,chapter,base,new Set())).toBe(true);
  expect(editorialSourceRefAllowedV2({...ref,chapterId:'wealth.manage' as ChapterId},chapter,base,new Set())).toBe(false);
  expect(editorialSourceRefAllowedV2({...ref,chapterId:chapter},chapter,deep,new Set())).toBe(true);
 });
 it('extracts only independent dayun frames from the existing seven-chapter research claim',()=>{
  const value={chapterId:'wealth.acquire',time:{independent:[
   {layers:[{kind:'dayun',pillar:'甲子'}],records:[{recordRefs:['dayun-1']}]},
   {layers:[{kind:'annual',pillar:'丙午'}],records:[{recordRefs:['annual-1']}]},
   {layers:[{kind:'dayun',pillar:'乙丑'},{kind:'annual',pillar:'丙午'}],records:[{recordRefs:['mixed-1']}]},
   {layers:[{kind:'dayun',pillar:'丙寅'}],records:[]}
  ]}};
  expect(editorialNativePathsV2({engineChapter:'wealth.acquire' as ChapterId,claimType:'EXPERT_SEVEN_CHAPTER_RESEARCH',value,sourceGroup:'dayun-changes'}))
   .toEqual([['time','independent','0']]);
  expect(editorialNativePathsV2({engineChapter:'wealth.manage' as ChapterId,claimType:'EXPERT_SEVEN_CHAPTER_RESEARCH',value,sourceGroup:'dayun-changes'})).toEqual([]);
 });
 it('uses only the selected chapter integration verdict as domain judgment',()=>{
  const value={chapterId:'career.promotion',meaningState:'withheld',recordRefs:[]};
  expect(editorialNativePathsV2({engineChapter:'career.promotion',claimType:'EXPERT_V11_PRODUCT_INTEGRATION',value,sourceGroup:'domain-judgment'})).toEqual([['meaningState']]);
  expect(editorialNativePathsV2({engineChapter:'career.change',claimType:'EXPERT_V11_PRODUCT_INTEGRATION',value,sourceGroup:'domain-judgment'})).toEqual([]);
  expect(editorialNativePathsV2({engineChapter:'career.promotion',claimType:'EXPERT_V11_PRODUCT_INTEGRATION',value,sourceGroup:'interactions'})).toEqual([]);
 });
 it('selects signed chapter review dayun-only rows without mixed scopes or unsupported records',()=>{
  const row={scope:'dayun',layers:[{kind:'dayun'}],record:{recordRefs:['r1']}};
  const mixed={...row,layers:[{kind:'dayun'},{kind:'annual'}]};
  const annual={...row,scope:'annual',layers:[{kind:'annual'}]};
  const empty={...row,record:{recordRefs:[]}};
  expect(editorialReviewDayunPathsV2({kind:'review-field',path:['time']},[{observations:[row,mixed,annual,empty]}])).toEqual([['0','observations','0']]);
  expect(editorialReviewDayunPathsV2({kind:'review-field',path:['temporal']},[{...row,valid:true},{...row,valid:false},mixed,annual])).toEqual([['0']]);
  expect(editorialReviewDayunPathsV2({path:['time']},[{observations:[row]}])).toEqual([]);
 });
 it('extracts dayun-only academic temporal frames and rejects annual/monthly frames',()=>{
  const value={chapterId:'academic.admission',researchEvidence:{temporal:{frames:[
   {scope:'dayun',records:[{recordRefs:['dayun-1']}]},
   {scope:'annual',records:[{recordRefs:['annual-1']}]},
   {layers:['occurrence/dayun/甲子'],records:[{recordRefs:['dayun-2']}]},
   {layers:['occurrence/dayun/甲子','occurrence/monthly/丙午'],records:[{recordRefs:['mixed-1']}]},
   {scope:'dayun',layers:['occurrence/dayun/甲子','occurrence/monthly/丙午'],records:[{recordRefs:['mixed-2']}]}
  ]}}};
  expect(editorialNativePathsV2({engineChapter:'academic.admission' as ChapterId,claimType:'EXPERT_ACADEMIC_FINAL',value,sourceGroup:'dayun-changes'}))
   .toEqual([['researchEvidence','temporal','frames','0'],['researchEvidence','temporal','frames','2']]);
 });
 it('uses exact verified dayun frame identity for independent career and business review rows',()=>{
  const record={key:'r',certainty:'confirmed',recordRefs:['r1'],claimIds:['c1']};
  const row={scope:'independent',frameId:'f',start:'2026-12-01',endExclusive:'2027-01-01',records:[record]};
  const frame={frameId:'f',start:row.start,endExclusive:row.endExclusive,dayunKnown:true,eligible:true,layers:[{kind:'dayun'}],records:[record]};
  const ref={kind:'review-field',path:['temporalFunctions']};
  expect(editorialReviewDayunPathsV2(ref,[row,{...row,records:[{...record,claimIds:['wrong']}]},{...row,scope:'combined'}],{scenarios:[{frames:[frame]}]})).toEqual([['0']]);
  expect(editorialReviewDayunPathsV2(ref,[row],{scenarios:[{frames:[{...frame,layers:[{kind:'dayun'},{kind:'annual'}]}]}]})).toEqual([]);
 });
 it('requires exact record and claim matches before connecting a health dayun statement',()=>{
  const value={chapterId:'health.historical',stage:'time',text:'대운 甲子의 흐름',recordRefs:['dayun-record-1']};
  const periodFrames={scenarios:[{frames:[{dayunKnown:true,layers:[{kind:'dayun'}],records:[{recordRefs:['dayun-record-1'],claimIds:['upstream-1']}]}]}]};
  expect(editorialNativePathsV2({engineChapter:'health.historical' as ChapterId,claimType:'EXPERT_HEALTH_CHAPTER',value,sourceGroup:'dayun-changes',upstreamClaimRefs:['upstream-1'],periodFrames}))
   .toEqual([['text'],['recordRefs']]);
  expect(editorialNativePathsV2({engineChapter:'health.historical' as ChapterId,claimType:'EXPERT_HEALTH_CHAPTER',value,sourceGroup:'dayun-changes',upstreamClaimRefs:['other-claim'],periodFrames})).toEqual([]);
  const annualFrames={scenarios:[{frames:[{dayunKnown:true,layers:[{kind:'annual'}],records:[{recordRefs:['dayun-record-1'],claimIds:['upstream-1']}]}]}]};
  expect(editorialNativePathsV2({engineChapter:'health.historical' as ChapterId,claimType:'EXPERT_HEALTH_CHAPTER',value,sourceGroup:'dayun-changes',upstreamClaimRefs:['upstream-1'],periodFrames:annualFrames})).toEqual([]);
 });
});
const enabled=process.env.MYEONGHA_EXPERT_V11_EDITORIAL_REAL==='explicit-local-only';
it.skipIf(!enabled)('uses actual signed engine archive for a selected original chapter',async()=>{
 const engine=loadPinnedExpertV11V3(),ek=generateKeyPairSync('ed25519'),rk=generateKeyPairSync('ed25519');
 const trust=v3Trust(ek.publicKey,rk.publicKey),root=v3TemporaryRoot(),directory=join(root,'delivery');
 const engineProduct={domain:'wealth',chapterId:'wealth.acquire'} as const;
 const subjectId=randomUUID(),attemptId=randomUUID();
 const request:V3Request={version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',requestId:randomUUID(),attemptId,requesterRef:subjectId,referenceDateTime:'2026-12-01T00:00:00.000Z',period:{startMonth:{year:2026,month:12},monthCount:1},subject:{personRef:subjectId,birthRevisionId:randomUUID(),birth:{calendarType:'solar',date:{year:1974,month:2,day:6},time:{known:true,hour:4,minute:30},sexForTraditionalCalculation:'male'}},domains:['wealth'],chapters:admitExpertV11Product(engineProduct).map(x=>x.id)};
 const authorization=engine.authorizeServiceRequest(request,trust,rk.privateKey);
 try{
  await executeV3Child({operation:'generate',directory,request,authorization},{trust,engineSigningKey:ek.privateKey,heartbeat:async()=>{}});
  const plan=readStoredEditorialPlanV2({engine,trust,authorization,request,engineProduct,editorialProductId:'wealth.acquire',directory});
  expect(plan.sections.map(s=>s.title)).toEqual(getEditorialProductV2('wealth.acquire').sections.map(s=>s.title));
  expect(plan.nativeTexts.length).toBeGreaterThan(0);
  expect(plan.fields.length).toBeGreaterThan(0);
  expect(plan.fields.every(f=>f.engineChapter==='wealth.acquire')).toBe(true);
  expect(plan.periodComplete).toBe(false);
  for(const s of plan.sections)expect(s.fieldIds.every(id=>plan.fields.some(f=>f.id===id))).toBe(true);
  console.log('EDITORIAL_NATIVE_RESULT '+JSON.stringify({product:plan.product.id,sections:plan.sections.map(s=>({id:s.id,coverage:s.coverage,fields:s.fieldIds.length})),fields:plan.fields.length,nativeTexts:plan.nativeTexts.length,coverage:plan.coverageSummary}));
 }finally{v3Cleanup(root)}
},240000);

