import {CUSTOMER_EDITORIAL_PLAIN_LANGUAGE,customerEditorialEvidenceView,hasCustomerEditorialJargon} from './saju-customer-editorial-plain-language.js';
import {validateDistinctRealityMonths} from './saju-reality-editorial-timing-v2.js';
import {editorialCalendarMonths} from './saju-editorial-calendar.js';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getEditorialProductV2, SAJU_EDITORIAL_PRODUCTS_V2 } from '../../../packages/domain/src/saju-editorial-products-v2.js';
import { buildCustomerCharacterFirstPreviewV1 } from './saju-customer-character-writing-v1.js';
import { expertV11Digest } from './saju-expert-v11-service-adapter.js';
import {projectEditorialContentV1,editorialProseExcerpts} from './saju-customer-editorial-content-v1.js';

type Preview=ReturnType<typeof buildCustomerCharacterFirstPreviewV1>;
type Row=Record<string,unknown>;
const record=(x:unknown):x is Row=>!!x&&typeof x==='object'&&!Array.isArray(x);
function ensure(ok:unknown,code:string):asserts ok{if(!ok)throw Error(code)}
export const CUSTOMER_EDITORIAL_WRITER_VERSION='customer-editorial-writer-v1' as const;
export type EditorialManuscriptSection={id:string;title:string;summary:string;keyPoint:string;reflectionQuestion:string;paragraphs:string[];basis?:string;evidenceIds:string[]};
export type CustomerEditorialManuscript={version:typeof CUSTOMER_EDITORIAL_WRITER_VERSION;productId:string;character:string;sourceHash:string;promptHash:string;sections:EditorialManuscriptSection[];previewOnly:true;maySell:false};
type QuestionSection={sectionId:string;title:string;mode:string;engineTopics:string[];sourceGroups:string[];questions:string[];season?:string};
type Design={productId:string;title:string;character:string;sections:QuestionSection[]};
const files=['base.json','deep-work-study.json','deep-relationships-special.json'];
function same(a:unknown,b:unknown){return expertV11Digest(a)===expertV11Digest(b)}
export function loadCustomerEditorialQuestions(root=process.cwd()){
 const designs:Design[]=files.flatMap(file=>{
  const doc=JSON.parse(readFileSync(resolve(root,'docs/architecture/saju-editorial-questions-v1',file),'utf8'));
  ensure(doc.version==='saju-editorial-questions-v1'&&doc.status==='design'&&Array.isArray(doc.products),'EDITORIAL_QUESTION_FILE_INVALID');
  return doc.products as Design[];
 });
 const map=new Map(designs.map(d=>[d.productId,d]));
 ensure(map.size===45&&designs.length===45,'EDITORIAL_QUESTION_CATALOG_INVALID');
 for(const p of SAJU_EDITORIAL_PRODUCTS_V2){
  const d=map.get(p.id);
  ensure(d&&d.title===p.title&&d.character===p.character&&d.sections.length===p.sections.length,'EDITORIAL_QUESTION_PRODUCT_INVALID');
  p.sections.forEach((s,i)=>{
   const q=d.sections[i];
   ensure(q&&q.sectionId===s.id&&q.title===s.title&&q.mode===s.mode&&q.season===s.season&&same(q.engineTopics,s.engineIds)&&same(q.sourceGroups,s.sources)&&Array.isArray(q.questions)&&q.questions.length>=1&&q.questions.every(x=>typeof x==='string'&&x.trim()),'EDITORIAL_QUESTION_SECTION_INVALID');
  });
 }
 return map;
}
const skip=new Set(['upstreamClaims','upstreamEvidence','evidenceCatalog','evidenceIndex','nativePanelRef','calculationSourceIds','sourceDefinitionHashes','tokenHash','metadataHash','snapshotId','calculationHash','personRef','requestId','birthRevisionId']);
/** Remove only duplicated provenance tables/identifiers from the model input. The
 * verified engine archive and original source remain unchanged. No arbitrary text truncation. */
