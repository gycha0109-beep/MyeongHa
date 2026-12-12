import type { CustomerEditorialProvider } from './saju-customer-editorial-writer-v1.js';

export const CUSTOMER_EDITORIAL_MODEL='deepseek/deepseek-v4.1-flash-1017';
type Config={apiKey:string;budgetMicroUsd:number;transport?:typeof fetch;observe:(result:{model:string;costMicroUsd:number;promptHash:string})=>void};
function ensure(ok:unknown,code:string):asserts ok{if(!ok)throw Error(code)}
/** Explicit local synthetic UI only; no real customer data, production composition,
 * hidden fallback, automatic retry, or credential logging. Budget is per dispatch. */
export function createIsolatedCustomerEditorialOpenRouterProvider(config:Config):CustomerEditorialProvider{
 ensure(process.env.NODE_ENV!=='production'&&process.env.MYEONGHA_CUSTOMER_EDITORIAL_UI==='explicit-local-only'&&process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE==='explicit-local-only'&&process.env.MYEONGHA_EXPERT_V11_DB==='explicit-local-only','EDITORIAL_PROVIDER_ISOLATED_ONLY');
 ensure(config.apiKey.trim()&&Number.isSafeInteger(config.budgetMicroUsd)&&config.budgetMicroUsd>0,'EDITORIAL_PROVIDER_CONFIG');
 const transport=config.transport??fetch;
 let dispatched=false;
 return async input=>{
  ensure(!dispatched,'EDITORIAL_PROVIDER_ALREADY_DISPATCHED');
  const inputBound=Buffer.byteLength(input.system,'utf8')+Buffer.byteLength(input.user,'utf8')+4096;
  // Use the experiment's maximum prices, not the cheapest advertised rate.
  // The output ceiling is derived from an explicitly provided cost reservation.
  const maxTokens=Math.min(384000,1048576-inputBound,Math.floor((config.budgetMicroUsd-inputBound*0.30)/1.20));
  ensure(inputBound<=500000&&maxTokens>=1024,'EDITORIAL_PROVIDER_BUDGET_OR_INPUT_LIMIT');
  const body=JSON.stringify({model:CUSTOMER_EDITORIAL_MODEL,messages:[{role:'system',content:input.system},{role:'user',content:input.user}],temperature:0.7,max_tokens:maxTokens,stream:false,response_format:{type:'json_object'},reasoning:{enabled:false},provider:{max_price:{prompt:0.30,completion:1.20},allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:true}});
  dispatched=true;
  const response=await transport('https://openrouter.ai/api/v1/chat/completions',{method:'POST',redirect:'error',headers:{authorization:'Bearer '+config.apiKey,'content-type':'application/json'},body,signal:AbortSignal.timeout(150000)});
  ensure(response.ok&&response.body&&response.headers.get('content-type')?.toLowerCase().includes('application/json'),'EDITORIAL_PROVIDER_HTTP_FAILURE');
  const reader=response.body.getReader(),chunks:Uint8Array[]=[];
  let size=0;
  try{for(;;){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>2_000_000){await reader.cancel();throw Error('EDITORIAL_PROVIDER_RESPONSE_LIMIT')}chunks.push(next.value)}}finally{reader.releaseLock()}
  const result=JSON.parse(Buffer.concat(chunks,size).toString('utf8'));
  const cost=result?.usage?.cost;
  ensure(result?.model===CUSTOMER_EDITORIAL_MODEL&&typeof cost==='number'&&Number.isFinite(cost)&&cost>=0,'EDITORIAL_PROVIDER_USAGE_INVALID');
  const costMicroUsd=Math.ceil(cost*1_000_000);
  config.observe({model:CUSTOMER_EDITORIAL_MODEL,costMicroUsd,promptHash:input.promptHash});
  ensure(costMicroUsd<=config.budgetMicroUsd,'EDITORIAL_PROVIDER_BUDGET_EXCEEDED');
  ensure(Array.isArray(result.choices)&&result.choices.length===1&&result.choices[0]?.finish_reason==='stop'&&typeof result.choices[0]?.message?.content==='string','EDITORIAL_PROVIDER_INCOMPLETE');
  return JSON.parse(result.choices[0].message.content);
 };
}
