import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const raw=fs.readFileSync(new URL('./case.json',import.meta.url));
assert.equal(sha(raw),'d8d3199b8b359ea4f7aa78aa980b13e302abce194d8c543b231198c5ba2969c3');
const q=JSON.parse(raw);
assert.equal(q.syntheticOnly,true);
assert.equal(q.character,'baekheon');
assert.equal(q.inputSha256,sha(q.system+'\n'+q.user));
assert.equal(q.model,'deepseek/deepseek-v4.1-flash-1017');
assert.equal(q.maxTokens,6500);
assert.deepEqual(q.chapters.map(x=>x.id),['overview','natal','strengths','interactions','dayun','period','guidance']);
const reserve=(Buffer.byteLength(q.system)+Buffer.byteLength(q.user)+2048)*0.30/1e6+q.maxTokens*1.20/1e6;
assert.ok(reserve<=0.035);
const banned=/(?:검증용|연구용|공식 발급|상품 출시|판매 가능|엔진|원본 판정|근거 번호|근거 부족|판정 유보|판단을 유보|미확정|미확인|확인되지 않|확정되지 않|단정하지 않|예측하지 않|판정하지 않|판단하지 않|보장하지 않|해석 범위|지원 범위|자료상|조건부 판단|국소 확인|자료에 따르면|다만|[FE][0-9]{1,3}\b)/u;
function inspect(v){
 const failures=[];
 if(!v||Object.keys(v).join(',')!=='sections'||!Array.isArray(v.sections)||v.sections.length!==q.chapters.length)return ['INVALID_SECTIONS'];
 for(const [i,s] of v.sections.entries()){
  const id=q.chapters[i].id;
  if(!s||s.id!==id||Object.keys(s).sort().join(',')!=='id,paragraphs'||!Array.isArray(s.paragraphs)){failures.push(id+':shape');continue;}
  const t=s.paragraphs.join('\n');
  if(s.paragraphs.length<2||s.paragraphs.length>5||s.paragraphs.some(p=>typeof p!=='string'||p.trim().length<35)||t.length<180||t.length>1600)failures.push(id+':length');
  if(banned.test(t))failures.push(id+':editorial_policy');
  if(/(?:반드시 부자|반드시 돈|수익률\s*\d|매수하|매도하|무조건|평생 가난|질병|진단)/u.test(t))failures.push(id+':unsupported_prediction');
 }
 return failures;
}
const mock={sections:q.chapters.map(x=>({id:x.id,paragraphs:[('문장 예시를 이용한 글자 수 검사입니다. ').repeat(6),('이것은 글자 수 테스트에 사용하는 예시 문장입니다. ').repeat(6)]}))};
assert.deepEqual(inspect(mock),[]);
for(const phrase of ['다만','검증용','판정 유보','근거 부족','판단하지 않습니다','E13']){
 const bad=structuredClone(mock);bad.sections[0].paragraphs[0]+=' '+phrase;assert.ok(inspect(bad).includes('overview:editorial_policy'));
}
const coveragePatterns={
 overview:[/편관|갑목/u,/편인|병화/u],
 natal:[/갑/u,/병/u,/무|비견/u,/통근|지장간|뿌리/u],
 strengths:[/준비|수용/u,/통관|생조|목극토/u],
 interactions:[/갑목|목극토|목생화/u,/병화|화생토/u,/무토|토/u],
 dayun:[/신미/u,/2023/u,/2033/u],
 period:[/기해/u,/경자/u,/12월\s*7일|12[.-]0?7/u],
 guidance:[/준비|수용/u,/책임|보존|축적|관리/u]
};
function checkCoverage(v){
 return v.sections.flatMap(s=>coveragePatterns[s.id].map((pattern,i)=>pattern.test(s.paragraphs.join('\n'))?null:s.id+':concept_'+(i+1)).filter(Boolean));
}
assert.ok(checkCoverage(mock).length>0);
const rich=structuredClone(mock);
const words={overview:'편관 병화',natal:'갑 병 무토 지장간',strengths:'준비 통관',interactions:'갑목 병화 무토',dayun:'신미 2023 2033',period:'기해 경자 12월 7일',guidance:'준비 책임'};
for(const s of rich.sections)s.paragraphs[0]+=' '+words[s.id];
assert.deepEqual(checkCoverage(rich),[]);
console.log(JSON.stringify({offlineChecks:'pass',reservationUSD:reserve,chapters:q.chapters.length,calls:1,conceptCoverageGate:true}));
if(!process.argv.includes('--live'))process.exit(0);
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REF,'refs/heads/main');
assert.equal(process.env.GITHUB_RUN_ATTEMPT,'1');
assert.equal(process.env.GITHUB_ACTOR,'gycha0109-beep');
assert.equal(process.env.MYEONGHA_APPROVAL,'true');
assert.ok(process.env.OPENROUTER_API_KEY);
const output=process.env.RUNNER_TEMP+'/baekheon-editorial-pilot.jsonl',fd=fs.openSync(output,'wx');
const log=v=>{fs.writeSync(fd,JSON.stringify(v)+'\n');fs.fsyncSync(fd)};
try{
 log({kind:'start',syntheticOnly:true,runId:process.env.GITHUB_RUN_ID,fixtureHash:sha(raw),reserve});
 const auth={'authorization':'Bearer '+process.env.OPENROUTER_API_KEY};
 const kr=await fetch('https://openrouter.ai/api/v1/key',{headers:auth,signal:AbortSignal.timeout(15000),redirect:'error'});
 assert.equal(kr.status,200);
 const k=(await kr.json()).data;
 assert.ok(k.limit_remaining===null||(typeof k.limit_remaining==='number'&&k.limit_remaining>=reserve),'KEY_BUDGET_HOLD');
 log({kind:'key_check',status:kr.status,budget:'sufficient',freeTier:k.is_free_tier??null});
 log({kind:'dispatch',model:q.model,inputSha256:q.inputSha256});
 const start=Date.now();
 const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),headers:{...auth,'content-type':'application/json'},body:JSON.stringify({model:q.model,messages:[{role:'system',content:q.system},{role:'user',content:q.user}],max_tokens:q.maxTokens,temperature:0.35,stream:false,response_format:{type:'json_object'},reasoning:{enabled:false},provider:{max_price:{prompt:0.30,completion:1.20},allow_fallbacks:true,require_parameters:true,data_collection:'deny',zdr:true}})});
 if(!r.ok){let e={};try{e=(await r.json()).error??{}}catch{};log({kind:'http_error',status:r.status,provider:typeof e.metadata?.provider_name==='string'&&/^[A-Za-z0-9 ._()-]{1,48}$/.test(e.metadata.provider_name)?e.metadata.provider_name:null});throw Error('PROVIDER_HTTP_'+r.status)}
 const v=await r.json(),c=v.choices?.[0],cost=v.usage?.cost;
 log({kind:'response',model:q.model,actualModel:v.model,provider:v.provider,requestId:v.id,usage:v.usage,elapsedMs:Date.now()-start,finishReason:c?.finish_reason,content:c?.message?.content});
 assert.equal(v.model,q.model);
 assert.ok(typeof cost==='number'&&Number.isFinite(cost)&&cost>=0&&cost<=reserve,'COST_HOLD');
 assert.equal(c.finish_reason,'stop');
 const text=c.message.content.trim();
 let value,normalized=false;
 try{value=JSON.parse(text)}catch{
  const lines=text.split(/\r?\n/),f=String.fromCharCode(96).repeat(3);
  if(![f,f+'json'].includes(lines[0])||lines.at(-1)!==f){log({kind:'review',accepted:false,failures:['invalid_json'],semanticReview:'pending',cost});process.exitCode=1;throw Error('JSON_HOLD')}
  value=JSON.parse(lines.slice(1,-1).join('\n'));normalized=true;
 }
 const failures=inspect(value);if(failures.length===0)failures.push(...checkCoverage(value));
 log({kind:'review',accepted:failures.length===0,failures,normalized,semanticReview:'pending',cost});
 console.log(JSON.stringify({calls:1,editorialFormatPass:failures.length===0,failures,normalized,cost}));
 if(failures.length)process.exitCode=1;
}finally{fs.closeSync(fd)}
