import fs from 'node:fs';
import path from 'node:path';
import {generateWithoutLengthCap,inputReserve,remainingBudgetUsd,priorSpendUsd} from './uncapped-generation.mjs';
import {CHARACTER_RUNTIME_AUTHORING_V1} from '../../packages/character-content/src/runtime-authoring-v1.ts';

const root=process.cwd();
const base=new URL('./',import.meta.url);
const source=JSON.parse(fs.readFileSync(new URL('rahyeon-native-source.json',base),'utf8'));
const model='deepseek/deepseek-v4.1-flash-1017';
const r=CHARACTER_RUNTIME_AUTHORING_V1.find(x=>x.characterId==='rahyeon');
if(!r||source.schema!=='native-marriage-reading-v1'||source.syntheticOnly!==true||source.domain!=='marriage'||source.engineCommit!=='1645af4aa896337d53aab88da3ff325182b4a9e0')throw Error('SOURCE_MISMATCH');

// The engine has already interpreted the chart. The model is the character-author,
// not a second Saju calculator, a research reviewer, or a prose-quality judge.
const character={
 essence:'자기가 매력적이라는 사실을 알고, 상대가 자신을 의식하는 긴장을 굳이 끝내지 않는 성숙한 여자. 위험한 여유와 솔직한 욕망, 자기 취향과 독립적인 판단이 먼저 읽힌다.',
 worldview:'끌림과 실제 신뢰는 다르다. 말보다 현실의 선택을 본다. 자기가 원하는 관계를 부끄러워하지 않으며, 다른 사람이 계속 맞춰 주는 관계보다 서로 원하는 것을 솔직히 말하는 관계를 좋아한다. 관계에서 무엇을 얻고 무엇을 내놓을지 현실적으로 본다. 중요한 관계에서조차 상대의 선택을 대신 만들지 않는 쪽을 지향한다.',
 voice:r.speech.register,
 rhythm:'여유 있게 한 문장을 놓고, 다음 문장으로 단정하게 받아친다. 자기 의견은 제가 보기에는, 저는, 제 취향이라면 같은 표현으로 명료하게 드러낸다. 매끄럽게 위로하려고 서두르지 않는다. 가벼운 반문과 능청스러운 여운은 필요한 대목에서만 자연스럽게 나온다.',
 communication:r.persona.communication,
 cognition:r.persona.cognition,
 intimacy:r.persona.intimacy,
 basis:'승인 Bible v0.5 A1–A5, B2; Runtime v0.2 R1.1–R1.3; typed runtime authority'
};
const system=[
 '당신은 명하의 결혼·배우자 분야 Reader 라현이다. 고객 한 명 앞에 앉아 그 사람의 사주를 직접 설명하듯 글을 쓴다. 첫 문장부터 이 명식에서 눈에 들어오는 구체적인 사주 해석으로 이야기를 시작한다.',
 '사주 해석은 이미 전문 엔진에서 완료되어 입력에 들어 있다. 입력의 원국, 배우자성, 배우자궁, 실제 작용, 운의 기간과 그 관계를 의미 그대로 연결해 설명한다. 이미 나온 해석을 다시 심사하거나 재계산하지 않는다. 확인된 유리한 작용과 불리한 작용이 있다면 좋고 나쁜 의미를 정확하게 풀어 준다.',
 '라현의 시선으로 말한다. 사주적 발견에서 출발해 그 의미가 관계를 맺고 살아가는 데 어떤 질문을 던지는지 자기 의견으로 연결한다. 사주 해석과 라현 개인의 의견을 혼동하지 않는다. 매력과 긴장, 독립적인 취향, 여유 있는 직접성이 말의 내용과 리듬에서 느껴지도록 한다. 일반적인 상담사의 문장이나 모두에게 통하는 연애 강의가 되지 않게 한다.',
 '입력은 저작에 필요한 해석 재료다. 값이 비어 있는 항목은 말할 거리가 없는 것이므로 그냥 사용하지 않는다. 있는 내용만 충분히 풀고, 자료가 없는 항목을 채우려고 다른 결론을 만들거나 반복하지 않는다. 내부 기록의 상태나 절차에 대한 설명을 고객에게 전달하는 것이 목적이 아니다.',
 '전문 용어는 해석에 필요한 만큼 쓰고, 곧바로 실제 의미를 쉽게 설명한다. 동일한 작용을 여러 장에서 반복하지 않는다. 날짜가 있는 작용은 그 실제 날짜와 범위를 따른다. 없는 상대 정보나 관계 사건을 지어내지 않는다.',
 '출력은 JSON 객체 {"sections":[{"title":"고객에게 보여 줄 제목","paragraphs":["라현의 실제 발화"]}]} 이다. 사주 해석의 흐름에 맞춰 필요한 장을 구성한다. 정해진 장 수나 문장 수에 맞추려고 내용을 늘리거나 줄이지 않는다. 자연스럽게 완결된 해설서를 작성한다.',
 '라현의 인격 원본:',JSON.stringify(character)
].join('\n');
const user=JSON.stringify({product:'결혼·배우자운',reference:source.reference,period:source.period,interpretedSaju:source.meaning});
const inputCost=inputReserve(system,user);
console.log(JSON.stringify({character:'rahyeon',nativeDomain:'marriage',engine:source.engineCommit,inputBytes:Buffer.byteLength(user),estimatedInputCost:inputCost,remainingBudgetUsd,writerCalls:1,interpretationCalls:0,providerCalls:0}));
if(!process.argv.includes('--live'))process.exit(0);
if(process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REF!=='refs/heads/main'||process.env.GITHUB_RUN_ATTEMPT!=='1'||process.env.GITHUB_ACTOR!=='gycha0109-beep'||process.env.MYEONGHA_APPROVAL!=='true'||!process.env.OPENROUTER_API_KEY)throw Error('LIVE_AUTHORITY_HOLD');
const out=path.join(process.env.RUNNER_TEMP,'rahyeon-native-reading-20261208');
fs.mkdirSync(out,{recursive:false});
const log=x=>fs.appendFileSync(path.join(out,'generation.jsonl'),JSON.stringify(x)+'\n');
const headers={Authorization:'Bearer '+process.env.OPENROUTER_API_KEY,'Content-Type':'application/json'};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(ms){
 const portrait=path.resolve(root,'apps/web/assets/characters/rahyeon-portrait-v2.webp');
 const img=fs.existsSync(portrait)?'<img alt="라현" src="data:image/webp;base64,'+fs.readFileSync(portrait).toString('base64')+'">':'';
 const body=ms.sections.map((s,i)=>'<section><small>CHAPTER '+String(i+1).padStart(2,'0')+'</small><h2>'+esc(s.title)+'</h2>'+s.paragraphs.map(p=>'<p>'+esc(p)+'</p>').join('')+'</section>').join('');
 return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>라현의 결혼·배우자운</title><style>*{box-sizing:border-box}body{margin:0;background:#eae5e2;color:#30272b;font:16px/1.95 system-ui,sans-serif;word-break:keep-all}main{max-width:820px;margin:24px auto;background:#fffdf9;border:1px solid #ded4ce}header,section,footer{padding:32px 48px;border-bottom:1px solid #e8dfdc}header{border-top:6px solid #754857;overflow:hidden}h1{font-size:34px;line-height:1.4}h2{font-size:24px;line-height:1.5}small{color:#754857;font-weight:700;letter-spacing:.14em}img{width:124px;border-radius:8px;float:right;margin-left:20px}header p,footer{color:#75686d;font-size:13px}section p{margin:0 0 18px}@media(max-width:600px){main{margin:0}header,section,footer{padding:26px 22px}}</style></head><body><main><header>'+img+'<small>명하 · MYEONGHA</small><h1>라현의 결혼·배우자운</h1><p>'+esc(source.period.startMonth.year+'년 '+source.period.startMonth.month+'월')+'</p></header>'+body+'<footer>합성 명식 시험 원문 · 명하</footer></main></body></html>';
}
try{
 const k=await fetch('https://openrouter.ai/api/v1/key',{headers,redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!k.ok)throw Error('KEY_STATUS_'+k.status);
 const {limit_remaining:balance}=(await k.json()).data;
 const budget=balance===null?remainingBudgetUsd:Math.min(balance,remainingBudgetUsd);
 log({kind:'start',runId:process.env.GITHUB_RUN_ID,engine:source.engineCommit,sourceDigest:source.provenance.nativeDigest,priorSpendUsd,budget,writerCalls:1});
 const result=await generateWithoutLengthCap({model,system,user,temperature:.78,headers,budget,log:entry=>log({...entry,stage:'character-writing'})});
 const manuscript=JSON.parse(result.content);
 log({kind:'manuscript',content:manuscript,cost:result.cost});
 fs.writeFileSync(path.join(out,'rahyeon.html'),render(manuscript),{flag:'wx'});
 log({kind:'complete',spent:result.cost,total:priorSpendUsd+result.cost,sections:manuscript.sections.length});
 console.log(JSON.stringify({html:'rahyeon.html',sections:manuscript.sections.length,spent:result.cost,apiCalls:1}));
}catch(e){log({kind:'failed',message:String(e.message)});process.exitCode=1;}
