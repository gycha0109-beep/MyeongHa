import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,randomUUID,verify} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
process.chdir(root);
const out=process.env.MYEONGHA_DOYOON_OUTPUT??join(root,'.artifacts/doyoon-eight');
const model='deepseek/deepseek-v4.1-flash-1017';
const approval='doyoon-relationship-eight-synthetic-once-20261210';
const live=process.argv.includes('--live');
const digest=s=>createHash('sha256').update(s).digest('hex');
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const monthDays=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();

const {getEditorialProductV2,SAJU_EDITORIAL_PRODUCTS_V2}=await import(pathToFileURL(join(root,'dist/packages/domain/src/saju-editorial-products-v2.js')));
const {buildCustomerCharacterFirstPreviewV1}=await import(pathToFileURL(join(root,'dist/apps/api/src/saju-customer-character-writing-v1.js')));
const {assembleEditorialPlanV2}=await import(pathToFileURL(join(root,'dist/apps/api/src/saju-expert-v11-editorial-plan-v2.js')));
const {loadPinnedExpertV11V3,v3Trust,v3TemporaryRoot,v3Cleanup,executeV3Child,EXPERT_V11_V3_REQUEST}=await import(pathToFileURL(join(root,'dist/apps/api/src/saju-expert-v11-v3-adapter.js')));

const BASE='interpersonal.base';
const DEEP=['interpersonal.benefactor','interpersonal.support','interpersonal.cooperate','interpersonal.compete'];
const PAIR='relationship';
const CASES=[
 {id:'D01',base:true,deep:[],pair:null},
 {id:'D02',base:true,deep:['interpersonal.benefactor'],pair:null},
 {id:'D03',base:true,deep:['interpersonal.support'],pair:null},
 {id:'D04',base:true,deep:['interpersonal.cooperate'],pair:null},
 {id:'D05',base:true,deep:['interpersonal.compete'],pair:null},
 {id:'D06',base:true,deep:DEEP,pair:null},
 {id:'D07',base:true,deep:[],pair:'relationship-plus-first'},
 {id:'D08',base:false,deep:[],pair:'first-counterpart'}
];
assert.equal(SAJU_EDITORIAL_PRODUCTS_V2.length,45);
assert.equal(CASES.length,8);
assert.equal(new Set(CASES.map(c=>JSON.stringify([c.base,c.deep,c.pair]))).size,8);
assert.ok(CASES.every(c=>(c.base||c.pair)&&c.deep.every(x=>DEEP.includes(x))));

