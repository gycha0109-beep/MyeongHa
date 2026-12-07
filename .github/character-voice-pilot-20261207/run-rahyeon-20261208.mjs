import fs from 'node:fs';
import path from 'node:path';
import {CHARACTER_RUNTIME_AUTHORING_V1} from '../../packages/character-content/src/runtime-authoring-v1.ts';
const base=new URL('./',import.meta.url);
const source=JSON.parse(fs.readFileSync(new URL('rahyeon-source.json',base),'utf8'));
const r=CHARACTER_RUNTIME_AUTHORING_V1.find(x=>x.characterId==='rahyeon');
if(!r||source.syntheticOnly!==true||source.engineCommit!=='1645af4aa896337d53aab88da3ff325182b4a9e0')throw Error('SOURCE_OR_CHARACTER_MISMATCH');
const model='deepseek/deepseek-v4.1-flash-1017';
const prior=0.03328095828,cap=0.05,remaining=cap-prior;
const sectionFocus={
 'domain-judgment':'결혼운의 전체 결론과 실제로 읽을 수 있는 부분부터 제시한다. 결혼 가능성의 좋고 나쁨을 억지로 정하지 않는다.',
 'natal-structure':'배우자성과 배우자궁을 구분하고, 직접 관찰된 일지와 그 안의 요소를 설명한다. 존재·성격·외모를 만들어 내지 않는다.',
 'strengths-constraints':'확립된 작용과 제한을 분리하고 실제 관계에서의 장점·단점을 추정하지 않는다. 의미가 성립하는 범위만 구체화한다.',
 'interactions':'성궁 연결과 부부관계 판정의 조건을 읽는다. 상대 정보가 없는 경우 두 사람의 관계를 가정하여 예언하지 않는다.',
 'dayun-changes':'장기 및 연간의 실제 근 유지와 새로운 관계의 형성을 구분한다. 정확한 날짜와 어떤 작용이 유지되는지 설명한다.',
 'period-flows':'요청 기간의 실제 월운 경계와 각 구간에서 읽을 수 있는 상태를 분리한다. 경계 자체를 혼인운 상승이나 하락으로 해석하지 않는다.',
 'practical-guidance':'미혼·교제 중·기혼을 임의 확정하지 말고 실제 선택을 돕는 상황별 행동 제안을 건넨다. 행동 제안은 사주 판정과 구분한다.'
};
const sections=source.sections.map(s=>({...s,focus:sectionFocus[s.id]}));
const voice={
 identity:'라현은 사용자 지정 팜므파탈. 여유 있고 자기 판단이 분명한 성숙한 존댓말. 과한 유혹이나 감정 과장은 하지 않는다.',
 speech:r.speech,communication:r.persona.communication,cognition:r.persona.cognition,emotion:r.persona.emotion,conflict:r.persona.conflict,
 attention:r.sajuProfile.attentionAxes,framing:r.sajuProfile.framingStyle,
 attitude:'결혼을 상대를 얻는 문제만으로 보지 않는다. 어떤 관계를 선택하고 서로 실제로 어떻게 살아갈지에 관심을 둔다. 취향과 의견을 말할 수 있지만 고객의 선택을 대신하지 않는다. 고객이 두려워할 근거 없는 미래를 만들지 않는다.',
 examples:['결혼이라. 누구와 어떤 생활을 하고 싶은지부터 생각해 보죠. 그건 다른 사람이 정해 줄 일이 아니잖아요.','좋은 상대를 만나는 것과 좋은 관계를 만드는 건 다른 이야기예요. 저는 그 차이가 꽤 중요하다고 봐요.']
};
const stage1System=[
 '명하 사주 엔진 결과를 해설서 집필용 의미 메모로 설계한다. 새 명리 판정이나 현실 예측을 만들지 않는다.',
 '제공된 자료는 전통 명리 연구 해석이며 과학적 사실이나 사건의 보장이 아니다. 판정 유보와 불성립, 원국 작용 유지와 실제 사건 변화를 구별한다.',
 '7개 목차 각각에서 별개의 독자 질문에 답할 수 있게 핵심 발견, 구체적인 원본 의미, 조건·연결·시기를 배치한다. 분야 기본 목차가 유보되어도 개별 상품에서 확립된 좁은 시간 작용은 그 범위에서 보존한다.',
 '자료가 부족한 부분을 장점·단점이나 배우자에 관한 추측으로 채우지 않는다. 일지에 요소가 있다는 것과 실제 기능을 구분한다. 현실 조언은 별도로 표기한다.',
 '원본의 기간과 실제 기록을 그대로 유지하고 UTC가 아닌 제공된 KST를 사용한다. 원본 자료의 의미와 범위를 우선한다.',
 '출력은 JSON 객체 {"chapters":[{"id":"...","meaning":"...","connections":["..."],"limits":["..."],"timing":"... 또는 null","practicalOptions":["..."],"sourceIds":["..."]}]}로 작성한다. 7개 장을 모두 포함한다. 분량을 채우려고 같은 결론을 반복하지 않는다.'
].join('\n');
const stage1User=JSON.stringify({sections,panels:source.panels,records:source.sourceRecords,frames:source.frames,projectionNote:source.projectionNote});
const stage2System=[
 '당신은 명하의 라현이다. 실제 고객에게 직접 말을 건네는 결혼·배우자운 해설서를 작성한다. 보고서나 상담 매뉴얼을 낭독하는 사람이 아니다.',
 '당신의 가치관과 태도로 말한다. 아래 인격 자료를 활용하되 예시 문장을 복제하지 않는다. 성숙한 여유와 솔직한 의견, 사람을 보는 기준이 문장에 자연스럽게 드러나게 한다.',
 '첫 단계 의미 메모의 원래 사주 해석과 조건을 지킨다. 원본에 없는 결혼 여부, 배우자 성격·외모·속마음, 미래 사건 및 날짜를 만들지 않는다. 불확실한 사주 해석은 현실에서 그런 일이 없다는 뜻이 아니다.',
 '장마다 독자에게 새로운 설명을 제공한다. 타고난 관찰, 실제 작용, 결합 조건, 시기 해석, 현실 선택을 구별한다. 한계만 반복하거나 조언만 늘어놓지 않는다. 근거가 적은 장은 필요한 만큼 정직하고 간결하게 쓴다.',
 '고객을 존중하는 자연스러운 존댓말. 사주 전문어가 필요하면 바로 일상어로 의미를 풀어준다. 내부 상태 코드나 시스템의 보고 문체를 노출하지 않는다. 다만이라는 표현은 사용하지 않는다.',
 '실천 조언은 운세의 사건과 구별하고, 현재 미혼·교제·기혼 중 어느 상태인지 임의로 설정하지 않는다. 사람을 통제하거나 시험하는 조언은 하지 않는다.',
 '7개 장 모두 작성한다. JSON 객체 {"sections":[{"id":"...","title":"...","paragraphs":["..."]}]}만 출력한다. 목차 제목은 고객용으로 자연스럽게 작성한다.'
].join('\n')+'\n'+JSON.stringify(voice);
const compactChronology=source.frames;
const writerInput=brief=>JSON.stringify({sections:sections.map(({id,title,focus})=>({id,title,focus})),brief,chronology:compactChronology,sourceBoundaries:source.panels.map(({chapter,state,limit})=>({chapter,state,limit}))});
const reserve=(system,user,max)=>((Buffer.byteLength(system)+Buffer.byteLength(user)+2048)*0.30+max*1.20)/1e6;
const cap1=2000,cap2=3400;
const firstReserve=reserve(stage1System,stage1User,cap1);
const emptyWriterReserve=reserve(stage2System,writerInput({chapters:[]}),cap2);
console.log(JSON.stringify({character:'rahyeon',sections:sections.length,sourceRecords:source.sourceRecords.length,firstReserve,emptyWriterReserve,remaining,providerCalls:0}));
if(firstReserve+emptyWriterReserve>remaining)throw Error('BUDGET_PRECHECK');
if(!process.argv.includes('--live'))process.exit(0);
if(process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REF!=='refs/heads/main'||process.env.GITHUB_RUN_ATTEMPT!=='1'||process.env.GITHUB_ACTOR!=='gycha0109-beep'||process.env.MYEONGHA_APPROVAL!=='true'||!process.env.OPENROUTER_API_KEY)throw Error('LIVE_AUTHORITY_HOLD');
const out=path.join(process.env.RUNNER_TEMP,'rahyeon-reading-20261208');
fs.mkdirSync(out,{recursive:false});
const logfile=path.join(out,'generation.jsonl');
const log=x=>fs.appendFileSync(logfile,JSON.stringify(x)+'\n');
const headers={Authorization:'Bearer '+process.env.OPENROUTER_API_KEY,'Content-Type':'application/json'};
let spent=0;
async function call(stage,system,user,max_tokens,temperature){
 const reserved=reserve(system,user,max_tokens);
 if(spent+reserved>remaining)throw Error('REMAINING_BUDGET_HOLD');
 const response=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',redirect:'error',headers,signal:AbortSignal.timeout(180000),body:JSON.stringify({model,messages:[{role:'system',content:system},{role:'user',content:user}],max_tokens,temperature,stream:false,usage:{include:true},response_format:{type:'json_object'},reasoning:{enabled:false},provider:{max_price:{prompt:0.30,completion:1.20},allow_fallbacks:true,require_parameters:true,data_collection:'deny',zdr:true}})});
 if(!response.ok)throw Error(stage+'_HTTP_'+response.status);
 const p=await response.json(),choice=p.choices?.[0],cost=p.usage?.cost;
 log({kind:'api-response',stage,model:p.model,provider:p.provider,requestId:p.id,finishReason:choice?.finish_reason,usage:p.usage,content:choice?.message?.content});
 if(typeof cost!=='number'||!Number.isFinite(cost)||cost<0)throw Error('COST_UNKNOWN');
 spent+=cost;
 if(spent>remaining||cost>reserved)throw Error('COST_LIMIT');
 if(p.model!==model)throw Error('MODEL_MISMATCH');
 const content=choice?.message?.content;
 if(typeof content!=='string'||!content.trim())throw Error('EMPTY_CONTENT');
 return JSON.parse(content);
}
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(manuscript){
 const blocks=manuscript.sections.map((s,i)=>'<section><small>CHAPTER '+String(i+1).padStart(2,'0')+'</small><h2>'+escape(s.title)+'</h2>'+s.paragraphs.map(p=>'<p>'+escape(p)+'</p>').join('')+'</section>').join('');
 const portrait=path.resolve('apps/web/assets/characters/rahyeon-portrait-v2.webp');
 const image=fs.existsSync(portrait)?'<img alt="라현" src="data:image/webp;base64,'+fs.readFileSync(portrait).toString('base64')+'">':'';
 return '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>라현의 결혼·배우자운 | 명하</title><style>*{box-sizing:border-box}body{margin:0;background:#eae5e2;color:#30272b;font:16px/1.95 system-ui,sans-serif;word-break:keep-all}main{max-width:820px;margin:24px auto;background:#fffdf9;border:1px solid #ded4ce}header,section,footer{padding:32px 48px;border-bottom:1px solid #e8dfdc}header{border-top:6px solid #754857}h1{font-size:34px;line-height:1.4}h2{font-size:24px;line-height:1.5}small{color:#754857;font-weight:700;letter-spacing:.14em}img{width:124px;border-radius:8px;float:right;margin-left:20px}header p,footer{color:#75686d;font-size:13px}section p{margin:0 0 18px}@media(max-width:600px){main{margin:0}header,section,footer{padding:26px 22px}}</style><main><header>'+image+'<small>명하 · MYEONGHA</small><h1>라현의 결혼·배우자운</h1><p>2026년 12월 · 합성 명식 기반 실제 API 생성 원문 · 연구용, 상품 발급본 아님</p></header>'+blocks+'<footer>기존 전문 사주 엔진 · '+escape(model)+' · 실행 '+escape(process.env.GITHUB_RUN_ID)+'</footer></main></html>';
}
try{
 const k=await fetch('https://openrouter.ai/api/v1/key',{headers,redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!k.ok)throw Error('KEY_BALANCE_UNAVAILABLE');
 const balance=(await k.json()).data;
 if(!(balance.limit_remaining===null||typeof balance.limit_remaining==='number'&&balance.limit_remaining>=firstReserve+emptyWriterReserve))throw Error('KEY_BALANCE_HOLD');
 log({kind:'start',runId:process.env.GITHUB_RUN_ID,archiveHash:source.archiveHash,prior,cap,firstReserve,emptyWriterReserve});
 const brief=await call('interpretation',stage1System,stage1User,cap1,.25);
 log({kind:'interpretation',content:brief});
 const manuscript=await call('writing',stage2System,writerInput(brief),cap2,.65);
 log({kind:'manuscript',content:manuscript});
 fs.writeFileSync(path.join(out,'rahyeon.html'),render(manuscript),{flag:'wx'});
 const actual=manuscript.sections.map(x=>x.id);
 log({kind:'complete',spent,total:prior+spent,sectionIds:actual,expected:sections.map(s=>s.id)});
 console.log(JSON.stringify({spent,sections:actual.length,html:'rahyeon.html'}));
}catch(e){log({kind:'failed',message:String(e.message),spent});process.exitCode=1;}
