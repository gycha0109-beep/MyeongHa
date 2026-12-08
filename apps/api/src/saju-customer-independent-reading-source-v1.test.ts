import {describe,it,expect} from 'vitest';
import {projectCustomerIndependentReadingSourceV1} from './saju-customer-independent-reading-source-v1.js';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
const enabled=process.env.MYEONGHA_INDEPENDENT_READING_REAL==='explicit-local-only';
const subject={personRef:'synthetic-a',birth:{calendarType:'solar' as const,date:{year:1974,month:2,day:6},time:{known:true as const,hour:4,minute:30},sexForTraditionalCalculation:'male' as const}};
const target={personRef:'synthetic-b',birth:{calendarType:'solar' as const,date:{year:1987,month:5,day:29},time:{known:true as const,hour:22,minute:30},sexForTraditionalCalculation:'female' as const}};
const referenceDateTime='2026-12-01T00:00:00.000Z',period={startMonth:{year:2026,month:12},monthCount:1};
describe('independent editorial source',()=>{
 it.skipIf(!enabled).each([['relationship','colleague'],['compatibility','romantic_partner']] as const)('maps real native pair sections for %s',(productId,relationshipContext)=>{
  const result=projectCustomerIndependentReadingSourceV1({productId,subject,target,relationshipContext,period,referenceDateTime,requestId:'synthetic-'+productId});
  expect(result.scope).toBe('pair');
  expect(result.charts).toHaveLength(2);
  expect(result.sections.map(s=>s.title)).toEqual(getEditorialProductV2(productId).sections.map(s=>s.title));
  for(const section of result.sections)expect(section.sourceIds.every(id=>result.sources.some(s=>s.id===id))).toBe(true);
  expect(result.maySell).toBe(false);
  console.log('INDEPENDENT_NATIVE_PAIR '+JSON.stringify({productId,sections:result.sections.length,sourceIds:result.sources.map(s=>s.id)}));
 },180000);
 it.skipIf(!enabled)('maps real native monthly themes and period frames',()=>{
  const result=projectCustomerIndependentReadingSourceV1({productId:'month',subject,period,referenceDateTime,requestId:'synthetic-month'});
  expect(result.scope).toBe('single');
  expect(result.sections.map(s=>s.title)).toEqual(getEditorialProductV2('month').sections.map(s=>s.title));
  for(const section of result.sections)expect(section.sourceIds.every(id=>result.sources.some(s=>s.id===id))).toBe(true);
  expect(result.sources.some(s=>s.id==='general:monthly')).toBe(true);
  console.log('INDEPENDENT_NATIVE_MONTH '+JSON.stringify({sections:result.sections.length,sourceIds:result.sources.map(s=>s.id)}));
 },180000);
});

it.skipIf(!enabled)('maps actual twelve-month annual themes and frames',()=>{
 const annual={startMonth:{year:2026,month:1},monthCount:12};
 const result=projectCustomerIndependentReadingSourceV1({productId:'year',subject,period:annual,referenceDateTime,requestId:'synthetic-year'});
 expect(result.sections.map(s=>s.title)).toEqual(getEditorialProductV2('year').sections.map(s=>s.title));
 expect(result.sections.every(s=>s.sourceIds.every(id=>result.sources.some(x=>x.id===id)))).toBe(true);
 expect(result.sources.some(s=>s.id==='general:annual')).toBe(true);
 console.log('INDEPENDENT_NATIVE_YEAR '+JSON.stringify({sections:result.sections.length,period:result.period,sourceIds:result.sources.map(s=>s.id)}));
},240000);