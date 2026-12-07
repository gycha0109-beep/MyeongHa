import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CHARACTER_RUNTIME_AUTHORING_V1 } from '../../packages/character-content/src/runtime-authoring-v1.ts';
import { editorialVersion, buildReadingPlan, interpretationSystem, writerSystem, buildVoiceContext, buildInterpretationInput, buildWriterInput } from './editorial-depth-v2.mjs';

const root = process.cwd();
const base = path.join(root, '.github/character-voice-pilot-20261207');
const data = JSON.parse(fs.readFileSync(path.join(base, 'cases.json'), 'utf8'));
const model = 'deepseek/deepseek-v4.1-flash-1017';
const resumeStage2 = process.argv.includes('--resume-stage2');
const stage1MaxTokens = 2200;
const stage2MaxTokens = 2100;
const priorPilotSpendUsd = 0.03143649028;
const totalPilotBudgetUsd = 0.05;
const totalBudget = totalPilotBudgetUsd - priorPilotSpendUsd;
const sha = (value) => crypto.createHash('sha256').update(value).digest('hex');

if (data.syntheticOnly !== true || data.engineCommit !== '1645af4aa896337d53aab88da3ff325182b4a9e0') throw new Error('FIXTURE_AUTHORITY_MISMATCH');
if (JSON.stringify(data.cases.map((x) => x.character)) !== JSON.stringify(['mira', 'taegyeom'])) throw new Error('UNEXPECTED_CASE_SET');

function runtimeFor(id) {
  const r=CHARACTER_RUNTIME_AUTHORING_V1.find(x=>x.characterId===id);
  if(!r) throw new Error('RUNTIME_PROFILE_MISSING:'+id);
  return buildVoiceContext(r);
}
const stage1System=interpretationSystem;
const stage2Common=writerSystem;

function reserveFor(system, user, maxTokens) {
  return (Buffer.byteLength(system) + Buffer.byteLength(user) + 2048) * 0.30 / 1e6 + maxTokens * 1.20 / 1e6;
}

function prepareBrief(c,value) {
  return {chapters: value.chapters};
}
function makeStage2User(c,brief) {
  return buildWriterInput(c,data.period,c.readingPlan,brief);
}

const cases=data.cases.map(c=>{
  const runtime=runtimeFor(c.character);
  const readingPlan=buildReadingPlan(c);
  const chapterSpec=readingPlan.map(({id,sourceIds,readerQuestion})=>({id,evidenceIds:sourceIds,goal:readerQuestion}));
  const stage1User=buildInterpretationInput(c,data.period,readingPlan);
  const stage1Reserve=reserveFor(stage1System,stage1User,stage1MaxTokens);
  const stage2System=[stage2Common,'캐릭터 인격 및 발화 방향:',JSON.stringify(runtime)].join('\n\n');
  return {...c,runtime,readingPlan,chapterSpec,stage1User,stage1Reserve,stage2System};
});

if(process.argv.includes('--prepare-only')){
  console.log(JSON.stringify({editorialVersion,providerCalls:0,engineCommit:data.engineCommit,cases:cases.map(c=>({
    character:c.character,sourceHash:c.hash,readingPlan:c.readingPlan,
    interpretation:{system:stage1System,user:JSON.parse(c.stage1User)},
    writer:{system:c.stage2System,user:JSON.parse(makeStage2User(c,{chapters:[]}))},
    writerBriefPending:true
  }))},null,2));
  process.exit(0);
}

