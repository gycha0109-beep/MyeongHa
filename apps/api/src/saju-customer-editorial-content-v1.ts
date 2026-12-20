import {editorialRealityMonthlyPlan,editorialRealityHighlights} from './saju-reality-editorial-timing-v2.js';
import {editorialCalendarMonths,overlapsEditorialMonth} from './saju-editorial-calendar.js';
import {selectExpertRealityParagraphs} from './saju-expert-v11-narrative.js';
import type {buildCustomerCharacterFirstPreviewV1} from './saju-customer-character-writing-v1.js';
type Preview=ReturnType<typeof buildCustomerCharacterFirstPreviewV1>;
type Row=Record<string,unknown>;
const record=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v);
const rows=(v:unknown):Row[]=>Array.isArray(v)?v.filter(record):[];
const scalar=(v:unknown)=>v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v);
const strings=(v:unknown):v is string[]=>Array.isArray(v)&&v.every(x=>typeof x==='string');
const pick=(v:Row,keys:readonly string[])=>Object.fromEntries(keys.filter(k=>scalar(v[k])||strings(v[k])).map(k=>[k,v[k]]));
const distinct=<T>(a:T[])=>[...new Map(a.map(x=>[JSON.stringify(x),x])).values()];
const native=(r:Row)=>typeof r.engineChapter==='string'&&strings(r.paragraphs)&&typeof r.title==='string'&&r.paragraphs.length>0;
const bound=(r:Row)=>typeof r.engineChapter==='string'&&record(r.ref)&&record(r.metadata)&&Object.hasOwn(r,'value');
const path=(r:Row)=>[...((r.ref as Row).path as unknown[]??[]),...(Array.isArray(r.valuePath)?r.valuePath:[])].map(String);
// These are presentation-layer labels, not changes to the underlying calculation.
const labels:readonly [string,string][]=[
 ['산출·표현','만들고 표현하는 활동'],['역할·규범','책임을 맡고 기준을 지키는 활동'],
 ['수용·준비','배우고 준비하는 활동'],['수용·탐구','배우고 탐구하는 활동'],
 ['자원 운용','가진 자원을 활용하는 활동'],['국소 작용 확인','해당 기운의 작용'],
 ['국소 제약 확인','해당 기운에 작용하는 어려움'],['실제 근','기운의 뿌리'],
];
function everyday(s:string){for(const [from,to] of labels)s=s.replaceAll(from,to);return s}
const limitation=/해석 한계|뜻은 아닙니다|보장하지 않|판단하지 않|판단할 수 없|짚을 수 없|읽을 수 없|범위에 한정|확정할 수 없/u;
const statusOnly=/불성립|미성립|미확정|유보|발생 위치가 관찰되지|확정.{0,15}(부족|없음)|근거.{0,12}(부족|없음)|근거를 우선 확인|제약 부재|시간 출처 종료|신규 관찰|새 기록 관찰|새 관찰|판정하지 않|예측하지 않|구별합니다|합산하지 않|상쇄하지 않|확대하지 않|연장하지 않|보장하지 않|연구용|관찰 범위/u;
const uncertain=new Set(['withheld','unconfirmed','not_established','observed','presence_only','hidden_only','evaluated_empty','evaluated_withheld','withheld_context']);
const presentationOnly=new Set(['source_ended','newly_observed']);
/** Retain complete substantive sentences and real conditions. A sentence mixing a
 * substantive claim with an unresolved assessment stays out of the prose excerpt;
 * structured verified facts are retained independently below. No inversion of status. */
