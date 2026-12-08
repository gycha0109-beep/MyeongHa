import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const here=new URL('./cases.json',import.meta.url);
const raw=fs.readFileSync(here);
assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'fa08a680f829af1d4d76c42161eb640180b7a87c0e457135c110c0af344b7b19');
const data=JSON.parse(raw);
assert.equal(data.syntheticOnly,true);
assert.deepEqual(data.cases.map(r=>r.caseId),['wealth-base','pair-romance.develop','wealth.invest-12months']);
const models=[{id:'deepseek/deepseek-v4.1-flash-1017',prompt:0.30,completion:1.20},{id:'deepseek/deepseek-v4-pro-0813',prompt:1.32,completion:4.40}];
const jobs=data.cases.flatMap(r=>models.map(m=>{
 assert.match(r.sourceSha256,/^[0-9a-f]{64}$/);
 assert.equal(r.promptBound,Buffer.byteLength(r.system)+Buffer.byteLength(r.user)+2048);
 const s=JSON.parse(r.user).source;
 assert.equal(s.constraints.researchOnly,true);assert.equal(s.constraints.maySell,false);assert.equal(s.constraints.officialIssueAuthorized,false);assert.equal(s.constraints.mayGenerateNewMeaning,false);
 assert.ok(s.sections.length&&s.evidence.length);
 const ids=new Set(s.evidence.map(e=>e.alias));assert.equal(ids.size,s.evidence.length);
 for(const u of s.sections)assert.ok(u.evidence.every(e=>ids.has(e)));
 assert.ok(r.maxTokens<=8192&&r.promptBound<30000);
 return {r,m,s,reserve:(r.promptBound*m.prompt+r.maxTokens*m.completion)/1e6};
}));
const reserve=jobs.reduce((a,j)=>a+j.reserve,0);
assert.equal(jobs.length,6);assert.ok(reserve<=0.25);
function validate(s,o){
 assert.ok(o&&Array.isArray(o.sections));assert.equal(o.sections.length,s.sections.length);
 for(const [i,v] of o.sections.entries()){
  const e=s.sections[i];for(const k of ['id','state','sourceState','perspective'])assert.equal(v[k],e[k]);
  assert.deepEqual(v.evidence,e.evidence);
  assert.ok(Array.isArray(v.paragraphs)&&v.paragraphs.length&&v.paragraphs.every(t=>typeof t==='string'&&t.trim()));
 }
}
for(const {s} of jobs){const x={sections:s.sections.map(u=>({id:u.id,state:u.state,sourceState:u.sourceState,perspective:u.perspective,evidence:u.evidence,paragraphs:['검증용']}))};validate(s,x);x.sections[0].state='INVALID';assert.throws(()=>validate(s,x))}
console.log(JSON.stringify({syntheticOnly:true,calls:jobs.length,reservationUSD:reserve,mode:process.argv.includes('--live')?'live':'offline'}));
if(!process.argv.includes('--live'))process.exit(0);
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REF,'refs/heads/main');
assert.equal(process.env.GITHUB_RUN_ATTEMPT,'1');
assert.equal(process.env.GITHUB_ACTOR,'gycha0109-beep');
assert.equal(process.env.MYEONGHA_APPROVAL,'true');
assert.ok(process.env.OPENROUTER_API_KEY);
const file=process.env.RUNNER_TEMP+'/expert-v11-openrouter-pilot.jsonl';
const fd=fs.openSync(file,'wx');
const log=o=>{fs.writeSync(fd,JSON.stringify(o)+'\n');fs.fsyncSync(fd)};
let charged=0,completed=0,structurePassed=0;
try{
 log({kind:'start',runId:process.env.GITHUB_RUN_ID,commit:process.env.GITHUB_SHA,reservationUSD:reserve,syntheticOnly:true});
 for(const {r,m,s,reserve:callReserve} of jobs){
  log({kind:'dispatch',caseId:r.caseId,model:m.id,sourceSha256:r.sourceSha256});
  const start=Date.now();
  const response=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),headers:{authorization:'Bearer '+process.env.OPENROUTER_API_KEY,'content-type':'application/json'},body:JSON.stringify({model:m.id,messages:[{role:'system',content:r.system},{role:'user',content:r.user}],max_tokens:r.maxTokens,stream:false,temperature:0,response_format:{type:'json_object'},reasoning:{enabled:false},provider:{max_price:{prompt:m.prompt,completion:m.completion},allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:true}})});
  if(!response.ok){log({kind:'http_error',caseId:r.caseId,model:m.id,status:response.status});throw Error('PROVIDER_HTTP_'+response.status)}
  const v=await response.json(),cost=v.usage?.cost;
  const validCost=typeof cost==='number'&&Number.isFinite(cost)&&cost>=0;
  if(validCost)charged+=cost;
  completed++;
  log({kind:'response',caseId:r.caseId,model:m.id,actualModel:v.model,provider:v.provider,requestId:v.id,usage:v.usage,actualCostUSD:validCost?cost:null,elapsedMs:Date.now()-start,finishReason:v.choices?.[0]?.finish_reason,content:v.choices?.[0]?.message?.content??null});
  assert.ok(validCost,'ACTUAL_COST_UNAVAILABLE');assert.ok(charged<=reserve&&cost<=callReserve,'COST_RESERVATION_EXCEEDED');
  assert.equal(v.model,m.id);assert.equal(v.choices?.length,1);
  try{assert.equal(v.choices[0].finish_reason,'stop');validate(s,JSON.parse(v.choices[0].message.content));structurePassed++;log({kind:'structure_pass',caseId:r.caseId,model:m.id,semanticReview:'pending'})}
  catch{log({kind:'structure_fail',caseId:r.caseId,model:m.id,semanticReview:'pending'})}
 }
 log({kind:'complete',calls:completed,structurePassed,chargedUSD:charged,semanticReview:'pending',productionIssuance:false});
 console.log(JSON.stringify({completed,structurePassed,chargedUSD:charged}));
}finally{fs.closeSync(fd)}
