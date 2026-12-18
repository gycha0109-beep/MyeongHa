import {describe,expect,it} from 'vitest';
import {editorialProseExcerpts} from './saju-customer-editorial-content-v1.js';
import {editorialRealityMonthlyPlan} from './saju-reality-editorial-timing-v2.js';
import {SAJU_REALITY_READING_LANGUAGE_V1} from './saju-reality-reading-language-v1.js';
describe('reality reading language',()=>{
 it('keeps the precise solar-month period and response in a full source block',()=>{
  const paragraphs=['[결론] 조건을 다시 짜세요.','[왜] 비용과 담당자가 따로 움직입니다.','[시기] 2027년 3월 6일부터 3월 31일까지(계묘 월운).','[행동] 계약서의 비용 분담을 대조하세요.','[주의] 실제 분쟁을 보장하지 않습니다.'];
  expect(editorialProseExcerpts(paragraphs)).toEqual(paragraphs);
 });
 it('distinguishes the opening and closing of the same signed fact without adding a new event',()=>{
  const fact={code:'cashflow',cycle:'monthly',pillar:'기유',sourcePillar:'무인',occurrence:'stable-ref',from:'2027-02-05T00:00:00+09:00',untilExclusive:'2027-03-06T00:00:00+09:00',reason:'확인된 수입 통로',factRefs:['verified-source']};
  const months=Array.from({length:12},(_,i)=>({month:'2027년 '+(i+1)+'월',timing:i===1||i===2?[fact]:[]}));
  const plan=editorialRealityMonthlyPlan(months);
  expect(plan).toHaveLength(12);
  expect(plan[0]?.facts).toEqual([]);
  expect(plan[1]?.facts[0]).toMatchObject({calendarPhase:'opening',occurrence:fact.occurrence,visibleEndExclusive:'2027-02-28T15:00:00.000Z'});
  expect(plan[2]?.facts[0]).toMatchObject({calendarPhase:'closing',occurrence:fact.occurrence,visibleStart:'2027-02-28T15:00:00.000Z'});
 });
 it('limits the instruction to approved material, not user tags',()=>{
  expect(SAJU_REALITY_READING_LANGUAGE_V1).toContain('승인된');
  expect(SAJU_REALITY_READING_LANGUAGE_V1).toContain('태그는 근거가 아니다');
 });
});