export function editorialProseExcerpts(text:readonly string[]):string[]{
 const trusted=selectExpertRealityParagraphs(text);
 if(trusted.length)return distinct([...trusted,...text.filter(s=>limitation.test(s)&&!s.startsWith('[주의] ')&&!s.startsWith('[행동] '))]);
 return unstructuredEditorialProseExcerpts(text);
}
function unstructuredEditorialProseExcerpts(text:readonly string[]):string[]{
 return distinct(text.flatMap(p=>p.split(/(?<=[.!?])\s+(?=[가-힣A-Z0-9])|\n+/u)).map(x=>x.trim()).filter(x=>x&&(!statusOnly.test(x)||limitation.test(x))).map(everyday));
}
const semanticKeys=['meaning','meaningState','state','reason','explanation','conditions','risks','certainty','direction','action','scope','polarity','predicate'] as const;
function finding(x:Row){
 if(uncertain.has(String(x.state??x.meaningState))||x.certainty==='withheld'||x.certainty==='unconfirmed')return undefined;
 const v=pick(x,semanticKeys);
 for(const k of ['meaning','reason','explanation','action'] as const){if(typeof v[k]==='string'){if(statusOnly.test(v[k] as string))delete v[k];else v[k]=everyday(v[k] as string);}}
 // The actual qualifying conditions are kept; they are separate from the prose excerpts.
 if(!Object.keys(v).length)return undefined;
 return v;
}
function timeline(r:Row){
 const value=record(r.record)?r.record:record(r.change)?r.change:r;
 if(value.certainty!=='confirmed'||presentationOnly.has(String(value.state)))return undefined;
 const interval=record(r.observed)?r.observed:r;
 const dates=pick(interval,['start','endExclusive','at']);
 if(!Object.keys(dates).length)return undefined;
 const layers=rows(r.layers).map(l=>pick(l,['kind','pillar','start','endExclusive']));
 const judgment=pick(value,['kind','method','target','role','state','certainty','conditions','causeStatus','causalAttributionAuthorized','beforeStates','afterStates']);
 if(typeof judgment.state!=='string')return undefined;
 return {...dates,...(layers.length?{layers}:{}),...judgment};
}
export function monthlyObservations(sourceRows:Row[],period:Preview['source']['period']){
 return projectMonthlyObservations(sourceRows,editorialCalendarMonths(period));
}
function projectMonthlyObservations(sourceRows:Row[],calendar:ReturnType<typeof editorialCalendarMonths>){
 const output:Row[]=[];
 for(const r of sourceRows){
  const layers=rows(r.layers);
  if(!layers.some(l=>l.kind==='monthly'))continue;
  const fact=timeline(r);
  if(!fact)continue;
  const span=record(r.observed)?r.observed:r;
  if(typeof span.start!=='string'||typeof span.endExclusive!=='string')continue;
  const start=Date.parse(span.start),end=Date.parse(span.endExclusive);
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end)continue;
  for(const month of calendar){
   if(overlapsEditorialMonth(start,end,month))output.push({month:month.key,...fact});
  }
 }
 return distinct(output);
}
/** Preserve the signed archive and section links. Project actual findings and
 * time observations separately from research prose for customer writing. */
