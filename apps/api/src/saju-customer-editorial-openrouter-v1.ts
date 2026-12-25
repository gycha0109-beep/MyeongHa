import type { CustomerEditorialProvider } from './saju-customer-editorial-writer-v1.js';
import {localizedReportMonth,reportLocaleOrKorean} from '../../../packages/domain/src/saju-report-locale.js';

export const CUSTOMER_EDITORIAL_MODEL='deepseek/deepseek-v4.1-flash-1017';
const CONTEXT_LIMIT=1048576;
// A conservative byte-based upper bound, including schema and protocol overhead.
function promptBound(input:{system:string;user:string}){return Buffer.byteLength(input.system,'utf8')+Buffer.byteLength(input.user,'utf8')+Buffer.byteLength(JSON.stringify(structuredFormat(input.user)),'utf8')+4096;}
type Config={apiKey:string;budgetMicroUsd:number;timeoutMs?:number;transport?:typeof fetch;captureRaw?:(raw:string)=>void;observe:(result:{model:string;costMicroUsd:number;promptHash:string})=>void};
function ensure(ok:unknown,code:string):asserts ok{if(!ok)throw Error(code)}
export function structuredFormat(user:string){
 const p=JSON.parse(user);
 const string={type:'string'};
 const array=(items:unknown)=>({type:'array',items});
 const object=(properties:Record<string,unknown>)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
 const sections=p.sections??p.report?.sections;
 ensure(Array.isArray(sections)&&sections.length>0,'EDITORIAL_PROVIDER_SCHEMA_INPUT');
 const sectionIds=sections.map((s:{id:string})=>s.id);
 const evidenceIds=[...new Set(sections.flatMap((s:{evidenceIds:string[]})=>s.evidenceIds))];
 const citations=array(evidenceIds.length?{type:'string',enum:evidenceIds}:string);
 const isNotes=Array.isArray(p.fragments);
 const keyed=p.chapterEvidenceWire===true&&!isNotes;
 const prose={summary:string,keyPoint:string,reflectionQuestion:string,paragraphs:array(string),...(p.chapterBasis===true?{basis:string}:{})};
 const schema=isNotes?object({notes:array(object({evidenceIds:citations,text:string}))}):keyed
  ?object({sectionsById:object(Object.fromEntries(sections.map((s:{id:string;evidenceIds:string[];monthOutline?:string[]})=>{
    const monthly=s.monthOutline?.length?{monthlyReadings:array(object({month:{type:'string',enum:s.monthOutline},reading:string}))}:{};
    const ids=[...new Set(s.evidenceIds)];
    return [s.id,object({...prose,...monthly,evidenceIds:ids.length?array({type:'string',enum:ids}):{...array(string),maxItems:0}})];
   })))})
  :object({sections:array(object({id:{type:'string',enum:sectionIds},...prose,evidenceIds:citations}))});
 return {type:'json_schema',json_schema:{name:isNotes?'editorial_notes':'customer_editorial_report',strict:true,schema}};
}
/** Translate the provider-only keyed wire into the existing manuscript gate input.
 * Unknown or absent chapters are rejected; never reassign an evidence reference. */
export function normalizeEditorialProviderOutput(user:string,raw:unknown):unknown{
 const req=JSON.parse(user);
 if(req.chapterEvidenceWire!==true||Array.isArray(req.fragments))return raw;
 const o=raw as {sectionsById?:Record<string,unknown>}|null;
 const keyed=o?.sectionsById;
 const expected=req.sections as {id:string;monthOutline?:string[]}[];
 const ids=expected.map(s=>s.id);
 ensure(keyed&&typeof keyed==='object'&&!Array.isArray(keyed)&&Object.keys(keyed).length===ids.length&&ids.every(id=>Object.hasOwn(keyed,id)),'EDITORIAL_OUTPUT_OUTLINE');
 return {sections:expected.map(({id,monthOutline})=>{
  const section=keyed[id];
  ensure(section&&typeof section==='object'&&!Array.isArray(section)&&!Object.hasOwn(section,'id'),'EDITORIAL_OUTPUT_OUTLINE');
  const {monthlyReadings,...unchanged}=section as Record<string,unknown>;
  if(!monthOutline?.length)return {...unchanged,id};
  ensure(Array.isArray(unchanged.paragraphs),'EDITORIAL_OUTPUT_SECTION');
  // Accept empty/partial monthly output as well as the older keyed wire. Use the
  // approved month outline for headings; never fabricate a missing reading.
  const monthMap=new Map<string,string[]>();
  const entries=Array.isArray(monthlyReadings)?monthlyReadings.flatMap(v=>v&&typeof v==='object'?[[v.month,v.reading]]:[]):monthlyReadings&&typeof monthlyReadings==='object'?Object.entries(monthlyReadings):[];
  for(const [month,reading] of entries){
   if(typeof month!=='string'||typeof reading!=='string'||!monthOutline.includes(month)||!reading.trim())continue;
   const bodies=monthMap.get(month)??[];bodies.push(reading.trim());monthMap.set(month,bodies);
  }
  return {...unchanged,id,paragraphs:[...unchanged.paragraphs,...monthOutline.map(month=>{
   const body=monthMap.get(month)?.join('\n\n');
   const title=localizedReportMonth(month,reportLocaleOrKorean(req.reportLocale));
   return body?title+' — '+body:title;
  })]};
 })};
}
/** Explicit local synthetic UI only; no real customer data, production composition,
 * hidden fallback, automatic retry, or credential logging. Budget is per dispatch. */