const resumeSources={
  mira:{runId:'47776235806',sourceHash:'2ed5c7f135fee5c01689aedbc910a72b687734c7332219455a1fcb4e51b353d7'},
  taegyeom:{runId:'47777177939',sourceHash:'c2b7dd7167ba372d159e5b7fc82ebdf25ee1ad3dab859afda6f8a5d5b957ee3a'}
};
function loadResumeBrief(c) {
  const expected=resumeSources[c.character];
  if (!expected || c.hash!==expected.sourceHash) throw new Error('RESUME_SOURCE_HASH_MISMATCH:'+c.character);
  if (data.engineCommit!=='1645af4aa896337d53aab88da3ff325182b4a9e0') throw new Error('RESUME_ENGINE_COMMIT_MISMATCH');
  const dir=process.env.RESUME_DIR;
  if (!dir) throw new Error('RESUME_DIR_MISSING');
  const file=path.join(dir,c.character,'character-two-stage-20261207.jsonl');
  const entries=fs.readFileSync(file,'utf8').split(/\r?\n/u).filter(Boolean).map((line)=>JSON.parse(line));
  const start=entries.find((entry)=>entry.kind==='start');
  const interpretation=entries.find((entry)=>entry.kind==='interpretation'&&entry.character===c.character);
  if (!start || String(start.runId)!==expected.runId || start.engineCommit!==data.engineCommit || start.syntheticOnly!==true) throw new Error('RESUME_RUN_IDENTITY_MISMATCH:'+c.character);
  if (!interpretation || interpretation.model!==model) throw new Error('RESUME_BRIEF_MISSING:'+c.character);
  return prepareBrief(c,interpretation.content);
}
if(resumeStage2) throw new Error('OLD_BRIEF_REUSE_DISABLED_FOR_EDITORIAL_V2');
const resumedBriefs=null;

let estimatedTotal=0;
for (const c of cases) {
  const stage2User=makeStage2User(c,{chapters:[]});
  estimatedTotal+=(resumeStage2?0:c.stage1Reserve)+reserveFor(c.stage2System,stage2User,stage2MaxTokens);
}
const offline={
  status:'pass',model,editorialVersion,engineCommit:data.engineCommit,resumeStage2,stage1Skipped:resumeStage2,
  cases:cases.map((c)=>({
    character:c.character,sourceHash:c.hash,runtimeLoaded:true,
    runtimeSpeech:c.runtime.speech,stage1MaxTokens,stage2MaxTokens,
    chapterCount:c.chapterSpec.length
  })),
  estimatedMaxCostUsd:Number(estimatedTotal.toFixed(6)),previousApiSpendUsd:priorPilotSpendUsd,totalPilotBudgetUsd,remainingBudgetUsd:totalBudget
};
if (estimatedTotal>totalBudget) throw new Error('COST_RESERVE_EXCEEDS_BUDGET:'+estimatedTotal);
console.log(JSON.stringify({offline,runtimeOverrides:['mira','taegyeom']}));
if (!process.argv.includes('--live')) process.exit(0);

if (process.env.GITHUB_ACTIONS!=='true' || process.env.GITHUB_REF!=='refs/heads/main' ||
    process.env.GITHUB_RUN_ATTEMPT!=='1' || process.env.GITHUB_ACTOR!=='gycha0109-beep' ||
    process.env.MYEONGHA_APPROVAL!=='true' || !process.env.OPENROUTER_API_KEY) {
  throw new Error('LIVE_AUTHORITY_HOLD');
}

const temp=process.env.RUNNER_TEMP;
const jsonlPath=path.join(temp,'character-two-stage-20261207.jsonl');
const outputDir=path.join(temp,'character-two-stage-html');
fs.mkdirSync(outputDir,{recursive:false});
const fd=fs.openSync(jsonlPath,'wx');
const log=(entry)=>{fs.writeSync(fd,JSON.stringify(entry)+'\n');fs.fsyncSync(fd);};
const headers={Authorization:'Bearer '+process.env.OPENROUTER_API_KEY,'Content-Type':'application/json'};
let baselineKeyUsage=null;
let actualTotal=0;

function extractText(value) {
  if (typeof value==='string') return value;
  if (Array.isArray(value)) {
    const parts=value.map((part)=>typeof part==='string'?part:(part&&typeof part.text==='string'?part.text:(part&&typeof part.content==='string'?part.content:''))).filter(Boolean);
    return parts.length?parts.join('\n'):null;
  }
  if (value&&typeof value==='object') {
    for (const key of ['text','content','output_text']) if (typeof value[key]==='string') return value[key];
    if (Array.isArray(value.parts)) return extractText(value.parts);
    return JSON.stringify(value);
  }
  return null;
}
function parseJson(content) {
  try { return JSON.parse(content); }
  catch {
    const lines=String(content).trim().split(/\r?\n/);
    const fence=String.fromCharCode(96).repeat(3);
    if ((lines[0]!==fence && lines[0]!==fence+'json') || lines.at(-1)!==fence) throw new Error('JSON_PARSE_FAILED');
    return JSON.parse(lines.slice(1,-1).join('\n'));
  }
}

