import {describe,expect,it} from 'vitest';
import {editorialRealityMonthlyPlan,editorialRealityHighlights} from './saju-reality-editorial-timing-v2.js';
const occurrence='occurrence/monthly/imp';
const e={code:'renegotiate',cycle:'monthly',pillar:'임인',sourcePillar:'임인',occurrence,from:'2027-02-04T01:46:00.000Z',untilExclusive:'2027-03-05T19:40:00.000Z',reason:'경신과 임인의 인·신 충(비견·편재)',factRefs:['pillars.day','frame-proof'],conclusion:'복붙 금지',action:'복붙 금지'};
const rows=Array.from({length:12},(_,i)=>({month:'2027년 '+(i+1)+'월',timing:i===1||i===2?[e]:[],highlight:i===1}));
describe('monthly editorial facts',()=>{
 it('retains both overlaps with their source dates, without assigning behaviors',()=>{
  const plan=editorialRealityMonthlyPlan(rows);
  expect(plan).toHaveLength(12);
  expect(plan[1]!.facts[0]).toMatchObject({occurrence,from:e.from,untilExclusive:e.untilExclusive,reason:e.reason});
  expect(plan[2]!.facts[0]).toMatchObject({occurrence,from:e.from,untilExclusive:e.untilExclusive,reason:e.reason});
  expect(plan[0]!.facts).toEqual([]);
  expect(JSON.stringify(plan)).not.toContain('복붙 금지');
 });
 it('does not reinterpret evidence for a nonoverlapping month',()=>{
  expect(editorialRealityMonthlyPlan(rows.map((r,i)=>i===0?{...r,timing:[e]}:r))[0]?.facts).toEqual([]);
 });
 it('carries highlights as dates and reasons, not model catchphrases',()=>{
  expect(editorialRealityHighlights([e])[0]).toMatchObject({from:e.from,untilExclusive:e.untilExclusive,reason:e.reason});
  expect(JSON.stringify(editorialRealityHighlights([e]))).not.toContain('복붙 금지');
 });
});