function compact(value:unknown):unknown{
 if(Array.isArray(value))return value.map(compact);
 if(!record(value))return value;
 return Object.fromEntries(Object.entries(value).filter(([key])=>!skip.has(key)).map(([key,v])=>[key,compact(v)]));
}
// Intern exact JSON subtrees before serialization. Preserve all previously
// admitted semantic values, ordering of arrays, and source permissions. Only
// duplicated objects/arrays become named references in the model input.
// The dictionary is local to a single report, never a cross-customer cache.
type EvidenceAtom=null|boolean|number|string;
type EvidenceLink=EvidenceAtom|[number];
type EvidenceNode=['object',[string,EvidenceLink][]]|['array',EvidenceLink[]];
const sharedKey='$sharedEvidence';
const jsonBytes=(value:unknown)=>Buffer.byteLength(JSON.stringify(value),'utf8');
const omitted=(value:unknown)=>value===undefined||typeof value==='function'||typeof value==='symbol';
function evidenceAtom(value:unknown):EvidenceAtom{
 if(omitted(value)||value===null)return null;
 if(typeof value==='number')return Number.isFinite(value)?value:null;
 if(typeof value==='boolean'||typeof value==='string')return value;
 throw Error('EDITORIAL_EVIDENCE_NOT_JSON');
}
function createSpecialistEvidenceDictionary(){
 const nodes:EvidenceNode[]=[],sizes:number[]=[],intern=new Map<string,number>();
 const memo=new WeakMap<object,number>(),visiting=new WeakSet<object>();
 const bytes=(link:EvidenceLink)=>Array.isArray(link)?sizes[link[0]]!:jsonBytes(link);
 function encode(value:unknown):EvidenceLink{
  if(value===null||typeof value!=='object')return evidenceAtom(value);
  const prior=memo.get(value);if(prior!==undefined)return [prior];
  ensure(!visiting.has(value)&&typeof (value as {toJSON?:unknown}).toJSON!=='function','EDITORIAL_EVIDENCE_NOT_JSON');
  visiting.add(value);
  let node:EvidenceNode,size:number;
  if(Array.isArray(value)){
   const children=Array.from(value,encode);
   node=['array',children];
   size=2+Math.max(0,children.length-1)+children.reduce<number>((n,x)=>n+bytes(x),0);
  }else{
   const o=value as Row;
   ensure(!Object.hasOwn(o,sharedKey),'EDITORIAL_EVIDENCE_RESERVED_KEY');
   const entries=Object.keys(o).filter(k=>!skip.has(k)&&!omitted(o[k])).sort().map(k=>[k,encode(o[k])] as [string,EvidenceLink]);
   node=['object',entries];
   size=2+Math.max(0,entries.length-1)+entries.reduce<number>((n,[k,x])=>n+jsonBytes(k)+1+bytes(x),0);
  }
  ensure(Number.isSafeInteger(size),'EDITORIAL_EVIDENCE_SIZE');
  const key=JSON.stringify(node);let id=intern.get(key);
  if(id===undefined){id=nodes.length;intern.set(key,id);nodes.push(node);sizes.push(size);}
  memo.set(value,id);visiting.delete(value);return [id];
 }
 function finish(roots:readonly EvidenceLink[]){
  const counts=new Array<number>(nodes.length).fill(0),shared=new Set<number>();
  const add=(link:EvidenceLink,n:number)=>{if(Array.isArray(link))counts[link[0]]!+=n;};
  roots.forEach(x=>add(x,1));
  const children=(node:EvidenceNode)=>node[0]==='array'?node[1]:node[1].map(([,v])=>v);
  // Count occurrences in the emitted tree, not in already shared copies.
  // Repeated small values stay inline so the writer can read them directly.
  for(let i=nodes.length-1;i>=0;i--){
   const n=counts[i]!;
   if(n>1&&sizes[i]!>=512)shared.add(i);
   for(const child of children(nodes[i]!))add(child,shared.has(i)?1:n);
  }
  const names=new Map([...shared].sort((a,b)=>a-b).map((id,i)=>[id,'D'+(i+1)]));
  function emit(link:EvidenceLink,definition=false):unknown{
   if(!Array.isArray(link))return link;
   const id=link[0],name=names.get(id);
   if(name&&!definition)return {[sharedKey]:name};
   const node=nodes[id]!;
   return node[0]==='array'?node[1].map(x=>emit(x)):Object.fromEntries(node[1].map(([k,x])=>[k,emit(x)]));
  }
  const dictionary=Object.fromEntries([...names].map(([id,name])=>[name,emit([id],true)]));
  const data=roots.map(x=>emit(x));
  // Check the emitted representation against every original interned subtree.
  // No expansion of repeated hundreds-of-megabyte strings is needed.
  const verified=new Set<string>();
  function verify(link:EvidenceLink,value:unknown,definition=false):boolean{
   if(!Array.isArray(link))return link===value;
   const id=link[0],name=names.get(id);
   if(name&&!definition){
    if(!record(value)||Object.keys(value).length!==1||value[sharedKey]!==name)return false;
    if(verified.has(name))return true;
    const ok=verify(link,dictionary[name],true);if(ok)verified.add(name);return ok;
   }
   const node=nodes[id]!;
   if(node[0]==='array')return Array.isArray(value)&&value.length===node[1].length&&node[1].every((x,i)=>verify(x,value[i]));
   return record(value)&&Object.keys(value).length===node[1].length&&node[1].every(([k,x])=>Object.hasOwn(value,k)&&verify(x,value[k]));
  }
  ensure(roots.every((x,i)=>verify(x,data[i]))&&verified.size===names.size,'EDITORIAL_EVIDENCE_ROUND_TRIP');
  return {data,dictionary,expandedBytes:roots.reduce<number>((n,x)=>n+bytes(x),0),sharedCount:names.size};
 }
 return {encode,finish};
}
export type CustomerEditorialPrompt={
 system:string;user:string;promptHash:string;
 allowed:Map<string,string[]>;references:Map<string,Map<string,string[]>>;
 evidenceMetrics:{expandedEvidenceBytes:number;sharedEvidenceCount:number}|undefined;
};
export function prepareCustomerEditorialPrompt(preview:Preview,design:Design):CustomerEditorialPrompt{
 const p=getEditorialProductV2(preview.productId);
 ensure(preview.previewOnly&&preview.maySell===false&&preview.officialIssueAuthorized===false&&preview.releaseAuthorized===false&&preview.character===p.character&&design.productId===p.id&&design.character===p.character,'EDITORIAL_WRITER_SCOPE');
 ensure(preview.source.sections.length===p.sections.length&&design.sections.length===p.sections.length,'EDITORIAL_WRITER_OUTLINE');
 const contentOnly=p.route==='specialist'&&preview.source.scope==='single'&&preview.source.evidence.some(e=>e.rows.some(r=>typeof r.engineChapter==='string'&&record(r.ref)&&record(r.metadata)));
 if(contentOnly)preview=projectEditorialContentV1(preview);
 const evidence=new Map(preview.source.evidence.map(e=>[e.id,e.rows]));
 const unique=new Map<string,{id:string;data:unknown}>();
 const dictionary=createSpecialistEvidenceDictionary();
 // The preview is immutable during this synchronous preparation. Reuse the exact
 // same compacted evidence and hash across chapters, never across paid reports.
 const preparedRows=new WeakMap<Row,{hash:string;data:unknown}>();
 const references=new Map<string,Map<string,string[]>>();
 const allowed=new Map<string,string[]>();
 const sections=preview.source.sections.map((s,i)=>{
  const expected=p.sections[i],q=design.sections[i];
  ensure(expected&&q&&s.id===expected.id&&s.title===expected.title&&q.sectionId===expected.id&&q.title===expected.title,'EDITORIAL_WRITER_OUTLINE');
  const ids:string[]=[];const refs=new Map<string,string[]>();
  for(const original of s.evidenceIds){
   const rows=evidence.get(original);
   ensure(rows&&rows.length,'EDITORIAL_WRITER_EVIDENCE_MISSING');
   for(const row of rows){
    // The identity of a selected field and its actual condition/state are preserved.
    // Native text, pair findings and temporal records are not reduced to generic scores.
    let prepared=preparedRows.get(row);
    if(!prepared){const writingRow=!contentOnly&&(p.route==='pair'||p.route==='seasonal'||p.route==='specialist'&&preview.source.scope==='pair')?{...row,...(Array.isArray(row.paragraphs)&&row.paragraphs.every(x=>typeof x==='string')?{paragraphs:editorialProseExcerpts(row.paragraphs as string[])}:{}),...(p.route==='seasonal'&&typeof row.text==='string'?{text:editorialProseExcerpts([row.text]).join(' ')}:{})}:row;const safe=customerEditorialEvidenceView(writingRow);const data=dictionary.encode(safe);prepared={data,hash:expertV11Digest(writingRow)};preparedRows.set(row,prepared);}
    const {data,hash}=prepared;
    let e=unique.get(hash);
    if(!e){e={id:'E'+(unique.size+1),data};unique.set(hash,e);}
    if(!ids.includes(e.id))ids.push(e.id);
    const originals=refs.get(e.id)??[];
    if(!originals.includes(original))refs.set(e.id,[...originals,original]);
   }
  }
  allowed.set(s.id,ids);references.set(s.id,refs);
  return {id:s.id,title:s.title,mode:s.mode,
   ...(s.season?{season:s.season}:{}),questions:customerEditorialEvidenceView(q.questions),evidenceIds:ids,...(s.title.includes('12개월')&&preview.source.period.monthCount===12?{monthOutline:editorialCalendarMonths(preview.source.period).map(month=>month.title)}:{}),
   ...('seasonalSelection' in s?{seasonalSelection:compact(customerEditorialEvidenceView(s.seasonalSelection))}:{}),
   ...('natalContext' in s?{natalContext:compact(customerEditorialEvidenceView(s.natalContext))}:{})};
 });
 const items=[...unique.values()];
 const packed=dictionary.finish(items.map(x=>x.data as EvidenceLink));
 const modelEvidence=items.map((x,i)=>({id:x.id,data:packed.data[i]}));
 const system=[preview.system,CUSTOMER_EDITORIAL_PLAIN_LANGUAGE,

 ...(packed.sharedCount?['자료의 $sharedEvidence 값은 sharedEvidence 사전의 같은 이름 항목 전체를 뜻한다. 사전의 참조도 같은 방식으로 읽는다. 각 목차의 E 식별자에 연결된 내용을 활용한다.']:[]),





 '출력 JSON: {"sectionsById":{"목차 ID":{"summary":"캐릭터가 전하는 1~2문장의 장별 요약","keyPoint":"캐릭터가 전하는 핵심 한 문장","reflectionQuestion":"독자에게 건네는 질문 한 문장","paragraphs":["본문"],"basis":"실제로 이 결론을 뒷받침한 사주 근거를 쉬운 말 한 문장으로 설명","evidenceIds":["E1"]}}}. 목차 ID를 sectionsById의 키로 쓰고 정확한 목차 순서와 ID를 유지하며 모든 글 항목을 자연스러운 한국어로 채운다. 각 장의 evidenceIds에는 사용자 입력에서 해당 장에 열거된 ID만 쓴다. 다른 장의 번호는 근거 사전에 있더라도 선택하지 않는다. monthOutline이 있는 장은 요구된 월을 monthlyReadings의 키로 각각 한 번만 쓰고, 값에는 날짜 제목을 반복하지 말고 해당 월의 풀이만 쓴다. 별도 근거가 없는 달의 값은 빈 문자열로 두고, paragraphs에는 월 제목이나 월별 문장을 중복해서 쓰지 않는다. basis는 본문과 별도로 감춘 근거 칸이다. 본문의 결론을 반복하거나 일반적인 조언을 붙이지 말고, 선택한 근거에서 어떤 특징을 보아 결론을 냈는지 쓴다. 근거에 없는 일이면 쓰지 않는다. 이 장에 짚을 근거가 없다면 basis는 빈 문자열로 둔다. evidenceIds에는 이 근거와 본문에 사용한 허용 ID만 기록한다.'
 ].join('\n\n');
 const user=JSON.stringify({chapterBasis:true,chapterEvidenceWire:true,product:{id:p.id,title:p.title,character:p.character},scope:preview.source.scope,period:preview.source.period,sections,context:compact(customerEditorialEvidenceView(preview.source.context)),evidence:modelEvidence,...(packed.sharedCount?{sharedEvidence:packed.dictionary}:{})});
 return {system,user,allowed,references,promptHash:expertV11Digest({system,user}),evidenceMetrics:{expandedEvidenceBytes:packed.expandedBytes,sharedEvidenceCount:packed.sharedCount}};
}
const internal=/귀인 표지|지원 제약|국소 작용|실효 미확인|원본 판정|엔진 내부|불성립|유보 상태|유보로 남|발생 위치가 관찰되지|시간 출처 종료|약 후보 경로|산출·표현|수용·준비|역할·규범|이 자료는.{0,50}판정하지|EXPERT_V11|sourceStatus|claimId|nativePanelRef/u;
function prose(x:unknown):x is string{return typeof x==='string'&&x.trim().length>0&&!internal.test(x)&&!hasCustomerEditorialJargon(x)}
export type CustomerEditorialIdentity=Pick<Preview,'productId'>&{source:Pick<Preview['source'],'sourceHash'>};
export function admitCustomerEditorialOutput(preview:CustomerEditorialIdentity,prompt:CustomerEditorialPrompt,output:unknown):CustomerEditorialManuscript{
 const p=getEditorialProductV2(preview.productId);
 ensure(record(output)&&Array.isArray(output.sections)&&output.sections.length===p.sections.length,'EDITORIAL_OUTPUT_OUTLINE');
 const outputSections=output.sections as unknown[];
 const requested=JSON.parse(prompt.user).sections as {id:string;monthOutline?:string[]}[];
 const byId=new Map<string,Row>();
 for(const row of outputSections){
  ensure(record(row)&&typeof row.id==='string'&&p.sections.some(s=>s.id===row.id)&&!byId.has(row.id),'EDITORIAL_OUTPUT_OUTLINE');
  byId.set(row.id,row);
 }
 const sections=p.sections.map(s=>{
  const x=byId.get(s.id);
  ensure(x,'EDITORIAL_OUTPUT_SECTION');
  const {summary,keyPoint,reflectionQuestion,paragraphs,evidenceIds}=x;
  const validSummary=prose(summary),validKeyPoint=prose(keyPoint),validQuestion=prose(reflectionQuestion);
  const validParagraphs=Array.isArray(paragraphs)&&paragraphs.length>0&&paragraphs.every(prose);
  const validEvidence=Array.isArray(evidenceIds);
  const invalid=Object.entries({summary:validSummary,keyPoint:validKeyPoint,reflectionQuestion:validQuestion,paragraphs:validParagraphs,evidenceIds:validEvidence}).filter(([,valid])=>!valid).map(([field])=>field);
  if(x.basis!==undefined&&(typeof x.basis!=='string'||x.basis.length>500||x.basis.trim()&&!prose(x.basis)))invalid.push('basis');
  if(invalid.length)console.error('EDITORIAL_OUTPUT_VALIDATION_DETAIL '+JSON.stringify({productId:p.id,sectionId:s.id,invalidFields:invalid,internalTerms:invalid.filter(k=>{const v=x[k];return typeof v==='string'?(internal.test(v)||hasCustomerEditorialJargon(v)):Array.isArray(v)&&v.some(z=>typeof z==='string'&&(internal.test(z)||hasCustomerEditorialJargon(z)));})}));
  ensure(validSummary&&validKeyPoint&&validQuestion&&validParagraphs&&validEvidence,'EDITORIAL_OUTPUT_SECTION');
   const months=requested.find(y=>y.id===s.id)?.monthOutline;
   if(months)ensure(validateDistinctRealityMonths(paragraphs,months),'EDITORIAL_OUTPUT_MONTH_COVERAGE_OR_REPEAT');
  const permitted=prompt.allowed.get(s.id)??[];
  ensure(evidenceIds.every(id=>typeof id==='string'&&permitted.includes(id))&&new Set(evidenceIds).size===evidenceIds.length&&(permitted.length===0||evidenceIds.length>0),'EDITORIAL_OUTPUT_EVIDENCE');
  ensure(prose(s.title)&&!invalid.includes('basis'),'EDITORIAL_OUTPUT_SECTION');
  return {id:s.id,title:s.title,summary,keyPoint,reflectionQuestion,paragraphs,...(typeof x.basis==='string'&&x.basis.trim()&&evidenceIds.length?{basis:x.basis.trim()}:{}),evidenceIds:[...new Set((evidenceIds as string[]).flatMap(id=>prompt.references.get(s.id)?.get(id)??[]))]};
 });
 return {version:CUSTOMER_EDITORIAL_WRITER_VERSION,productId:p.id,character:p.character,sourceHash:preview.source.sourceHash,promptHash:prompt.promptHash,sections,previewOnly:true,maySell:false};
}
export class CustomerEditorialOutputRejected extends Error {}
export type CustomerEditorialProvider=(input:{system:string;user:string;promptHash:string})=>Promise<unknown>;
/** Called only with the already admitted, server-derived source. Neither the
 * provider nor this writer grants purchase rights or changes engine meaning. */
