// Synthetic reading transport. No requested output-length ceiling.
export const priceCeiling={prompt:0.10,completion:0.30};
export const priorSpendUsd=0.03740655828;
export const pilotBudgetUsd=0.05;
export const remainingBudgetUsd=pilotBudgetUsd-priorSpendUsd;
export const inputReserve=(system,user)=>(Buffer.byteLength(system)+Buffer.byteLength(user)+2048)*priceCeiling.prompt/1e6;
const cancellationMargin=0.001;
export async function generateWithoutLengthCap({model,system,user,temperature,headers,budget,log=()=>{}}){
 const promptReserve=inputReserve(system,user);
 if(!Number.isFinite(budget)||budget<=promptReserve+cancellationMargin)throw Error('REMAINING_BUDGET_HOLD');
 const controller=new AbortController();
 const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(300000)]);
 const body={model,messages:[{role:'system',content:system},{role:'user',content:user}],temperature,stream:true,stream_options:{include_usage:true},response_format:{type:'json_object'},reasoning:{enabled:false},provider:{sort:'price',max_price:priceCeiling,allow_fallbacks:true,require_parameters:true,data_collection:'deny',zdr:true}};
 const response=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',redirect:'error',headers,signal,body:JSON.stringify(body)});
 if(!response.ok)throw Error('HTTP_'+response.status);
 let content='',reasoningBytes=0,buffer='',usage=null,id=null,returnedModel=null,provider=null,finishReason=null,done=false;
 const decoder=new TextDecoder();
 const reader=response.body.getReader();
 function processLine(line){
  if(!line.startsWith('data:'))return;
  const value=line.slice(5).trim();
  if(value==='[DONE]'){done=true;return;}
  if(!value)return;
  const p=JSON.parse(value);
  if(p.error)throw Error('PROVIDER_STREAM_ERROR:'+String(p.error.code??'unknown'));
  id=p.id??id;returnedModel=p.model??returnedModel;provider=p.provider??provider;usage=p.usage??usage;
  const c=p.choices?.[0];
  if(typeof c?.delta?.content==='string')content+=c.delta.content;
  if(typeof c?.delta?.reasoning==='string')reasoningBytes+=Buffer.byteLength(c.delta.reasoning);
  else if(Array.isArray(c?.delta?.reasoning_details))reasoningBytes+=Buffer.byteLength(JSON.stringify(c.delta.reasoning_details));
  finishReason=c?.finish_reason??finishReason;
  // Monetary safety, not a fixed output length. Estimates and cancellation
  // are best effort, not a provider guarantee of exact billed cost.
  const estimate=promptReserve+(Buffer.byteLength(content)+reasoningBytes)*priceCeiling.completion/1e6;
  if(!finishReason&&estimate+cancellationMargin>=budget)throw Error('MONETARY_BUDGET_STREAM_STOP');
 }
 try{
  for(;;){
   const x=await reader.read();
   if(x.done)break;
   buffer+=decoder.decode(x.value,{stream:true});
   let n;
   while((n=buffer.indexOf('\n'))>=0){const l=buffer.slice(0,n).trimEnd();buffer=buffer.slice(n+1);processLine(l);}
  }
  buffer+=decoder.decode();
  if(buffer.trim())processLine(buffer.trimEnd());
 }catch(e){
  controller.abort();
  await reader.cancel().catch(()=>{});
  log({kind:'stream-interrupted',requestId:id,model:returnedModel,provider,finishReason,usage,content,reason:String(e.message)});
  throw e;
 }finally{reader.releaseLock();}
 const result={content,usage,provider,requestId:id,model:returnedModel,finishReason,cost:usage?.cost,done};
 log({kind:'api-response',...result});
 if(returnedModel!==model)throw Error('MODEL_MISMATCH');
 if(typeof result.cost!=='number'||!Number.isFinite(result.cost)||result.cost<0)throw Error('COST_UNKNOWN');
 if(result.cost>budget)throw Error('TOTAL_COST_HOLD');
 if(!content.trim())throw Error('EMPTY_CONTENT');
 return result;
}
