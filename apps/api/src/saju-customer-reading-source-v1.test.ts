import {describe,it,expect} from 'vitest';
import {SAJU_EDITORIAL_PRODUCTS_V2,getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {prepareCustomerBusinessPartnerPreviewV1,projectCustomerReadingSourceV1} from './saju-customer-reading-source-v1.js';
import {buildCustomerCharacterFirstPreviewV1} from './saju-customer-character-writing-v1.js';
import {bindBusinessPartnerSelectionV1,assertBusinessPartnerInput,BUSINESS_PARTNER_ROLES,projectCustomerBusinessPartnerSourceV1,type BusinessPartnerRequest} from './saju-customer-independent-reading-source-v1.js';

const enabled=process.env.MYEONGHA_CUSTOMER_READING_SOURCE_REAL==='explicit-local-only';
const subject={personRef:'synthetic-a',birth:{calendarType:'solar' as const,date:{year:1974,month:2,day:6},time:{known:true as const,hour:4,minute:30},sexForTraditionalCalculation:'male' as const}};
const target={personRef:'synthetic-b',birth:{calendarType:'solar' as const,date:{year:1987,month:5,day:29},time:{known:true as const,hour:22,minute:30},sexForTraditionalCalculation:'female' as const}};
const referenceDateTime='2026-12-01T00:00:00.000Z';
const monthPeriod={startMonth:{year:2026,month:12},monthCount:1};
const yearPeriod={startMonth:{year:2026,month:1},monthCount:12};

describe('customer chapter source contract',()=>{
 it('uses the approved 45-product and 253-chapter catalog as its only outline',()=>{
  expect(SAJU_EDITORIAL_PRODUCTS_V2).toHaveLength(45);
  expect(SAJU_EDITORIAL_PRODUCTS_V2.flatMap(p=>p.sections)).toHaveLength(253);
  expect(SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.route==='specialist')).toHaveLength(40);
  expect(SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.route==='seasonal')).toHaveLength(1);
  expect(SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.route==='pair')).toHaveLength(2);
  expect(SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.route==='temporal')).toHaveLength(2);
  for(const product of SAJU_EDITORIAL_PRODUCTS_V2){
   expect(product.sections.map(s=>s.id).every(id=>id.length>0)).toBe(true);
   expect(product.sections.every(s=>s.title.trim().length>0&&s.sources.length>0)).toBe(true);
  }
 });
 it.skipIf(!enabled).each([['relationship','colleague'],['compatibility','romantic_partner']] as const)('connects %s to its existing native pair source and approved chapters',(productId,relationshipContext)=>{
  const result=projectCustomerReadingSourceV1({productId,independent:{subject,target,relationshipContext,period:monthPeriod,referenceDateTime,requestId:'customer-'+productId}});
  expect(result.scope).toBe('pair');
  expect(result.chapters.map(x=>x.title)).toEqual(getEditorialProductV2(productId).sections.map(x=>x.title));
  expect(result.chapters.every(x=>x.coverage==='linked')).toBe(true);
  expect(result.sourceAuthority).toBe('isolated_research_preview');
  expect(result.maySell).toBe(false);
  const writing=buildCustomerCharacterFirstPreviewV1(result);
  expect(writing.character).toBe(result.character);
  expect(writing.source.sections.map(s=>s.id)).toEqual(result.chapters.map(s=>s.id));
  expect(writing.source.sourceHash).toBe(result.sourceHash);
  expect(writing.providerCalls).toBe(0);
  expect(result.coverageSummary.totalChapters).toBe(result.chapters.length);
 },180000);
 it.skipIf(!enabled)('connects the annual product to twelve months of native themes and frames',()=>{
  const result=projectCustomerReadingSourceV1({productId:'year',independent:{subject,period:yearPeriod,referenceDateTime,requestId:'customer-year'}});
  expect(result.period).toEqual(yearPeriod);
  expect(result.chapters.map(x=>x.title)).toEqual(getEditorialProductV2('year').sections.map(x=>x.title));
  expect(result.chapters.every(x=>x.evidenceIds.length>0)).toBe(true);
  expect(result.sourceAuthority).toBe('isolated_research_preview');
  expect(result.maySell).toBe(false);
  const writing=buildCustomerCharacterFirstPreviewV1(result);
  expect(writing.character).toBe(result.character);
  expect(writing.source.sections.map(s=>s.id)).toEqual(result.chapters.map(s=>s.id));
  expect(writing.source.sourceHash).toBe(result.sourceHash);
  expect(writing.providerCalls).toBe(0);
 },240000);
 it.skipIf(!enabled)('connects the monthly product to its actual monthly frames',()=>{
  const result=projectCustomerReadingSourceV1({productId:'month',independent:{subject,period:monthPeriod,referenceDateTime,requestId:'customer-month'}});
  expect(result.period).toEqual(monthPeriod);
  expect(result.chapters.map(x=>x.title)).toEqual(getEditorialProductV2('month').sections.map(x=>x.title));
  expect(result.chapters.every(x=>x.evidenceIds.length>0)).toBe(true);
  expect(result.sourceAuthority).toBe('isolated_research_preview');
  expect(result.maySell).toBe(false);
  const writing=buildCustomerCharacterFirstPreviewV1(result);
  expect(writing.character).toBe(result.character);
  expect(writing.source.sections.map(s=>s.id)).toEqual(result.chapters.map(s=>s.id));
  expect(writing.source.sourceHash).toBe(result.sourceHash);
  expect(writing.providerCalls).toBe(0);
 },180000);
 it.skipIf(!enabled)('connects all six seasonal health chapters to their native health records',()=>{
  const result=projectCustomerReadingSourceV1({productId:'health.seasonal',seasonal:{personRef:subject.personRef,birth:subject.birth,referenceDateTime,period:yearPeriod}});
  expect(result.period).toEqual(yearPeriod);
  expect(result.chapters.map(x=>x.title)).toEqual(getEditorialProductV2('health.seasonal').sections.map(x=>x.title));
  expect(result.chapters).toHaveLength(6);
  expect(result.chapters.every(x=>x.coverage==='linked'&&x.evidenceIds.length>0)).toBe(true);
  expect(result.sourceAuthority).toBe('isolated_research_preview');
  expect(result.maySell).toBe(false);
  const writing=buildCustomerCharacterFirstPreviewV1(result);
  expect(writing.character).toBe(result.character);
  expect(writing.source.sections.map(s=>s.id)).toEqual(result.chapters.map(s=>s.id));
  expect(writing.source.sourceHash).toBe(result.sourceHash);
  expect(writing.providerCalls).toBe(0);
 },240000);
});


