import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {SAJU_EXPERT_V11_PRODUCTS} from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import {NARRATIVE_SPECIALTIES} from '../../../packages/api-client/src/saju-narrative-surface.js';
import {prepareExpertReadingPdfV1} from './saju-expert-reading-pdf-v1.js';
import {renderPersonalReadingPdf} from './saju-personal-reading-pdf.js';
import {EXPERT_V11_NARRATIVE_VERSION,type ExpertV11Narrative} from './saju-expert-v11-narrative.js';
import {v3PeriodPolicy} from './saju-expert-v11-v3-adapter.js';
const fontPath=process.env.MYEONGHA_READING_PDF_FONT;
const catalog=[...NARRATIVE_SPECIALTIES.map(([domain])=>({domain,chapterId:null})),...SAJU_EXPERT_V11_PRODUCTS.map(p=>({domain:p.domain,chapterId:p.id}))];
const fixtures=(product:ExpertV11Narrative['product'],pair=false):ExpertV11Narrative=>({version:EXPERT_V11_NARRATIVE_VERSION,authority:'preview_only',product,scope:pair?'pair':'single',period:{startMonth:{year:2026,month:12},monthCount:12},sections:[{id:'test',title:'시험용 해설',perspective:pair?'pair':'subject',state:'limited',sourceState:'limited',paragraphs:['시험용 원문 보존을 검증합니다.','실제 고객 해설 또는 예측이 아닙니다.'],evidenceIds:[],unitRefs:[]}]});
describe('all current expert product PDF presentation contracts',()=>{
 it('has exactly nine base and 34 chapter identities, without activating sales',()=>{
  expect(NARRATIVE_SPECIALTIES).toHaveLength(9);expect(SAJU_EXPERT_V11_PRODUCTS).toHaveLength(34);expect(new Set(catalog.map(p=>p.domain+':'+p.chapterId)).size).toBe(43);
  for(const p of catalog){const policy=v3PeriodPolicy(p,undefined,12);expect(policy.productionAllowed).toBe(false);expect(policy.maySell).toBe(false);expect(policy.isolatedCandidate).toBe(p.chapterId===null||p.chapterId==="wealth.invest")}
 });
 for(const p of catalog)it.skipIf(!fontPath)('PDF '+p.domain+'/'+(p.chapterId??'base'),async()=>{
  const body=fixtures(p),doc=prepareExpertReadingPdfV1(body,'2026-12-08T00:00:00.000Z','2026-12-01T00:00:00.000Z');
  expect(doc.sections[0]?.paragraphs).toEqual(body.sections[0]!.paragraphs);expect(doc.periodLabel).toBe('2026년 12월 ~ 2027년 11월');expect(doc.preview).toBe(true);
  const pdf=await renderPersonalReadingPdf(doc,readFileSync(fontPath!));expect(pdf.subarray(0,5).toString()).toBe('%PDF-');expect(pdf.toString('latin1')).toContain('/ToUnicode');
 });
 for(const [chapter,context] of [['business.partner','colleague'],['romance.develop','romantic_partner'],['romance.develop','married_couple'],['marriage.conjugal','married_couple']] as const)it.skipIf(!fontPath)('pair '+chapter+' '+context,async()=>{
  const p=catalog.find(p=>p.chapterId===chapter)!;const body=fixtures(p,true),doc=prepareExpertReadingPdfV1(body,'2026-12-08T00:00:00.000Z','2026-12-01T00:00:00.000Z',context);
  expect(doc.sections[0]?.roleLabel).toBe('두 명식 비교');expect((await renderPersonalReadingPdf(doc,readFileSync(fontPath!))).subarray(0,5).toString()).toBe('%PDF-');
  expect(()=>prepareExpertReadingPdfV1(body,'2026-12-08T00:00:00.000Z','2026-12-01T00:00:00.000Z','unsupported')).toThrow();
 });
});
