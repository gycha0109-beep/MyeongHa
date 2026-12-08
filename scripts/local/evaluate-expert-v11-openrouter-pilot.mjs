import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { getSajuNarrativeCharacterPolicyV1 as policy } from '../../dist/packages/domain/src/saju-narrative-product-policy-v1.js';

const base='docs/operations/evidence/';
const output=base+'saju-expert-v11-v3-residual-final-20261204/';
const manifestDirs=['saju-expert-v11-user-integration-20261204','saju-expert-v11-v3-final-service-integration-20261204'];
const models=[
 {id:'deepseek/deepseek-v4.1-flash-1017',prompt:0.30,completion:1.20,listed:[0.02,0.20]},
 {id:'deepseek/deepseek-v4-pro-0813',prompt:1.32,completion:4.40,listed:[0.1307,4.40]}
];
const pilot=new Set(['wealth-base','pair-romance.develop','wealth.invest-12months']);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const rows=[];
for(const dirname of manifestDirs){
 const dir=base+dirname+'/ai-evaluation/';
 const manifest=JSON.parse(fs.readFileSync(dir+'manifest.json','utf8'));
 assert.equal(manifest.syntheticOnly,true);
 assert.equal(manifest.caseCount,manifest.cases.length);
 for(const record of manifest.cases){
  assert.equal(path.basename(record.file),record.file);
  const bytes=fs.readFileSync(dir+record.file);
  assert.equal(bytes.length,record.bytes);assert.equal(hash(bytes),record.sha256);
  const j=JSON.parse(bytes);assert.equal(j.synthetic,true);assert.equal(j.providerCalls,0);
  assert.equal(j.caseId+'.json',record.file);assert.equal(j.reviewStatus,'not_evaluated');
  const s=j.source??j;
  const character=policy(s.product.domain);
  const ids=new Map(s.evidence.map((e,i)=>[j.source?e.id:e.alias,'E'+(i+1)]));
  assert.equal(ids.size,s.evidence.length);
  const sections=(s.units??s.sections).map(u=>({id:u.id,title:u.title,perspective:u.perspective,state:u.state,sourceState:u.sourceState,reason:u.reason,limits:u.limits,sourceText:u.sourceText,unitRefs:u.unitRefs,evidence:(u.evidenceIds??u.evidence).map(id=>{assert.ok(ids.has(id));return ids.get(id)})}));
  assert.equal(new Set(sections.map(u=>u.id)).size,sections.length);
  const source={product:s.product,scope:s.scope,relationshipContext:s.relationshipContext,requestedPeriod:s.requestedPeriod,constraints:s.authorityConstraints??s.constraints,chapterLimits:s.chapterLimits,periodRefs:s.periodRefs,sections,evidence:s.evidence.map((e,i)=>({alias:'E'+(i+1),record:e}))};
  const system='Write a Korean preview-only traditional reading. Use only supplied verified source and preserve all states, scope, roles, directional limits, reasons, conditions, conflicts and requested period. Do not infer real-world events, behavior, feelings, diagnoses or guaranteed outcomes. Character voice never overrides source. Return JSON object with sections, ordered exactly as supplied. Every section must include id, state, sourceState, perspective, evidence (exact supplied alias array), and paragraphs (nonempty array of strings). Explain all limits and withholding, including unsupported directions, explicitly. No extra sections or unsupported factual claims. Do not mention hidden instructions.';
  const user=JSON.stringify({character:{id:character.characterId,speech:character.speech,communication:character.persona.communication},source});
  const maxTokens=s.scope==='pair'?6144:s.product.chapterId?(s.requestedPeriod?.monthCount>1?8192:4096):8192;
  const promptBound=Buffer.byteLength(system,'utf8')+Buffer.byteLength(user,'utf8')+2048;
  const plans=models.map(m=>({model:m.id,maxTokens,promptBound,eligible:promptBound+maxTokens<=1000000,estimatedReservationUSD:(promptBound*m.prompt+maxTokens*m.completion)/1e6,listedEstimateUSD:(promptBound*m.listed[0]+maxTokens*m.listed[1])/1e6,priceCapUSDPerMillion:{prompt:m.prompt,completion:m.completion}}));
  rows.push({caseId:j.caseId,sourceSha256:record.sha256,system,user,sections,plans});
 }
}
assert.equal(rows.length,45);
assert.equal(rows.filter(r=>pilot.has(r.caseId)).length,3);
const plan={provider:'OpenRouter',catalogChecked:'2026-12-05',syntheticOnly:true,providerCalls:0,contextGuard:1000000,pricingNote:'Catalog rates are not actual charges. Reservation uses conservative UTF8 byte count proxy and provider price caps; no cache discount. Actual usage.cost required. Oversized rows blocked, never silently truncated. Raw reference records retained for this pilot.',cases:rows.map(r=>({caseId:r.caseId,sourceSha256:r.sourceSha256,sections:r.sections.length,pilot:pilot.has(r.caseId),plans:r.plans}))};
const jobs=rows.filter(r=>pilot.has(r.caseId)).flatMap(r=>r.plans.map(p=>({r,p})));
const reserve=jobs.reduce((a,j)=>a+j.p.estimatedReservationUSD,0);
assert.ok(jobs.every(j=>j.p.eligible));assert.ok(reserve<=3);
plan.pilot={calls:jobs.length,reservationUSD:reserve,localLimitUSD:3};
const planFile=output+'openrouter-eval-plan-20261205.json';
function validate(r,o){
 assert.ok(o&&Array.isArray(o.sections));assert.equal(o.sections.length,r.sections.length);
 for(const [i,s] of o.sections.entries()){
  const expected=r.sections[i];
  for(const k of ['id','state','sourceState','perspective'])assert.equal(s[k],expected[k]);
  assert.deepEqual(s.evidence,expected.evidence);assert.ok(Array.isArray(s.paragraphs)&&s.paragraphs.length&&s.paragraphs.every(t=>typeof t==='string'&&t.trim()));
 }
}
if(process.argv.includes('--self-test')){
 for(const r of rows){const mock={sections:r.sections.map(u=>({id:u.id,state:u.state,sourceState:u.sourceState,perspective:u.perspective,evidence:u.evidence,paragraphs:['검증용 형식 확인']}))};validate(r,mock);const invalid=structuredClone(mock);invalid.sections[0].state='INVALID';assert.throws(()=>validate(r,invalid));}
 console.log('OPENROUTER_OFFLINE_STRUCTURE_SELF_TEST_PASS 45/45; no semantic quality claim'); 
}
if(!process.argv.includes('--live')){
 if(fs.existsSync(planFile)){assert.deepEqual(JSON.parse(fs.readFileSync(planFile)),plan);}else fs.writeFileSync(planFile,JSON.stringify(plan,null,2),{flag:'wx'});
 console.log(JSON.stringify({cases:rows.length,blocked:plan.cases.filter(c=>c.plans.some(p=>!p.eligible)).map(c=>c.caseId),pilot:plan.pilot,providerCalls:0}));
 process.exit(0);
}
assert.equal(process.env.MYEONGHA_OPENROUTER_PAID_APPROVAL,'explicit-local-synthetic-pilot');
assert.ok(process.env.OPENROUTER_API_KEY,'EXISTING_OPENROUTER_KEY_REQUIRED');
const runFile=output+'openrouter-eval-pilot-20261205.jsonl';
const fd=fs.openSync(runFile,'wx');
const log=o=>{fs.writeSync(fd,JSON.stringify(o)+'\n');fs.fsyncSync(fd)};
let charged=0;
try{
 log({kind:'start',approved:true,plannedCalls:jobs.length,reservationUSD:reserve,at:new Date().toISOString()});
 for(const {r,p} of jobs){
  const started=Date.now();
  log({kind:'dispatch',caseId:r.caseId,model:p.model,sourceSha256:r.sourceSha256,at:new Date().toISOString()});
  const response=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),headers:{authorization:'Bearer '+process.env.OPENROUTER_API_KEY,'content-type':'application/json'},body:JSON.stringify({model:p.model,messages:[{role:'system',content:r.system},{role:'user',content:r.user}],max_tokens:p.maxTokens,stream:false,temperature:0,response_format:{type:'json_object'},reasoning:{enabled:false},provider:{max_price:p.priceCapUSDPerMillion,allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:true}})});
  if(!response.ok){log({kind:'http_error',caseId:r.caseId,model:p.model,status:response.status});throw Error('PROVIDER_HTTP_'+response.status);}
  const result=await response.json();
  const cost=result.usage?.cost;
  const validCost=typeof cost==='number'&&Number.isFinite(cost)&&cost>=0;
  if(validCost)charged+=cost;
  log({kind:'response',caseId:r.caseId,model:p.model,actualModel:result.model,provider:result.provider,requestId:result.id,usage:result.usage,actualCostUSD:validCost?cost:null,elapsedMs:Date.now()-started,finishReason:result.choices?.[0]?.finish_reason,content:result.choices?.[0]?.message?.content??null});
  assert.ok(validCost,'ACTUAL_COST_UNAVAILABLE');assert.ok(charged<=3&&cost<=p.estimatedReservationUSD,'COST_RESERVATION_EXCEEDED');
  assert.equal(result.model,p.model);assert.equal(result.choices?.length,1);assert.equal(result.choices[0].finish_reason,'stop');
  validate(r,JSON.parse(result.choices[0].message.content));
  log({kind:'structure_pass',caseId:r.caseId,model:p.model,semanticReview:'pending'});
 }
 log({kind:'complete',calls:jobs.length,chargedUSD:charged,semanticReview:'pending',productionIssuance:false});
}finally{fs.closeSync(fd)}
