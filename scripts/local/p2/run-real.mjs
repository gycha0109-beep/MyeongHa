import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as pause} from 'node:timers/promises';
import {seal,open} from './transfer.mjs';
import {SAJU_REALITY_FRESH_WRITING_V2,editorialRealityMonthlyPlan} from '../../../dist/apps/api/src/saju-reality-editorial-timing-v2.js';
import {SAJU_REALITY_READING_LANGUAGE_V1} from '../../../dist/apps/api/src/saju-reality-reading-language-v1.js';

const branch='dot/p2-editorial-real',repo='gycha0109-beep/MyeongHa',run=process.env.GITHUB_RUN_ID??'';
const model='z-ai/glm-5.3-flash';
const token=process.env.GH_TOKEN,apiKey=process.env.OPENROUTER_API_KEY;
const id=/^\d{1,20}$/u;
const at=name=>'.github/p2-transfer/'+run+'/'+name+'.json';
async function api(path,method='GET',value){
 const r=await fetch('https://api.github.com/repos/'+repo+'/contents/'+path+(method==='GET'?'?ref='+encodeURIComponent(branch):''),{
  method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','User-Agent':'myeongha-editorial-one-shot'},...(value?{body:JSON.stringify(value)}:{}),signal:AbortSignal.timeout(20000)
 });
 if(r.status===404&&method==='GET')return null;
 if(!r.ok)throw Error('Exchange HTTP '+r.status);
 return r.json();
}
async function publish(name,value){
 const text=JSON.stringify(value);
 return api(at(name),'PUT',{message:'Record encrypted editorial validation exchange',branch,content:Buffer.from(text).toString('base64')});
}
async function read(name){
 const x=await api(at(name));return x?JSON.parse(Buffer.from(x.content,'base64').toString('utf8')):null;
}
export async function engineInput(birth,root){
 const registry=await import(pathToFileURL(join(root,'dist/reading/expert-reading-registry.js')).href);
 const {projectExpertRealityMonths}=await import(pathToFileURL(join(root,'dist/reading/expert-reality-projection.js')).href);
 const domains=['business','romance','wealth'];
 const chapters=registry.EXPERT_CHAPTER_REGISTRY.filter(x=>domains.includes(x.id.split('.')[0])&&x.id!=='romance.reunion').map(x=>x.id);
 const prepared=registry.prepareExpertReading('editorial-fixture',birth,'2026-12-17T20:42:00.000Z',{startMonth:{year:2027,month:1},monthCount:12});
 const result=registry.runExpertReading(prepared,{domains,chapters,product:{},includeNatal:true});
 assert.equal(chapters.length,result.chapters.length);
 const chaptersOut=result.chapters.map(ch=>{
  const c=result.evidenceCatalog.find(x=>x.claimId===ch.claimIds[0]);
  if(ch.coverage==='withheld'){
   assert(!ch.paragraphs.some(p=>p.startsWith('[결론]')));
   return {id:ch.id,title:ch.title,state:'withheld'};
  }
  const review=result.meaningReviews.find(x=>x.chapterId===ch.id);
  const known=(review?.claim.value?.findings??[]).filter(f=>f.state==='local_confirmed'||f.state==='conditional').map(({key,state,reason,meaning,explanation})=>({key,state,reason,meaning,explanation}));
  const paragraphs=ch.paragraphs.filter(p=>!/^\[(행동|주의|시기|결론)\]/u.test(p)&&!/^(판단 유보:|지원 범위 및 해석 한계:)/u.test(p)).slice(0,7);
  return {id:ch.id,title:ch.title,state:c?.value?.meaningState??ch.coverage,known,paragraphs};
 });
 const selected=result.meaningReviews.filter(x=>x.coverage!=='withheld'&&chaptersOut.some(c=>c.id===x.chapterId&&c.state!=='withheld'));
 const shared=editorialRealityMonthlyPlan(projectExpertRealityMonths(prepared,selected));
 assert.equal(shared.length,12);
 // The supplemental contacts are literal observations, independent of the chapter disposition.
 // Remove duplicate occurrences inside each civil month, preserving each distinct role and exact span.
 const months=shared.map(({month,facts})=>({month,facts:[...new Map(facts.map(f=>[
  [f.reason,f.from,f.untilExclusive,f.contact?.kind??f.topic].join('|'),
  {pillar:f.pillar,from:f.from,untilExclusive:f.untilExclusive,reason:f.reason,...(f.contact?{contact:f.contact}:{classification:f.topic})}
 ])).values()]}));
 const kinds=[...new Set(months.flatMap(x=>x.facts.flatMap(f=>f.contact?[f.contact.kind]:[])))];
 assert(kinds.includes('break')&&kinds.includes('harm')&&kinds.includes('clash')&&kinds.includes('combine'));
 return {year:2027,scope:'singleChart',timeZone:'Asia/Seoul',chapters:chaptersOut,months,contactKinds:kinds};
}
export function compactMonthlyEvidence(months){
 const evidence={}, refs=new Map();
 const compact=months.map(({month,facts})=>({month,refIds:facts.map(f=>{
  const fingerprint=JSON.stringify(f);
  if(!refs.has(fingerprint)){
   const id='E'+(refs.size+1);
   refs.set(fingerprint,id);evidence[id]=f;
  }
  return refs.get(fingerprint);
 })}));
 const payload=JSON.parse(JSON.stringify({evidence,months:compact}));
 assert.deepEqual(payload.months.map(({month,refIds})=>({month,facts:refIds.map(id=>payload.evidence[id])})),months);
 return payload;
}
function validate(raw,input){
 try{
  const r=JSON.parse(raw);
  assert(r&&Array.isArray(r.months)&&r.months.length===12&&r.months.every((x,i)=>x.month===i+1&&typeof x.text==='string'&&(input.months[i].facts.length!==0||x.text.trim()==='')));
  assert(['business','romance','wealth'].every(k=>typeof r[k]==='string'&&r[k].trim()));
  return 'passed';
 }catch{return 'not_passed';}
}
async function main(){
 assert(id.test(run)&&process.env.GITHUB_REPOSITORY===repo&&process.env.GITHUB_REF==='refs/heads/main'&&process.env.GITHUB_WORKFLOW_REF===repo+'/.github/workflows/myeongha-p2-protected-launch.yml@refs/heads/main'&&process.env.GITHUB_RUN_ATTEMPT==='1'&&token);
 if(!apiKey){console.error('Existing OPENROUTER_API_KEY is not available to this job. Zero API calls.');process.exitCode=2;return;}
 const keys=generateKeyPairSync('rsa',{modulusLength:3072});
 await publish('input-pub',{key:keys.publicKey.export({type:'spki',format:'pem'}),run});
 console.log('Exchange key published; waiting for encrypted fixture.');
 let cipher;
 for(let i=0;i<55;i++){cipher=await read('input');if(cipher)break;await pause(8000);}
 if(!cipher){console.error('Encrypted private fixture did not arrive. Zero API calls.');process.exitCode=2;return;}
 const request=open(cipher,keys.privateKey);
 assert(request.run===run);
 const input=await engineInput(request.birth,process.env.P2_ENGINE_ROOT);
 const system=[
 SAJU_REALITY_READING_LANGUAGE_V1,SAJU_REALITY_FRESH_WRITING_V2,
 '한국어로 답한다. 태겸은 사업, 세연은 연애, 백헌은 재물을 말한다. 각 인물의 첫 문장은 실제 문제가 무엇인지 바로 짚는다. 연애는 한 사람의 명식으로 보는 내용이다. 상대방 감정이나 실제 사건으로 바꾸지 않는다.',
 '확정 근거가 없는 주제에서 그럴듯한 결말을 메우지 말고 범위를 한 번만 짚는다. 조건·제약을 답변 끝마다 면책 문구로 반복하지 않는다. 사업과 재물, 연애는 서로 다른 초점을 갖는다. 대응 조언도 서로 복제하지 않는다.',
 'monthly.evidence에 근거 원문을 한 번씩 담았고 monthly.months의 refIds는 해당 월의 근거를 가리킨다. 각 월에는 그 월의 ID만 사용한다. 여러 달에 걸친 같은 근거는 반복 서술하지 않는다. 월별 관찰은 날짜와 묶인 간지·십신·합충형파해다. effect:not_inferred는 구조 일치만 뜻한다. 그것만으로 사건, 성패, 성격을 단정하지 않는다. 이미 다룬 같은 구간에 새 변화가 없으면 월 제목만 남겨도 된다. 글자 수·문단 수를 맞추지 않는다.',
 '결과는 JSON { "business": "...", "romance":"...", "wealth":"...", "months":[{"month":1,"text":""}, ... {"month":12,"text":""}] }. 1~12월 모두 기입하고 해당 월 근거가 없으면 text를 빈 문자열로 둔다. 생년월일을 추정하거나 기재하지 않는다.'
 ].join('\n');
 const {months,...rest}=input;
 const data=JSON.stringify({...rest,monthly:compactMonthlyEvidence(months)});
 assert(Buffer.byteLength(data)<220000);
 // COMMIT LATCH: a GITHUB_TOKEN rest write to a fresh path is exclusive; never retry provider requests.
 await publish('call-started',{run,model});
 const body={model,messages:[{role:'system',content:system},{role:'user',content:data}],temperature:0.35,max_tokens:9000,reasoning:{effort:'low',exclude:true},stream:false,response_format:{type:'json_object'},provider:{allow_fallbacks:false,data_collection:'deny',zdr:true,require_parameters:true,max_price:{prompt:0.25,completion:0.75}}};
 const response=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(150000)});
 const wire=await response.json();
 const raw=wire?.choices?.[0]?.message?.content;
 const ok=response.ok&&typeof raw==='string'&&raw.length>0;
 const validation=ok?validate(raw,input):'not_run';
 const pub=readFileSync(new URL('./result-key.pub.pem',import.meta.url),'utf8');
 const result=seal({run,http:response.status,model:wire?.model??model,provider:wire?.provider??null,id:wire?.id??null,finish:wire?.choices?.[0]?.finish_reason??null,usage:wire?.usage??null,content:raw??null,validation,error:ok?null:wire?.error??null},pub);
 writeFileSync(join(process.env.RUNNER_TEMP,'myeongha-p2.cipher.json'),JSON.stringify(result),{flag:'wx',mode:0o600});
 await publish('output',result);
 console.log(ok?'One live response received; validation '+validation+'.':'One request, OpenRouter HTTP '+response.status+'; no retry.');
 if(!ok||validation!=='passed')process.exitCode=4;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main().catch(e=>{console.error('One-shot stopped: '+(/^(Exchange HTTP \d+)$/.test(e?.message??'')?e.message:'runtime or verification error')+'. No automatic retry.');process.exitCode=1;});
