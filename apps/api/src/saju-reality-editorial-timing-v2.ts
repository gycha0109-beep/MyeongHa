import {editorialMonthBounds,overlapsEditorialMonth} from './saju-editorial-calendar.js';
type Row=Record<string,unknown>;
const object=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v);
const ptypes=new Set(['foundation','cashflow','renegotiate','settlement','contact']);
const periodKey=/^(\d{4})년 (\d{1,2})월$/u;
function monthBounds(key:string){
 const m=key.match(periodKey);
 if(!m)return;
 const year=Number(m[1]),month=Number(m[2]);
 if(year<1800||year>2300||month<1||month>12)return;
 return editorialMonthBounds(year,month);
}
function asEvent(value:unknown){
 if(!object(value)||!ptypes.has(String(value.code))||!['monthly','annual','dayun'].includes(String(value.cycle))
  ||typeof value.pillar!=='string'||!/^[가-힣]{2}$/u.test(value.pillar)||typeof value.sourcePillar!=='string'||!/^[가-힣]{2}$/u.test(value.sourcePillar)
  ||typeof value.occurrence!=='string'||typeof value.from!=='string'||typeof value.untilExclusive!=='string'
  ||typeof value.reason!=='string'||value.reason.length>500
  ||!Array.isArray(value.factRefs)||!value.factRefs.length||!value.factRefs.every(x=>typeof x==='string'))return;
 const a=Date.parse(value.from),b=Date.parse(value.untilExclusive);
 if(!Number.isFinite(a)||!Number.isFinite(b)||a>=b)return;
 const contact=value.contact;
 const fact=value.code==='contact'&&object(contact)&&contact.effect==='not_inferred'
  &&['combine','clash','punishment','break','harm'].includes(String(contact.kind))
  &&['stem','branch'].includes(String(contact.component))&&typeof contact.incoming==='string'&&typeof contact.other==='string'
  &&Array.isArray(contact.incomingRoles)&&Array.isArray(contact.otherRoles)
  &&[...contact.incomingRoles,...contact.otherRoles].every(g=>typeof g==='string')
  ?{kind:contact.kind,component:contact.component,incoming:contact.incoming,other:contact.other,incomingRoles:contact.incomingRoles,otherRoles:contact.otherRoles,effect:'not_inferred'}:undefined;
 if(value.code==='contact'&&!fact)return;
 return {...(fact?{contact:fact}:{}),topic:String(value.code),cycle:String(value.cycle),pillar:value.pillar,sourcePillar:value.sourcePillar,
  occurrence:value.occurrence,from:value.from,untilExclusive:value.untilExclusive,reason:value.reason,a,b};
}
export function editorialRealityMonthlyPlan(value:unknown){
 if(!Array.isArray(value)||value.length!==12)return [];
 const out=[];
 const keys=new Set<string>();
 for(const v of value){
  if(!object(v)||typeof v.month!=='string'||keys.has(v.month)||!Array.isArray(v.timing))return [];
  const b=monthBounds(v.month);
  if(!b)return [];
  keys.add(v.month);
  if(out.length&&out.at(-1)!.hi!==b.lo)return [];
  const facts=v.timing.flatMap(t=>{
   const e=asEvent(t);
   if(!e||!overlapsEditorialMonth(e.a,e.b,b)||e.cycle!=='monthly')return [];
   const {a,b:until,...f}=e;
   const calendarPhase=a>=b.lo?(until>b.hi?'opening':'within_month'):(until<=b.hi?'closing':'continuing');
   return [{...f,calendarPhase,visibleStart:new Date(Math.max(a,b.lo)).toISOString(),visibleEndExclusive:new Date(Math.min(until,b.hi)).toISOString()}];
  });
  out.push({month:v.month,hi:b.hi,facts,highlight:v.highlight===true});
 }
 return out.map(({hi:_,...rest})=>rest);
}
export function editorialRealityHighlights(value:unknown){
 return Array.isArray(value)?value.slice(0,3).flatMap(v=>{const e=asEvent(v);if(!e)return [];
 const {a:_,b:__,...f}=e;
 return [f];
 }):[];
}
export const NO_MONTH_EVENT='이달만 따로 짚을 흐름은 없습니다.';
export const SAJU_REALITY_FRESH_WRITING_V2=[
 '검증된 날짜와 해당 주제에서 실제로 연결된 간지·합충형파해·십신의 근거를 읽고, 무슨 일이 쟁점인지 평이하게 먼저 말한다. 날짜나 신호만 적지 말고 돈, 일, 연락, 약속처럼 독자가 알아듣는 대상으로 옮긴다.',
 '같은 관찰 근거가 양력 두 달에 걸치면 달마다 같은 문장을 복사하지 않는다. 앞달에는 시작과 확인할 일, 뒷달에는 이어지는 쟁점과 마무리할 일을 설명한다. calendarPhase와 실제 날짜를 읽어 같은 흐름인지 구분한다. 준비나 마무리는 현실적인 대응으로만 제안하고, 두 번째 사건이나 실제 정산을 만들어내지 않는다.',
 '월별 목차가 있으면 전체 달을 순서대로 두되, 그 달만의 실질 근거가 없으면 월 제목만 남기고 해설은 비운다. 없는 근거를 메우기 위해 앞달 조언을 옮기지 않는다.',
 '유보를 성립으로 바꾸지 않는다. 확인된 적용 범위와 충돌은 의미를 보존하고 내부 용어 대신 쉬운 말로 쓴다. 독립 연애 풀이는 본인 명식의 관계 흐름만 말하며 상대 마음이나 관계 상태를 단정하지 않는다.',
 '관계 접점은 합·충·형·파·해의 일치 기록이다. 실제 작용이 확인된 기록과 구분한다. 확인된 내용은 결론부터 간명하게 쓴다. “~하는 쪽입니다”, “~라는 예고는 아닙니다”, “~라는 의미는 아닙니다”를 문장마다 붙이지 않는다.',
 '상황과 관계없는 상투적인 행동·주의 문구나 고정 결론을 복사하지 않는다. 도움 되는 행동은 근거가 있는 경우에만 붙인다. 수익률·매매·진단·실제 사건을 보장하지 않는다.',
].join(' ');

/** A changed heading or date is not new monthly copy. */
export function validateDistinctRealityMonths(paragraphs:readonly string[],months:readonly string[]){
 const bodies=new Set<string>();
 let previous=-1;
 for(const month of months){
  const matches=paragraphs.flatMap((s,i)=>s.trimStart().startsWith(month)&&!/^\d/u.test(s.trimStart().slice(month.length,month.length+1))?[{s,i}]:[]);
  if(matches.length!==1||matches[0]!.i<=previous)return false;
  const body=matches[0]!.s.trimStart().slice(month.length).replace(/\d{4}년\s*|\d{1,2}월\s*|\d{1,2}일\s*|\d{1,2}\/\d{1,2}/gu,'').replace(/[\p{P}\p{S}\s]+/gu,'').normalize('NFC');
  if(body&&bodies.has(body)&&body!==NO_MONTH_EVENT.replace(/[\p{P}\p{S}\s]+/gu,''))return false;
  bodies.add(body);previous=matches[0]!.i;
 }
 return true;
}
