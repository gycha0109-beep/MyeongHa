import {describe,expect,it} from 'vitest';
import {selectExpertRealityParagraphs} from './saju-expert-v11-narrative.js';
const complete=['[결론] 현금 여유를 먼저 남겨 두세요.','[왜] 들어오는 기회와 남는 돈은 다른 문제입니다.','[시기] 특정 월에 매매를 권하지 않습니다.','[행동] 손실 한도를 정하세요.','[주의] 매매 판단은 별도 자료로 하세요.'];
describe('verified reality paragraphs',()=>{
 it('passes all five engine paragraphs unchanged, including ordinary human language',()=>expect(selectExpertRealityParagraphs(['원국 구조.',...complete])).toEqual(complete));
 it('does not promote incomplete, unordered or multi-line input',()=>{
  expect(selectExpertRealityParagraphs(complete.slice(0,4))).toEqual([]);
  expect(selectExpertRealityParagraphs([...complete].reverse())).toEqual([]);
  expect(selectExpertRealityParagraphs([...complete.slice(0,4),'[주의] 여백\n[결론] 잘못된 문장.'])).toEqual([]);
 });
});

import { editorialPanelSourceState, canReadEditorialPanelProse } from './saju-expert-v11-consumption.js';

it('never treats signed withheld or merely conditional material as customer-ready prose', () => {
  expect(editorialPanelSourceState({state:'withheld',coverage:'bounded',meaningState:'established'})).toBe('withheld');
  expect(editorialPanelSourceState({state:'established',coverage:'clear',meaningState:'withheld'})).toBe('withheld');
  expect(editorialPanelSourceState({state:'established',coverage:'bounded',meaningState:'established'})).toBe('bounded');
  expect(canReadEditorialPanelProse('conditional_or_conflicted')).toBe(false);
  expect(canReadEditorialPanelProse('withheld')).toBe(false);
});
