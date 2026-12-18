import {NARRATIVE_SPECIALTIES} from '../../../packages/api-client/src/saju-narrative-surface.js';
import {CHARACTER_RUNTIME_AUTHORING_V1} from '../../../packages/character-content/src/runtime-authoring-v1.js';
import {admitExpertV11Product,requireExpertV11} from './saju-expert-v11-consumption.js';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import type {ExpertV11Narrative} from './saju-expert-v11-narrative.js';
import type {PersonalReadingDocument} from './saju-personal-reading-pdf.js';

/** Presentation only: shares the existing V1.1 customer-facing specialist names.
 * Does not modify engine, product grants, supported scope or character assignments. */
export function prepareExpertReadingPdfV1(body:ExpertV11Narrative,issuedAt:string,referenceAt:string,relationshipContext?:string):PersonalReadingDocument{
 const products=admitExpertV11Product(body.product,relationshipContext);
 requireExpertV11((body.scope==='pair')===(relationshipContext!==undefined),'EXPERT_PDF_SCOPE_INVALID');
 const specialty=NARRATIVE_SPECIALTIES.find(x=>x[0]===body.product.domain);
 const character=CHARACTER_RUNTIME_AUTHORING_V1.find(x=>x.characterId===specialty?.[1])?.displayName;
 requireExpertV11(specialty&&character,'EXPERT_PDF_PRESENTATION_INVALID');
 const chapter=body.product.chapterId===null?undefined:products.find(p=>p.id===body.product.chapterId);
 const start=body.period.startMonth, count=body.period.monthCount;
 requireExpertV11(Number.isInteger(start.year)&&start.year>=1801&&start.year<=2299&&Number.isInteger(start.month)&&start.month>=1&&start.month<=12&&Number.isInteger(count)&&count>0&&count<=120,'EXPERT_PDF_PERIOD_INVALID');
 const end=new Date(Date.UTC(start.year,start.month-1+count-1,1));
 const periodLabel=start.year+'년 '+start.month+'월 ~ '+end.getUTCFullYear()+'년 '+(end.getUTCMonth()+1)+'월';
 if(body.editorial){
  const manuscript=body.editorial;
  requireExpertV11(body.scope==='single'&&body.period.monthCount===12&&manuscript.character===specialty[1],'EXPERT_PDF_EDITORIAL_SCOPE');
  return {title:getEditorialProductV2(manuscript.productId).title,character,issuedAt,referenceAt,periodLabel,preview:true,
   sections:manuscript.sections.map(s=>({title:s.title,summary:s.summary,paragraphs:s.paragraphs,keyPoint:s.keyPoint,reflectionQuestion:s.reflectionQuestion,...(s.basis?{basis:s.basis}:{})}))};
 }
 const labels={subject:'첫째 명식',pair:'두 명식 비교',subject_to_target:'첫째 명식 → 둘째 명식',target_to_subject:'둘째 명식 → 첫째 명식'} as const;
 return {title:specialty[2]+' · '+(chapter?.title??'기본 해설'),character,issuedAt,referenceAt,periodLabel,preview:true,
  sections:body.sections.map(s=>({title:s.title,paragraphs:s.paragraphs,...(body.scope==='pair'?{roleLabel:labels[s.perspective]}:{})}))};
}