export async function generateCustomerEditorialManuscript(preview:Preview,provider:CustomerEditorialProvider,designs=loadCustomerEditorialQuestions(),observe?: (timing:{promptMs:number;providerMs:number;validationMs:number;promptBytes:number;expandedEvidenceBytes?:number;sharedEvidenceCount?:number})=>void){
 ensure(process.env.NODE_ENV!=='production','EDITORIAL_WRITER_ISOLATED_ONLY');
 const design=designs.get(preview.productId);
 ensure(design,'EDITORIAL_QUESTION_PRODUCT_INVALID');
 const start=performance.now();
 const prompt=prepareCustomerEditorialPrompt(preview,design);
 const prepared=performance.now();
 return generatePreparedCustomerEditorialManuscript(preview,prompt,provider,prepared-start,observe);
}
export async function generatePreparedCustomerEditorialManuscript(preview:CustomerEditorialIdentity,prompt:CustomerEditorialPrompt,provider:CustomerEditorialProvider,promptMs:number,observe?: (timing:{promptMs:number;providerMs:number;validationMs:number;promptBytes:number;expandedEvidenceBytes?:number;sharedEvidenceCount?:number})=>void){
 ensure(process.env.NODE_ENV!=='production','EDITORIAL_WRITER_ISOLATED_ONLY');
 return writeAdmittedCustomerEditorialManuscript(preview,prompt,provider,promptMs,observe);
}
/** Shared December reader-audit manuscript path. Callers must independently
 * authenticate the order and verify its source before invoking this pure writer.
 * It issues no entitlement, transport credential, or publication permission. */
