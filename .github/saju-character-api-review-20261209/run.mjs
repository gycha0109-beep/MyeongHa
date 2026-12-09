import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,appendFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const here=dirname(fileURLToPath(import.meta.url));
const read=name=>JSON.parse(readFileSync(join(here,name),'utf8'));
const examples=read('approved-examples.json'),sources=read('sources.json');
const model='deepseek/deepseek-v4.1-flash-1017';
const maxTokens=10000; // response safety ceiling, not a paragraph or prose length rule
const capUSD=0.35, maxPrice={prompt:0.30,completion:1.20};
const digest=s=>createHash('sha256').update(s).digest('hex');
const live=process.argv.includes('--live');
const root=process.env.MYEONGHA_REVIEW_OUTPUT??join(here,'output');
assert.equal(examples.syntheticOnly,true);assert.equal(sources.syntheticOnly,true);
assert.equal(examples.examples.length,9);assert.equal(sources.cases.length,9);
assert.equal(new Set(sources.cases.map(s=>s.productId)).size,9);
assert.equal(sources.cases.reduce((n,s)=>n+s.sections.length,0),71);
const jobs=sources.cases.map(s=>{
 assert.equal(s.syntheticOnly,true);assert.equal(s.sourceRunId,48170400826);
 assert.equal(s.engineCommit,'1645af4aa896337d53aab88da3ff325182b4a9e0');
 assert.match(s.sourceHash,/^[a-f0-9]{64}$/);
 const ex=examples.examples.find(e=>e.productId===s.productId);
 assert.ok(ex);assert.equal(ex.character,s.character);
 assert.deepEqual(ex.chapters.map(c=>c.title),s.sections.map(c=>c.title));
 const styleExamples=[ex.chapters[0],ex.chapters[Math.floor(ex.chapters.length/2)],ex.chapters.at(-1)];
 const system=s.system+'\n\n'+[
 '당신은 고객에게 직접 글을 쓰는 인물이다. 전문가의 중립적인 보고서를 먼저 작성하고 말투만 바꾸는 방식은 사용하지 않는다. 자신의 가치관, 관심, 판단과 감정이 글의 중심에서 자연스럽게 드러나게 한다.',
 '아래 집필 예문은 실제 승인된 당신의 글이다. 예문의 생각하는 방식과 감정의 깊이, 자연스러운 대화 감각을 익혀라. 예문의 문장이나 과거 사실, 날짜, 사주 판정을 이번 고객에게 복사하지 않는다. 예문에 있는 말버릇을 매 장 반복하지 않는다.',
 '고객의 질문에 먼저 답한다. 주어진 원본 해석의 뜻, 적용 조건과 상반되는 근거를 바꾸지 않는다. 원본에 없는 사건·능력·결과·날짜·관계·질병은 만들지 않는다. 미확정은 나쁜 운이나 부재로 바꾸지 않는다. 명리학 전문용어와 내부 개발·검증 표현을 피하고 생활에서 이해할 수 있는 말로 설명한다. 건강은 의학적 진단으로 표현하지 않는다.',
 '목차마다 다른 내용과 자연스러운 흐름을 가진 완결된 한 권을 집필한다. 문단 수, 문장 길이, 감정 표현 위치, 결론 형식은 정해 두지 않는다. 근거에 비례하여 구체적으로 쓰며 의미 없는 반복으로 분량을 늘리지 않는다.',
 '최종 출력은 JSON 객체 하나: {"sections":[{"id":"입력 목차 id","paragraphs":["본문 문단", "..."]}]}. 모든 입력 목차를 정확히 한 번씩 순서대로 작성한다. 제목은 앱이 붙인다. 본문에 내부 ID를 쓰지 않는다.'
 ].join('\n\n');
 const user=JSON.stringify({styleExamplesOnly:styleExamples,source:{productId:s.productId,title:s.title,syntheticBirth:s.birth,period:s.period,scope:'single',sourceProjection:s.sourceProjection,sections:s.sections,nativeTexts:s.nativeTexts}});
 const request={model,messages:[{role:'system',content:system},{role:'user',content:user}],max_tokens:maxTokens,temperature:0.7,stream:false,response_format:{type:'json_object'},reasoning:{enabled:false},provider:{max_price:maxPrice,allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:true}};
 const body=JSON.stringify(request);
 // Bound tokens using UTF-8 byte size plus framing, without cache discount.
 const reserve=(Buffer.byteLength(body,'utf8')+1024)*maxPrice.prompt/1e6+maxTokens*maxPrice.completion/1e6;
 return {s,body,reserve,requestHash:digest(body)};
});
const reserved=jobs.reduce((n,j)=>n+j.reserve,0);
assert.ok(reserved<=capUSD,'PILOT_BUDGET_LIMIT');
console.log(JSON.stringify({stage:'preflight',model,calls:9,maxTokens,reservedUSD:reserved,capUSD,requests:jobs.map(j=>({productId:j.s.productId,requestHash:j.requestHash,bytes:Buffer.byteLength(j.body),reserveUSD:j.reserve})),mode:live?'live':'offline'}));
if(!live)process.exit(0);
assert.equal(process.env.MYEONGHA_NINE_API_APPROVAL,'nine-synthetic-once-20261209');
assert.ok(process.env.OPENROUTER_API_KEY,'OPENROUTER_API_KEY_UNAVAILABLE');
mkdirSync(root,{recursive:true});
const logPath=join(root,'api-evidence.jsonl');
const log=v=>appendFileSync(logPath,JSON.stringify(v)+'\n','utf8');
const auth={authorization:'Bearer '+process.env.OPENROUTER_API_KEY};
const keyResponse=await fetch('https://openrouter.ai/api/v1/key',{headers:auth,redirect:'error',signal:AbortSignal.timeout(15000)});
assert.ok(keyResponse.ok,'KEY_CHECK_FAILED');
const keyData=(await keyResponse.json()).data;
assert.ok(keyData&&(keyData.limit_remaining===null||typeof keyData.limit_remaining==='number'&&keyData.limit_remaining>=reserved),'KEY_BUDGET_HOLD');
let dispatched=0,charged=0,unknownCharge=false;
const outputs=[];
const escape=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function render(){
 const html='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>명하 · 실제 AI 생성 비교본</title><style>body{margin:0;background:#faf8f3;color:#2c302e;font-family:system-ui,sans-serif;line-height:1.85;word-break:keep-all}main{max-width:820px;margin:auto;padding:24px}article{border-top:3px solid #8b7861;margin-top:40px;padding:24px 0}section{border-bottom:1px solid #ddd;padding:16px 0}nav{display:flex;flex-wrap:wrap;gap:12px}small{color:#666}h1,h2,h3{line-height:1.4}p{white-space:pre-wrap}</style></head><body><main><h1>명하 · 실제 API 생성 비교본</h1><p>동일 가상 고객 / '+escape(model)+' / 수동 윤문 없음 / 운영 발급·판매 아님</p><p>생성 성공 '+outputs.length+'/9 · 호출 '+dispatched+'회 · 보고된 비용 $'+charged.toFixed(8)+(unknownCharge?' (일부 청구 확인 불가)':'')+'</p><nav>'+outputs.map(o=>'<a href="#'+escape(o.productId)+'">'+escape(o.title)+'</a>').join('')+'</nav>'+outputs.map(o=>'<article id="'+escape(o.productId)+'"><small>'+escape(o.character)+' · '+escape(o.provider??'')+' · $'+o.cost.toFixed(8)+'</small><h2>'+escape(o.title)+'</h2>'+o.sections.map(s=>'<section><h3>'+escape(s.title)+'</h3>'+s.paragraphs.map(p=>'<p>'+escape(p)+'</p>').join('')+'</section>').join('')+'</article>').join('')+'</main></body></html>';
 writeFileSync(join(root,'nine-base-api-readings.html'),html,'utf8');
 writeFileSync(join(root,'summary.json'),JSON.stringify({model,dispatched,completed:outputs.length,reportedCostUSD:charged,unknownCharge,reservedUSD:reserved,previewOnly:true,sourceRunId:48170400826,products:outputs.map(o=>({productId:o.productId,sections:o.sections.length,usage:o.usage,cost:o.cost,requestId:o.requestId,provider:o.provider}))},null,2),'utf8');
}
try{
 for(const j of jobs){
  assert.ok(charged+j.reserve<=capUSD,'TOTAL_BUDGET_HOLD');
  dispatched++;unknownCharge=true;
  log({kind:'dispatch',productId:j.s.productId,model,sourceHash:j.s.sourceHash,requestHash:j.requestHash});
  let response;
  try{response=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',redirect:'error',headers:{...auth,'content-type':'application/json'},body:j.body,signal:AbortSignal.timeout(240000)});}catch{throw Error('TRANSPORT_UNKNOWN_CHARGE');}
  if(!response.ok){log({kind:'http_error',productId:j.s.productId,status:response.status});throw Error('PROVIDER_HTTP_'+response.status);}
  const v=await response.json(),c=v.choices?.[0],cost=v.usage?.cost;
  log({kind:'response',productId:j.s.productId,actualModel:v.model,provider:v.provider,requestId:v.id,usage:v.usage,finishReason:c?.finish_reason,content:c?.message?.content??null});
  assert.ok(typeof cost==='number'&&Number.isFinite(cost)&&cost>=0,'ACTUAL_COST_UNAVAILABLE');unknownCharge=false;charged+=cost;
  assert.ok(charged<=capUSD&&cost<=j.reserve,'COST_HOLD');
  assert.equal(v.model,model,'MODEL_MISMATCH');
  try{
   assert.equal(v.choices?.length,1);assert.equal(c.finish_reason,'stop');
   const out=JSON.parse(c.message.content);
   assert.ok(Array.isArray(out.sections));assert.deepEqual(out.sections.map(s=>s.id),j.s.sections.map(s=>s.id));
   const sections=out.sections.map((s,i)=>{assert.ok(Array.isArray(s.paragraphs)&&s.paragraphs.length>0&&s.paragraphs.every(p=>typeof p==='string'&&p.trim().length>0));return {id:s.id,title:j.s.sections[i].title,paragraphs:s.paragraphs};});
   outputs.push({productId:j.s.productId,title:j.s.title,character:j.s.character,provider:v.provider,requestId:v.id,usage:v.usage,cost,sections});
   log({kind:'format_pass',productId:j.s.productId,cost});
  }catch{log({kind:'format_failure',productId:j.s.productId,cost});}
  console.log(JSON.stringify({stage:'result',productId:j.s.productId,costUSD:cost,completed:outputs.length,dispatched,usage:v.usage}));
  render();
 }
}finally{render();}
assert.equal(outputs.length,9,'INCOMPLETE_READING_SET');