export function createIsolatedCustomerEditorialOpenRouterProvider(config:Config):CustomerEditorialProvider{
 ensure(process.env.NODE_ENV!=='production'&&process.env.MYEONGHA_CUSTOMER_EDITORIAL_UI==='explicit-local-only'&&process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE==='explicit-local-only'&&process.env.MYEONGHA_EXPERT_V11_DB==='explicit-local-only','EDITORIAL_PROVIDER_ISOLATED_ONLY');
 return createBoundedOpenRouterEditorialProvider(config);
}
/** Private ordinary-order job only. No provider or model fallback. */
export function createProductionMemberZeroEditorialProviderV1(config:Config):CustomerEditorialProvider{
 ensure(process.env.NODE_ENV==='production'&&process.env.MYEONGHA_MEMBER_ZERO_ISSUER_MODE==='private-ordinary-checkout-v1'&&
   process.env.CLOUD_RUN_JOB==='myeongha-family-pilot-issuer'&&config.budgetMicroUsd<=250000&&(config.timeoutMs===undefined||Number.isSafeInteger(config.timeoutMs)&&config.timeoutMs>=120000&&config.timeoutMs<=300000),
  'MEMBER_ZERO_PROVIDER_NOT_APPROVED');
 return createBoundedOpenRouterEditorialProvider(config,true);
}
function createBoundedOpenRouterEditorialProvider(config:Config,memberZero=false):CustomerEditorialProvider{
 ensure(config.apiKey.trim()&&Number.isSafeInteger(config.budgetMicroUsd)&&config.budgetMicroUsd>0,'EDITORIAL_PROVIDER_CONFIG');
 const transport=config.transport??fetch;
 const model=memberZero?'z-ai/glm-5.3-flash':CUSTOMER_EDITORIAL_MODEL;
 let dispatched=false;
 let spent=0;
 async function call(input:{system:string;user:string;promptHash:string},maxTokens:number,prices:{prompt:number;completion:number}){
  const inputBound=promptBound(input);
  ensure(maxTokens>=1024&&maxTokens+inputBound<=CONTEXT_LIMIT,'EDITORIAL_PROVIDER_INPUT_LIMIT');
  ensure(Math.ceil(inputBound*prices.prompt+maxTokens*prices.completion)<=config.budgetMicroUsd-spent,'EDITORIAL_PROVIDER_BUDGET_LIMIT');
  const body=JSON.stringify({model,messages:[{role:'system',content:input.system},{role:'user',content:input.user}],temperature:0.7,max_tokens:maxTokens,stream:false,response_format:structuredFormat(input.user),reasoning:memberZero?{effort:'low',exclude:true}:{enabled:false},provider:{max_price:prices,allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:true}});
  const response=await transport('https://openrouter.ai/api/v1/chat/completions',{method:'POST',redirect:'error',headers:{authorization:'Bearer '+config.apiKey,'content-type':'application/json'},body,signal:AbortSignal.timeout(config.timeoutMs??150000)});
  ensure(response.ok&&response.body&&response.headers.get('content-type')?.toLowerCase().includes('application/json'),'EDITORIAL_PROVIDER_HTTP_FAILURE');
  const reader=response.body.getReader(),chunks:Uint8Array[]=[];
  let size=0;
  try{for(;;){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>2_000_000){await reader.cancel();throw Error('EDITORIAL_PROVIDER_RESPONSE_LIMIT')}chunks.push(next.value)}}catch(error){config.captureRaw?.(Buffer.concat(chunks).toString('utf8'));throw error;}finally{reader.releaseLock()}
  const envelope=Buffer.concat(chunks,size).toString('utf8');
  let result;
  try{result=JSON.parse(envelope)}catch{config.captureRaw?.(envelope);throw Error('EDITORIAL_PROVIDER_JSON_PARSE')}
  const content=result?.choices?.[0]?.message?.content;
  config.captureRaw?.(typeof content==='string'?content:envelope);
  const cost=result?.usage?.cost;
  ensure(result?.model===model&&typeof cost==='number'&&Number.isFinite(cost)&&cost>=0,'EDITORIAL_PROVIDER_USAGE_INVALID');
  const costMicroUsd=Math.ceil(cost*1_000_000);
  spent+=costMicroUsd;
  config.observe({model,costMicroUsd,promptHash:input.promptHash});
  ensure(spent<=config.budgetMicroUsd,'EDITORIAL_PROVIDER_BUDGET_EXCEEDED');
  ensure(Array.isArray(result.choices)&&result.choices.length===1&&result.choices[0]?.finish_reason==='stop'&&typeof result.choices[0]?.message?.content==='string','EDITORIAL_PROVIDER_INCOMPLETE');
  ensure(content.trim(),'EDITORIAL_OUTPUT_EMPTY');
  let parsed:unknown;try{parsed=JSON.parse(content)}catch{throw Error('EDITORIAL_PROVIDER_JSON_PARSE')}
  return normalizeEditorialProviderOutput(input.user,parsed);
 }
 return async input=>{
  ensure(!dispatched,'EDITORIAL_PROVIDER_ALREADY_DISPATCHED');
  const inputBound=promptBound(input);
  ensure(inputBound+1024<=CONTEXT_LIMIT,'EDITORIAL_PROVIDER_INPUT_LIMIT');
  const prices=memberZero?{prompt:0.15,completion:0.50}:{prompt:0.30,completion:1.20};
  const maxTokens=Math.min(memberZero?16000:384000,CONTEXT_LIMIT-inputBound,Math.floor((config.budgetMicroUsd-Math.ceil(inputBound*prices.prompt))/prices.completion));
  ensure(maxTokens>=1024,'EDITORIAL_PROVIDER_BUDGET_LIMIT');
  dispatched=true;
  return call(input,maxTokens,prices);
 };
}
