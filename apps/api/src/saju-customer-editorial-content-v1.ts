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
const semanticKeys=['meaning','meaningState','state','coverage','reason','explanation','conditions','risks','holds','holdReasons','limits','requiredInputs','neededInputs','requiredContext','contextStatus','contextState','certainty','direction','action','scope','polarity','predicate','eventPredictionAuthorized','causalAttributionAuthorized'] as const;
function timeline(r:Row){
 const value=record(r.record)?r.record:record(r.change)?r.change:r;
 // Only engine-authored observations, not a new assessment. Pending records
 // stay out of the positive timeline; their limits remain in the native text.
 if(value.certainty!=='confirmed')return undefined;
 const interval=record(r.observed)?r.observed:r;
 const dates=pick(interval,['start','endExclusive','at']);
 if(!Object.keys(dates).length)return undefined;
 const layers=rows(r.layers).map(l=>pick(l,['kind','pillar','start','endExclusive']));
 const judgment=pick(value,['kind','method','target','role','state','certainty','conditions','causeStatus','causalAttributionAuthorized','beforeStates','afterStates']);
 if(typeof judgment.state!=='string')return undefined;
 return {...dates,...(layers.length?{layers}:{}),...judgment};
}
/** Customer copy consumes engine-authored conclusions and selected confirmed
 * timing observations, not the research proof graph. This is a deliberately
 * narrower editorial contract, not a lossless archive representation.
 * The original signed source and section bindings remain unchanged. */
export function projectEditorialContentV1(preview:Preview):Preview{
 const source=preview.source;
 if(!source.evidence.some(e=>e.rows.some(bound)))return preview;
 // Real specialist source rows have verified field metadata. Independent and
 // seasonal source formats have separate contracts and are not reinterpreted.
 if(!source.evidence.some(e=>e.rows.some(native)))throw Error('EDITORIAL_NATIVE_TEXT_REQUIRED');
 const entries=new Map<string,Row[]>();
 for(const entry of source.evidence){
  const selected:Row[]=[];
  for(const r of entry.rows){
   if(native(r)){
    selected.push({engineChapter:r.engineChapter,title:r.title,state:r.state,coverage:r.coverage,paragraphs:r.paragraphs});continue;
   }
   if(!bound(r))continue;
   const ref=r.ref as Row,meta=r.metadata as Row,v=r.value,p=path(r),last=p.at(-1);
   const base={engineChapter:r.engineChapter,role:ref.role,observation:ref.observation};
   if(['meaningState','state','coverage','requiredInputs','neededInputs','requiredContext','contextStatus','contextState','conditions','holds','limits'].includes(last??'')&&(scalar(v)||strings(v))){
    selected.push({...base,judgment:{[last!]:v}});continue;
   }
   if(last==='findings'){
    const findings=rows(v).map(x=>pick(x,semanticKeys)).filter(x=>Object.keys(x).length);
    if(findings.length)selected.push({...base,findings:distinct(findings)});continue;
   }
   // Explicit selected chapter observations only. Do not walk broad time,
   // temporal, pendingRecords, pendingChanges or provenance objects.
   const changeOrEpisode=meta.claimType==='EXPERT_CHAPTER_MEANING_REVIEW'&&p[0]==='axes'&&['changes','episodes'].includes(p[2]??'');
   const selectedDayun=meta.claimType==='EXPERT_CHAPTER_MEANING_REVIEW'&&p[0]==='axes'&&p[2]==='records'&&p.length===4||
      ref.kind==='review-field'&&ref.observation!=='evaluated_withheld'&&p[0]==='time'&&p.includes('observations');
   if(changeOrEpisode||selectedDayun){
    const sourceRows=Array.isArray(v)?rows(v):record(v)?[v]:[];
    const observations=distinct(sourceRows.filter(x=>changeOrEpisode||rows(x.layers).length===1&&rows(x.layers)[0]?.kind==='dayun').map(timeline).filter((x):x is NonNullable<typeof x>=>!!x));
    if(observations.length)selected.push({...base,confirmedTiming:observations});
   }
  }
  if(selected.length)entries.set(entry.id,distinct(selected));
 }
 const sections=source.sections.map(s=>{
  const ids=s.evidenceIds.filter(id=>entries.has(id));
  // Never present a source-linked chapter without its authored conclusion.
  if(s.coverage==='linked'&&!ids.some(id=>entries.get(id)!.some(native)))throw Error('EDITORIAL_SECTION_NATIVE_TEXT_REQUIRED');
  return {...s,evidenceIds:ids};
 });
 const used=new Set(sections.flatMap(s=>s.evidenceIds));
 return {...preview,source:{...source,sections,evidence:[...used].map(id=>({id,rows:entries.get(id)!}))}};
}