export async function writeAdmittedCustomerEditorialManuscript(preview:CustomerEditorialIdentity,prompt:CustomerEditorialPrompt,provider:CustomerEditorialProvider,promptMs:number,observe?: (timing:{promptMs:number;providerMs:number;validationMs:number;promptBytes:number;expandedEvidenceBytes?:number;sharedEvidenceCount?:number})=>void){
 const prepared=performance.now();
 const output=await provider({system:prompt.system,user:prompt.user,promptHash:prompt.promptHash});
 const returned=performance.now();
 let manuscript:CustomerEditorialManuscript;
 try{manuscript=admitCustomerEditorialOutput(preview,prompt,output)}catch(e){if(e instanceof Error&&['EDITORIAL_OUTPUT_OUTLINE','EDITORIAL_OUTPUT_SECTION','EDITORIAL_OUTPUT_EVIDENCE','EDITORIAL_OUTPUT_MONTH_COVERAGE_OR_REPEAT'].includes(e.message))throw new CustomerEditorialOutputRejected(e.message);throw e;}
 observe?.({promptMs,providerMs:returned-prepared,validationMs:performance.now()-returned,promptBytes:Buffer.byteLength(prompt.system)+Buffer.byteLength(prompt.user),...prompt.evidenceMetrics});
 return manuscript;
}
