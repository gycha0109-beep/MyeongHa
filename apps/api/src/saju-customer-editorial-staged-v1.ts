import type {CustomerEditorialProvider} from './saju-customer-editorial-writer-v1.js';
type Input=Parameters<CustomerEditorialProvider>[0];
type Row=Record<string,unknown>;
const record=(x:unknown):x is Row=>Boolean(x&&typeof x==='object'&&!Array.isArray(x));
const bytes=(x:unknown)=>Buffer.byteLength(JSON.stringify(x),'utf8');
function check(x:unknown,code:string):asserts x{if(!x)throw Error(code)}
const MAP_SYSTEM='전달된 사주 내용을 집필용 메모로 정리한다. 명식별 특징, 각 기운의 관계와 작용, 변화하는 시기, 구체적인 명리적 의미를 연결된 E 식별자와 함께 기록한다. 자료에 표현된 실제 명리 작용과 구체적인 발현 조건을 중심으로 정리한다. 날짜와 월 표기가 있는 내용은 해당 시기를 구분해 메모하고, 달마다 이어지는 흐름과 달라지는 점이 살아 있게 기록한다. 일상어로 풀어 쓸 수 있는 의미를 담는다. 반환 형식은 JSON 객체 {"notes":[{"evidenceIds":["E1"],"text":"집필에 활용할 구체적인 명리 내용"}]}이다.';
export const STAGED_EDITORIAL_INPUT_LIMIT=500000;
const overhead=4096;
const mapMaxTokens=2200;
const finalMaxTokens=8000;
const noteBytes=12000;
const maxFragmentBytes=330000;
type Fragment={root:string;path:(string|number)[];value:unknown;evidenceIds:string[]};
type Batch={system:string;user:string;maxTokens:number;evidenceIds:string[]};
export type EditorialStages={batches:Batch[];metadata:Row;finalSystem:string;finalMaxTokens:number;finalBound:number;estimatedMaxMicroUsd:number;fragmentCount:number};
const maxInputPrice=.05,maxOutputPrice=.60;
const bound=(system:string,user:string)=>Buffer.byteLength(system,'utf8')+Buffer.byteLength(user,'utf8')+overhead;
const ceiling=(inputBytes:number,outputTokens:number)=>Math.ceil(inputBytes*maxInputPrice+outputTokens*maxOutputPrice);
export const STAGED_EDITORIAL_PRICES=Object.freeze({prompt:maxInputPrice,completion:maxOutputPrice});
/** Every existing prompt evidence value is included, with exact JSON paths and shared-reference ownership.
 * The intermediate model's notes are not an assertion of semantic equivalence. Local preview only. */
