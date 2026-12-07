import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {inputReserve,generateWithoutLengthCap,remainingBudgetUsd} from './uncapped-generation.mjs';
const data=JSON.parse(fs.readFileSync(new URL('./cases.json',import.meta.url),'utf8'));
const p=JSON.parse(fs.readFileSync(new URL('./profiles.json',import.meta.url),'utf8'));
const model='deepseek/deepseek-v4.1-flash-1017';
assert.equal(data.syntheticOnly,true);
assert.equal(data.engineCommit,'1645af4aa896337d53aab88da3ff325182b4a9e0');
assert.deepEqual(data.cases.map(c=>c.character),['mira','taegyeom']);
assert.equal(Object.keys(p.profiles).length,9);
const ids=['overview','natal','strengths','interactions','dayun','period','guidance'];
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const cases=data.cases.map(c=>{
 assert.match(c.hash,/^[0-9a-f]{64}$/);
 assert.deepEqual(c.chapters.map(s=>s[0]),ids);
 const chapters=c.chapters.map(([id,refs,goal])=>({id,evidenceIds:refs.split(' '),goal}));
 for(const s of chapters)for(const id of s.evidenceIds)assert.ok(c.facts.some(f=>f.id===id));
 const system=p.common+'\n캐릭터: '+c.name+'\n'+p.profiles[c.character];
 const user=JSON.stringify({product:c.product,period:data.period,facts:c.facts,chapters,outputExample:{sections:chapters.map(s=>({id:s.id,title:'...',paragraphs:['...'],evidenceIds:s.evidenceIds}))}});
 const reserve=inputReserve(system,user);
 return {...c,chapters,system,user,reserve,inputHash:sha(system+'\n'+user)};
});
const total=cases.reduce((sum,c)=>sum+c.reserve,0);assert.ok(total<remainingBudgetUsd);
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
 let errors=0,spent=0;
 for(const c of cases){
  log({kind:'dispatch',character:c.character,sourceHash:c.hash,inputHash:c.inputHash});
  const start=Date.now();
  try{
   const result=await generateWithoutLengthCap({model,system:c.system,user:c.user,temperature:.45,headers:{...auth,'content-type':'application/json'},budget:remainingBudgetUsd-spent,log:v=>log({...v,character:c.character})});
   const {content,cost}=result;
   spent+=cost;
   let parsed;
   try{parsed=JSON.parse(content)}catch{const f=String.fromCharCode(96).repeat(3),lines=content.trim().split(/\r?\n/);assert.ok([f,f+'json'].includes(lines[0])&&lines.at(-1)===f);parsed=JSON.parse(lines.slice(1,-1).join('\n'));}
   log({kind:'review',character:c.character,semanticReview:'pending',voiceReview:'pending',cost,sections:parsed.sections});
  }catch(e){log({kind:'failure',character:c.character,type:e?.name??'Error',message:String(e.message)});errors++;break;}
 }
 if(errors)process.exitCode=1;
}finally{fs.closeSync(fd);}
