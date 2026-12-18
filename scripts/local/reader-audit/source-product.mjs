import assert from 'node:assert/strict';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { writeFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { seal, open } from './transfer.mjs';
import { getEditorialProductV2 } from '../../../dist/packages/domain/src/saju-editorial-products-v2.js';
import { SAJU_CHARACTER_FIRST_PERSONAS_V1 } from '../../../dist/packages/domain/src/saju-character-first-writing-v1.js';
import { createIsolatedCustomerEditorialOpenRouterProvider } from '../../../dist/apps/api/src/saju-customer-editorial-openrouter-v1.js';
import { generatePreparedCustomerEditorialManuscript } from '../../../dist/apps/api/src/saju-customer-editorial-writer-v1.js';
import { prepareVerifiedSpecialistWritingV1,readVerifiedSpecialistWritingV1 } from '../../../dist/apps/api/src/saju-customer-prepared-writing-v1.js';
import { loadPinnedExpertV11V3, executeV3Child, v3Trust, v3TemporaryRoot, v3Cleanup, EXPERT_V11_V3_REQUEST, EXPERT_V11_V3_PIN } from '../../../dist/apps/api/src/saju-expert-v11-v3-adapter.js';

const products = ['business.base'];
const branch='dot/editorial-audit-exchange',repo='gycha0109-beep/MyeongHa',run=process.env.GITHUB_RUN_ID??'';
const path=n=>'.github/reader-source-exchange/'+run+'/'+n+'.json';
async function exchange(name,data){
 const writing=data!==undefined;
 const r=await fetch('https://api.github.com/repos/'+repo+'/contents/'+path(name)+(writing?'':'?ref='+encodeURIComponent(branch)),{
  method:writing?'PUT':'GET',headers:{authorization:'Bearer '+process.env.GH_TOKEN,accept:'application/vnd.github+json'},
  ...(writing?{body:JSON.stringify({branch,message:'Record encrypted editorial product validation',content:Buffer.from(JSON.stringify(data)).toString('base64')})}:{}),signal:AbortSignal.timeout(18000)
 });
 if(!writing&&r.status===404)return null;
 if(!r.ok)throw Error('EXCHANGE_HTTP_'+r.status);
 const x=await r.json();
 return writing?x:JSON.parse(Buffer.from(x.content,'base64').toString('utf8'));
}
async function prepare(productId,birth){
 const p=getEditorialProductV2(productId);
 const engine=loadPinnedExpertV11V3();
 const ek=generateKeyPairSync('ed25519'),rk=generateKeyPairSync('ed25519');
 const trust=v3Trust(ek.publicKey,rk.publicKey);
 const request={
  version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',requestId:randomUUID(),attemptId:randomUUID(),requesterRef:randomUUID(),
  referenceDateTime:'2026-12-17T20:42:00.000Z',period:{startMonth:{year:2027,month:1},monthCount:12},
  subject:{personRef:randomUUID(),birthRevisionId:randomUUID(),birth},domains:[p.domain],chapters:[...p.engineIds]
 };
 const authorization=engine.authorizeServiceRequest(request,trust,rk.privateKey);
 const root=v3TemporaryRoot(undefined,request);
 try {
  const directory=join(root,'delivery');
  await executeV3Child({operation:'generate',directory,request,authorization},{trust,engineSigningKey:ek.privateKey,heartbeat:async()=>{}});
  const {archive,delivery}=engine.openStoredServiceArchive(directory);
  assert.equal(engine.verifyServiceReceipt(delivery.receipt,request,trust,authorization),true);
  const reader=engine.openVerifiedServiceDelivery(delivery.receipt,delivery.packets,archive,request,trust,authorization);
  const binding={request,authorization,receipt:delivery.receipt,productId,engineProduct:{domain:p.domain,chapterId:p.kind==='deep'?p.id:null}};
  const {bytes,proof}=prepareVerifiedSpecialistWritingV1(binding,reader);
  const filename=join(root,'prepared.json');writeFileSync(filename,bytes,{mode:0o600,flag:'wx'});
  const result=await readVerifiedSpecialistWritingV1(binding,filename,proof);
  assert(result.prompt.system.startsWith(SAJU_CHARACTER_FIRST_PERSONAS_V1[p.character]));
  const parsed=JSON.parse(result.prompt.user);
  assert.deepEqual(parsed.sections.map(s=>s.id),p.sections.map(s=>s.id));
  assert.equal(parsed.period.monthCount,12);
 assert.equal(parsed.chapterBasis,true);
 for(const term of ['편재','시주','국소 작용','세운']) assert(!parsed.evidence.some(e=>JSON.stringify(e.data).includes(term)),'PLAIN_SOURCE_LEAK');
  assert(!result.prompt.user.includes(JSON.stringify(birth.date))); // no birth object in provider request
  return {...result,character:p.character,monthlySections:parsed.sections.filter(s=>s.monthOutline).length,sections:parsed.sections.length,promptBytes:Buffer.byteLength(result.prompt.user)+Buffer.byteLength(result.prompt.system)};
 }finally{v3Cleanup(root)}
}
export async function preflight(birth){
 const all=[];
 for(const product of products) {const p=await prepare(product,birth);all.push(p);console.log(JSON.stringify({product,character:p.character,sections:p.sections,promptBytes:p.promptBytes,engine:EXPERT_V11_V3_PIN}));}
 return all;
}
async function live(){
 assert(process.env.GITHUB_REPOSITORY===repo&&process.env.GITHUB_REF==='refs/heads/main'&&process.env.GITHUB_EVENT_NAME==='workflow_dispatch'&&process.env.GITHUB_RUN_ATTEMPT==='1'&&/^\d+$/.test(run));
 assert(process.env.OPENROUTER_API_KEY&&process.env.GH_TOKEN);
 const keys=generateKeyPairSync('rsa',{modulusLength:3072});
 await exchange('input-pub',{run,key:keys.publicKey.export({type:'spki',format:'pem'})});
 let data;
 for(let i=0;i<53&&!data;i++){data=await exchange('input');if(!data)await sleep(8000);}
 assert(data,'FIXTURE_NOT_RECEIVED');
 const input=open(data,keys.privateKey);assert.equal(input.run,run);
 const all=await preflight(input.birth);const pub=readFileSync(new URL('./result-key.pub.pem',import.meta.url),'utf8');
 let success=true;
 for(const item of all){
  const product=item.identity.productId;
  await exchange(product+'-started',{run,product,promptHash:item.prompt.promptHash});
  let wire, http, manuscript, error;
  try{
   const provider=createIsolatedCustomerEditorialOpenRouterProvider({apiKey:process.env.OPENROUTER_API_KEY,budgetMicroUsd:170000,observe:()=>{},transport:async(url,init)=>{
    const res=await fetch(url,init);http=res.status;
    try{wire=await res.clone().json()}catch{}
    return res;
   }});
   manuscript=await generatePreparedCustomerEditorialManuscript(item.identity,item.prompt,provider,item.prepareMs);
  }catch(e){error=typeof e?.message==='string'&&/^[A-Z0-9_]+$/.test(e.message)?e.message:'PROVIDER_FAILED';}
  const k=wire?.choices?.[0];
  const months=manuscript?.sections.find(s=>s.paragraphs.some(v=>v.startsWith('2027년 1월')))?.paragraphs.filter(v=>/^2027년 (?:[1-9]|1[0-2])월(?!\d)/u.test(v)).length??0;
  if(manuscript&&months!==12)throw Error('MODEL_TEST_MONTH_COVERAGE');
  const payload=seal({run,product,promptBytes:item.promptBytes,sourceBytes:item.prompt.evidenceMetrics?.expandedEvidenceBytes??null,sharedEvidence:item.prompt.evidenceMetrics?.sharedEvidenceCount??null,monthlySections:item.monthlySections,character:item.character,http,usage:wire?.usage??null,provider:wire?.provider??null,model:wire?.model??null,id:wire?.id??null,finish:k?.finish_reason??null,content:k?.message?.content??null,admitted:!!manuscript,error},pub);
  writeFileSync(join(process.env.RUNNER_TEMP,'product-probe-'+product+'.json'),JSON.stringify(payload),{flag:'wx',mode:0o600});
  await exchange(product+'-output',payload);
  if(!manuscript)success=false;
  console.log(product+' '+JSON.stringify({http,finish:k?.finish_reason,admitted:!!manuscript,months,error}));
 }
 if(!success)throw Error('AT_LEAST_ONE_OUTPUT_REJECTED');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)live().catch(e=>{console.error('Product verification stopped:',e?.code??String(e?.message).split('\n')[0].slice(0,100));process.exitCode=1;});