describe('business partner existing native comparison',()=>{
 const q:BusinessPartnerRequest={subject:{personRef:'business-a',birth:{...subject.birth,date:{year:1971,month:1,day:31},time:{known:true,hour:9,minute:30}}},target:{personRef:'business-b',birth:{...target.birth,date:{year:1986,month:1,day:13},time:{known:true,hour:5,minute:30}}},referenceDateTime,period:monthPeriod,requestId:'business-pair-preview',roles:[{personRef:'business-a',roles:BUSINESS_PARTNER_ROLES},{personRef:'business-b',roles:BUSINESS_PARTNER_ROLES}],resourceArrangement:'shared'};
 it('rejects same-person, missing roles, unrelated roles and absent financial arrangement',()=>{
  expect(()=>assertBusinessPartnerInput(q)).not.toThrow();
  const selection={targetPersonId:q.target.personRef,subjectRoles:['capital'],targetRoles:['production'],resourceArrangement:'shared'};
  expect(bindBusinessPartnerSelectionV1(selection,q).roles).toEqual([{personRef:q.subject.personRef,roles:['capital']},{personRef:q.target.personRef,roles:['production']}]);
  expect(()=>bindBusinessPartnerSelectionV1({...selection,targetPersonId:'wrong'},q)).toThrow('BUSINESS_PARTNER_TARGET_MISMATCH');
  expect(()=>bindBusinessPartnerSelectionV1({...selection,subjectRoles:['capital','capital']},q)).toThrow('BUSINESS_PARTNER_ROLES_REQUIRED');
  expect(()=>assertBusinessPartnerInput({...q,target:q.subject})).toThrow('BUSINESS_PARTNER_TWO_PERSONS');
  expect(()=>assertBusinessPartnerInput({...q,roles:[]})).toThrow('BUSINESS_PARTNER_ROLE_AND_RESOURCE_REQUIRED');
  expect(()=>assertBusinessPartnerInput({...q,roles:[q.roles[0]!,{personRef:'unrelated',roles:['capital']}]})).toThrow('BUSINESS_PARTNER_ROLE_AND_RESOURCE_REQUIRED');
  expect(()=>assertBusinessPartnerInput({...q,resourceArrangement:undefined as never})).toThrow('BUSINESS_PARTNER_ROLE_AND_RESOURCE_REQUIRED');
 });
 it.skipIf(!enabled)('reuses native two-person business findings and does not invent joint timing',()=>{
  const result=projectCustomerBusinessPartnerSourceV1(q);
  expect(result.sections.map(s=>s.title)).toEqual(getEditorialProductV2('business.partner').sections.map(s=>s.title));
  const paired=result.sourceData.values.find(v=>v.id==='pair-comparison')!.value as unknown as {id:string;state:string;evidence:readonly {personRef:string}[]}[];
  expect(paired.some(f=>f.id.startsWith('business_compound_production_capital_')&&f.state==='established'&&new Set(f.evidence.map(e=>e.personRef)).size===2)).toBe(true);
  const aligned=result.sourceData.values.find(v=>v.id==='aligned-business-periods')!.value;
  expect(aligned.length).toBeGreaterThan(0);
  expect(aligned.every(x=>'relationshipEffect' in x&&x.relationshipEffect==='withheld')).toBe(true);
  expect(result.sourceData.jointPeriodJudgment).toBe('not_evaluated');
  expect(result.sections[3]?.coverage).not.toBe('linked');
  expect(result.maySell).toBe(false);
  const separate=projectCustomerBusinessPartnerSourceV1({...q,resourceArrangement:'separate'});
  const other=separate.sourceData.values.find(v=>v.id==='pair-comparison')!.value as unknown as {id:string}[];
  expect(other.some(f=>f.id.startsWith('business_compound_production_capital_'))).toBe(false);
  console.log('BUSINESS_PAIR_NATIVE_PASS '+JSON.stringify({shared:paired.length,separate:other.length,sections:result.sections.map(s=>({id:s.id,coverage:s.coverage})),pairState:result.sourceData.pairState}));
 },180000);
 it.skipIf(!enabled)('connects business pair to the same approved customer outline without granting release',()=>{
  const selection={targetPersonId:q.target.personRef,subjectRoles:BUSINESS_PARTNER_ROLES,targetRoles:BUSINESS_PARTNER_ROLES,resourceArrangement:'shared'} as const;
  const result=prepareCustomerBusinessPartnerPreviewV1(selection,q);
  expect(result.scope).toBe('pair');
  expect(result.chapters).toHaveLength(5);
  expect(result.chapters[3]?.missingSources).toContain('joint-business-period-judgment');
  expect(result.maySell).toBe(false);
  const writing=buildCustomerCharacterFirstPreviewV1(result);
  expect(writing.character).toBe(result.character);
  expect(writing.source.sections.map(s=>s.id)).toEqual(result.chapters.map(s=>s.id));
  expect(writing.source.sourceHash).toBe(result.sourceHash);
  expect(writing.providerCalls).toBe(0);
  expect(result.officialIssueAuthorized).toBe(false);
 },180000);

 it.skipIf(!enabled)('compares both business partners throughout twelve months',()=>{
  const result=projectCustomerBusinessPartnerSourceV1({...q,period:{startMonth:{year:2026,month:12},monthCount:12}});
  expect(result.period.monthCount).toBe(12);
  const aligned=result.sourceData.values.find(v=>v.id==='aligned-business-periods')!.value as unknown as {start:string;endExclusive:string;subject:{personRef:string;themes:readonly unknown[]};target:{personRef:string;themes:readonly unknown[]};relationshipEffect:string}[];
  expect(aligned.length).toBeGreaterThan(12);
  expect(aligned.every(x=>x.start<x.endExclusive&&x.subject.personRef===q.subject.personRef&&x.target.personRef===q.target.personRef&&x.relationshipEffect==='withheld')).toBe(true);
  expect(aligned.every((x,i)=>i===0||aligned[i-1]!.endExclusive===x.start)).toBe(true);
  expect(aligned.every(x=>x.subject.themes.length>0&&x.target.themes.length>0)).toBe(true);
  expect(result.sourceData.jointPeriodJudgment).toBe('not_evaluated');
  expect(result.sections[3]?.coverage).toBe('partial');
  expect(result.maySell).toBe(false);
  console.log('BUSINESS_PAIR_12M_PASS '+JSON.stringify({period:result.period,intervals:aligned.length,start:aligned[0]?.start,endExclusive:aligned.at(-1)?.endExclusive,sections:result.sections.map(s=>({id:s.id,coverage:s.coverage}))}));
 },300000);
});