export function projectEditorialContentV1(preview:Preview):Preview{
 const source=preview.source;
 if(!source.evidence.some(e=>e.rows.some(bound)))return preview;
 if(!source.evidence.some(e=>e.rows.some(native)))throw Error('EDITORIAL_NATIVE_TEXT_REQUIRED');
 let calendar:ReturnType<typeof editorialCalendarMonths>|undefined;
 const entries=new Map<string,Row[]>();
 const withheld=new Set(source.evidence.flatMap(e=>e.rows.filter(r=>native(r)&&r.root===true&&r.state==='withheld').map(r=>r.engineChapter)));
 for(const entry of source.evidence){
  const selected:Row[]=[];
  for(const r of entry.rows){
   if(withheld.has(r.engineChapter)){
    if(native(r)&&r.root===true&&r.state==='withheld')selected.push({engineChapter:r.engineChapter,title:r.title,state:'withheld',paragraphs:[],limits:(r.paragraphs as string[]).filter(s=>limitation.test(s))});
    continue;
   }
   if(native(r)){
    const exact=selectExpertRealityParagraphs(r.paragraphs as string[]);
    // The approved event facts travel via bound timing fields. Do not give the model canned timing/actions to copy.
    selected.push({engineChapter:r.engineChapter,title:everyday(String(r.title)),state:r.state,coverage:r.coverage,paragraphs:exact.length?exact.filter(s=>s.startsWith('[왜] ')):unstructuredEditorialProseExcerpts(r.paragraphs as string[]),limits:(r.paragraphs as string[]).filter(s=>limitation.test(s)&&!exact.includes(s))});continue;
   }
   if(!bound(r))continue;
   const ref=r.ref as Row,meta=r.metadata as Row,v=r.value,p=path(r),last=p.at(-1);
   const base={engineChapter:r.engineChapter,role:ref.role};
   if(meta.claimType==='EXPERT_V11_PRODUCT_INTEGRATION'&&last==='timingMonths'){
    const realityMonthlyPlan=editorialRealityMonthlyPlan(v);
    if(realityMonthlyPlan.length)selected.push({...base,realityMonthlyPlan});continue;
   }
   if(meta.claimType==='EXPERT_V11_PRODUCT_INTEGRATION'&&last==='timing'){
    const realityHighlights=editorialRealityHighlights(v);
    if(realityHighlights.length)selected.push({...base,realityHighlights});continue;
   }
   if(last==='findings'){
    const findings=rows(v).map(finding).filter((x):x is NonNullable<typeof x>=>!!x);
    if(findings.length)selected.push({...base,findings:distinct(findings)});continue;
   }
   if(meta.claimType==='EXPERT_CHAPTER_MEANING_REVIEW'&&p[0]==='axes'&&p[2]==='paths'){
    const paths=rows(v).filter(x=>x.active===true||x.restricted===true).map(x=>({
     ...pick(x,['label','tenGod','active','restricted','strength']),
     methods:rows(x.methods).filter(m=>m.certainty==='confirmed').map(m=>pick(m,['method','direction','action','conditions','risks'])),
     relations:rows(x.relations).map(m=>pick(m,['left','right','relation']))
    }));
    if(paths.length)selected.push({...base,natalPatterns:distinct(paths)});continue;
   }
   const changeOrEpisode=meta.claimType==='EXPERT_CHAPTER_MEANING_REVIEW'&&p[0]==='axes'&&['changes','episodes'].includes(p[2]??'');
   const selectedDayun=meta.claimType==='EXPERT_CHAPTER_MEANING_REVIEW'&&p[0]==='axes'&&p[2]==='records'&&p.length===4||
      ref.kind==='review-field'&&ref.observation!=='evaluated_withheld'&&p[0]==='time'&&p.includes('observations');
   const sourceRows=Array.isArray(v)?rows(v):record(v)?[v]:[];
   if(meta.claimType==='EXPERT_CHAPTER_MEANING_REVIEW'&&p[0]==='axes'&&p[2]==='records'&&p.length===3){
    const observations=projectMonthlyObservations(sourceRows,calendar??=editorialCalendarMonths(source.period));
    if(observations.length)selected.push({...base,monthlyObservations:observations});continue;
   }
   if(changeOrEpisode||selectedDayun){
    const observations=distinct(sourceRows.filter(x=>changeOrEpisode||rows(x.layers).length===1&&rows(x.layers)[0]?.kind==='dayun').map(timeline).filter((x):x is NonNullable<typeof x>=>!!x));
    if(observations.length)selected.push({...base,confirmedTiming:observations});continue;
   }
  }
  if(selected.length)entries.set(entry.id,distinct(selected));
 }
 const sections=source.sections.map(s=>{
  const ids=s.evidenceIds.filter(id=>entries.has(id));
  if(s.coverage==='linked'&&!ids.some(id=>entries.get(id)!.some(r=>typeof r.title==='string'&&Array.isArray(r.paragraphs))))throw Error('EDITORIAL_SECTION_NATIVE_TEXT_REQUIRED');
  return {...s,evidenceIds:ids};
 });
 const used=new Set(sections.flatMap(s=>s.evidenceIds));
 return {...preview,source:{...source,sections,evidence:[...used].map(id=>({id,rows:entries.get(id)!}))}};
}
