import {describe,it,expect} from 'vitest';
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