export function planEditorialStages(input:Input,budget:number):EditorialStages{
 const p:unknown=JSON.parse(input.user);
 check(record(p)&&Array.isArray(p.sections)&&Array.isArray(p.evidence),'EDITORIAL_STAGE_INPUT');
 const shared=record(p.sharedEvidence)?p.sharedEvidence:{};
 const roots=p.evidence as unknown[];
 const allIds=roots.map(x=>{check(record(x)&&typeof x.id==='string'&&/^E[1-9][0-9]*$/.test(x.id)&&Object.hasOwn(x,'data'),'EDITORIAL_STAGE_EVIDENCE');return x.id;});
 check(new Set(allIds).size===allIds.length,'EDITORIAL_STAGE_EVIDENCE');
 const ownership=new Map<string,Set<string>>();
 function refs(v:unknown,found:Set<string>){
  if(Array.isArray(v)){v.forEach(x=>refs(x,found));return}
  if(!record(v))return;
  if(typeof v.$sharedEvidence==='string'&&Object.keys(v).length===1){found.add(v.$sharedEvidence);return}
  for(const x of Object.values(v))refs(x,found);
 }
 const deps=new Map(Object.entries(shared).map(([k,v])=>{const set=new Set<string>();refs(v,set);return [k,set]}));
 for(const raw of roots){
  const x=raw as Row,id=x.id as string;const queue=new Set<string>();refs(x.data,queue);
  for(const d of queue){check(Object.hasOwn(shared,d),'EDITORIAL_STAGE_REFERENCE');const owners=ownership.get(d)??new Set();owners.add(id);ownership.set(d,owners);for(const child of deps.get(d)??[])queue.add(child);}
 }
 const fragments:Fragment[]=[];
 function split(root:string,path:(string|number)[],value:unknown,evidenceIds:string[]){
  const entry={root,path,value,evidenceIds};
  if(bytes(entry)<=maxFragmentBytes){fragments.push(entry);return}
  if(Array.isArray(value)&&value.length){value.forEach((v,i)=>split(root,[...path,i],v,evidenceIds));return}
  if(record(value)&&Object.keys(value).length){for(const [k,v] of Object.entries(value))split(root,[...path,k],v,evidenceIds);return}
  // Never cut a scalar value or drop bytes to make the preview fit.
  throw Error('EDITORIAL_STAGE_ATOM_TOO_LARGE');
 }
 const sections=(p.sections as unknown[]).map((s,i)=>{
  check(record(s)&&Array.isArray(s.evidenceIds)&&s.evidenceIds.every(e=>typeof e==='string'&&allIds.includes(e)),'EDITORIAL_STAGE_SECTION');
  const {seasonalSelection,natalContext,...rest}=s;
  if(seasonalSelection!==undefined)split('sections',[i,'seasonalSelection'],seasonalSelection,s.evidenceIds as string[]);
  if(natalContext!==undefined)split('sections',[i,'natalContext'],natalContext,s.evidenceIds as string[]);
  return rest;
 });
 for(const raw of roots){const x=raw as Row;split(x.id as string,[],x.data,[x.id as string]);}
 for(const [d,v] of Object.entries(shared)){const owners=ownership.get(d);check(owners?.size,'EDITORIAL_STAGE_UNUSED_REFERENCE');split(d,[],v,[...owners]);}
 const {evidence:_,sharedEvidence:__,context,...rest}=p;
 if(context!==undefined)split('context',[],context,allIds);
 const metadata={...rest,sections};
 const batches:Batch[]=[];let rows:Fragment[]=[],rowBytes=0;
 const prefix=JSON.stringify(metadata);
 function flush(){
  if(!rows.length)return;
  const user=JSON.stringify({report:metadata,fragments:rows});
  check(bound(MAP_SYSTEM,user)<=STAGED_EDITORIAL_INPUT_LIMIT,'EDITORIAL_STAGE_BATCH_LIMIT');
  batches.push({system:MAP_SYSTEM,user,maxTokens:mapMaxTokens,evidenceIds:[...new Set(rows.flatMap(r=>r.evidenceIds))]});
  rows=[];rowBytes=0;
 }
 for(const f of fragments){const b=bytes(f)+1;if(rowBytes+b+Buffer.byteLength(prefix)+Buffer.byteLength(MAP_SYSTEM)+overhead+1024>STAGED_EDITORIAL_INPUT_LIMIT)flush();rows.push(f);rowBytes+=b;}
 flush();check(batches.length>0,'EDITORIAL_STAGE_EMPTY');
 const finalSystem=input.system+'\n\n목차에 연결된 E 식별자의 집필 메모를 함께 읽고, 명식의 특징과 시기별 의미가 자연스럽게 이어지는 완성된 해설서를 집필한다.';
 // Reserve a bounded final synthesis in advance. Nothing is dispatched if the entire plan cannot fit.
 const finalBound=Buffer.byteLength(finalSystem)+Buffer.byteLength(prefix)+overhead+batches.length*(noteBytes+1000)+1024;
 check(finalBound<=STAGED_EDITORIAL_INPUT_LIMIT,'EDITORIAL_STAGE_FINAL_LIMIT');
 const estimatedMaxMicroUsd=batches.reduce((n,b)=>n+ceiling(bound(b.system,b.user),b.maxTokens),0)+ceiling(finalBound,finalMaxTokens);
 check(estimatedMaxMicroUsd<=budget,'EDITORIAL_PROVIDER_BUDGET_LIMIT');
 return {batches,metadata,finalSystem,finalMaxTokens,finalBound,estimatedMaxMicroUsd,fragmentCount:fragments.length};
}
export function admitEditorialStageNotes(value:unknown,allowed:readonly string[]){
 check(record(value)&&Array.isArray(value.notes)&&value.notes.length>0&&value.notes.length<=128,'EDITORIAL_STAGE_NOTES');
 const notes=value.notes.map(n=>{
  check(record(n)&&Array.isArray(n.evidenceIds)&&n.evidenceIds.every(id=>typeof id==='string'&&allowed.includes(id))&&typeof n.text==='string'&&n.text.trim().length>0,'EDITORIAL_STAGE_NOTES');
  return {evidenceIds:[...new Set(n.evidenceIds as string[])],text:n.text};
 });
 check(bytes(notes)<=noteBytes,'EDITORIAL_STAGE_NOTES_LIMIT');
 return notes;
}
