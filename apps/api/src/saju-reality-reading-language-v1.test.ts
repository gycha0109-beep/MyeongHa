import {describe,expect,it} from 'vitest';
import {editorialProseExcerpts} from './saju-customer-editorial-content-v1.js';
import {SAJU_REALITY_READING_LANGUAGE_V1} from './saju-reality-reading-language-v1.js';
describe('reality reading language',()=>{
 it('keeps the precise solar-month period and response in a full source block',()=>{
  const paragraphs=['[결론] 조건을 다시 짜세요.','[왜] 비용과 담당자가 따로 움직입니다.','[시기] 2027년 3월 6일부터 3월 31일까지(계묘 월운).','[행동] 계약서의 비용 분담을 대조하세요.','[주의] 실제 분쟁을 보장하지 않습니다.'];
  expect(editorialProseExcerpts(paragraphs)).toEqual(paragraphs);
 });
 it('limits the instruction to approved material, not user tags',()=>{
  expect(SAJU_REALITY_READING_LANGUAGE_V1).toContain('승인된');
  expect(SAJU_REALITY_READING_LANGUAGE_V1).toContain('태그는 근거가 아니다');
 });
});
