import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const data=JSON.parse(fs.readFileSync(new URL('./cases.json',import.meta.url),'utf8'));
const p=JSON.parse(fs.readFileSync(new URL('./profiles.json',import.meta.url),'utf8'));
const model='deepseek/deepseek-v4.1-flash-1017', maxTokens=6500;
assert.equal(data.syntheticOnly,true);
assert.equal(data.engineCommit,'1645af4aa896337d53aab88da3ff325182b4a9e0');
assert.deepEqual(data.cases.map(c=>c.character),['mira','taegyeom']);
assert.equal(Object.keys(p.profiles).length,9);
const ids=['overview','natal','strengths','interactions','dayun','period','guidance'];
const banned=/(?:다만|검증용|연구용|공식 발급|판매 가능|엔진|원본 판정|근거 번호|판정 유보|판단 유보|국소 작용|자료에 따르면|[AB][1-8]\b)/u;
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const cases=data.cases.map(c=>{
 assert.match(c.hash,/^[0-9a-f]{64}$/);
 assert.deepEqual(c.chapters.map(s=>s[0]),ids);
 const chapters=c.chapters.map(([id,refs,goal])=>({id,evidenceIds:refs.split(' '),goal}));
 for(const s of chapters)for(const id of s.evidenceIds)assert.ok(c.facts.some(f=>f.id===id));
 const system=p.common+'\n캐릭터: '+c.name+'\n'+p.profiles[c.character];
 const user=JSON.stringify({product:c.product,period:data.period,facts:c.facts,chapters,outputExample:{sections:chapters.map(s=>({id:s.id,title:'...',paragraphs:['...'],evidenceIds:s.evidenceIds}))}});
 const reserve=(Buffer.byteLength(system)+Buffer.byteLength(user)+2048)*0.30/1e6+maxTokens*1.20/1e6;
 assert.ok(reserve<=0.035);
 return {...c,chapters,system,user,reserve,inputHash:sha(system+'\n'+user)};
});
const total=cases.reduce((s,c)=>s+c.reserve,0);assert.ok(total<=0.07);
function inspect(c,v){
 const errs=[];
 if(!v||!Array.isArray(v.sections)||v.sections.length!==7)return ['sections'];
 for(const [i,s] of v.sections.entries()){
  const expected=c.chapters[i];
  if(s.id!==expected.id||typeof s.title!=='string'||!s.title.trim()||!Array.isArray(s.paragraphs)||s.paragraphs.length<1||s.paragraphs.length>5||s.paragraphs.some(x=>typeof x!=='string'||!x.trim())){errs.push(expected.id+':shape');continue;}
  if(JSON.stringify(s.evidenceIds)!==JSON.stringify(expected.evidenceIds))errs.push(expected.id+':references');
  if(banned.test(s.title+' '+s.paragraphs.join(' ')))errs.push(expected.id+':editorial');
 }
 return errs;
}
for(const c of cases){
 const mock={sections:c.chapters.map(s=>({id:s.id,title:'예시',paragraphs:['이 문장은 구조 검사입니다.'],evidenceIds:s.evidenceIds}))};assert.deepEqual(inspect(c,mock),[]);
 mock.sections[0].paragraphs=['다만'];assert.ok(inspect(c,mock).includes('overview:editorial'));
}
console.log(JSON.stringify({offline:'pass',cases:cases.map(c=>({character:c.character,inputHash:c.inputHash,reserve:c.reserve})),total}));
if(!process.argv.includes('--live'))process.exit(0);
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REF,'refs/heads/main');
assert.equal(process.env.GITHUB_RUN_ATTEMPT,'1');
assert.equal(process.env.GITHUB_ACTOR,'gycha0109-beep');
assert.equal(process.env.MYEONGHA_APPROVAL,'true');
assert.ok(process.env.OPENROUTER_API_KEY);
const out=process.env.RUNNER_TEMP+'/character-voice-pilot.jsonl';
const fd=fs.openSync(out,'wx');
const log=v=>{fs.writeSync(fd,JSON.stringify(v)+'\n');fs.fsyncSync(fd)};
const auth={authorization:'Bearer '+process.env.OPENROUTER_API_KEY};
try{
 const k=await fetch('https://openrouter.ai/api/v1/key',{headers:auth,signal:AbortSignal.timeout(15000),redirect:'error'});
 assert.equal(k.status,200);
 const remaining=(await k.json()).data.limit_remaining;
 assert.ok(remaining===null||(typeof remaining==='number'&&remaining>=total),'KEY_BUDGET_HOLD');
 log({kind:'start',runId:process.env.GITHUB_RUN_ID,syntheticOnly:true,total,model,engineCommit:data.engineCommit});
 let errors=0;
 for(const c of cases){
  log({kind:'dispatch',character:c.character,sourceHash:c.hash,inputHash:c.inputHash});
  const start=Date.now();
  try{
   const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),headers:{...auth,'content-type':'application/json'},body:JSON.stringify({model,messages:[{role:'system',content:c.system},{role:'user',content:c.user}],max_tokens:maxTokens,temperature:0.45,stream:false,response_format:{type:'json_object'},reasoning:{enabled:false},provider:{max_price:{prompt:0.30,completion:1.20},allow_fallbacks:true,require_parameters:true,data_collection:'deny',zdr:true}})});
   if(!r.ok){log({kind:'http_error',character:c.character,status:r.status});errors++;continue;}
   const v=await r.json(),choice=v.choices?.[0],cost=v.usage?.cost,content=choice?.message?.content;
   log({kind:'response',character:c.character,model:v.model,provider:v.provider,requestId:v.id,usage:v.usage,elapsedMs:Date.now()-start,finishReason:choice?.finish_reason,content});
   assert.equal(v.model,model);assert.ok(typeof cost==='number'&&Number.isFinite(cost)&&cost>=0&&cost<=c.reserve,'COST_HOLD');assert.equal(choice.finish_reason,'stop');
   let parsed;
   try{parsed=JSON.parse(content)}catch{const f=String.fromCharCode(96).repeat(3),lines=content.trim().split(/\r?\n/);assert.ok([f,f+'json'].includes(lines[0])&&lines.at(-1)===f);parsed=JSON.parse(lines.slice(1,-1).join('\n'));}
   const failures=inspect(c,parsed);
   log({kind:'review',character:c.character,formatPass:failures.length===0,failures,semanticReview:'pending',voiceReview:'pending',cost,sections:parsed.sections});
   if(failures.length)errors++;
  }catch(e){log({kind:'failure',character:c.character,type:e?.name??'Error'});errors++;}
 }
 if(errors)process.exitCode=1;
}finally{fs.closeSync(fd);}
