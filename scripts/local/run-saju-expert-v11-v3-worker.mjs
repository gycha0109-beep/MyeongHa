import { createPrivateKey,createPublicKey } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Pool } from 'pg';
import {createIsolatedCustomerEditorialOpenRouterProvider} from '../../dist/apps/api/src/saju-customer-editorial-openrouter-v1.js';
import {IndependentEditorialRepository,IndependentEditorialWorker} from '../../dist/apps/api/src/saju-independent-editorial-service-v1.js';
import { ExpertV11V3Postgres } from '../../dist/apps/api/src/saju-expert-v11-v3-postgres.js';
import { ExpertV11V3Worker } from '../../dist/apps/api/src/saju-expert-v11-v3-worker.js';
import { loadPinnedExpertV11V3,v3Trust } from '../../dist/apps/api/src/saju-expert-v11-v3-adapter.js';
import { createSajuNarrativeEnvironmentKeyProviderV1,SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1 as keyEnv } from '../../dist/apps/api/src/saju-narrative-keyring-v1.js';

if(process.env.NODE_ENV==='production'||process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE!=='explicit-local-only'||process.env.MYEONGHA_EXPERT_V11_DB!=='explicit-local-only'||process.env.MYEONGHA_EXPERT_V11_ROLES!=='explicit-local-only')throw Error('EXPERT_V11_V3_ISOLATED_WORKER_ONLY');
const fixture=JSON.parse(readFileSync(process.env.MYEONGHA_NARRATIVE_FIXTURE_FILE,'utf8'));
if(fixture.database!=='myeongha_saju_sandbox_v1'||!/^myeongha-narrative-fixture-[a-f0-9]{12}$/u.test(fixture.name)||!Number.isSafeInteger(fixture.port)||fixture.port<1024||fixture.port>65535)throw Error('EXPERT_V11_INVALID_FIXTURE');
const local=JSON.parse(readFileSync(0,'utf8'));
if(!/^[a-f0-9]{48}$/u.test(local.workerPassword??''))throw Error('EXPERT_V11_WORKER_CREDENTIAL_REQUIRED');
if(local.pauseAt!==undefined&&(!['archive-partial','archive-committed','artifact-committed'].includes(local.pauseAt)))throw Error('INVALID_ISOLATED_CHECKPOINT');
const engineSigningKey=createPrivateKey(local.engine),requestSigningKey=createPrivateKey(local.request),signingKey=createPrivateKey(local.service);
const trust=v3Trust(createPublicKey(engineSigningKey),createPublicKey(requestSigningKey));
const keys=createSajuNarrativeEnvironmentKeyProviderV1({[keyEnv.activeKeyRef]:local.activeKey,[keyEnv.keyringJson]:JSON.stringify(local.keyring)});
const pool=new Pool({host:'127.0.0.1',database:fixture.database,port:fixture.port,password:local.workerPassword,user:'expert_v11_fixture_worker',max:4,connectionTimeoutMillis:5000});
try{
 const editorialMock=process.env.MYEONGHA_EDITORIAL_TRANSPORT_FIXTURE==='explicit-synthetic-only';
 if(editorialMock&&(process.env.MYEONGHA_CUSTOMER_EDITORIAL_UI!=='explicit-local-only'||process.env.OPENROUTER_API_KEY))throw Error('EDITORIAL_TRANSPORT_FIXTURE_ONLY');
 // Distinct, opt-in test transport: never a fallback for a failed real model.
 const fixtureProvider=async input=>{
  const parsed=JSON.parse(input.user);
   if(process.env.MYEONGHA_SEED_RESULT==='failed'){if(process.env.MYEONGHA_SEED_LIBRARY!=='explicit-local-only'||!editorialMock)throw Error('SEED_LOCAL_ONLY');return {sections:[]};}
  console.log('EDITORIAL_SYNTHETIC_TRANSPORT_ONLY');
  return {sections:parsed.sections.map(s=>({id:s.id,summary:'테스트용 해설입니다. 실제 운세 판단이 아닙니다.',keyPoint:'테스트용 핵심 문장입니다.',reflectionQuestion:'테스트 화면을 확인하셨나요?',paragraphs:['구매와 열람 흐름을 검증하기 위한 합성 문장입니다.',...(s.monthOutline??[])],evidenceIds:s.evidenceIds.slice(0,1)}))};
 };
 const editorialProvider=process.env.MYEONGHA_CUSTOMER_EDITORIAL_UI==='explicit-local-only'?(editorialMock?fixtureProvider:createIsolatedCustomerEditorialOpenRouterProvider({
  apiKey:process.env.OPENROUTER_API_KEY??'',budgetMicroUsd:Number(process.env.MYEONGHA_EDITORIAL_JOB_BUDGET_MICRO_USD??''),
  observe:result=>console.log('EDITORIAL_PROVIDER_USAGE='+JSON.stringify(result))
 })):undefined;
 const worker=new ExpertV11V3Worker(new ExpertV11V3Postgres(pool,'worker'),{engine:loadPinnedExpertV11V3(),trust,engineSigningKey,requestSigningKey,keys,...(editorialProvider?{editorialProvider}:{}),issuer:{id:'isolated-myeongha-v3-service',signingKey,verificationKey:createPublicKey(signingKey)},...(local.pauseAt?{checkpoint:async(boundary,job)=>{if(boundary===local.pauseAt){console.log('V3_CRASH_CHECKPOINT '+boundary+' '+job.id);await new Promise((_,reject)=>setTimeout(()=>reject(Error('ISOLATED_CHECKPOINT_EXPIRED')),120000))}}}:{})});
 const independentMode=process.env.MYEONGHA_INDEPENDENT_EDITORIAL_UI==='explicit-local-only';
 if(independentMode&&!editorialProvider)throw Error('INDEPENDENT_PROVIDER_REQUIRED');
 // A provider preflight refusal is already recorded as held by the owning
 // worker. It is not a worker outage and must not block other customers/jobs.
 let state;
 try{
  const independentState=independentMode?await new IndependentEditorialWorker(new IndependentEditorialRepository(pool,'worker'),{issuer:{id:'isolated-myeongha-v3-service',signingKey,verificationKey:createPublicKey(signingKey)},keys,provider:editorialProvider}).runOnce():'idle';
  state=independentState==='idle'?await worker.runOnce():independentState;
 }catch(e){
  if(!(e instanceof Error)||!(/^(EDITORIAL_PROVIDER_|EDITORIAL_STAGE_|EDITORIAL_OUTPUT_)/.test(e.message)))throw e;
  console.log('EXPERT_V11_V3_WORKER_REJECTION='+e.message);
  state='held';
 }
 console.log('EXPERT_V11_V3_WORKER='+state);
 if(worker.lastMetrics)console.log('EXPERT_V11_V3_WORKER_METRICS='+JSON.stringify(worker.lastMetrics));
}finally{await pool.end()}