async function callModel(character,stage,system,user,maxTokens,temperature,reserve) {
  const started=Date.now();
  const response=await fetch('https://openrouter.ai/api/v1/chat/completions',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),headers,
    body:JSON.stringify({
      model,messages:[{role:'system',content:system},{role:'user',content:user}],
      max_tokens:maxTokens,temperature,stream:false,usage:{include:true},response_format:{type:'json_object'},reasoning:{enabled:false},
      provider:{max_price:{prompt:0.30,completion:1.20},allow_fallbacks:true,require_parameters:true,data_collection:'deny',zdr:true}
    })
  });
  if (!response.ok) {
    log({kind:'api-http-error',character,stage,status:response.status,elapsedMs:Date.now()-started});
    throw new Error(stage+'_HTTP_'+response.status);
  }
  const payload=await response.json();
  const choice=payload.choices?.[0];
  const rawContent=choice?.message?.content;
  const content=extractText(rawContent);
  const cost=payload.usage?.cost;
  if (typeof cost==='number'&&Number.isFinite(cost)&&cost>=0) actualTotal+=cost;
  log({kind:'api-response-meta',character,stage,model:payload.model,provider:payload.provider,requestId:payload.id,finishReason:choice?.finish_reason,usage:payload.usage,cost,contentType:typeof rawContent,contentKeys:rawContent&&typeof rawContent==='object'?Object.keys(rawContent):null,contentLength:typeof content==='string'?content.length:null,contentPreview:typeof content==='string'?content.slice(0,700):null,elapsedMs:Date.now()-started});
  if (actualTotal>totalBudget) throw new Error('TOTAL_COST_HOLD');
  if (payload.model!==model) throw new Error(stage+'_MODEL_MISMATCH:'+String(payload.model));
  if (typeof content!=='string'||!content.trim()) throw new Error(stage+'_EMPTY_CONTENT');
  if (choice.finish_reason!=='stop') {
    if (choice.finish_reason!=='length') throw new Error(stage+'_FINISH_REASON:'+String(choice.finish_reason));
    try { parseJson(content); } catch { throw new Error(stage+'_TRUNCATED_OUTPUT'); }
  }
  if (typeof cost!=='number'||!Number.isFinite(cost)||cost<0||cost>reserve) throw new Error(stage+'_COST_HOLD');
  return {content,usage:payload.usage,provider:payload.provider,requestId:payload.id,elapsedMs:Date.now()-started,cost};
}
function esc(value) {
  return String(value).replace(/[&<>"']/gu,(ch)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}

function makeHtml(c,manuscript,totalCost) {
  const portraitName=c.character==='mira'?'mira-portrait-v2.webp':'taegyeom-portrait-v2.webp';
  const portraitPath=path.join(root,'apps/web/assets/characters',portraitName);
  const portrait=fs.existsSync(portraitPath)?'data:image/webp;base64,'+fs.readFileSync(portraitPath).toString('base64'):'';
  const sections=manuscript.sections.map((s,i)=>{
    return '<section class="chapter" id="'+esc(s.id)+'"><div class="chapter-index">CHAPTER '+String(i+1).padStart(2,'0')+'</div><h2>'+esc(s.title)+'</h2>'+
      s.paragraphs.map((p)=>'<p>'+esc(p)+'</p>').join('\n')+'</section>';
  }).join('\n');
  const contents=manuscript.sections.map((s)=>'<li>'+esc(s.title)+'</li>').join('');
  const portraitHtml=portrait?'<img class="portrait" alt="" src="'+portrait+'">':'';
  const accent=c.character==='mira'?'#536b64':'#8b6b43';
  return [
    '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>'+esc(c.name)+'의 '+esc(c.product)+'</title><style>',
    ':root{color-scheme:light;--ink:#24231f;--muted:#77736b;--line:#e7e1d8;--paper:#fbfaf7;--accent:'+accent+'}',
    '*{box-sizing:border-box}body{margin:0;background:#efede8;color:var(--ink);font-family:Pretendard,"Noto Sans KR",system-ui,sans-serif;line-height:1.85}',
    '.page{max-width:900px;margin:36px auto;background:var(--paper);box-shadow:0 12px 50px #24231f14}',
    '.hero{padding:56px 64px 48px;background:linear-gradient(135deg,#f6f2eb,#e9e5dc);position:relative;overflow:hidden}',
    '.kicker{font-size:11px;letter-spacing:.22em;color:var(--accent);font-weight:700}.hero h1{font-family:"Noto Serif KR",serif;font-size:clamp(32px,5vw,48px);font-weight:600;letter-spacing:-.05em;line-height:1.25;margin:20px 0 10px}.subtitle{color:var(--muted);font-size:14px}',
    '.portrait{position:absolute;right:38px;bottom:0;width:180px;height:220px;object-fit:contain;object-position:bottom;opacity:.92}',
    '.intro{padding:26px 64px;border-bottom:1px solid var(--line);font-size:15px;color:#565149}',
    '.contents{padding:26px 64px 10px;border-bottom:1px solid var(--line)}.contents h3{font-size:12px;letter-spacing:.15em;color:var(--muted);margin:0 0 12px}.contents ol{margin:0;padding-left:20px;display:grid;grid-template-columns:1fr 1fr;gap:6px 28px;font-size:13px}',
    '.chapter{padding:46px 64px 42px;border-bottom:1px solid var(--line)}.chapter-index{font-size:10px;letter-spacing:.2em;color:var(--accent);font-weight:700}.chapter h2{font-family:"Noto Serif KR",serif;font-size:25px;line-height:1.4;letter-spacing:-.04em;margin:10px 0 24px}.chapter p{font-size:16px;line-height:2.05;letter-spacing:-.015em;margin:0 0 17px;word-break:keep-all}.chapter p:last-child{margin-bottom:0}',
    '.footer{padding:24px 64px;color:var(--muted);font-size:11px}',
    '@media(max-width:700px){.page{margin:0;box-shadow:none}.hero{padding:42px 25px 35px}.portrait{right:8px;width:115px;height:150px;opacity:.55}.hero h1{max-width:70%}.intro,.contents,.chapter,.footer{padding-left:25px;padding-right:25px}.chapter{padding-top:34px;padding-bottom:32px}.chapter h2{font-size:22px}.chapter p{font-size:15px}.contents ol{grid-template-columns:1fr}}',
    '@media print{body{background:white}.page{margin:0;box-shadow:none;max-width:none}.chapter{break-inside:avoid}.hero{print-color-adjust:exact}}',
    '</style></head><body><main class="page">',
    '<header class="hero"><div class="kicker">MYEONGHA · PERSONAL READING</div><h1>'+esc(c.name)+'의<br>'+esc(c.product)+'</h1><div class="subtitle">당신의 흐름을 일곱 장으로 읽습니다</div>'+portraitHtml+'</header>',
    '<div class="intro">명식에서 읽을 수 있는 개인의 성향과 시기별 흐름을 바탕으로, 지금 삶에서 무엇을 살피고 어떻게 선택할지 풀어낸 글입니다.</div>',
    '<nav class="contents"><h3>CONTENTS</h3><ol>'+contents+'</ol></nav>',
    sections,
    '<footer class="footer">명하 · '+esc(c.name)+' · '+esc(c.product)+' · 생성 비용 USD '+totalCost.toFixed(6)+'</footer>',
    '</main></body></html>'
  ].join('\n');
}

async function recordKeyUsageAfter() {
  try {
    const after=await fetch('https://openrouter.ai/api/v1/key',{headers:{Authorization:headers.Authorization},signal:AbortSignal.timeout(10000),redirect:'error'});
    if(after.ok){
      const d=(await after.json()).data;
      log({kind:'key-usage-after',baselineKeyUsage,finalKeyUsage:d.usage??null,observedDelta:typeof d.usage==='number'&&typeof baselineKeyUsage==='number'?d.usage-baselineKeyUsage:null,limitRemaining:d.limit_remaining??null});
    } else { log({kind:"key-usage-after-error",status:after.status}); }
  } catch { log({kind:"key-usage-after-error"}); }
}

try {
  const keyResponse=await fetch('https://openrouter.ai/api/v1/key',{headers:{Authorization:headers.Authorization},signal:AbortSignal.timeout(15000),redirect:'error'});
  if (!keyResponse.ok) throw new Error('OPENROUTER_KEY_STATUS_'+keyResponse.status);
  const keyData=(await keyResponse.json()).data;
  baselineKeyUsage=typeof keyData.usage==='number'?keyData.usage:null;
  if (!(keyData.limit_remaining===null || (typeof keyData.limit_remaining==='number'&&keyData.limit_remaining>=estimatedTotal))) throw new Error('OPENROUTER_BALANCE_HOLD');
  log({kind:'start',runId:process.env.GITHUB_RUN_ID,syntheticOnly:true,model,engineCommit:data.engineCommit,estimatedMaxCostUsd:estimatedTotal,previousApiSpendUsd:priorPilotSpendUsd,totalPilotBudgetUsd,remainingBudgetUsd:totalBudget,baselineKeyUsage,resumeStage2,resumeSources:resumeStage2?resumeSources:null});

  const completedHtml=[];
  const characterFailures=[];
  for (const c of cases) {
    try {
      let brief;
      let stage1Cost=0;
      if (resumeStage2) {
        brief=JSON.parse(JSON.stringify(resumedBriefs[c.character]));
        log({kind:'interpretation-reused',character:c.character,sourceRunId:resumeSources[c.character].runId,sourceHash:c.hash,engineCommit:data.engineCommit,chapterCount:brief.chapters.length});
      } else {
        const stage1=await callModel(c.character,'interpretation',stage1System,c.stage1User,stage1MaxTokens,0.2,c.stage1Reserve);
        const rawBrief=parseJson(stage1.content);
        log({kind:'interpretation',character:c.character,model,provider:stage1.provider,requestId:stage1.requestId,usage:stage1.usage,cost:stage1.cost,elapsedMs:stage1.elapsedMs,inputHash:sha(stage1System+'\n'+c.stage1User),content:rawBrief});
        brief=prepareBrief(c,rawBrief);
        stage1Cost=stage1.cost;
      }
      const stage2User=makeStage2User(c,brief);
      const stage2Reserve=reserveFor(c.stage2System,stage2User,stage2MaxTokens);
      const stage2=await callModel(c.character,'character-writing',c.stage2System,stage2User,stage2MaxTokens,0.72,stage2Reserve);
      const manuscript=parseJson(stage2.content);
      if (Array.isArray(manuscript.sections)) for (const section of manuscript.sections) {
        if (section && typeof section==='object') section.evidenceIds=c.readingPlan.find(ch=>ch.id===section.id)?.sourceIds??[];
      }
      const body=manuscript.sections.map((s)=>s.title+'\n'+s.paragraphs.join('\n')).join('\n\n');
      log({kind:'manuscript',character:c.character,model,provider:stage2.provider,requestId:stage2.requestId,usage:stage2.usage,cost:stage2.cost,elapsedMs:stage2.elapsedMs,inputHash:sha(c.stage2System+'\n'+stage2User),content:manuscript,characters:body.length,interpretationCost:stage1Cost,combinedCost:stage1Cost+stage2.cost,interpretationReused:resumeStage2});
      const htmlName=c.character+'-two-stage.html';
      fs.writeFileSync(path.join(outputDir,htmlName),makeHtml(c,manuscript,stage1Cost+stage2.cost),{flag:'wx'});
      completedHtml.push(htmlName);
      log({kind:'character-complete',character:c.character,html:htmlName,combinedCost:stage1Cost+stage2.cost});
    } catch (error) {
      const message=String(error?.message??'UNKNOWN');
      log({kind:'character-failed',character:c.character,error:message});
      characterFailures.push({character:c.character,stage:'generation',error:message});
      if (message.includes('TOTAL_COST_HOLD')) throw error;
      continue;
    }
  }
  log({kind:characterFailures.length?'partial':'complete',actualTotalCostUsd:actualTotal,estimatedMaxCostUsd:estimatedTotal,htmlFiles:completedHtml,characterFailures});
  await recordKeyUsageAfter();
  if (characterFailures.length) process.exitCode=1;
} catch (error) {
  log({kind:'aborted',error:String(error?.message??'UNKNOWN')});
  await recordKeyUsageAfter();
  process.exitCode=1;
} finally {
  fs.closeSync(fd);
}