function rng(seed){let x=seed>>>0;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
const random=rng(0x20261210);
function birth(){
 const year=1954+Math.floor(random()*52),month=1+Math.floor(random()*12),day=1+Math.floor(random()*monthDays(year,month));
 return {calendarType:'solar',date:{year,month,day},time:{known:true,hour:Math.floor(random()*24),minute:Math.floor(random()*60)},sexForTraditionalCalculation:random()<0.5?'male':'female'};
}
function pairBirth(b){
 return {calendarType:'solar',date:String(b.date.year)+'-'+String(b.date.month).padStart(2,'0')+'-'+String(b.date.day).padStart(2,'0'),
  time:String(b.time.hour).padStart(2,'0')+':'+String(b.time.minute).padStart(2,'0'),sex:b.sexForTraditionalCalculation};
}
const people=CASES.map(c=>({id:c.id,birth:birth()}));
const counterparts={D07:birth(),D08:birth()};
assert.equal(new Set(people.map(p=>JSON.stringify(p.birth))).size,8);
assert.equal(new Set([...people.map(p=>JSON.stringify(p.birth)),...Object.values(counterparts).map(JSON.stringify)]).size,10);

const questionFiles=['docs/architecture/saju-editorial-questions-v1/base.json','docs/architecture/saju-editorial-questions-v1/deep-relationships-special.json'];
const questionMap=new Map();
for(const file of questionFiles){
 const doc=JSON.parse(readFileSync(join(root,file),'utf8'));
 assert.equal(doc.version,'saju-editorial-questions-v1');
 for(const p of doc.products)questionMap.set(p.productId,p);
}
function questionsFor(product){
 const d=questionMap.get(product.id);
 assert.ok(d,'EDITORIAL_QUESTIONS_MISSING:'+product.id);
 assert.equal(d.character,'doyun');
 assert.equal(d.sections.length,product.sections.length);
 for(let i=0;i<product.sections.length;i++){
  assert.equal(d.sections[i].sectionId,product.sections[i].id);
  assert.equal(d.sections[i].title,product.sections[i].title);
 }
 return d;
}
for(const id of [BASE,...DEEP,PAIR])questionsFor(getEditorialProductV2(id));

function sourceFromPlan(product,plan){
 const chapters=plan.sections.map((s,i)=>({
  id:s.id,title:s.title,order:i+1,mode:s.mode,
  engineTopics:s.topicCoverage.map(x=>x.engineChapter),
  sourceGroups:[...new Set(s.groupCoverage.map(x=>x.group))],
  evidenceIds:[...new Set([...s.fieldIds,...s.nativeTextIds])],
  missingSources:s.topicCoverage.flatMap(x=>x.missingGroups.map(g=>x.engineChapter+':'+g)),
  coverage:s.coverage==='source_available'?'linked':s.coverage==='partial_source'?'partial':'missing',
  sourceStatus:s.coverage
 }));
 const source={
  version:'myeongha-customer-reading-source-v1',productId:product.id,title:product.title,
  character:product.character,route:product.route,scope:'single',period:plan.period,
  engineCommit:plan.engineCommit,sourceHash:plan.sourceHash,chapters,
  coverageSummary:{totalChapters:chapters.length,linkedChapters:chapters.filter(x=>x.coverage==='linked').length,
   partialChapters:chapters.filter(x=>x.coverage==='partial').length,missingChapters:chapters.filter(x=>x.coverage==='missing').length},
  sourceData:{fields:plan.fields,nativeTexts:plan.nativeTexts,
   sections:plan.sections.map(s=>({id:s.id,groupCoverage:s.groupCoverage,topicCoverage:s.topicCoverage})),
   coverage:plan.coverageSummary},
  sourceAuthority:plan.authority,authority:'isolated_preview_only',
  officialIssueAuthorized:false,releaseAuthorized:false,maySell:false
 };
 const preview=buildCustomerCharacterFirstPreviewV1(source);
 const topicStates={};
 for(const t of plan.sections.flatMap(s=>s.topicCoverage)){
  const state=t.coverage==='source_available'?'linked':t.coverage==='partial_source'?'partial':'missing';
  const old=topicStates[t.engineChapter];
  const rank={missing:0,partial:1,linked:2};
  if(!old||rank[state]>rank[old])topicStates[t.engineChapter]=state;
 }
 return {productId:product.id,title:product.title,character:product.character,kind:product.kind,route:product.route,
  system:preview.system,source:preview.source,coverage:source.coverageSummary,topicStates,
  sourceMap:plan.sections.map(s=>({id:s.id,title:s.title,coverage:s.coverage,
   topicCoverage:s.topicCoverage.map(t=>({engineChapter:t.engineChapter,coverage:t.coverage,linkedGroups:t.linkedGroups,missingGroups:t.missingGroups})),
   groupCoverage:s.groupCoverage.map(g=>({group:g.group,state:g.state,hasSource:g.fieldIds.length>0,limits:g.limits}))}))};
}

async function generateSingleChartSources(){
 const engine=loadPinnedExpertV11V3();
 const engineKeys=generateKeyPairSync('ed25519'),requestKeys=generateKeyPairSync('ed25519');
 const trust=v3Trust(engineKeys.publicKey,requestKeys.publicKey),result={};
 for(const person of people){
  const chosen=CASES.find(c=>c.id===person.id);
  const ids=[...(chosen.base?[BASE]:[]),...chosen.deep];
  if(ids.length===0)continue;
  const products={};
  for(const productId of ids){
   const product=getEditorialProductV2(productId);
   const monthCount=product.kind==='base'?12:1;
   const request={version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',
    requestId:randomUUID(),attemptId:randomUUID(),requesterRef:'synthetic-'+person.id,
    referenceDateTime:'2026-12-10T00:00:00.000Z',
    period:{startMonth:{year:2026,month:12},monthCount},
    subject:{personRef:'synthetic-'+person.id,birthRevisionId:randomUUID(),birth:person.birth},
    domains:[product.domain],chapters:product.engineIds};
   const authorization=engine.authorizeServiceRequest(request,trust,requestKeys.privateKey);
   const jobId=randomUUID(),spoolRoot=v3TemporaryRoot(jobId),directory=join(spoolRoot,'delivery');
   try{
    await executeV3Child({operation:'generate',directory,request,authorization},{
     trust,engineSigningKey:engineKeys.privateKey,heartbeat:async()=>{},spool:{root:spoolRoot,jobId}
    });
    const {archive,delivery}=engine.openStoredServiceArchive(directory);
    assert.equal(engine.verifyServiceReceipt(delivery.receipt,request,trust,authorization),true);
    const reader=engine.openVerifiedServiceDelivery(delivery.receipt,delivery.packets,archive,request,trust,authorization);
    const engineProduct={domain:product.domain,chapterId:product.kind==='base'?null:product.engineIds[0]};
    const plan=assembleEditorialPlanV2(product,engineProduct,request,delivery.receipt.payload.nativeGraphHash,reader);
    products[productId]=sourceFromPlan(product,plan);
    console.log(JSON.stringify({stage:'source-ready',customerId:person.id,productId,monthCount,sections:plan.sections.length}));
   }finally{v3Cleanup(spoolRoot);}
  }
  result[person.id]={birth:person.birth,products};
 }
 return result;
}
async function startPairIssuer(){
 const t10Root=process.env.SAJU_T10_ROOT;assert.ok(t10Root,'SAJU_T10_ROOT_REQUIRED');
 const host=await import(pathToFileURL(join(t10Root,'dist/production-calculation-process.js')));
 const rules=await import(pathToFileURL(join(t10Root,'dist/interpretation/rule-registry.js')));
 const {privateKey,publicKey}=generateKeyPairSync('ed25519'),bearer='doyoon-eight-'+randomUUID();
 const releaseByOffer={'first-counterpart':'doyoon-eight-first-counterpart-v1','relationship-plus-first':'doyoon-eight-relationship-plus-first-v1'};
 const env={
  [host.PRODUCTION_CALCULATION_PROCESS_ENV_V1.serviceBearer]:bearer,
  [host.PRODUCTION_CALCULATION_PROCESS_ENV_V1.pairIssuerConfig]:JSON.stringify({
   issuer:'saju',audience:'myeongha',keyId:'doyoon-eight-temp-key',engineVersion:'doyoon-eight-t10-synthetic-v1',
   privateKeyPkcs8Base64:privateKey.export({format:'der',type:'pkcs8'}).toString('base64'),releaseByOffer
  })
 };
 const {server}=host.createMyeonghwaProductionCalculationProcessV1(env);
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 return {server,url:'http://127.0.0.1:'+server.address().port+'/api/production/compatibility-issue',
  bearer,publicKey,releaseByOffer,deterministicContentHash:rules.deterministicContentHash};
}

async function generatePairSource(personId,ownBirth,partnerBirth,offerId,ctx){
 const own=pairBirth(ownBirth),partner=pairBirth(partnerBirth);
 const binding={executionAttemptId:randomUUID(),readingId:randomUUID(),purchaseIntentId:randomUUID(),offerId,
  counterpartOrder:'first',targetPersonId:randomUUID(),useApprovalRef:'synthetic-consent-'+personId,
  admissionHash:'synthetic-admission-'+personId,birthRevisionId:randomUUID(),targetBirthRevisionId:randomUUID(),
  sourceBirthInputHash:'sha256:v1:'+digest(JSON.stringify(own)),targetBirthInputHash:'sha256:v1:'+digest(JSON.stringify(partner)),
  sourceRequestHash:ctx.deterministicContentHash({birth:own,partnerBirth:partner}),releaseRef:ctx.releaseByOffer[offerId]};
 const response=await fetch(ctx.url,{method:'POST',headers:{authorization:'Bearer '+ctx.bearer,'content-type':'application/json'},
  body:JSON.stringify({birth:own,partnerBirth:partner,binding}),signal:AbortSignal.timeout(45000)});
 assert.equal(response.status,200,'T10_PAIR_HTTP_'+response.status);
 const body=await response.json();
 assert.equal(body.state,'issued');assert.equal(body.readingDomain,'compatibility');
 assert.equal(body.sourceScope,'two_canonical_natal_charts');assert.equal(body.charts.length,2);assert.equal(body.chartDisplays.length,2);
 assert.ok(body.units.length>=3&&body.units.length<=7);
 const proofHeader=response.headers.get('x-myeonghwa-production-pair-issue-proof');assert.ok(proofHeader,'T10_PAIR_PROOF_MISSING');
 const proof=JSON.parse(Buffer.from(proofHeader,'base64url').toString('utf8'));
 const domain='myeongha/saju/production-pair-issue/v1\0';
 assert.equal(proof.payload.responseBodyHash,ctx.deterministicContentHash(body));
 assert.equal(verify(null,Buffer.from(domain+ctx.deterministicContentHash(proof.payload)),ctx.publicKey,Buffer.from(proof.signature,'base64url')),true);
 const product=getEditorialProductV2(PAIR);
 const rows=body.units.map(u=>({id:u.unitId,paragraphs:[u.paragraph],
  evidence:{ruleId:u.ruleId,observedFactPaths:u.observedFactPaths,calculationSourceIds:u.calculationSourceIds,sourceDefinitionHashes:u.sourceDefinitionHashes}}));
 const pick=test=>rows.filter((r,i)=>test(body.units[i]));
 const groups=[
  pick(u=>u.ruleId==='T10-SERVICE-BOUNDED-SCOPE'||u.ruleId.startsWith('T10-SERVICE-DAY-')),
  pick(u=>u.ruleId.includes('DAY-STEM')||u.ruleId==='T10-SERVICE-OTHER-STRUCTURES'||u.ruleId==='T10-SERVICE-MIXED-POSITIONS'),
  pick(u=>u.ruleId==='T10-SERVICE-DAY-SIX-COMBINATION'||u.ruleId==='T10-SERVICE-DAY-STEM-FIVE-COMBINATION'),
  pick(u=>u.ruleId==='T10-SERVICE-DAY-CLASH'||u.ruleId==='T10-SERVICE-MIXED-POSITIONS'),
  pick(u=>u.ruleId==='T10-SERVICE-MIXED-POSITIONS'||u.ruleId==='T10-SERVICE-BOUNDED-SCOPE'),rows
 ];
 const chapters=product.sections.map((s,i)=>({id:s.id,title:s.title,order:i+1,mode:s.mode,engineTopics:[],
  sourceGroups:['two-chart-structural-observations'],evidenceIds:groups[i].map(x=>x.id),
  missingSources:groups[i].length?[]:['section_specific_pair_evidence_not_observed'],
  coverage:groups[i].length?'linked':'partial',sourceStatus:groups[i].length?'source_available':'partial_source'}));
 const source={version:'myeongha-customer-reading-source-v1',productId:PAIR,title:product.title,character:product.character,
  route:'pair',scope:'pair',period:{startMonth:{year:2026,month:12},monthCount:1},
  engineCommit:'Saju-T10-pinned-'+process.env.SAJU_T10_COMMIT,sourceHash:body.materialHash,chapters,
  coverageSummary:{totalChapters:6,linkedChapters:chapters.filter(x=>x.coverage==='linked').length,
   partialChapters:chapters.filter(x=>x.coverage==='partial').length,missingChapters:0},
  sourceData:{sources:rows,charts:body.chartDisplays},sourceAuthority:'isolated_research_preview',
  authority:'isolated_preview_only',officialIssueAuthorized:false,releaseAuthorized:false,maySell:false};
 const preview=buildCustomerCharacterFirstPreviewV1(source);
 return {productId:PAIR,title:product.title,character:product.character,kind:product.kind,route:product.route,
  system:preview.system,source:preview.source,coverage:source.coverageSummary,
  sourceMap:body.units.map(u=>({ruleId:u.ruleId,paragraph:u.paragraph,observedFactPaths:u.observedFactPaths})),
  pair:{charts:body.chartDisplays,units:body.units,materialHash:body.materialHash,offerId}};
}

function compactPromptSource(productSource,product){
 const source=productSource.source;
 const rows=(source.evidence??[]).flatMap(entry=>entry.rows??[]);
 const sectionForChapter=new Map();
 for(const section of product.sections)for(const chapter of section.engineIds??[])sectionForChapter.set(chapter,section.title);
 const nativeTexts=rows.filter(row=>Array.isArray(row.paragraphs)).map(row=>({
  section:sectionForChapter.get(row.engineChapter)??null,
  title:row.title,state:row.state,coverage:row.coverage,paragraphs:row.paragraphs
 }));
 const facts=[];
 const seen=new Set();
 for(const row of rows){
  if(!row.ref||!['string','number','boolean'].includes(typeof row.value))continue;
  if(typeof row.value==='string'&&row.value.length>500)continue;
  const fact={section:sectionForChapter.get(row.engineChapter)??null,
   type:row.metadata?.claimType??row.ref.kind??'observed_value',
   observation:row.ref.observation??null,value:row.value};
  const key=JSON.stringify(fact);
  if(!seen.has(key)){seen.add(key);facts.push(fact);}
 }
 const sections=(source.sections??[]).map(section=>({
  title:section.title,mode:section.mode,order:section.order,coverage:section.coverage,
  sourceStatus:section.sourceStatus,missingSourceCount:section.missingSources?.length??0
 }));
 const coverageDetails=(productSource.sourceMap??[]).map(section=>({
  section:section.title,coverage:section.coverage,
  topics:(section.topicCoverage??[]).map(topic=>({
   topic:sectionForChapter.get(topic.engineChapter)??null,coverage:topic.coverage,
   linkedGroups:topic.linkedGroups,missingGroups:topic.missingGroups
  })),
  sourceGroups:(section.groupCoverage??[]).map(group=>({
   group:group.group,state:group.state,hasSource:group.hasSource,limits:group.limits
  }))
 }));
 return {
  scope:source.scope,period:source.period,sourceAuthority:source.sourceAuthority,
  coverageSummary:source.coverageSummary,sections,nativeTexts,supportingFacts:facts,
  coverageDetails,...(source.context?.charts?{charts:source.context.charts}:{})
 };
}
function buildPrompt(productSource,product,previous){
 const design=questionsFor(product);
 const system=[productSource.system,
  '당신은 도윤이다. 명식 자료를 고객 한 사람에게 직접 이야기하듯 집필한다. 중립적인 전문가 보고서 문체가 아니라 도윤 자신의 관점과 자연스러운 대화 감각으로 쓴다.',
  '사주 계산 결과와 원본 해석의 범위, 조건, 반대 근거, 미확정 상태를 그대로 지킨다. 새로운 판정·사건·상대의 마음·관계 성공이나 실패·결혼·이별 예측을 만들지 않는다. 자료가 없다는 사실을 나쁜 결과나 관계 부재로 바꾸지 않는다.',
  '내부 ID, 규칙 코드, API, 엔진, 근거 필드명을 고객에게 보여주지 않는다. 전문 명리 용어는 생활 언어로 풀어 쓴다.',
  '목차 질문은 집필 방향일 뿐 근거가 아니다. 실제 자료에 해당하는 질문만 다룬다. 뒷받침되지 않는 내용은 단정하지 않고 판단 범위를 설명한다.',
  '기본 인간관계운과 심화 상품이 함께 구매된 경우 심화 상품은 기본 해설을 되풀이하지 말고 해당 주제의 근거와 조건을 더 깊게 설명한다. 관계운은 두 명식의 실제 관측 사실에만 한정한다.',
  '최종 출력은 JSON 하나다: {"sections":[{"id":"정확한 목차 ID","summary":"개인별 핵심 결론 1~2문장","keyPoint":"짧은 핵심 문장","reflectionQuestion":"고객이 자신의 경험을 확인할 질문","paragraphs":["본문 문단","..."]}]}. 모든 목차를 정확히 한 번, 순서대로 작성한다.',
  '각 목차는 근거가 허용하는 범위에서 2~4개 문단으로 구체적으로 작성한다. 일반적인 충고나 근거 없는 예시로 분량을 채우지 않는다.'
 ].join('\n\n');
 const user={
  product:{id:product.id,title:product.title,kind:product.kind,route:product.route,character:product.character},
  outline:design,source:compactPromptSource(productSource,product),
  previousPurchasedProductSummaries:previous.map(p=>({productId:p.productId,title:p.title,sections:p.sections.map(s=>({title:s.title,summary:s.summary}))}))
 };
 return {system,user:JSON.stringify(user)};
}
function renderCustomer(customer){
 const products=customer.products;
 const cards=products.map(p=>'<article class="product"><div class="eyebrow">'+esc(p.title)+' · '+esc(p.productId)+'</div><h2>'+esc(p.title)+'</h2>'+
  p.sections.map(s=>'<section class="chapter"><div class="eyebrow">'+esc(s.id)+'</div><h3>'+esc(s.title)+'</h3><p class="summary">'+esc(s.summary)+'</p>'+
   s.paragraphs.map(x=>'<p>'+esc(x)+'</p>').join('')+'<blockquote><b>도윤의 한마디</b>'+esc(s.keyPoint)+'</blockquote>'+
   '<aside><small>생각해 볼 질문</small>'+esc(s.reflectionQuestion)+'</aside></section>').join('')+'</article>').join('');
 const topicCards=customer.topicStates?Object.entries(customer.topicStates).map(([id,state])=>
  '<div class="node '+(state==='linked'?'':state)+'"><b>'+esc(({ 'interpersonal.benefactor':'귀인', 'interpersonal.support':'인복', 'interpersonal.cooperate':'협력', 'interpersonal.compete':'경쟁' })[id]||id)+'</b><span>'+
  (state==='linked'?'근거 연결':state==='partial'?'일부 근거':'근거 부족')+'</span></div>').join(''):'';
 const pairCards=customer.pair?'<h3>두 사람의 명식</h3><div class="pair">'+customer.pair.charts.map(c=>
  '<div class="person"><b>'+(c.role==='self'?'본인':'상대방')+'</b><div class="pillars">'+
  ['year','month','day','hour'].map(k=>'<div class="pillar">'+esc(c.pillars[k].status==='resolved'?c.pillars[k].value:'미확정')+'</div>').join('')+
  '</div></div>').join('')+'</div>':'';
 const html='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>도윤 관계운 · '+esc(customer.id)+'</title><style>'+
  ':root{--green:#173b32;--green2:#315c4c;--gold:#b89458;--paper:#f6f2e9;--paper2:#ece5d8;--ink:#202b27;--muted:#68746d;--line:#d9d2c5}'+
  '*{box-sizing:border-box}body{margin:0;background:#dedbd3;color:var(--ink);font-family:"Noto Sans KR","Malgun Gothic",sans-serif;line-height:1.85;word-break:keep-all}'+
  'main{max-width:900px;margin:24px auto;background:var(--paper);box-shadow:0 12px 42px #17251f22}.page{padding:58px 68px;border-bottom:1px solid var(--line)}'+
  '.cover{min-height:900px;background:var(--green);color:#fff;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden}'+
  '.cover:after{content:"";position:absolute;width:350px;height:350px;border:1px solid var(--gold);border-radius:50%;right:-70px;top:100px;box-shadow:0 0 0 23px #b8945855,0 0 0 49px #b8945833}'+
  '.eyebrow{font-size:11px;letter-spacing:.13em;color:var(--gold);font-weight:700}.cover h1{font-family:"Noto Serif KR","Batang",serif;font-size:54px;line-height:1.3;font-weight:500;margin:180px 0 18px;position:relative}'+
  '.cover p{color:#dce4dc}.meta{color:#bdc9c0;font-size:12px}h2{font-family:"Noto Serif KR","Batang",serif;font-size:32px;color:var(--green);font-weight:500;line-height:1.4;margin:12px 0}'+
  'h3{font-family:"Noto Serif KR","Batang",serif;font-size:24px;color:var(--green);font-weight:500;margin:12px 0}p{font-size:15px;line-height:2;margin:0 0 17px}.summary{font-size:17px;color:var(--green2);font-weight:700}'+
  '.cards{display:grid;grid-template-columns:repeat(2,1fr);gap:14px;margin:24px 0}.card{border:1px solid var(--line);border-radius:12px;background:#e4ece5;padding:18px}'+
  'blockquote{margin:24px 0;background:var(--paper2);border-left:3px solid var(--gold);padding:17px 21px;font-family:"Noto Serif KR","Batang",serif;color:var(--green);font-size:17px}'+
  'blockquote b{display:block;font:700 11px sans-serif;color:var(--gold);margin-bottom:7px}aside{margin-top:20px;padding:16px 19px;border:1px solid var(--line);border-radius:10px;background:#f0ede5;color:var(--green)}'+
  'aside small{display:block;color:var(--gold);font-weight:700;margin-bottom:5px}.product{padding:54px 68px;border-bottom:7px solid var(--green)}.chapter{padding:28px 0 34px;border-bottom:1px solid var(--line)}'+
  '.structure{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:24px 0}.node{padding:15px 9px;border:1px solid var(--green2);border-radius:10px;background:#e4ece5;text-align:center}'+
  '.node.partial{background:#f3ebdd;border-color:var(--gold)}.node.missing{background:#ecedea;border-color:#a9b1ab}.node b{display:block;color:var(--green);font-size:13px}.node span{font-size:11px;color:var(--muted)}'+
  '.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}.person{padding:16px;border:1px solid var(--line);border-radius:10px;background:#e4ece5}.pillars{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-top:10px}.pillar{background:#fff;border-radius:6px;padding:8px 2px;text-align:center;font-weight:700;color:var(--green)}'+
  '@media(max-width:700px){main{margin:0}.page,.product{padding:36px 24px}.cover{min-height:760px}.cover h1{font-size:42px}.structure{grid-template-columns:repeat(2,1fr)}.pair{grid-template-columns:1fr}}'+
  '@media print{body{background:#fff}main{margin:0;max-width:none;box-shadow:none}.page,.product{padding:18mm 17mm}.cover{min-height:257mm;page-break-after:always}.product{page-break-before:always}.chapter{break-inside:avoid}}'+
  '</style></head><body><main><section class="page cover"><div class="eyebrow">MYEONGHA · DOYOON RELATIONSHIP SERIES</div><div><h1>인연과 관계를<br>읽는 시간</h1><p>도윤이 당신의 명식과 관계의 구조를 살펴봅니다.</p><p>'+
  esc(products.map(p=>p.title).join(' · '))+'</p></div><div class="meta">가상 명식 기반 내부 시제품 · '+esc(customer.id)+'<br>공식 발급·판매와 무관한 연구용 결과</div></section>'+
  '<section class="page"><div class="eyebrow">YOUR RELATIONSHIP MAP</div><h2>이번 해설의 구성</h2><p>표시는 실제 계산 자료가 각 주제의 해설에 연결된 정도입니다. 점수나 사람의 행동을 예측하는 지표가 아닙니다.</p>'+
  '<div class="cards">'+products.map(p=>'<div class="card"><b>'+esc(p.title)+'</b>'+esc(p.coverage.linkedChapters)+'개 연결 · '+esc(p.coverage.partialChapters)+'개 일부 연결 · '+esc(p.coverage.missingChapters)+'개 근거 부족</div>').join('')+
  '</div><div class="structure">'+topicCards+'</div>'+pairCards+'</section>'+cards+'</main></body></html>';
 writeFileSync(join(out,customer.id+'.html'),html,'utf8');
 writeFileSync(join(out,customer.id+'.json'),JSON.stringify(customer,null,2),'utf8');
}

async function main(){
 assert.equal(process.env.MYEONGHA_DOYOON_EIGHT_CASE_APPROVAL,approval,'EXPLICIT_ONE_TIME_APPROVAL_REQUIRED');
 assert.ok(process.env.OPENROUTER_API_KEY,'OPENROUTER_API_KEY_UNAVAILABLE');
 const apiKey=process.env.OPENROUTER_API_KEY;
 const keyResponse=await fetch('https://openrouter.ai/api/v1/key',{headers:{authorization:'Bearer '+apiKey},redirect:'error',signal:AbortSignal.timeout(15000)});
 assert.ok(keyResponse.ok,'OPENROUTER_KEY_CHECK_FAILED');assert.ok((await keyResponse.json()).data,'OPENROUTER_KEY_DATA_MISSING');
 mkdirSync(out,{recursive:true});
 const singleSources=await generateSingleChartSources();
 const pairServer=await startPairIssuer();
 const customers=[];let totalCost=0,dispatched=0,unknownCharge=false;
 try{
  for(const c of CASES){
   const person=people.find(x=>x.id===c.id),sourceProducts=[];
   const ids=[...(c.base?[BASE]:[]),...c.deep];
   for(const id of ids)sourceProducts.push(singleSources[c.id].products[id]);
   let pairSource=null;
   if(c.pair)pairSource=await generatePairSource(c.id,person.birth,counterparts[c.id],c.pair,pairServer);
   const generated=[],prior=[];
   for(const productSource of [...sourceProducts,...(pairSource?[pairSource]:[])]){
    const product=getEditorialProductV2(productSource.productId),prompt=buildPrompt(productSource,product,prior);
    const body=JSON.stringify({model,messages:[{role:'system',content:prompt.system},{role:'user',content:prompt.user}],
     temperature:0.7,max_tokens:product.id===BASE?6500:product.id===PAIR?5200:4200,stream:false,
     response_format:{type:'json_object'},reasoning:{enabled:false},
     provider:{max_price:{prompt:0.30,completion:1.20},allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:true}});
    const requestHash=digest(body),requestBytes=Buffer.byteLength(body);dispatched++;unknownCharge=true;
    writeFileSync(join(out,'dispatch-'+c.id+'-'+product.id.replaceAll('.','_')+'.json'),
     JSON.stringify({customerId:c.id,productId:product.id,model,requestHash,bytes:requestBytes},null,2));
    assert.ok(requestBytes<=500000,'PROMPT_PAYLOAD_LIMIT_'+requestBytes);
    const response=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',redirect:'error',
     headers:{authorization:'Bearer '+apiKey,'content-type':'application/json'},body,signal:AbortSignal.timeout(240000)});
    if(!response.ok){
     const raw=await response.text();let providerError={};try{providerError=JSON.parse(raw).error??{};}catch{}
     const metadata=providerError.metadata??{};
     const message=String(providerError.message??'').replace(/[\\r\\n]+/g,' ').slice(0,300);
     console.error(JSON.stringify({stage:'openrouter-error',customerId:c.id,productId:product.id,status:response.status,
      errorCode:providerError.code??null,errorType:metadata.error_type??null,providerCode:metadata.provider_code??null,
      message,requestBytes}));
     throw new Error('OPENROUTER_HTTP_'+response.status+'_'+(metadata.error_type??providerError.code??'unknown'));
    }
    const payload=await response.json(),choice=payload.choices?.[0],cost=payload.usage?.cost;
    assert.equal(payload.model,model,'MODEL_MISMATCH');
    assert.ok(typeof cost==='number'&&Number.isFinite(cost)&&cost>=0,'ACTUAL_COST_UNAVAILABLE');
    unknownCharge=false;totalCost+=cost;if(totalCost>0.10)throw new Error('SYNTHETIC_PILOT_COST_LIMIT_EXCEEDED');
    const parsed=JSON.parse(choice.message.content);
    assert.equal(choice.finish_reason,'stop','MODEL_FINISH_REASON');
    assert.ok(Array.isArray(parsed.sections),'MODEL_SECTIONS_MISSING');
    assert.deepEqual(parsed.sections.map(s=>s.id),product.sections.map(s=>s.id),'MODEL_OUTLINE_MISMATCH');
    const sections=parsed.sections.map((s,i)=>{
     assert.ok(typeof s.summary==='string'&&s.summary.trim(),'SECTION_SUMMARY_MISSING');
     assert.ok(typeof s.keyPoint==='string'&&s.keyPoint.trim(),'SECTION_KEY_POINT_MISSING');
     assert.ok(typeof s.reflectionQuestion==='string'&&s.reflectionQuestion.trim(),'SECTION_QUESTION_MISSING');
     assert.ok(Array.isArray(s.paragraphs)&&s.paragraphs.length>=2&&s.paragraphs.every(p=>typeof p==='string'&&p.trim()),'SECTION_PARAGRAPHS_MISSING');
     return {...s,title:product.sections[i].title,coverage:productSource.source.sections[i]?.coverage??'linked',
      sourceGroups:productSource.source.sections[i]?.sourceGroups??[]};
    });
    const item={productId:product.id,title:product.title,character:product.character,kind:product.kind,route:product.route,
     sections,coverage:productSource.coverage,sourceMap:productSource.sourceMap??[],...(productSource.pair?{pair:productSource.pair}:{})};
    generated.push(item);prior.push(item);
    console.log(JSON.stringify({stage:'generated',customerId:c.id,productId:product.id,sections:sections.length,cost,dispatched}));
   }
   const baseSource=singleSources[c.id]?.products[BASE];
   const customer={id:c.id,birth:person.birth,products:generated,
    ...(baseSource?.topicStates?{topicStates:baseSource.topicStates}:{}),
    ...(generated.find(p=>p.productId===PAIR)?.pair?{pair:generated.find(p=>p.productId===PAIR).pair}:{})};
   customers.push(customer);renderCustomer(customer);
   writeFileSync(join(out,'manifest.partial.json'),JSON.stringify({customersCompleted:customers.length,dispatched,totalCost,unknownCharge,
    customers:customers.map(x=>({id:x.id,products:x.products.map(p=>p.productId)}))},null,2));
  }
 }finally{
  await new Promise((resolve,reject)=>pairServer.server.close(e=>e?reject(e):resolve()));
 }
 assert.equal(customers.length,8,'CUSTOMER_SET_INCOMPLETE');
 const manifest={status:'complete',model,variant:'doyoon-relationship-eight-case-v1',syntheticOnly:true,
  officialIssueAuthorized:false,releaseAuthorized:false,maySell:false,customersExpected:8,customersCompleted:8,
  dispatched,totalCost,unknownCharge,counterpartCharts:2,
  productComposition:CASES.map(c=>({customerId:c.id,products:[...(c.base?[BASE]:[]),...c.deep,...(c.pair?[PAIR]:[])]})),
  customers:customers.map(x=>({id:x.id,products:x.products.map(p=>p.productId)}))};
 writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,2));
 const index='<!doctype html><html lang="ko"><meta charset="utf-8"><title>도윤 관계운 8명 실험</title><body style="font-family:sans-serif;background:#f6f2e9;color:#173b32;padding:32px"><h1>도윤 관계운 · 8명 개인화 실험</h1><p>가상 명식 · 내부 연구용 · 운영 판매 아님</p><ul>'+
  customers.map(c=>'<li><a href="'+c.id+'.html">'+c.id+'</a> — '+c.products.map(p=>esc(p.title)).join(' · ')+'</li>').join('')+
  '</ul><p>DeepSeek 호출 '+dispatched+'회 · 보고된 비용 $'+totalCost.toFixed(8)+'</p></body></html>';
 writeFileSync(join(out,'index.html'),index);
 console.log(JSON.stringify({stage:'complete',customers:customers.length,dispatched,totalCost,unknownCharge}));
}
if(live)await main();
else{
 console.log(JSON.stringify({stage:'preflight',model,cases:CASES,randomBirths:10,deepProducts:DEEP.length,pairCases:2,live:false}));
}
