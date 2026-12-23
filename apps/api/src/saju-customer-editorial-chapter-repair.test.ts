import {describe,it,expect} from 'vitest';
import {normalizeEditorialProviderOutput,structuredFormat} from './saju-customer-editorial-openrouter-v1.js';
import {hasCustomerEditorialJargon,customerEditorialEvidenceView} from './saju-customer-editorial-plain-language.js';

const prompt=JSON.stringify({chapterBasis:true,chapterEvidenceWire:true,sections:[
 {id:'business.01',evidenceIds:['E1','E2']},
 {id:'business.02',evidenceIds:['E3','E2']},
 {id:'business.03',evidenceIds:[]},
]});
describe('chapter-locked editorial writing',()=>{
 it('does not offer another chapter’s evidence to the model',()=>{
  const schema=structuredFormat(prompt).json_schema.schema;
  const wire=schema.properties.sectionsById as {properties:Record<string,{properties:{evidenceIds:{items:{enum?:string[]};maxItems?:number}}}>};
  expect(wire.properties['business.01']?.properties.evidenceIds.items.enum).toEqual(['E1','E2']);
  expect(wire.properties['business.02']?.properties.evidenceIds.items.enum).toEqual(['E3','E2']);
  expect(wire.properties['business.03']?.properties.evidenceIds.maxItems).toBe(0);
 });
 it('preserves approved references and body wording, never falls back to a different chapter',()=>{
  const body={sectionsById:{'business.02':{paragraphs:['정산 날짜를 확인하세요.'],evidenceIds:['E3']},'business.01':{paragraphs:['거래 조건을 확인하세요.'],evidenceIds:['E1']},'business.03':{paragraphs:['정보가 부족합니다.'],evidenceIds:[]}}};
  expect(normalizeEditorialProviderOutput(prompt,body)).toEqual({sections:[{...body.sectionsById['business.01'],id:'business.01'},{...body.sectionsById['business.02'],id:'business.02'},{...body.sectionsById['business.03'],id:'business.03'}]});
  expect(()=>normalizeEditorialProviderOutput(prompt,{sectionsById:{...body.sectionsById,'wrong.00':{}}})).toThrow('EDITORIAL_OUTPUT_OUTLINE');
  expect(()=>normalizeEditorialProviderOutput(prompt,{sectionsById:{...body.sectionsById,'business.01':{id:'business.02'}}})).toThrow('EDITORIAL_OUTPUT_OUTLINE');
 });
 it('keeps every month separate and never fills a missing month with invented prose',()=>{
  const months=Array.from({length:12},(_,i)=>'2027년 '+(i+1)+'월');
  const input=JSON.stringify({chapterEvidenceWire:true,sections:[{id:'business.time',evidenceIds:['E1'],monthOutline:months}]});
  const map=Object.fromEntries(months.map((m,i)=>[m,i===1?'계약 조항을 먼저 살펴보세요.':'']));
  const result=normalizeEditorialProviderOutput(input,{sectionsById:{'business.time':{paragraphs:['한 해의 흐름입니다.'],monthlyReadings:map,evidenceIds:['E1']}}}) as {sections:{paragraphs:string[]}[]};
  expect(result.sections[0]?.paragraphs).toHaveLength(13);
  expect(result.sections[0]?.paragraphs[2]).toBe('2027년 2월 — 계약 조항을 먼저 살펴보세요.');
  expect(result.sections[0]?.paragraphs.at(-1)).toBe('2027년 12월');
  const incomplete={...map};delete incomplete['2027년 3월'];
  const partial=normalizeEditorialProviderOutput(input,{sectionsById:{'business.time':{paragraphs:[],monthlyReadings:incomplete}}});
  expect(partial).toMatchObject({sections:[{paragraphs:months.map((m,i)=>i===1?m+' — 계약 조항을 먼저 살펴보세요.':m)}]});
  const repeated=normalizeEditorialProviderOutput(input,{sectionsById:{'business.time':{paragraphs:[],monthlyReadings:[{month:months[0],reading:'같은 흐름입니다.'},{month:months[1],reading:'같은 흐름입니다.'}]}}});
  expect(repeated).toMatchObject({sections:[{paragraphs:[months[0]+' — 같은 흐름입니다.',months[1]+' — 같은 흐름입니다.',...months.slice(2)]}]});
 });
 it('gives the writer plain-language evidence without mutating dates, status or original source IDs',()=>{
  const row={claimId:'verified-1',state:'conditional',from:'2027-06-05T05:00:00+09:00',pillar:'병오',paragraphs:['시주 천간의 갑 편재와 연주의 편인이 작용합니다.','세운에서 해당 국소 작용이 나타납니다.']};
  const view=customerEditorialEvidenceView(row);
  expect(row.paragraphs[0]).toContain('편재');
  expect(view).toMatchObject({claimId:row.claimId,state:row.state,from:row.from,pillar:'달력 주기 3-7'});
  expect(view.paragraphs).toHaveLength(2);
  expect(view.paragraphs.every(s=>!hasCustomerEditorialJargon(s))).toBe(true);
  expect(view.paragraphs[0]).toContain('외부 자원과 수입 기회');
 });
 it('allows ordinary Korean while still catching astrological labels',()=>{
  for(const text of ['어떤 사람일지 살펴보세요.','내가 맡을 일일지 먼저 생각해 보세요.','서로 지지해 주는 사람과 잘 맞습니다.','작업 일지를 작성해 보세요.','처음 세운 계획을 다시 읽어 보세요.','그때 세운 기준은 지금도 맞나요?'])expect(hasCustomerEditorialJargon(text)).toBe(false);
  for(const text of ['일지의 작용을 살핍니다.','지지 합을 확인합니다.','편재와 기근','편 재','올해 세운에서는 수입을 살핍니다.'])expect(hasCustomerEditorialJargon(text)).toBe(true);
 });
});
