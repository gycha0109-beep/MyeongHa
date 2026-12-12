import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { admitIndependentEditorialPurchaseV1,independentEditorialEditionRef,isIndependentEditorialProductId,type IndependentEditorialProductId } from './saju-independent-editorial-purchase-v1.js';
import { IndependentEditorialRepository,IndependentEditorialWorker,IndependentEditorialReader } from './saju-independent-editorial-service-v1.js';
import { getEditorialProductV2 } from '../../../packages/domain/src/saju-editorial-products-v2.js';
import { admitSajuNarrativePurchaseV1 } from './commerce-verified-narrative-fulfillment-v1.js';
import { executeSubjectOwnedCommercePaymentCompletionV1 } from './commerce-subject-payment-completion-orchestration.js';
import { executeAuthenticatedCommerceProviderPaymentCompletionV1 } from './commerce-provider-payment-completion-orchestration.js';
import { applyVerifiedPortOneV2ReaderFullCancellationV1 } from './commerce-portone-verified-reader-full-cancellation.js';
import type { CommercePaymentVerificationAdapterV1 } from './commerce-payment-verification-execution.js';
import { randomUUID, randomBytes, generateKeyPairSync,createPrivateKey,createPublicKey } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import {v3CapacityTrialSlots,v3CapacityTrialResources,v3CapacityTrialJobSlots,v3CapacityPipelineTrial} from './saju-expert-v11-capacity-policy.js';
import { Pool } from 'pg';
import { executePostgresSubjectTransactionV1, type PostgresSubjectPoolV1 } from './postgres-subject-execution.js';
import { PostgresSajuNarrativeArtifactRepositoryV1, type SajuNarrativeSqlClientV1 } from './saju-narrative-persistence-v1.js';
import { createSajuNarrativeGrantResolverV1 } from './saju-narrative-grant-resolver-v1.js';
import { createSajuNarrativeIdempotencyKeyV1, generateSajuNarrativeSyntheticArtifactV1, type SajuNarrativeJobRepositoryV1 } from './saju-narrative-official-generation-v1.js';
import { PostgresNarrativeCostLedgerV1 } from './saju-narrative-postgres-cost-v1.js';
import { createPostgresNarrativeAdminCostReadV1, readPostgresNarrativeBudgetSummaryV1 } from './saju-narrative-postgres-admin-cost-v1.js';
import { createAdminReadingGenerationCostHttpV1, createAdminReadingGenerationCostReadV1 } from './admin-reading-generation-cost-v1.js';
import { createSyntheticDeepSeekNarrativeWriterV1, deepseekNarrativePriceV1 } from './saju-narrative-deepseek-v1.js';
import { readSajuNarrativeArtifactV1 } from './saju-narrative-reader-v1.js';
import { handleSajuNarrativeServiceHttpV1 } from './saju-narrative-service-http-v1.js';
import { createPostgresAccountDeletionWorkerPortsV1 } from './postgres-account-deletion-worker.js';
import { createAccountDeletionWorkerRuntimeV1 } from './production-account-deletion-worker-runtime.js';
import { createSajuNarrativeEnvironmentKeyProviderV1 } from './saju-narrative-keyring-v1.js';
import { createSajuNarrativeSecretStoreKeyProviderV1 } from './saju-narrative-secret-store-v1.js';
import { SAJU_NARRATIVE_PROMPT_VERSION_V1 } from './saju-narrative-prompt-v1.js';
import { SAJU_NARRATIVE_VALIDATOR_VERSION_V1 } from './saju-narrative-validator-v1.js';
import { SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V0, type SajuNarrativeTargetDraft } from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import { SAJU_NARRATIVE_BASE_SECTIONS_V1, SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1, getSajuNarrativeEditionRefV1, getSajuNarrativeNarratorPolicyRefV1, type SajuNarrativeSpecialtyIdV1 } from '../../../packages/domain/src/index.js';

const enabled=process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE==='explicit-local-only';
const crashChild=process.env.MYEONGHA_NARRATIVE_CRASH_CHILD;
const handoffCrashChild=process.env.MYEONGHA_V3_HANDOFF_CRASH_CHILD;
const base={kind:'base'} as const;
const chapter={kind:'chapter',chapterId:'wealth.acquire'} as const;
const sha='sha256:v1:'+'b'.repeat(64);
type Fixture={subjectId:string;authId:string;readingId:string;grantId:string;specialty:SajuNarrativeSpecialtyIdV1;legacy:boolean;productBaseGrant?:boolean;target:SajuNarrativeTargetDraft};
let admin:Pool,member:Pool,worker:Pool,owner:Pool;
let port:number,dbname:string,containerName:string,adminPassword:string;
let ownerPassword:string,memberPassword:string,workerPassword:string;
let subjectId:string,authId:string,otherAuthId:string,otherSubjectId:string;
const fixtures:Fixture[]=[];
const keyBytes=randomBytes(32),newKeyBytes=randomBytes(32);
const fixtureKeyStore=new Map<string,Uint8Array>([['fixture-key-1',keyBytes],['fixture-key-2',newKeyBytes]]);
const initialKeyring=JSON.stringify({'fixture-key-1':keyBytes.toString('base64')});
const rotatedKeyring=JSON.stringify({'fixture-key-1':keyBytes.toString('base64'),'fixture-key-2':newKeyBytes.toString('base64')});
const keyProvider=createSajuNarrativeEnvironmentKeyProviderV1({
 MYEONGHA_SAJU_NARRATIVE_ARTIFACT_ACTIVE_KEY_REF:'fixture-key-1',
 MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEYRING_JSON:initialKeyring,
});
const newKeys=createSajuNarrativeEnvironmentKeyProviderV1({
 MYEONGHA_SAJU_NARRATIVE_ARTIFACT_ACTIVE_KEY_REF:'fixture-key-2',
 MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEYRING_JSON:rotatedKeyring,
});
let dispatches=0;
function pool(user:string,password:string){
 const capacity=process.env.MYEONGHA_V3_CAPACITY_TRIAL==='explicit-local-only';
 // Keep established connections for the duration of the disposable capacity trial.
 // The default 10s idle eviction otherwise forces new handshakes between long CPU phases.
 return new Pool({host:'127.0.0.1',port,database:dbname,user,password,max:capacity&&user==='expert_v11_fixture_worker'&&v3CapacityPipelineTrial()?12:6,connectionTimeoutMillis:5000,...(capacity?{idleTimeoutMillis:0}: {})});
}
function adapt(p:Pool,role?:string):PostgresSubjectPoolV1{
 return {async connect(){const c=await p.connect();if(role)await c.query('SET ROLE '+role);
  return {query:async<R=Record<string,unknown>>(sql:string,values?:readonly unknown[])=>await c.query(sql,values?[...values]:[]) as unknown as {rows:readonly R[];rowCount:number|null},
   release(error?:unknown){c.release(error instanceof Error?error:undefined);}};
 }};
}
function scoped(id=authId):SajuNarrativeSqlClientV1{
 return {async query<R extends Record<string,unknown>>(sql:string,values?:readonly unknown[]){
  return executePostgresSubjectTransactionV1({pool:adapt(member),verifiedEvidence:{kind:'member',verifiedAuthUserId:id},
   execute:({client})=>client.query<R>(sql,values)}) as Promise<{rows:readonly R[];rowCount?:number|null}>;
 }};
}
function repository(sql=scoped()){
 const actual=new PostgresSajuNarrativeArtifactRepositoryV1(sql,true);
 const execution:SajuNarrativeJobRepositoryV1={createOrGetJob:i=>actual.createOrGetJob(i),claimJob:i=>actual.claimJob(i),updateJob:i=>actual.updateJob(i),
  recoverExpiredJob:i=>actual.recoverExpiredJob(i),getNextGenerationRevision:i=>actual.getNextGenerationRevision(i),saveArtifact:i=>actual.saveArtifact(i)};
 return {actual,execution};
}
function grants(f:Fixture,sql=scoped()){
 return createSajuNarrativeGrantResolverV1({sql,async resolveExistingBaseGrant(i){
  if(!i.originatingGrantId)return null;
  const q=f.legacy
   ? 'select grant_id::text from public.qry_saju_narrative_current_legacy_specialty_grant_v1($1::uuid,$2::uuid,$3::text,$4::uuid)'
   : 'select grant_id::text from public.qry_saju_narrative_current_product_base_grant_v1($1::uuid,$2::uuid,$3::text,$4::uuid)';
  const values=f.legacy
   ? [i.subjectId,i.readingId,i.specialtyId,i.originatingGrantId]
   : [i.subjectId,i.readingId,i.specialtyId,i.originatingGrantId];
  const r=await sql.query<{grant_id:string}>(q,values);
  return r.rows[0]?{grantId:r.rows[0].grant_id,source:f.legacy?'existing_approved_saju_grant' as const:'existing_entitlement_grant' as const}:null;
 }});
}
async function issueFixtureGrant(readingId:string,specialty:SajuNarrativeSpecialtyIdV1,target:SajuNarrativeTargetDraft){
 const product=randomUUID(),cap=randomUUID(),offer=randomUUID(),intent=randomUUID(),receipt=randomUUID();
 const scope=target.kind==='base'?'narrative:'+readingId+':base:'+specialty:'narrative:'+readingId+':chapter:'+target.chapterId;
 const entitlement=target.kind==='base'?'saju_narrative.base':'saju_narrative.chapter';
 const c=await admin.connect();
 try{await c.query('begin');
  await c.query("insert into public.products(id,product_key,product_type,enabled,created_at) values($1::uuid,'fixture.narrative.'||($1::uuid)::text,'reading',true,now())",[product]);
  await c.query("insert into public.product_capability_sets(id,product_id,definition_version,definition_hash,created_at) values($1,$2,'fixture-v1','fixture-hash',now())",[cap,product]);
  await c.query("insert into public.product_capability_items(capability_set_id,item_key,entitlement_key,scope_mode,fixed_scope_key,validity_mode) values($1,'fixture-item',$2,'fixed',$3,'unbounded')",[cap,entitlement,scope]);
  await c.query("insert into public.product_offers(id,product_id,platform,provider,external_product_id,currency,display_price_minor,enabled,capability_set_id,created_at) values($1::uuid,$2,'web','testpay','fixture-'||($1::uuid)::text,'KRW',1,true,$3,now())",[offer,product,cap]);
  await c.query("insert into public.purchase_intents(id,subject_id,product_offer_id,idempotency_key,request_hash,offer_snapshot_jsonb,offer_snapshot_hash,status,expected_amount_minor,expected_currency,charge_terms_version,capability_set_id,capability_snapshot_jsonb,capability_snapshot_hash,created_at,updated_at) values($1::uuid,$2,$3::uuid,($1::uuid)::text,'fixture-request',jsonb_build_object('productOfferId',($3::uuid)::text,'productId',($4::uuid)::text,'platform','web','provider','testpay','externalProductId','fixture-'||($3::uuid)::text),'fixture-offer','verified',1,'KRW','fixture',$5,jsonb_build_object('capabilitySetId',($5::uuid)::text,'definitionVersion','fixture-v1','definitionHash','fixture-hash'),'fixture-capability',now(),now())",[intent,subjectId,offer,product,cap]);
  await c.query("insert into public.commerce_receipts(id,subject_id,purchase_intent_id,product_offer_id,platform,provider,external_transaction_id,receipt_fingerprint,verification_status,verified_payload_jsonb,verified_at,environment,verifier_revision,verified_amount_minor,verified_currency,created_at) values($1::uuid,$2,$3,$4,'web','testpay',($1::uuid)::text,'fixture-'||($1::uuid)::text,'verified','{}',now(),'production','fixture-only',1,'KRW',now())",[receipt,subjectId,intent,offer]);
  const at='2026-12-01T00:00:00Z';
  const q="select * from public.internal_apply_entitlement_effect_v1('receipt',$1::uuid,null,'fixture-item',null,null,'granted',$2::timestamptz,'active',$2::timestamptz,null,null)";
  const a=await c.query(q,[receipt,at]),b=await c.query(q,[receipt,at]);
  expect(b.rows[0].result_grant_id).toBe(a.rows[0].result_grant_id);expect(b.rows[0].result_replayed).toBe(true);
  await c.query('commit');return String(a.rows[0].result_grant_id);
 }catch(e){await c.query('rollback');throw e;}finally{c.release();}
}
function make(f:Fixture,version=SAJU_NARRATIVE_PROMPT_VERSION_V1,opts:{behavior?:'timeout'|'bad';lostReady?:boolean;duringTransport?:()=>Promise<void>;source?:Awaited<ReturnType<typeof import('./saju-expert-v11-isolated-narrative-bridge.js').projectExpertV11ChapterForIsolatedNarrative>>}={}){
 const target=f.target;
 const evidence=opts.source?.evidence??{schemaVersion:SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V0,reportId:f.readingId,
 source:{sourceReadingId:f.readingId,sourceNativeReadingId:'synthetic-native',sourceExecutionAttemptId:'synthetic-attempt',
 sourceResponseSchemaVersion:'synthetic-fixture-v1',sourceResponseState:'delivered',engineDomainId:f.specialty,engineSajuDomainId:f.specialty,
 snapshotId:null,interpretationRunId:null,registrySnapshotId:null,semanticSourceHash:null,sourceEvidenceHash:null,officialPlanId:null,officialPlanHash:null,officialReportId:null,officialReportHash:null,
 sourcePayloadHash:sha,proofRef:'sha256:v1:'+'a'.repeat(64),verifierVersion:'synthetic-proof-v1',engineVersion:'synthetic-v1',ruleSetVersion:null},
 subjectRef:'synthetic-subject',birthRevisionRef:'synthetic-birth',domainId:f.specialty,temporalScopeRef:null,pairScopeRef:null,pairDirection:null,
 chapterSupport:target.kind==='chapter'?{[target.chapterId]:'supported'}:{},
 semanticUnits:[{unitId:'unit-1',meaning:'합성 검증 근거',disposition:'supported',sourceUnitRefs:[],sourceClaimIds:[],sourceClaimTypes:[],sourceMethodologyRefs:[],evidenceRefs:['fixture-evidence'],applicableConditions:[],limitations:[],conflictGroupRef:null}],
 sourceDisclosures:[],sourceAmbiguities:[],sourceConflictRelations:[],missingInputs:[],unsupportedSemantics:[],prohibitedInferences:[]};
 const editionRef=getSajuNarrativeEditionRefV1(f.specialty,target),narratorPolicyRef=getSajuNarrativeNarratorPolicyRefV1(f.specialty);
 const validatorVersion=SAJU_NARRATIVE_VALIDATOR_VERSION_V1;
 const idempotencyKey=createSajuNarrativeIdempotencyKeyV1({subjectId:f.subjectId,reportId:f.readingId,target,sourcePayloadHash:evidence.source.sourcePayloadHash,editionRef,narratorPolicyRef,promptVersion:version,validatorVersion});
 const request={requestId:randomUUID(),idempotencyKey,reportId:f.readingId,target,sourcePayloadHash:evidence.source.sourcePayloadHash,editionRef,narratorPolicyRef,promptVersion:version,validatorVersion,costReservationRef:'narrative-cost-v1:'+idempotencyKey};
 const sectionEvidenceById=opts.source?.sectionEvidenceById??Object.fromEntries((target.kind==='base'?SAJU_NARRATIVE_BASE_SECTIONS_V1.map(s=>s.sectionId):[target.chapterId]).map(s=>[s,['unit-1']]));
 const cost=new PostgresNarrativeCostLedgerV1(adapt(worker,'myeongha_narrative_cost_executor'),50000,true);
 const writer=createSyntheticDeepSeekNarrativeWriterV1({model:'deepseek-flash',maxOutputTokens:4000,budgetMicroUsd:50000,timeoutMs:opts.duringTransport?30000:200,
 beforeDispatch:i=>cost.markDispatch(i.jobId,i.attempt),record:o=>cost.record(o),async transport(_url,init){
  dispatches++;if(opts.duringTransport)await opts.duringTransport();if(opts.behavior==='timeout')return new Promise<Response>(()=>{});
  const wire=JSON.parse(String(init?.body)),p=JSON.parse(wire.messages[1].content);
  if(opts.source)for(const section of p.outputExample.sections){const src=p.sections.find((x:{chapterId:string})=>x.chapterId===section.chapterId);section.paragraphs=src.units.map((u:{meaning:string;conditions:string[]})=>u.meaning+'\n\uC870\uAC74: '+u.conditions.join(' '));}
  return Response.json({id:'fixture-response',model:wire.model,choices:[{finish_reason:opts.behavior==='bad'?'length':'stop',message:{content:JSON.stringify(p.outputExample)}}],
   usage:{prompt_tokens:1000,prompt_cache_hit_tokens:200,prompt_cache_miss_tokens:800,completion_tokens:500,total_tokens:1500}});
 }});
 const r=repository();
 if(opts.lostReady){const update=r.execution.updateJob;r.execution.updateJob=async i=>{if(i.status==='ready')throw Error('SIMULATED_LOST_READY_ACK');return update(i);};}
 const input={subjectId:f.subjectId,specialtyId:f.specialty,sourceAuthority:'synthetic_fixture' as const,evidence,request,originatingGrantId:f.grantId,sectionEvidenceById,writer,grants:grants(f),repository:r.execution,keyProvider,cost};
 return {input,request,run:()=>generateSajuNarrativeSyntheticArtifactV1(input),cost,repo:r.actual};
}
async function read(f:Fixture,mode:'synthetic_fixture'|undefined='synthetic_fixture',id=f.authId,keys=keyProvider){
 const sql=scoped(id);
 return readSajuNarrativeArtifactV1({subjectId:f.subjectId,readingId:f.readingId,specialtyId:f.specialty,target:f.target,mode,grants:grants(f,sql),repository:repository(sql).actual,keyProvider:keys});
}
function docker(args:string[]){return execFileSync('docker',args,{encoding:'utf8',windowsHide:true,timeout:10000}).trim();}
describe.skipIf(!enabled||!!crashChild||!!handoffCrashChild)('isolated real PG17 narrative persistence',()=>{
 beforeAll(async()=>{
  const cfg=JSON.parse(readFileSync(process.env.MYEONGHA_NARRATIVE_FIXTURE_FILE??join(process.env.TEMP??'', 'myeongha-narrative-docker-fixture-20261202.json'),'utf8'));
  if(!/^myeongha-narrative-fixture-[a-f0-9]{12}$/.test(cfg.name)||cfg.database!=='myeongha_saju_sandbox_v1'||!Number.isInteger(cfg.port)||cfg.port<1024||cfg.port>65535)throw Error('FIXTURE_POINTER_INVALID');
  const context=docker(['context','show']);if(!['default','desktop-linux'].includes(context))throw Error('NONLOCAL_DOCKER');
  const info=JSON.parse(docker(['inspect',cfg.name]))[0];
  if(info.Config.Labels['myeongha.narrative']!=='disposable-local-only'||info.NetworkSettings.Ports['5432/tcp'][0].HostIp!=='127.0.0.1'||Number(info.NetworkSettings.Ports['5432/tcp'][0].HostPort)!==cfg.port)throw Error('UNSAFE_FIXTURE_TARGET');
  port=cfg.port;dbname=cfg.database;containerName=cfg.name;adminPassword=cfg.password;admin=pool('postgres',adminPassword);
  const guard=await admin.query("select current_database() as db,inet_server_addr()::text as addr,current_setting('server_version_num') as version");
  if(guard.rows[0].db!==dbname||!/^17/.test(guard.rows[0].version))throw Error('WRONG_DB');
  memberPassword=randomBytes(24).toString('hex');workerPassword=randomBytes(24).toString('hex');ownerPassword=randomBytes(24).toString('hex');
  await admin.query("alter role narrative_fixture_member login noinherit password '"+memberPassword+"'; grant myeongha_api_executor to narrative_fixture_member with inherit false,set true,admin false; alter role narrative_fixture_worker login noinherit password '"+workerPassword+"'; grant myeongha_narrative_cost_executor to narrative_fixture_worker with inherit false,set true,admin false; alter role myeongha_admin_reader password '"+ownerPassword+"'");
  member=pool('narrative_fixture_member',memberPassword);worker=pool('narrative_fixture_worker',workerPassword);owner=pool('myeongha_admin_reader',ownerPassword);
  const empty=await admin.query('select count(*)::int as n from public.saju_narrative_generation_jobs_v1');
  if(empty.rows[0].n!==0)throw Error('NARRATIVE_FIXTURE_MUST_BE_FRESH');
  await admin.query("insert into narrative_cost_private.budget_v1(cap_micro_usd) values(5000000) on conflict do nothing");
  const rows=await admin.query("select b.component,b.subject_id::text,b.reading_id::text,b.entitlement_grant_id::text,s.auth_user_id::text from commerce_saju_private.approved_component_reading_v1 b join public.entitlement_grants g on g.id=b.entitlement_grant_id join public.subjects s on s.id=b.subject_id join public.purchase_intents pi on pi.id=b.purchase_intent_id join public.product_offers po on po.id=pi.product_offer_id where po.external_product_id='atomic-'||b.component and g.status='active' and b.component in ('career','wealth','business','relationship')");
  expect(rows.rows).toHaveLength(4);subjectId=rows.rows[0].subject_id;authId=rows.rows[0].auth_user_id;
  otherAuthId=randomUUID();otherSubjectId=randomUUID();
  await admin.query("insert into auth.users(id) values($1);", [otherAuthId]);
  await admin.query("insert into public.subjects(id,kind,auth_user_id,status,created_at,updated_at) values($1,'member',$2,'active',now(),now())",[otherSubjectId,otherAuthId]);

  for(const p of SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1){
   const old=rows.rows.find(r=>r.component===p.existingComponent);
   const readingId=old?.reading_id??randomUUID();
   const grantId=old?.entitlement_grant_id??await issueFixtureGrant(readingId,p.specialtyId,base);
   fixtures.push({subjectId,authId,readingId,grantId,specialty:p.specialtyId,legacy:!!old,target:base});
  }
  const w=fixtures.find(f=>f.specialty==='wealth')!;
  fixtures.push({...w,target:chapter,grantId:await issueFixtureGrant(w.readingId,'wealth',chapter)});
 },60000);
 afterAll(async()=>{for(const p of [member,worker,owner,admin])if(p)await p.end();});
 it('writes nine basic reports and a purchased chapter, reopens via fresh connections, refuses synthetic promotion',async()=>{
  const results=await Promise.all(fixtures.map(f=>make(f).run()));
  expect(results.map(r=>r.state)).toEqual(fixtures.map(()=> 'ready'));
  const productGrants=await admin.query("select count(*)::int grants,count(distinct g.scope_key_norm)::int scopes,count(*) filter(where g.grant_source_type='purchase')::int purchases from public.entitlement_grants g join public.entitlements e on e.subject_id=g.subject_id and e.entitlement_key=g.entitlement_key and e.scope_key_norm=g.scope_key_norm where g.entitlement_key='saju_narrative.base' and g.scope_key_norm like 'narrative:%:base:%' and g.status='active' and e.status='active'");
  expect(productGrants.rows[0]).toEqual({grants:5,scopes:5,purchases:5});
  expect(dispatches).toBe(10);
  await member.end();member=pool('narrative_fixture_member',memberPassword);
  await worker.end();worker=pool('narrative_fixture_worker',workerPassword);
  for(const f of fixtures){
   const v=await read(f);expect(v.state).toBe('ready');expect(v).toMatchObject({authority:'preview_only'});
   expect((await readSajuNarrativeArtifactV1({subjectId:f.subjectId,readingId:f.readingId,specialtyId:f.specialty,target:f.target,grants:grants(f),repository:repository().actual,keyProvider})).state).toBe('not_found');
   expect((await make(f).run()).state).toBe('already_ready');
  }
  const result=await admin.query("select count(*)::int n,count(*) filter(where metadata_jsonb ? 'validatedSections')::int plain from public.saju_narrative_artifacts_v1");
  expect(result.rows[0]).toEqual({n:10,plain:0});expect(dispatches).toBe(10);
  const summary=await readPostgresNarrativeBudgetSummaryV1(adapt(owner));expect(summary.budget).toMatchObject({spent_micro_usd:'8420',reserved_micro_usd:'0'});
 },30000);
 it('reopens committed narrative data after an actual disposable PostgreSQL 17 restart',async()=>{
  await Promise.all([member.end(),worker.end(),owner.end(),admin.end()]);
  docker(['restart',containerName]);
  let ready=false;
  for(let i=0;i<60;i++){
   try{docker(['exec',containerName,'pg_isready','-h','127.0.0.1','-U','postgres','-d',dbname]);ready=true;break;}
   catch{await new Promise(resolve=>setTimeout(resolve,500));}
  }
  expect(ready).toBe(true);
  const binding=docker(['port',containerName,'5432/tcp']);
  const [host,portText]=binding.split(':');
  if(host!=='127.0.0.1'||!portText||!/^[0-9]+$/.test(portText))throw new Error('RESTARTED_PG_NONLOCAL_BINDING');
  port=Number(portText);
  const candidate=pool('postgres',adminPassword);
  let hostReady=false;
  for(let i=0;i<60;i++){
   try{await candidate.query('select 1');hostReady=true;break;}
   catch{await new Promise(resolve=>setTimeout(resolve,500));}
  }
  expect(hostReady).toBe(true);
  admin=candidate;member=pool('narrative_fixture_member',memberPassword);
  worker=pool('narrative_fixture_worker',workerPassword);owner=pool('myeongha_admin_reader',ownerPassword);
  const counts=await admin.query("select (select count(*)::int from public.saju_narrative_generation_jobs_v1) jobs,(select count(*)::int from public.saju_narrative_artifacts_v1) artifacts,(select count(*)::int from narrative_cost_private.attempts_v1) attempts");
  expect(counts.rows[0]).toEqual({jobs:10,artifacts:10,attempts:10});
  expect((await read(fixtures[0]!)).state).toBe('ready');
  expect((await read(fixtures.find(f=>f.specialty==='health')!)).state).toBe('ready');
  const summary=await readPostgresNarrativeBudgetSummaryV1(adapt(owner));
  expect(summary.budget).toMatchObject({spent_micro_usd:'8420',reserved_micro_usd:'0'});
 },120000);
 it('binds new specialty purchase Grants to the exact subject, Reading, specialty and Grant',async()=>{
  const legacy=fixtures.find(item=>item.legacy)!;
  await expect(grants(legacy).resolve({subjectId,readingId:legacy.readingId,specialtyId:legacy.specialty,target:base,originatingGrantId:legacy.grantId})).resolves.toMatchObject({grantId:legacy.grantId,source:'existing_approved_saju_grant'});
  await expect(grants(legacy).resolve({subjectId,readingId:legacy.readingId,specialtyId:'health',target:base,originatingGrantId:legacy.grantId})).resolves.toBeNull();
  const f=fixtures.find(item=>!item.legacy)!;
  const resolver=grants(f);
  await expect(resolver.resolve({subjectId,readingId:f.readingId,specialtyId:f.specialty,target:base,originatingGrantId:f.grantId}))
   .resolves.toMatchObject({grantId:f.grantId,source:'existing_entitlement_grant'});
  await expect(resolver.resolve({subjectId,readingId:f.readingId,specialtyId:'career',target:base,originatingGrantId:f.grantId}))
   .resolves.toBeNull();
  const other=await grants(f,scoped(otherAuthId)).resolve({
   subjectId:otherSubjectId,readingId:f.readingId,specialtyId:f.specialty,target:base,originatingGrantId:f.grantId,
  });
  expect(other).toBeNull();
 });
 it('queries real Admin cost ledger through existing owner-only API and blocks ordinary role',async()=>{
  const f=fixtures[0]!;
  const handler=createAdminReadingGenerationCostHttpV1({auth:{async verifyOwner(req){return req.headers.get('authorization')==='Bearer fixture-owner'?{authUserId:otherAuthId}:null;}},audit:{async append(){}},read:createAdminReadingGenerationCostReadV1(adapt(owner)),readNarrative:createPostgresNarrativeAdminCostReadV1(adapt(owner))});
  const url='https://fixture.invalid/api/admin/readings/'+f.readingId+'/generation-cost';
  expect((await handler(new Request(url))).status).toBe(403);
  const res=await handler(new Request(url,{headers:{authorization:'Bearer fixture-owner'}}));expect(res.status).toBe(200);
  const data=await res.json();expect(data.narrativeCosts.rows[0]).toMatchObject({estimatedMicroUsd:842,cacheMissTokens:800,synthetic:true,reservationState:'settled'});
  await expect(readPostgresNarrativeBudgetSummaryV1(adapt(member))).rejects.toThrow('DEDICATED_ADMIN_READER_REQUIRED');
 });
 it('enforces current subject, missing grant, no public SQL access, and real Reader HTTP',async()=>{
  const f=fixtures[0]!;
  expect((await read(f,'synthetic_fixture',otherAuthId)).state).toBe('not_found');
  const denied=await admin.query("select has_function_privilege('authenticated','public.qry_saju_narrative_current_chapter_grant_v1(uuid,text,text)','execute') as fn,has_table_privilege('myeongha_api_executor','narrative_cost_private.attempts_v1','select') as ledger");expect(denied.rows[0]).toEqual({fn:false,ledger:false});
  const missing={...f,target:{kind:'chapter',chapterId:'wealth.manage'} as const};
  expect((await make(missing).run()).state).toBe('held');
  const handler=(req:Request)=>handleSajuNarrativeServiceHttpV1(req,{identityVerifier:{async verifyRequestIdentity(r){return r.headers.get('authorization')==='Bearer fixture'?{kind:'member',verifiedAuthUserId:authId}:null;}},reader:{async read(i){return read(f);}}});
  const url='https://fixture.invalid/api/records/narrative?readingId='+f.readingId+'&specialtyId='+f.specialty+'&target=base';
  expect((await handler(new Request(url))).status).toBe(401);expect((await handler(new Request(url,{headers:{authorization:'Bearer fixture'}}))).status).toBe(200);
 });
 it('authenticates ciphertext and key reference; a tampered tag returns safe error',async()=>{
  const f=fixtures[0]!;
  const wrong={async getKey(){return {keyRef:'fixture-key-1',keyBytes:randomBytes(32)};}};
  expect((await read(f,'synthetic_fixture',authId,wrong)).state).toBe('corrupt');
  expect((await read(f,'synthetic_fixture',authId,newKeys)).state).toBe('ready');
  const rotated={...f,readingId:randomUUID(),legacy:false};rotated.grantId=await issueFixtureGrant(rotated.readingId,rotated.specialty,base);
  const rotatedWork=make(rotated);rotatedWork.input.keyProvider=newKeys;
  const rotatedResult=await rotatedWork.run();expect(rotatedResult.state).toBe('ready');
  const rotatedKey=await admin.query("select key_ref from public.saju_narrative_artifacts_v1 where source_reading_id=$1 and target_kind='base'",[rotated.readingId]);
  expect(rotatedKey.rows[0].key_ref).toBe('fixture-key-2');
  const backup=new Map([...fixtureKeyStore].map(([ref,material])=>[ref,Buffer.from(material)]));
  const restoredProvider=createSajuNarrativeSecretStoreKeyProviderV1({activeKeyRef:'fixture-key-2',store:{async getKeyMaterial({keyRef}){const material=backup.get(keyRef);return material===undefined?null:Buffer.from(material);}}});
  expect((await read(f,'synthetic_fixture',authId,restoredProvider)).state).toBe('ready');
  expect((await read(rotated,'synthetic_fixture',authId,restoredProvider)).state).toBe('ready');
  const missingOldKey=createSajuNarrativeEnvironmentKeyProviderV1({MYEONGHA_SAJU_NARRATIVE_ARTIFACT_ACTIVE_KEY_REF:'fixture-key-2',MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEYRING_JSON:JSON.stringify({'fixture-key-2':newKeyBytes.toString('base64')})});
  expect((await read(f,'synthetic_fixture',authId,missingOldKey)).state).toBe('corrupt');
  const pointer=process.env.MYEONGHA_NARRATIVE_FIXTURE_FILE!;
  const marker=join(dirname(pointer),'crash-'+randomUUID()+'.json');
  execFileSync(process.execPath,['node_modules/vitest/vitest.mjs','run','apps/api/src/saju-narrative-postgres-integration-v1.test.ts','--pool=threads','--maxWorkers=1','-t','isolated generation crash child checkpoint'],{cwd:process.cwd(),env:{...process.env,MYEONGHA_NARRATIVE_CRASH_CHILD:JSON.stringify({phase:'read_rotated',marker,port,db:dbname,memberPassword,workerPassword,fixture:f,rotated,keyring:rotatedKeyring})},stdio:'pipe',timeout:30000,windowsHide:true});
  const row=await admin.query("select artifact_id,body_auth_tag,body_ciphertext from public.saju_narrative_artifacts_v1 where source_reading_id=$1 and target_kind='base'",[f.readingId]);
  await admin.query("update public.saju_narrative_artifacts_v1 set body_auth_tag=decode(repeat('ff',16),'hex') where artifact_id=$1",[row.rows[0].artifact_id]);
  expect((await read(f)).state).toBe('corrupt');
  await admin.query("update public.saju_narrative_artifacts_v1 set body_auth_tag=$2,body_ciphertext=set_byte(body_ciphertext,0,(get_byte(body_ciphertext,0)+1)%256) where artifact_id=$1",[row.rows[0].artifact_id,row.rows[0].body_auth_tag]);
  expect((await read(f)).state).toBe('corrupt');
  await admin.query("update public.saju_narrative_artifacts_v1 set body_ciphertext=$2 where artifact_id=$1",[row.rows[0].artifact_id,row.rows[0].body_ciphertext]);
  expect((await read(f)).state).toBe('ready');
 });
 it('expires a pre-dispatch attempt, releases budget and permits the same request to retry',async()=>{
  const old=fixtures.find(f=>f.specialty==='health')!,f={...old,readingId:randomUUID(),legacy:false};f.grantId=await issueFixtureGrant(f.readingId,f.specialty,base);
  const h=make(f),req=h.request;
  const job=await h.repo.createOrGetJob({jobId:randomUUID(),subjectId,reportId:f.readingId,sourceReadingId:f.readingId,originatingGrantId:f.grantId,target:base,sourcePayloadHash:sha,editionRef:req.editionRef,narratorPolicyRef:req.narratorPolicyRef,promptVersion:req.promptVersion,validatorVersion:req.validatorVersion,idempotencyKey:req.idempotencyKey,budgetReservationRef:req.costReservationRef});
  const claim=await h.repo.claimJob({subjectId,jobId:job.jobId,leaseUntil:new Date(Date.now()+60000).toISOString()});expect(claim?.attempt).toBe(1);
  await h.cost.reserve({subjectId,reservationRef:req.costReservationRef,jobId:job.jobId,attempt:1,provider:'synthetic-fake',model:'deepseek-flash'});
  await admin.query("update public.saju_narrative_generation_jobs_v1 set lease_until=clock_timestamp()-interval '1 second' where job_id=$1",[job.jobId]);
  expect(await h.run()).toMatchObject({state:'held',code:'EXPIRED_BEFORE_DISPATCH'});
  expect((await h.run()).state).toBe('ready');
  const ledger=await admin.query("select attempt,state from narrative_cost_private.attempts_v1 where job_id=$1 order by attempt",[job.jobId]);expect(ledger.rows).toEqual([{attempt:1,state:'released'},{attempt:2,state:'settled'}]);
 });
 it('recovers after a separate worker process is forcibly terminated after reservation but before provider dispatch',async()=>{
  const old=fixtures.find(f=>f.specialty==='health')!,f={...old,readingId:randomUUID(),legacy:false};f.grantId=await issueFixtureGrant(f.readingId,f.specialty,base);
  const h=make(f),req=h.request,jobId=randomUUID();
  await h.repo.createOrGetJob({jobId,subjectId,reportId:f.readingId,sourceReadingId:f.readingId,originatingGrantId:f.grantId,target:base,sourcePayloadHash:sha,editionRef:req.editionRef,narratorPolicyRef:req.narratorPolicyRef,promptVersion:req.promptVersion,validatorVersion:req.validatorVersion,idempotencyKey:req.idempotencyKey,budgetReservationRef:req.costReservationRef});
  const childScript=`
const {Client}=require('pg');
const x=JSON.parse(process.argv[1]);
(async()=>{
 const member=new Client({host:'127.0.0.1',port:x.port,database:x.db,user:'narrative_fixture_member',password:x.memberPassword});
 await member.connect();
 try{
  await member.query('BEGIN');
  await member.query('SET LOCAL ROLE myeongha_api_executor');
  await member.query('select * from public.begin_member_subject_context_v1($1::uuid)',[x.authId]);
  await member.query('select public.assert_myeongha_subject_context_v1($1::uuid)',[x.subjectId]);
  const claimed=await member.query("update public.saju_narrative_generation_jobs_v1 set status='leased',attempt=attempt+1,lease_until=$3::timestamptz,updated_at=clock_timestamp() where subject_id=$1::uuid and job_id=$2::uuid and status in ('queued','retryable_failed') and $3::timestamptz>clock_timestamp() and (lease_until is null or lease_until<clock_timestamp()) returning attempt",[x.subjectId,x.jobId,x.leaseUntil]);
  if(claimed.rows.length!==1||claimed.rows[0].attempt!==1)throw Error('CHILD_JOB_CLAIM_FAILED');
  await member.query('COMMIT');
 }catch(e){await member.query('ROLLBACK');throw e;}finally{await member.end();}
 const worker=new Client({host:'127.0.0.1',port:x.port,database:x.db,user:'narrative_fixture_worker',password:x.workerPassword});
 await worker.connect();
 try{
  await worker.query('BEGIN');
  await worker.query('SET ROLE myeongha_narrative_cost_executor');
  const role=await worker.query('select current_user::text as role');
  if(role.rows[0].role!=='myeongha_narrative_cost_executor')throw Error('CHILD_COST_ROLE_FAILED');
  const lock=await worker.query('select id from narrative_cost_private.budget_v1 where id=true for update');
  if(lock.rows.length!==1)throw Error('CHILD_BUDGET_LOCK_FAILED');
  const existing=await worker.query('select 1 from narrative_cost_private.attempts_v1 where job_id=$1::uuid and attempt=1',[x.jobId]);
  if(existing.rows.length)throw Error('CHILD_ATTEMPT_ALREADY_EXISTS');
  const reserved=await worker.query('update narrative_cost_private.budget_v1 set reserved_micro_usd=reserved_micro_usd+$1 where id=true and spent_micro_usd+reserved_micro_usd+$1<=cap_micro_usd returning id',[x.reservedMicroUsd]);
  if(reserved.rows.length!==1)throw Error('CHILD_BUDGET_RESERVATION_FAILED');
  const attempt=await worker.query("insert into narrative_cost_private.attempts_v1(job_id,attempt,edition_ref,target_kind,chapter_id,provider,model,prompt_version,price_version,reserved_micro_usd,synthetic) select job_id,attempt,edition_ref,target_kind,chapter_id,$5,$6,prompt_version,$7,$8,$9 from public.saju_narrative_generation_jobs_v1 where job_id=$1::uuid and subject_id=$2::uuid and attempt=$3 and budget_reservation_ref=$4 and status='leased' and lease_until>clock_timestamp() returning id",[x.jobId,x.subjectId,1,x.reservationRef,x.provider,x.model,x.priceVersion,x.reservedMicroUsd,true]);
  if(attempt.rows.length!==1)throw Error('CHILD_COST_RESERVATION_BINDING_FAILED');
  await worker.query('COMMIT');
 }catch(e){await worker.query('ROLLBACK');throw e;}finally{await worker.end();}
 process.stdout.write('WORKER_RESERVED_BEFORE_DISPATCH\\n');
 setInterval(()=>{},1000);
})().catch(e=>{process.stderr.write(String(e&&e.stack||e));process.exit(1);});
`;
  const child=spawn(process.execPath,['-e',childScript,JSON.stringify({
   port,db:dbname,memberPassword,workerPassword,authId,subjectId,jobId,
   leaseUntil:new Date(Date.now()+60000).toISOString(),reservationRef:req.costReservationRef,
   provider:'synthetic-fake',model:'deepseek-flash',priceVersion:deepseekNarrativePriceV1('deepseek-flash').priceVersion,
   reservedMicroUsd:50000,
  })],{cwd:process.cwd(),stdio:['ignore','pipe','pipe']});
  let stdout='',stderr='';
  const marker='WORKER_RESERVED_BEFORE_DISPATCH';
  await new Promise<void>((resolve,reject)=>{
   const timer=setTimeout(()=>{child.kill();reject(new Error('CHILD_WORKER_RESERVATION_TIMEOUT '+stderr));},20000);
   child.stdout.on('data',(chunk:Buffer|string)=>{
    stdout+=chunk.toString();
    if(stdout.includes(marker)){clearTimeout(timer);resolve();}
   });
   child.stderr.on('data',(chunk:Buffer|string)=>{stderr+=chunk.toString();});
   child.once('error',error=>{clearTimeout(timer);reject(error);});
   child.once('exit',(code,signal)=>{
    if(!stdout.includes(marker)){clearTimeout(timer);reject(new Error('CHILD_WORKER_EXITED_BEFORE_RESERVATION '+code+' '+signal+' '+stderr));}
   });
  });
  const exitPromise=once(child,'exit') as Promise<[number|null,NodeJS.Signals|null]>;
  expect(child.kill('SIGKILL')).toBe(true);
  const [exitCode,exitSignal]=await exitPromise;
  expect(exitCode===null||exitSignal!==null).toBe(true);
  const before=dispatches;
  await admin.query("update public.saju_narrative_generation_jobs_v1 set lease_until=clock_timestamp()-interval '1 second' where job_id=$1",[jobId]);
  expect(await h.run()).toMatchObject({state:'held',code:'EXPIRED_BEFORE_DISPATCH'});
  expect((await h.run()).state).toBe('ready');
  expect(dispatches-before).toBe(1);
  const ledger=await admin.query("select attempt,state,dispatch from narrative_cost_private.attempts_v1 where job_id=$1 order by attempt",[jobId]);
  expect(ledger.rows).toEqual([{attempt:1,state:'released',dispatch:'not_dispatched'},{attempt:2,state:'settled',dispatch:'observed'}]);
 },30000);
 const crashCases = [
  ['job_registered','queued','none','retry'],
  ['execution_claimed','leased','none','retry'],
  ['before_provider_dispatch','generating','not_dispatched','retry'],
  ['provider_in_flight','generating','unknown','hold'],
  ['provider_response_received','generating','observed','failed'],
  ['validation_completed','validating','observed','failed'],
  ['artifact_insert_uncommitted','validating','observed','failed'],
  ['artifact_saved','validating','observed','ready'],
  ['cost_settled','generating','observed','failed'],
  ['job_ready','ready','observed','ready'],
 ] as const;
 it.each(crashCases)('kills the actual generation process at %s and reconciles persisted state',async(phase,status,dispatch,outcome)=>{
  const original=fixtures.find(f=>f.specialty==='health')!;
  const f={...original,readingId:randomUUID(),legacy:false};f.grantId=await issueFixtureGrant(f.readingId,f.specialty,base);
  const h=make(f),pointer=process.env.MYEONGHA_NARRATIVE_FIXTURE_FILE!;
  const marker=join(dirname(pointer),'crash-'+randomUUID()+'.json');
  const child=spawn(process.execPath,['node_modules/vitest/vitest.mjs','run','apps/api/src/saju-narrative-postgres-integration-v1.test.ts','--pool=threads','--maxWorkers=1','-t','isolated generation crash child checkpoint'],{
   cwd:process.cwd(),env:{...process.env,MYEONGHA_NARRATIVE_CRASH_CHILD:JSON.stringify({phase,marker,port,db:dbname,memberPassword,workerPassword,fixture:f,keyring:initialKeyring})},stdio:['ignore','ignore','pipe'],
  });
  const exited=once(child,'exit') as Promise<[number|null,NodeJS.Signals|null]>;
  let diagnostics='';
  child.stderr.on('data',c=>{diagnostics+=String(c);});
  try {
   for(let i=0;i<300&&!existsSync(marker)&&child.exitCode===null&&child.signalCode===null;i++)await new Promise(r=>setTimeout(r,50));
   if(!existsSync(marker))throw Error('CRASH_CHECKPOINT_NOT_REACHED '+phase+' '+diagnostics.slice(-1500));
   const reached=JSON.parse(readFileSync(marker,'utf8'));
   expect(reached).toMatchObject({phase,pid:child.pid});
   expect(child.kill('SIGKILL')).toBe(true);
   const [code,signal]=await exited;expect(code===null||signal!==null).toBe(true);
   const j=await admin.query("select job_id::text,status,attempt from public.saju_narrative_generation_jobs_v1 where source_reading_id=$1",[f.readingId]);
   expect(j.rows).toHaveLength(1);expect(j.rows[0].status).toBe(status);
   const jobId=j.rows[0].job_id;
   const ledger=()=>admin.query("select attempt,state,dispatch,estimated_micro_usd::text as amount from narrative_cost_private.attempts_v1 where job_id=$1 order by attempt",[jobId]);
   const beforeLedger=(await ledger()).rows;
   if(dispatch==='none')expect(beforeLedger).toHaveLength(0);
   else {expect(beforeLedger).toHaveLength(1);expect(beforeLedger[0].dispatch).toBe(dispatch);}
   const artifacts=()=>admin.query("select count(*)::int n from public.saju_narrative_artifacts_v1 where job_id=$1",[jobId]);
   expect((await artifacts()).rows[0].n).toBe(phase==='artifact_saved'||phase==='job_ready'?1:0);
   if(status!=='ready')await admin.query("update public.saju_narrative_generation_jobs_v1 set lease_until=clock_timestamp()-interval '1 second' where job_id=$1 and lease_until is not null",[jobId]);
   const before=dispatches;
   const recovery=await h.run();
   if(outcome==='retry'){
    if(status==='queued')expect(recovery.state).toBe('ready');
    else {expect(recovery).toMatchObject({state:'held',code:'EXPIRED_BEFORE_DISPATCH'});expect((await h.run()).state).toBe('ready');}
    expect(dispatches-before).toBe(1);
    expect((await read(f)).state).toBe('ready');
    expect((await artifacts()).rows[0].n).toBe(1);
    expect((await ledger()).rows.filter(x=>x.state==='settled')).toHaveLength(1);
   }else{
    expect(dispatches).toBe(before);
    if(outcome==='ready'){expect(recovery.state).toBe('already_ready');expect((await read(f)).state).toBe('ready');}
    else {expect(recovery.state).toBe('held');expect((await read(f)).state).toBe('not_found');expect((await h.run()).state).toBe('held');}
    expect(dispatches).toBe(before);
    expect((await ledger()).rows).toEqual([{attempt:1,state:outcome==='hold'?'reserved':'settled',dispatch,amount:outcome==='hold'?null:'842'}]);
   }
  }finally{
   if(child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await exited.catch(()=>{});}
   if(existsSync(marker))unlinkSync(marker);
  }
 },30000);
 it('keeps unknown-cost timeout reserved and never calls again, costs a malformed observed response',async()=>{
  const old=fixtures.find(f=>f.specialty==='health')!;
  for(const behavior of ['timeout','bad'] as const){
   const f={...old,readingId:randomUUID(),legacy:false};f.grantId=await issueFixtureGrant(f.readingId,f.specialty,base);
   const h=make(f,SAJU_NARRATIVE_PROMPT_VERSION_V1,{behavior});const before=dispatches;
   expect((await h.run()).state).toBe('held');expect((await h.run()).state).toBe('held');expect(dispatches-before).toBe(1);
   expect((await read(f)).state).toBe('not_found');
   const r=await admin.query("select a.state,a.dispatch,a.estimated_micro_usd::text cost from narrative_cost_private.attempts_v1 a join public.saju_narrative_generation_jobs_v1 j on j.job_id=a.job_id where j.source_reading_id=$1",[f.readingId]);
   expect(r.rows[0]).toEqual(behavior==='timeout'?{state:'reserved',dispatch:'unknown',cost:null}:{state:'settled',dispatch:'observed',cost:'842'});
  }
 });
 it('recovers a committed artifact with missing completion acknowledgement; duplicate requests dispatch once',async()=>{
  const old=fixtures.find(f=>f.specialty==='health')!,f={...old,readingId:randomUUID(),legacy:false};f.grantId=await issueFixtureGrant(f.readingId,f.specialty,base);
  const h=make(f,SAJU_NARRATIVE_PROMPT_VERSION_V1,{lostReady:true});const before=dispatches;
  const pair=await Promise.all([h.run(),h.run()]);
  expect(pair.some(r=>r.state==='held')).toBe(true);expect(dispatches-before).toBe(1);
  expect((await read(f)).state).toBe('not_found');
  await admin.query("update public.saju_narrative_generation_jobs_v1 set lease_until=clock_timestamp()-interval '1 second' where source_reading_id=$1",[f.readingId]);
  expect((await make(f).run()).state).toBe('already_ready');expect((await read(f)).state).toBe('ready');expect(dispatches-before).toBe(1);
 });
 it('blocks concurrent budget reservations at the actual database limit',async()=>{
  const old=fixtures.find(f=>f.specialty==='health')!;
  const a={...old,readingId:randomUUID(),legacy:false},b={...old,readingId:randomUUID(),legacy:false};
  a.grantId=await issueFixtureGrant(a.readingId,a.specialty,base);b.grantId=await issueFixtureGrant(b.readingId,b.specialty,base);
  await admin.query("update narrative_cost_private.budget_v1 set cap_micro_usd=spent_micro_usd+reserved_micro_usd+50000 where id");
  const before=dispatches;const r=await Promise.all([make(a).run(),make(b).run()]);
  expect(r.filter(x=>x.state==='ready')).toHaveLength(1);expect(dispatches-before).toBe(1);
  await admin.query("update narrative_cost_private.budget_v1 set cap_micro_usd=5000000 where id");
 });
 it('revokes the chapter grant and deletes encrypted body while retaining cost ledger',async()=>{
  const f=fixtures.find(x=>x.target.kind==='chapter')!;
  const r=await read(f);expect(r.state).toBe('ready');if(r.state!=='ready')throw Error('no artifact');
  await admin.query("update public.entitlement_grants set status='revoked',revision=revision+1 where id=$1",[f.grantId]);
  expect((await read(f)).state).toBe('not_found');
  await repository().actual.deleteArtifact({subjectId,artifactId:r.artifactId});
  const q=await admin.query("select status,body_ciphertext is null as removed,key_ref is null as no_key,metadata_jsonb from public.saju_narrative_artifacts_v1 where artifact_id=$1",[r.artifactId]);
  expect(q.rows[0]).toEqual({status:'deleted',removed:true,no_key:true,metadata_jsonb:{}});
  const c=await admin.query("select count(*)::int n from narrative_cost_private.attempts_v1 where job_id in(select job_id from public.saju_narrative_artifacts_v1 where artifact_id=$1) and state='settled'",[r.artifactId]);expect(c.rows[0].n).toBe(1);
 });

 async function verifiedCommerceFixture(ui=false,v11=false,foundation=false,retentionPolicy=false){
  const password=randomBytes(24).toString('hex');
  await admin.query("create role narrative_fixture_commerce login noinherit password '"+password+"'; grant myeongha_commerce_internal_executor to narrative_fixture_commerce with inherit false,set true,admin false");
  const commerce=pool('narrative_fixture_commerce',password);
  try{
   const record=await admin.query('select id::text from public.commerce_saju_records_v1 where subject_id=$1 order by id limit 1',[subjectId]);
   let recordId=record.rows[0].id as string;
   const identity={kind:'member' as const,verifiedAuthUserId:authId};
   const mode='isolated_rehearsal' as const;
   const seed=async(specialty:SajuNarrativeSpecialtyIdV1|IndependentEditorialProductId,target:SajuNarrativeTargetDraft,released=true)=>{
    const product=randomUUID(),cap=randomUUID(),offer=randomUUID(),edition=isIndependentEditorialProductId(specialty)?independentEditorialEditionRef(specialty):getSajuNarrativeEditionRefV1(specialty,target),external='narrative-test-'+offer;
    await admin.query("insert into public.products(id,product_key,product_type,enabled,created_at) values($1,$2,'reading',true,now())",[product,edition]);
    await admin.query("insert into public.product_capability_sets(id,product_id,definition_version,definition_hash,created_at) values($1,$2,'fixture-v1','fixture-hash',now())",[cap,product]);
    await admin.query("insert into public.product_capability_items(capability_set_id,item_key,entitlement_key,scope_mode,validity_mode) values($1,'narrative',$2,'saju_narrative','unbounded')",[cap,target.kind==='base'?'saju_narrative.base':'saju_narrative.chapter']);
    await admin.query("insert into public.product_offers(id,product_id,platform,provider,external_product_id,currency,display_price_minor,enabled,capability_set_id,created_at) values($1,$2,'web','portone_v2',$3,'KRW',1,true,$4,now())",[offer,product,external,cap]);
    await admin.query("insert into public.product_offer_charge_terms(id,product_offer_id,terms_version,amount_minor,currency) values($1,$2,'fixture-v1',1,'KRW')",[randomUUID(),offer]);
    if(released)await admin.query("insert into commerce_saju_private.narrative_offer_release_v1(offer_id,capability_set_id,specialty,chapter_id) values($1,$2,$3,$4)",[offer,cap,specialty,target.kind==='chapter'?target.chapterId:null]);
    return offer;
   };
   const buy=async(specialty:SajuNarrativeSpecialtyIdV1,target:SajuNarrativeTargetDraft,baseReadingId?:string,defer=false,buyer={subjectId,authId,recordId,otherAuthId,otherSubjectId,otherLibraryEmpty:true},independent?:{productId:IndependentEditorialProductId;consentId?:string},offerOverride?:string)=>{
    const {subjectId,authId,recordId,otherAuthId,otherSubjectId,otherLibraryEmpty}=buyer;
    const identity={kind:'member' as const,verifiedAuthUserId:authId};
    const offerId=offerOverride??await seed(independent?.productId??specialty,target);
    const args={pool:adapt(member),verifiedEvidence:identity,mode,offerId,recordId,idempotencyKey:randomUUID(),...(baseReadingId?{baseReadingId}:{})};
    await expect(admitSajuNarrativePurchaseV1({...args,mode:'approved_release'})).rejects.toThrow('NARRATIVE_SALE_HELD');
    await expect(admitSajuNarrativePurchaseV1({...args,verifiedEvidence:{kind:'member',verifiedAuthUserId:otherAuthId}})).rejects.toThrow('NARRATIVE_RECORD_UNAVAILABLE');
    const admit=(key:string)=>independent?admitIndependentEditorialPurchaseV1({pool:args.pool,verifiedEvidence:identity,productId:independent.productId,offerId,recordId,idempotencyKey:key,...(independent.consentId?{consentId:independent.consentId}:{})}):admitSajuNarrativePurchaseV1({...args,idempotencyKey:key});
    if(independent)await expect(admitSajuNarrativePurchaseV1(args)).rejects.toThrow('INDEPENDENT_PURCHASE_SCOPE_REQUIRED');
    const admitted=await admit(args.idempotencyKey);
    expect(await admit(args.idempotencyKey)).toEqual({...admitted,replayed:true});
    await expect(admit(randomUUID())).rejects.toThrow('NARRATIVE_PURCHASE_ALREADY_EXISTS');
    if(independent||process.env.MYEONGHA_V3_CHECKOUT_FINAL==='1'&&specialty==='wealth'){
     const {createIsolatedV11CheckoutConsent}=await import('./saju-v11-checkout-consent.js');
     const consent=createIsolatedV11CheckoutConsent(admin,async req=>req.headers.get('authorization')==='Bearer owner'?{userId:authId,subjectId}:req.headers.get('authorization')==='Bearer other'?{userId:otherAuthId,subjectId:otherSubjectId}:null);
     const call=(step:string,b:unknown,who='owner')=>consent(new Request('http://127.0.0.1/isolated/v11/notice/'+step,{method:'POST',headers:{authorization:'Bearer '+who},body:JSON.stringify(b)}));
     const p=await call('present',{purchaseIntentId:admitted.intentId});expect(p.status).toBe(200);
     const offer=await p.json();expect(offer.notice).toContain('1년');expect(offer.notice).toContain('PDF');
     const accepted={purchaseIntentId:admitted.intentId,revision:offer.revision,challenge:offer.challenge,accepted:true};
     expect((await call('confirm',accepted,'other')).status).toBe(409);
     expect((await call('confirm',{...accepted,accepted:false})).status).toBe(400);
     expect((await call('confirm',{...accepted,challenge:randomBytes(32).toString('hex')})).status).toBe(409);
     await expect(scoped(authId).query("select * from public.cmd_create_payment_attempt_v1($1::uuid,$2::uuid,$3::uuid,'production',$4,$5)",[subjectId,randomUUID(),admitted.intentId,randomUUID(),'fixture-denied-'+randomUUID()])).rejects.toThrow();
     expect((await call('confirm',accepted)).status).toBe(200);
     expect((await call('confirm',accepted)).status).toBe(200);
     console.log('V11_EXPERT_CUSTOMER_CONSENT_PASS',target.kind);
    }else if((retentionPolicy&&specialty==='wealth'&&target.kind==='base')||process.env.MYEONGHA_V3_RETENTION_UI==='1'||process.env.MYEONGHA_V3_CAPACITY_TRIAL==='explicit-local-only'){
     await expect(admin.query('select expert_v11_foundation_private.record_v3_checkout_retention($1,$2,$3)',[admitted.intentId,otherSubjectId,'saju-v11-retention-20261206'])).rejects.toThrow('V3_CHECKOUT_RETENTION_DENIED');
     for(let i=0;i<2;i++)await admin.query('select expert_v11_foundation_private.record_v3_checkout_retention($1,$2,$3)',[admitted.intentId,subjectId,'saju-v11-retention-20261206']);
    }
    const attempt=randomUUID(),paymentId='fixture-pay-'+attempt,tx='fixture-tx-'+attempt,verifiedAt=(await admin.query<{now:Date}>('select clock_timestamp() as now')).rows[0]!.now.toISOString();
    await scoped(authId).query("select * from public.cmd_create_payment_attempt_v1($1::uuid,$2::uuid,$3::uuid,'production',$4,$5)",[subjectId,attempt,admitted.intentId,randomUUID(),paymentId]);
    await scoped(authId).query("select * from public.cmd_transition_payment_attempt_v1($1::uuid,$2::uuid,'handed_off',null,null)",[subjectId,attempt]);
    const fingerprint='hmac-sha256:k1:'+randomBytes(32).toString('hex');
    const adapter=(bad=false):CommercePaymentVerificationAdapterV1=>({async verify(ctx){return {providerRequestId:ctx.providerRequestId,evidence:{schemaVersion:'commerce-evidence-v2',provider:ctx.provider,platform:ctx.platform,environment:ctx.environment,externalTransactionId:tx,externalEventId:'fixture-event-'+attempt,externalProductId:ctx.expectedExternalProductId,currentState:'active',ownerBinding:{kind:'purchase_intent',purchaseIntentId:ctx.purchaseIntentId},evidenceFingerprint:fingerprint,verifierRevision:'synthetic-narrative-v1',verifiedAmountMinor:ctx.expectedAmountMinor+(bad?1:0),verifiedCurrency:ctx.expectedCurrency,verifiedAt}};}});
    const input={pool:adapt(member),commercePool:adapt(commerce),verifiedEvidence:identity,paymentAttemptId:attempt,privateNarrativeCommerceMode:mode,verificationAdapter:adapter()};
    await expect(executeSubjectOwnedCommercePaymentCompletionV1({...input,verificationAdapter:adapter(true)})).rejects.toThrow();
    const providerCompletion=(initial=false)=> executeAuthenticatedCommerceProviderPaymentCompletionV1({pool:adapt(commerce),ingress:{},authenticator:{async authenticate(){return {provider:'portone_v2',environment:'production',providerRequestId:paymentId,...(initial?{}:{providerTransactionId:tx})};}},verificationAdapter:adapter(),privateNarrativeCommerceMode:mode});
    if(target.kind==='chapter')await expect(providerCompletion()).rejects.toThrow('Provider payment verification context is unavailable.');
    const paid=target.kind==='chapter'?await providerCompletion(true):await executeSubjectOwnedCommercePaymentCompletionV1(input);
    expect(paid.narrativeFulfillment).toBe('granted');
    const replay=await executeSubjectOwnedCommercePaymentCompletionV1(input);
    expect(replay).toMatchObject({receiptId:paid.receiptId,narrativeFulfillment:'replayed',replayed:true});
    const callback=await providerCompletion();
    expect(callback).toMatchObject({receiptId:paid.receiptId,narrativeFulfillment:'replayed',replayed:true});
    const rows=await admin.query("select id::text,entitlement_key,scope_key from public.entitlement_grants where source_receipt_id=$1",[paid.receiptId]);
    expect(rows.rows).toHaveLength(1);
    const grant=rows.rows[0];
    expect(grant.scope_key).toBe('narrative:'+admitted.readingId+(target.kind==='base'?':base:'+(independent?.productId??specialty):':chapter:'+target.chapterId));
    expect(grant.entitlement_key).toBe(target.kind==='base'?'saju_narrative.base':'saju_narrative.chapter');
    const f:Fixture={subjectId,authId,readingId:admitted.readingId,grantId:grant.id,specialty,legacy:false,target};
    const library=()=>scoped(authId).query('select * from public.qry_saju_narrative_owned_library_v1($1::uuid)',[subjectId]);
    const same=(r:Record<string,unknown>)=>r.reading_id===f.readingId&&r.chapter_id===(target.kind==='chapter'?target.chapterId:null);
    expect((await library()).rows.find(same)).toMatchObject({specialty:independent?.productId??specialty,job_status:'purchased',job_id:null});
    const otherRows=(await scoped(otherAuthId).query('select * from public.qry_saju_narrative_owned_library_v1($1::uuid)',[otherSubjectId])).rows;
    if(otherLibraryEmpty)expect(otherRows).toEqual([]);else expect(otherRows.find(same)).toBeUndefined();
    await expect(scoped(otherAuthId).query('select * from public.qry_saju_narrative_owned_library_v1($1::uuid)',[subjectId])).rejects.toThrow();
    if(!defer){
    const before=dispatches;
    expect((await make(f).run()).state).toBe('ready');
    expect((await library()).rows.find(same)).toMatchObject({specialty,job_status:'held'});
    expect((await make(f).run()).state).toBe('already_ready');
    expect(dispatches-before).toBe(1);
    expect((await read(f)).state).toBe('ready');
    expect((await read(f,'synthetic_fixture',otherAuthId)).state).toBe('not_found');
    expect(await grants(f).resolve({subjectId,readingId:randomUUID(),specialtyId:specialty,target,originatingGrantId:f.grantId})).toBeNull();
    }
    const cancel=async()=>{
     const evidence={paymentId,transactionId:tx,cancellationId:'fixture-cancel-'+attempt,environment:'production' as const,cancelledAt:(await admin.query<{now:Date}>('select clock_timestamp() as now')).rows[0]!.now.toISOString(),verifiedAmountMinor:1,verifiedCurrency:'KRW',evidenceFingerprint:'hmac-sha256:k1:'+randomBytes(32).toString('hex'),verifierRevision:'synthetic-narrative-v1'};
     const args={pool:adapt(commerce),evidence,privateNarrativeCommerceMode:mode};
     const cancelled=await applyVerifiedPortOneV2ReaderFullCancellationV1(args);
     expect(cancelled).toMatchObject({kind:'revoked',receiptId:paid.receiptId,grantCount:1});
     expect(await applyVerifiedPortOneV2ReaderFullCancellationV1(args)).toEqual(cancelled);
     if(!independent)expect((await read(f)).state).toBe('not_found');
     expect((await library()).rows.find(same)).toBeUndefined();
     expect((await admin.query('select status from public.entitlement_grants where id=$1',[f.grantId])).rows[0].status).toBe('revoked');
    };
    console.log('NARRATIVE_VERIFIED_PURCHASE '+specialty+' '+target.kind);
    return {f,cancel,intentId:admitted.intentId};
   };
   if(v11){
    const {loadPinnedExpertV11,pinnedExpertV11Root,expertV11Digest}=await import('./saju-expert-v11-service-adapter.js');
    const {IsolatedExpertV11ArchiveRepository}=await import('./saju-expert-v11-isolated-archive.js');
    const {projectExpertV11ChapterForIsolatedNarrative}=await import('./saju-expert-v11-isolated-narrative-bridge.js');
    const {handleCurrentSubjectBirthProfileRequestV1}=await import('./current-subject-birth-profile-http.js');
    const {SAJU_EXPERT_V11_COMMIT}=await import('../../../packages/domain/src/saju-expert-v11-product-registry.generated.js');
    // Append a complete synthetic revision; never alter the original V1 fixture or its Record.
    const self=(await admin.query("select id::text,current_revision_id::text from public.birth_profiles where subject_id=$1 and profile_kind='self'",[subjectId])).rows[0];
    const nextRevision=randomUUID();
    await admin.query("insert into public.birth_profile_revisions(id,birth_profile_id,subject_id,revision_no,calendar_type,birth_date,birth_time,time_known,is_leap_month,sex,input_hash,created_at) select $1,id,subject_id,(select max(revision_no)+1 from public.birth_profile_revisions where birth_profile_id=$2),'solar','1974-02-06','04:30',true,false,'male',$3,now() from public.birth_profiles where id=$2",[nextRevision,self.id,'v11-synthetic-'+nextRevision]);
    await admin.query("update public.birth_profiles set current_revision_id=$1 where id=$2",[nextRevision,self.id]);
    recordId=randomUUID();
    await admin.query("insert into public.commerce_saju_records_v1(id,subject_id,birth_revision_id) values($1,$2,$3)",[recordId,subjectId,nextRevision]);
    const response=await handleCurrentSubjectBirthProfileRequestV1({request:new Request('http://localhost/api/me/birth-profile'),requestId:randomUUID(),serverTime:new Date().toISOString(),identityEvidenceVerifier:{verifyRequestIdentity:async()=>identity},pool:adapt(member)});
    expect(response.status).toBe(200);
    const body=await response.json();const profile=body.data.birthProfile;
    expect(profile?.currentRevision?.revisionId).toBeTruthy();
    if(process.env.MYEONGHA_V3_CAPACITY_TRIAL==='explicit-local-only'){
     // Real isolated paid scopes for distinct synthetic users. No external AI or real payment.
     const {ExpertV11V3Postgres}=await import('./saju-expert-v11-v3-postgres.js');
     const {ExpertV11V3Worker,ExpertV11V3Reader}=await import('./saju-expert-v11-v3-worker.js');
     const {EXPERT_V11_V3_VERSION,loadPinnedExpertV11V3,v3Trust}=await import('./saju-expert-v11-v3-adapter.js');
     const {SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1:k}=await import('./saju-narrative-keyring-v1.js');
     const offer=await seed('wealth',base);
     const purchases=[];
     for(let n=0;n<20;n++){
      const authId=randomUUID(),subjectId=randomUUID(),recordId=randomUUID(),profileId=randomUUID(),birthRevisionId=randomUUID();
      await admin.query("insert into auth.users(id) values($1)",[authId]);
      await admin.query("insert into public.subjects(id,kind,auth_user_id,status,created_at,updated_at) values($1,'member',$2,'active',now(),now())",[subjectId,authId]);
      await admin.query("insert into public.birth_profiles(id,subject_id,profile_kind,created_at,updated_at) values($1,$2,'self',now(),now())",[profileId,subjectId]);
      await admin.query("insert into public.birth_profile_revisions(id,birth_profile_id,subject_id,revision_no,calendar_type,birth_date,birth_time,time_known,is_leap_month,sex,input_hash,created_at) values($1,$2,$3,1,'solar',$4::date,'04:30',true,false,$5,$6,now())",[birthRevisionId,profileId,subjectId,'1974-02-'+String(n+1).padStart(2,'0'),n%2?'female':'male','capacity-'+birthRevisionId]);
      await admin.query("update public.birth_profiles set current_revision_id=$1 where id=$2",[birthRevisionId,profileId]);
      await admin.query("insert into public.commerce_saju_records_v1(id,subject_id,birth_revision_id) values($1,$2,$3)",[recordId,subjectId,birthRevisionId]);
      const p=await buy('wealth',base,undefined,true,{subjectId,authId,recordId,otherAuthId,otherSubjectId,otherLibraryEmpty:true},undefined,offer);
      purchases.push({actor:{userId:authId,subjectId},spec:{deliveryVersion:EXPERT_V11_V3_VERSION,readingId:p.f.readingId,grantId:p.f.grantId,specialtyId:'wealth' as const,target:base,birthRevisionId,referenceDateTime:'2026-12-01T00:00:00.000Z',period:{startMonth:{year:2026,month:12},monthCount:12},editorialProductId:'wealth.base'}});
     }
     const apiPassword=randomBytes(24).toString('hex'),workerPassword=randomBytes(24).toString('hex');
     await admin.query("alter role expert_v11_fixture_api password '"+apiPassword+"'; alter role expert_v11_fixture_worker password '"+workerPassword+"'");
     const ap=pool('expert_v11_fixture_api',apiPassword),wp=pool('expert_v11_fixture_worker',workerPassword);
     try{
      const api=new ExpertV11V3Postgres(ap,'api'),db=new ExpertV11V3Postgres(wp,'worker');
      const lanes=v3CapacityTrialSlots(),jobSlots=v3CapacityTrialJobSlots(),pipelineTrial=v3CapacityPipelineTrial();
      const resources=v3CapacityTrialResources(lanes);
      console.log('CAPACITY_RESOURCE_ADMISSION '+JSON.stringify(resources));
      expect(resources.admitted,'CAPACITY_TRIAL_RESOURCE_UNAVAILABLE').toBe(true);
      const preparedTrial=process.env.MYEONGHA_V3_PREPARED_WRITING_TRIAL==='explicit-local-only';
      // Job slot holders, active transaction/heartbeat clients, and (only
      // in the pipeline comparison) separate computation lock holders.
      // Establish the bounded pool before starting the timed issuance rather than
      // creating new TCP connections while the engine and archive are under load.
      const poolState=(p:Pool)=>({total:p.totalCount,idle:p.idleCount,waiting:p.waitingCount});
      const poolEvents={connect:0,remove:0,error:0};
      wp.on('connect',()=>{poolEvents.connect++});
      wp.on('remove',()=>{poolEvents.remove++});
      const idleError=(error:Error)=>{poolEvents.error++;console.error('CAPACITY_POOL_IDLE_ERROR '+JSON.stringify({name:error.name,code:(error as NodeJS.ErrnoException).code??null,pool:poolState(wp)}));};
      wp.on('error',idleError);
      const warm=await Promise.allSettled(Array.from({length:jobSlots*2+(pipelineTrial?lanes:0)},()=>wp.connect()));
      for(const c of warm)if(c.status==='fulfilled')c.value.release();
      expect(warm.every(c=>c.status==='fulfilled')).toBe(true);
      const t=performance.now();
      const jobs=await Promise.all(purchases.map(p=>api.enqueue(p.actor,p.spec)));
      expect(new Set(jobs.map(j=>j.jobId)).size).toBe(20);
      expect(jobs.every(j=>j.state==='queued')).toBe(true);
      expect(await api.enqueue(purchases[0]!.actor,purchases[0]!.spec)).toEqual(jobs[0]);
      const enqueueMs=performance.now()-t;
      const source=generateKeyPairSync('ed25519'),request=generateKeyPairSync('ed25519'),issuer=generateKeyPairSync('ed25519');
      const engine=loadPinnedExpertV11V3(),trust=v3Trust(source.publicKey,request.publicKey);
      const capacityKeyring=JSON.stringify({'capacity-fixture':randomBytes(32).toString('base64')});
      const keys=createSajuNarrativeEnvironmentKeyProviderV1({[k.activeKeyRef]:'capacity-fixture',[k.keyringJson]:capacityKeyring});
      let dispatchCount=0;
      const config={engine,trust,keys,engineSigningKey:source.privateKey,requestSigningKey:request.privateKey,issuer:{id:'isolated-myeongha-v3-service',signingKey:issuer.privateKey,verificationKey:issuer.publicKey},
       editorialProvider:async(input:{user:string})=>{
        dispatchCount++;
        return {sections:(JSON.parse(input.user).sections as {id:string;evidenceIds:string[]}[]).map(s=>({id:s.id,summary:'합성 검증용 해설입니다.',keyPoint:'실제 운세 판단이 아닙니다.',reflectionQuestion:'검증 내용을 확인하셨나요?',paragraphs:['구매 및 발급 경로를 확인하는 시험용 문장입니다.'],evidenceIds:s.evidenceIds.slice(0,1)}))};
       }};
      if(process.env.MYEONGHA_V3_DURABLE_HANDOFF_TRIAL==='explicit-local-only'){
       const calculator=new ExpertV11V3Worker(db,config);
       const finisher=new ExpertV11V3Worker(new ExpertV11V3Postgres(wp,'worker'),config);
       expect(await finisher.runOnce('finish')).toBe('idle');
       if(pipelineTrial){
        let releaseStorage!:()=>void;
        const holdStorage=new Promise<void>(r=>{releaseStorage=r});
        let entered=0,enteredBoth!:()=>void;
        const storageEntered=new Promise<void>(r=>{enteredBoth=r});
        const occupy=()=>db.foundation.withBoundedArchiveSlot(async()=>{
         if(++entered===2)enteredBoth();
         await holdStorage;
         return 'stored' as const;
        });
        const locks=Promise.allSettled([occupy(),occupy()]);
        let timeout:ReturnType<typeof setTimeout>|undefined;
        try{
         await Promise.race([storageEntered,new Promise<never>((_,reject)=>{timeout=setTimeout(()=>reject(Error('ARCHIVE_SLOTS_NOT_ADMITTED')),10000)})]);
         expect(await db.foundation.withBoundedArchiveSlot(async()=> 'unexpected')).toBe('idle');
         expect(await db.foundation.withBoundedComputeSlot(async()=> 'compute')).toBe('compute');
        }finally{if(timeout)clearTimeout(timeout);releaseStorage();await locks;}
       }
       const started=performance.now();
       if(process.env.MYEONGHA_V3_PRESTORE_HANDOFF_TRIAL==='explicit-local-only'){
        const storage=new ExpertV11V3Worker(new ExpertV11V3Postgres(wp,'worker'),config);
        expect(await storage.runOnce('store')).toBe('idle');
        expect(await calculator.runOnce('generate')).toBe('generated');
        expect(dispatchCount).toBe(0);
        const {rows:[prepared]}=await admin.query("select j.id::text,j.state,j.lease,a.state archive_state,a.manifest_hash from expert_v11_foundation_private.job j join expert_v11_foundation_private.v3_archive a on a.job_id=j.id");
        expect(prepared).toMatchObject({state:'queued',lease:null,archive_state:'pending'});
        const id=prepared.id as string;
        const counts=async()=>(await admin.query("select (select count(*)::int from expert_v11_foundation_private.v3_attempt) attempts,(select count(*)::int from expert_v11_foundation_private.v3_file) files,(select count(*)::int from expert_v11_foundation_private.v3_file_part) parts,(select count(*)::int from expert_v11_foundation_private.dispatch) dispatches,(select count(*)::int from expert_v11_foundation_private.artifact) artifacts")).rows[0];
        expect(await counts()).toEqual({attempts:1,files:0,parts:0,dispatches:0,artifacts:0});
        expect(await finisher.runOnce('finish')).toBe('idle');
        // Both archive slots are occupied. The storage claim must return
        // without deleting the already computed original or reserving again.
        if(pipelineTrial){
         let release!:()=>void,joined!:()=>void,entered=0;
         const hold=new Promise<void>(r=>{release=r}),ready=new Promise<void>(r=>{joined=r});
         const occupy=()=>db.foundation.withBoundedArchiveSlot(async()=>{if(++entered===2)joined();await hold;return 'held';});
         const locks=Promise.allSettled([occupy(),occupy()]);
         let timer:ReturnType<typeof setTimeout>|undefined;
         try{
          await Promise.race([ready,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('ARCHIVE_SLOTS_NOT_ADMITTED')),10000)})]);
          expect(await storage.runOnce('store')).toBe('deferred');
          expect(await counts()).toEqual({attempts:1,files:0,parts:0,dispatches:0,artifacts:0});
         }finally{if(timer)clearTimeout(timer);release();await locks;}
        }
        // Expired storage ownership must be safely recoverable before writing.
        const abandoned=await db.claim(false,'store');expect(abandoned?.id).toBe(id);
        expect((await admin.query("update expert_v11_foundation_private.job set lease_until=clock_timestamp()-interval '1 second' where id=$1 and lease=$2",[id,abandoned!.lease])).rowCount).toBe(1);
        expect(await storage.runOnce('store')).toBe('calculated');
        expect(dispatchCount).toBe(0);
        const {rows:[stored]}=await admin.query("select j.state,j.lease,a.state archive_state,a.manifest_hash from expert_v11_foundation_private.job j join expert_v11_foundation_private.v3_archive a on a.job_id=j.id where j.id=$1",[id]);
        expect(stored).toEqual({state:'queued',lease:null,archive_state:'ready',manifest_hash:prepared.manifest_hash});
        const beforeFinish=await counts();expect(beforeFinish.attempts).toBe(1);expect(beforeFinish.files).toBeGreaterThan(0);expect(beforeFinish.parts).toBeGreaterThan(0);
        expect(await finisher.runOnce('finish')).toBe('ready');
        expect(dispatchCount).toBe(1);
        expect(await counts()).toEqual({...beforeFinish,dispatches:1,artifacts:1});
        const p=purchases[jobs.findIndex(j=>j.jobId===id)]!;
        const reader=new ExpertV11V3Reader(api,config);
        expect((await reader.read(p.actor,id)).editorial?.productId).toBe('wealth.base');
        expect((await reader.metadata(p.actor,id))?.pdfAvailable).toBe(true);
        await expect(reader.read(purchases.find(x=>x.actor.subjectId!==p.actor.subjectId)!.actor,id)).rejects.toThrow();
        expect(await storage.runOnce('store')).toBe('idle');
        console.log('PRESTORE_CALCULATION_HANDOFF_PASS '+JSON.stringify({totalMs:performance.now()-started,attempts:1,files:beforeFinish.files,parts:beforeFinish.parts,artifacts:1,otherQueued:19}));
        return;
       }
       const forcedCrash=process.env.MYEONGHA_V3_HANDOFF_FORCE_CRASH==='explicit-local-only';
       if(forcedCrash){
        const marker=join(dirname(process.env.MYEONGHA_NARRATIVE_FIXTURE_FILE!),'crash-'+randomUUID()+'.json');
        const pem=(k:import('node:crypto').KeyObject)=>k.export({type:'pkcs8',format:'pem'}).toString();
        const child=spawn(process.execPath,['node_modules/vitest/vitest.mjs','run','apps/api/src/saju-narrative-postgres-integration-v1.test.ts','--pool=threads','--maxWorkers=1','-t','isolated v3 handoff crash child checkpoint'],{
         cwd:process.cwd(),env:{...process.env,MYEONGHA_V3_HANDOFF_CRASH_CHILD:JSON.stringify({marker,port,db:dbname,workerPassword,keyring:capacityKeyring,sourceKey:pem(source.privateKey),requestKey:pem(request.privateKey),issuerKey:pem(issuer.privateKey)})},stdio:['ignore','ignore','pipe'],
        });
        const exited=once(child,'exit') as Promise<[number|null,NodeJS.Signals|null]>;
        let diagnostics='';child.stderr.on('data',c=>{diagnostics=(diagnostics+String(c)).slice(-2000);});
        try{
         const deadline=performance.now()+180000;
         while(performance.now()<deadline&&!existsSync(marker)&&child.exitCode===null&&child.signalCode===null)await new Promise(r=>setTimeout(r,100));
         if(!existsSync(marker))throw Error('HANDOFF_CRASH_CHECKPOINT_NOT_REACHED '+diagnostics);
         const reached=JSON.parse(readFileSync(marker,'utf8'));
         expect(reached).toMatchObject({pid:child.pid,phase:'archive-committed'});
         expect(child.kill('SIGKILL')).toBe(true);
         await exited;
         expect(child.signalCode).toBeTruthy();
         const {rows:[dead]}=await admin.query("select j.state,j.lease,a.state archive_state from expert_v11_foundation_private.job j join expert_v11_foundation_private.v3_archive a on a.job_id=j.id where j.id=$1",[reached.jobId]);
         expect(dead).toMatchObject({state:'running',lease:reached.lease,archive_state:'ready'});
         expect((await admin.query("update expert_v11_foundation_private.job set lease_until=clock_timestamp()-interval '1 second' where id=$1 and lease=$2",[reached.jobId,reached.lease])).rowCount).toBe(1);
         expect(await finisher.runOnce('finish')).toBe('ready');
         const {rows:[counts]}=await admin.query("select (select count(*)::int from expert_v11_foundation_private.v3_attempt) attempts,(select count(*)::int from expert_v11_foundation_private.dispatch where state='settled') settled,(select count(*)::int from expert_v11_foundation_private.artifact) artifacts,(select count(*)::int from expert_v11_foundation_private.v3_archive where state='ready') archives");
         expect(counts).toEqual({attempts:1,settled:1,artifacts:1,archives:1});
         expect(dispatchCount).toBe(1);
         const p=purchases[jobs.findIndex(j=>j.jobId===reached.jobId)]!;
         const reader=new ExpertV11V3Reader(api,config);
         expect((await reader.read(p.actor,reached.jobId)).editorial?.productId).toBe('wealth.base');
         expect((await reader.metadata(p.actor,reached.jobId))?.pdfAvailable).toBe(true);
         await expect(reader.read(purchases.find(x=>x.actor.subjectId!==p.actor.subjectId)!.actor,reached.jobId)).rejects.toThrow();
         expect(await finisher.runOnce('finish')).toBe('idle');
         console.log('DURABLE_CALCULATION_FORCED_CRASH_RECOVERY_PASS '+JSON.stringify({totalMs:performance.now()-started,...counts,otherQueued:19}));
        }finally{
         if(child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await exited.catch(()=>{});}
         if(existsSync(marker))unlinkSync(marker);
        }
        return;
       }
       expect(await calculator.runOnce('calculate')).toBe('calculated');
       const calculatedMs=performance.now()-started;
       expect(dispatchCount).toBe(0);
       const stored=(await admin.query("select j.id::text,j.state,j.lease,a.manifest_hash from expert_v11_foundation_private.job j join expert_v11_foundation_private.v3_archive a on a.job_id=j.id where a.state='ready'")).rows;
       expect(stored).toHaveLength(1);
       expect(stored[0]).toMatchObject({state:'queued',lease:null});
       const id=stored[0]!.id as string;
       const {rows:[before]}=await admin.query("select (select count(*)::int from expert_v11_foundation_private.v3_attempt) attempts,(select count(*)::int from expert_v11_foundation_private.dispatch) dispatches,(select count(*)::int from expert_v11_foundation_private.artifact) artifacts");
       expect(before).toEqual({attempts:1,dispatches:0,artifacts:0});
       // A different worker claims the ready archive, disappears before
       // dispatch, and the real recovery path reopens it under a new lease.
       const abandoned=await db.claim(false,'finish');
       expect(abandoned?.id).toBe(id);
       expect((await admin.query("update expert_v11_foundation_private.job set lease_until=clock_timestamp()-interval '1 second' where id=$1 and lease=$2",[id,abandoned!.lease])).rowCount).toBe(1);
       let resumedLease:string|null|undefined;
       const resumed=new ExpertV11V3Worker(new ExpertV11V3Postgres(wp,'worker'),{...config,checkpoint:async(boundary,job)=>{if(boundary==='claimed')resumedLease=job.lease;}});
       expect(await resumed.runOnce('finish')).toBe('ready');
       expect(resumedLease).toBeTruthy();
       expect(resumedLease).not.toBe(abandoned!.lease);
       expect(dispatchCount).toBe(1);
       const {rows:[after]}=await admin.query("select (select count(*)::int from expert_v11_foundation_private.v3_attempt) attempts,(select count(*)::int from expert_v11_foundation_private.dispatch where state='settled') settled,(select count(*)::int from expert_v11_foundation_private.artifact) artifacts,(select count(*)::int from expert_v11_foundation_private.v3_archive where state='ready') archives");
       expect(after).toEqual({attempts:1,settled:1,artifacts:1,archives:1});
       const p=purchases[jobs.findIndex(j=>j.jobId===id)]!;
       const reader=new ExpertV11V3Reader(api,config);
       expect((await reader.read(p.actor,id)).editorial?.productId).toBe('wealth.base');
       expect((await reader.metadata(p.actor,id))?.pdfAvailable).toBe(true);
       await expect(reader.read(purchases.find(x=>x.actor.subjectId!==p.actor.subjectId)!.actor,id)).rejects.toThrow();
       expect(await finisher.runOnce('finish')).toBe('idle');
       console.log('DURABLE_CALCULATION_HANDOFF_PASS '+JSON.stringify({calculatedMs,totalMs:performance.now()-started,attempts:after.attempts,artifacts:after.artifacts,otherQueued:19,archiveSlots:pipelineTrial?2:null,expiredLeaseRecovered:true}));
       return;
      }
      let arrived=0,release!:()=>void,both!:()=>void;
      const gate=new Promise<void>(r=>{release=r}),joined=new Promise<void>(r=>{both=r});
      const checkpoint=async(boundary:string)=>{if(boundary==='claimed'){if(++arrived===jobSlots)both();await gate}};
      const initialWorkers=Array.from({length:jobSlots},()=>new ExpertV11V3Worker(db,{...config,checkpoint}));
      const extraWorker=new ExpertV11V3Worker(db,config);
      const start=performance.now();
      const samples:Record<string,unknown>[]=[];
      const lag=monitorEventLoopDelay({resolution:20});lag.enable();
      const diagnostics=()=>({elapsedMs:Math.round(performance.now()-start),workerPool:poolState(wp),adminPool:poolState(admin),poolEvents:{...poolEvents},eventLoopMaxMs:Math.round(lag.max/1e6),rssMiB:Math.round(process.memoryUsage().rss/1024**2)});
      const measured=async(worker:InstanceType<typeof ExpertV11V3Worker>)=>{
       const before=performance.now();
       try{
        const state=await worker.runOnce();
        if(state==='ready'){
         const sample={...worker.lastMetrics,completedAtMs:performance.now()-start,runMs:performance.now()-before};
         samples.push(sample);
         console.log('CAPACITY_JOB_READY '+JSON.stringify({completed:samples.length,sample,...diagnostics()}));
        }
        return state;
       }catch(error){
        const e=error as Error & {code?:string;cause?:Error};
        console.error('CAPACITY_JOB_FAILURE '+JSON.stringify({name:e.name,message:e.message,code:e.code??null,cause:e.cause?.message??null,stack:e.stack,...diagnostics()}));
        throw error;
       }
      };
      const runs=Promise.allSettled(initialWorkers.map(measured));
      let timer:ReturnType<typeof setTimeout>|undefined,gateError:unknown;
      try{
       await Promise.race([joined,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('CAPACITY_WORKERS_DID_NOT_CLAIM')),20000)})]);
       expect((await admin.query("select count(*)::int n from expert_v11_foundation_private.job where state='running'")).rows[0].n).toBe(jobSlots);
       expect(await extraWorker.runOnce()).toBe('idle');
       expect(await db.foundation.withWorkerSlot(async()=> 'legacy-entered')).toBe('idle');
      }catch(e){gateError=e}finally{if(timer)clearTimeout(timer);release();}
      const outcomes=await runs;
      if(gateError)throw gateError;
      if(pipelineTrial)expect(outcomes.every(o=>o.status==='fulfilled'&&(o.value==='ready'||o.value==='deferred'))).toBe(true);
      else expect(outcomes).toEqual(Array.from({length:lanes},()=>({status:'fulfilled',value:'ready'})));
      const initialReady=outcomes.filter(o=>o.status==='fulfilled'&&o.value==='ready').length;
      expect(initialReady).toBeGreaterThan(0);
      expect(dispatchCount).toBe(initialReady);
      const rows=(await admin.query("select id::text,state from expert_v11_foundation_private.job order by created_at,id")).rows;
      const ready=rows.filter(x=>x.state==='ready');
      expect(ready).toHaveLength(initialReady);expect(rows.filter(x=>x.state==='queued')).toHaveLength(20-initialReady);
      const reader=new ExpertV11V3Reader(api,config);
      for(const row of ready){
       const p=purchases[jobs.findIndex(j=>j.jobId===row.id)]!;
       const artifact=await reader.read(p.actor,row.id);
       expect(artifact.editorial?.productId).toBe('wealth.base');
       expect((await reader.metadata(p.actor,row.id))?.pdfAvailable).toBe(true);
       await expect(reader.read(purchases.find(x=>x.actor.subjectId!==p.actor.subjectId)!.actor,row.id)).rejects.toThrow();
      }
      console.log('CAPACITY_TRIAL_INITIAL_REAL_ISSUED '+JSON.stringify({lanes,jobSlots,pipelineTrial,queued:20,ready:ready.length,remaining:20-initialReady,enqueueMs,elapsedMs:performance.now()-start,workers:initialWorkers.map(w=>w.lastMetrics).map(m=>m?{peakRssKiB:m.peakRssKiB,endToEndMs:m.endToEndMs}:null),syntheticWriter:true}));
      // Simulate a worker disappearing immediately after claiming an admitted job.
      // No engine attempt, dispatch or artifact has been written. Expire only this
      // disposable lease; the real serial recovery path must reclaim it exactly once.
      const abandoned=await db.claim(true);
      expect(abandoned).toBeTruthy();
      const abandonedId=abandoned!.id;
      const expired=await admin.query("update expert_v11_foundation_private.job set lease_until=clock_timestamp()-interval '1 second' where id=$1 and state='running' and lease=$2",[abandonedId,abandoned!.lease]);
      expect(expired.rowCount).toBe(1);
      const beforeRecovery=(await admin.query("select (select count(*)::int from expert_v11_foundation_private.v3_attempt where job_id=$1) attempts,(select count(*)::int from expert_v11_foundation_private.dispatch where job_id=$1) dispatches,(select count(*)::int from expert_v11_foundation_private.artifact where job_id=$1) artifacts",[abandonedId])).rows[0];
      expect(beforeRecovery).toEqual({attempts:0,dispatches:0,artifacts:0});
      console.log('CAPACITY_EXPIRED_CLAIM_INJECTED');
      // Drain the same twenty admitted purchases, not twenty repeated copies of a report.
      // Two independently polling lanes keep the next calculation moving without a batch barrier.
      const drainDeadline=start+22*60*1000;
      const lane=async()=>{
       const worker=new ExpertV11V3Worker(db,{...config,checkpoint:async boundary=>{console.log('CAPACITY_JOB_PHASE '+JSON.stringify({boundary,...diagnostics()}));}});
       while(performance.now()<drainDeadline){
        const state=await measured(worker);
        if(state==='ready')continue;
        if(state!=='idle'&&state!=='deferred')throw Error('CAPACITY_UNEXPECTED_STATE_'+state);
        const {rows:[remaining]}=await admin.query("select count(*)::int n from expert_v11_foundation_private.job where state in ('queued','running')");
        if(remaining.n===0)return;
        await new Promise(r=>setTimeout(r,1000));
       }
       throw Error('CAPACITY_DRAIN_DEADLINE');
      };
      const drained=await Promise.allSettled(Array.from({length:jobSlots},()=>lane()));
      lag.disable();
      console.log('CAPACITY_DRAIN_END '+JSON.stringify(diagnostics()));
      expect(drained).toEqual(Array.from({length:jobSlots},()=>({status:'fulfilled',value:undefined})));
      const totalElapsedMs=performance.now()-start;
      const finalRows=(await admin.query("select id::text,state from expert_v11_foundation_private.job order by created_at,id")).rows;
      expect(finalRows).toHaveLength(20);
      expect(finalRows.every(x=>x.state==='ready')).toBe(true);
      expect(dispatchCount).toBe(20);
      expect(samples).toHaveLength(20);
      const preparedCount=samples.filter(s=>Number((s.phaseMs as Record<string,number>|undefined)?.preparedInEngineMs??0)>0).length;
      expect(preparedCount,'CAPACITY_PREPARED_PATH_NOT_EXECUTED').toBe(preparedTrial?20:0);
      const {rows:[counts]}=await admin.query("select (select count(*)::int from expert_v11_foundation_private.v3_attempt) attempts,(select count(*)::int from expert_v11_foundation_private.artifact) artifacts,(select count(*)::int from expert_v11_foundation_private.dispatch where state='settled') settled");
      expect(counts).toEqual({attempts:20,artifacts:20,settled:20});
      const recovered=(await admin.query("select state,lease,(select count(*)::int from expert_v11_foundation_private.v3_attempt where job_id=j.id) attempts,(select count(*)::int from expert_v11_foundation_private.dispatch where job_id=j.id and state='settled') settled,(select count(*)::int from expert_v11_foundation_private.artifact where job_id=j.id) artifacts from expert_v11_foundation_private.job j where id=$1",[abandonedId])).rows[0];
      expect(recovered).toEqual({state:'ready',lease:null,attempts:1,settled:1,artifacts:1});
      console.log('CAPACITY_EXPIRED_CLAIM_RECOVERY_PASS');
      for(const row of finalRows){
       const p=purchases[jobs.findIndex(j=>j.jobId===row.id)]!;
       const artifact=await reader.read(p.actor,row.id);
       expect(artifact.editorial?.productId).toBe('wealth.base');
       expect((await reader.metadata(p.actor,row.id))?.pdfAvailable).toBe(true);
       await expect(reader.read(purchases.find(x=>x.actor.subjectId!==p.actor.subjectId)!.actor,row.id)).rejects.toThrow();
      }
      const completion=samples.map(s=>Number(s.completedAtMs)).sort((a,b)=>a-b);
      const times=samples.map(s=>({begin:Number(s.engineStartedAtMs),end:Number(s.engineFinishedAtMs),archive:Number(s.archiveReadyAtMs)}));
      expect(times.every(t=>Number.isFinite(t.begin)&&t.begin>=start&&t.end>=t.begin&&t.archive>=t.end)).toBe(true);
      const maxActiveComputations=Math.max(...times.map(t=>times.filter(x=>x.begin<=t.begin&&x.end>t.begin).length));
      const maxComputeAndArchive=Math.max(...times.map(t=>times.filter(x=>x.begin<=t.begin&&x.archive>t.begin).length));
      expect(maxActiveComputations).toBeLessThanOrEqual(lanes);
      expect(maxComputeAndArchive).toBeLessThanOrEqual(jobSlots);
      const archiveCompletion=times.map(t=>t.archive-start).sort((a,b)=>a-b);
      const computeArchiveOverlap=times.filter(t=>times.some(x=>x!==t&&x.end<=t.begin&&x.archive>t.begin)).length;
      console.log('CAPACITY_TRIAL_TWENTY_REAL_ISSUED '+JSON.stringify({lanes,jobSlots,pipelineTrial,preparedCount,maxActiveComputations,maxComputeAndArchive,computeArchiveOverlap,archiveP50Ms:archiveCompletion[9],archiveP95Ms:archiveCompletion[18],archiveMaxMs:archiveCompletion[19],archiveFiveMinuteTargetMet:archiveCompletion[19]!<=300000,queued:20,ready:20,remaining:0,enqueueMs,totalElapsedMs,p50Ms:completion[9],p95Ms:completion[18],maxMs:completion[19],fiveMinuteTargetMet:completion[19]!<=300000,peakChildRssKiB:Math.max(...samples.map(s=>Number(s.peakRssKiB??0))),samples,syntheticWriter:true}));
     }finally{await ap.end();await wp.end()}
     return;
    }
    if(process.env.MYEONGHA_INDEPENDENT_EDITORIAL_PG==='explicit-local-only'){
     const contexts=['colleague','romantic_partner'] as const;
     const consents=new Map<string,string>();
     const targetRevision=randomUUID(),otherRevision=randomUUID();
     for(const [actor,kind,revision] of [[subjectId,'target',targetRevision],[otherSubjectId,'self',otherRevision]] as const){
      const p=randomUUID();
      await admin.query('insert into public.birth_profiles(id,subject_id,profile_kind,created_at,updated_at) values($1,$2,$3,now(),now())',[p,actor,kind]);
      await admin.query("insert into public.birth_profile_revisions(id,birth_profile_id,subject_id,revision_no,calendar_type,birth_date,birth_time,time_known,is_leap_month,sex,input_hash,created_at) values($1,$2,$3,1,'solar','1987-05-29','22:30',true,false,'female',$4,now())",[revision,p,actor,'independent-'+revision]);
      await admin.query('update public.birth_profiles set current_revision_id=$1 where id=$2',[revision,p]);
     }
     for(const context of contexts){
      const id=randomUUID();consents.set(context,id);
      await admin.query('insert into expert_v11_foundation_private.pair_consent(id,subject_id,counterpart_subject_id,birth_revision_id,counterpart_revision_id,counterpart_owner_revision_id,relationship_context) values($1,$2,$3,$4,$5,$6,$7)',[id,subjectId,otherSubjectId,nextRevision,targetRevision,otherRevision,context]);
     }
     const apiPassword=randomBytes(24).toString('hex'),workerPassword=randomBytes(24).toString('hex');
     await admin.query("alter role expert_v11_fixture_api password '"+apiPassword+"'; alter role expert_v11_fixture_worker password '"+workerPassword+"'");
     const ap=pool('expert_v11_fixture_api',apiPassword),wp=pool('expert_v11_fixture_worker',workerPassword);
     try{
      const actor={userId:authId,subjectId},other={userId:otherAuthId,subjectId:otherSubjectId};
      const k=generateKeyPairSync('ed25519'),issuer={id:'isolated-independent-editorial-ci',verificationKey:k.publicKey,signingKey:k.privateKey};
      const api=new IndependentEditorialRepository(ap,'api'),wdb=new IndependentEditorialRepository(wp,'worker');
      const reader=new IndependentEditorialReader(api,{issuer,keys:keyProvider});
      let calls=0;
      const generator=new IndependentEditorialWorker(wdb,{issuer,keys:keyProvider,provider:async({user})=>{
       calls++;
       return {sections:(JSON.parse(user).sections as {id:string;evidenceIds:string[]}[]).map(s=>({id:s.id,summary:'합성 검증용 해설입니다.',keyPoint:'실제 운세 판단이 아닙니다.',reflectionQuestion:'테스트를 확인하셨나요?',paragraphs:['구매와 생성 경로를 검증하는 문장입니다.'],evidenceIds:s.evidenceIds.slice(0,1)}))};
      }});
      const issued: {productId:IndependentEditorialProductId;jobId:string;cancel:()=>Promise<void>}[]=[];
      for(const productId of ['relationship','compatibility','year','month'] as const){
       const consentId=productId==='relationship'?consents.get('colleague'):productId==='compatibility'?consents.get('romantic_partner'):undefined;
       const p=await buy('wealth',base,undefined,true,{subjectId,authId,recordId,otherAuthId,otherSubjectId,otherLibraryEmpty:true},{productId,...(consentId?{consentId}:{})});
       const selector={readingId:p.f.readingId,grantId:p.f.grantId,productId};
       await expect(api.enqueue(other,selector)).rejects.toThrow();
       await expect(api.enqueue(actor,{...selector,productId:productId==='year'?'month':'year'})).rejects.toThrow();
       const job=await api.enqueue(actor,selector);
       expect(await api.enqueue(actor,selector)).toEqual(job);
       const before=calls;expect(await generator.runOnce()).toBe('ready');expect(calls).toBe(before+1);
       const body=await reader.read(actor,job.jobId);
       expect(body.productId).toBe(productId);
       expect(body.editorial.sections.map(s=>s.id)).toEqual(getEditorialProductV2(productId).sections.map(s=>s.id));
       expect(body.period.monthCount).toBe(productId==='month'?1:12);
       expect((await reader.pdf(actor,job.jobId)).subarray(0,5).toString()).toBe('%PDF-');
       expect((await reader.metadata(actor,job.jobId))?.pdfAvailable).toBe(true);
       await expect(reader.read(other,job.jobId)).rejects.toThrow();
       const retention=(await admin.query("select checkout_purchase_intent_id::text,issued_at,evidence_expires_at,report_expires_at from expert_v11_foundation_private.v3_retention where job_id=$1",[job.jobId])).rows[0];
       expect(retention.checkout_purchase_intent_id).toBe(p.intentId);expect(retention.issued_at).toBeTruthy();
       issued.push({productId,jobId:job.jobId,cancel:p.cancel});
       console.log('INDEPENDENT_PAID_ISSUE_PDF_PASS',productId,body.editorial.sections.length);
      }
      expect(calls).toBe(4);expect(await generator.runOnce()).toBe('idle');
      const annual=issued.find(x=>x.productId==='year')!;
      const before=await reader.read(actor,annual.jobId);
      const evidenceCutoff=(await admin.query("select max(evidence_expires_at)+interval '1 second' as cutoff_at from expert_v11_foundation_private.v3_retention")).rows[0].cutoff_at;
      expect((await admin.query("select * from expert_v11_foundation_private.sweep_v3_retention($1,32)",[evidenceCutoff])).rows[0].evidence_count).toBe(4);
      expect(await reader.read(actor,annual.jobId)).toEqual(before);
      expect((await reader.pdf(actor,annual.jobId)).subarray(0,5).toString()).toBe('%PDF-');
      await admin.query("update expert_v11_foundation_private.pair_consent set revoked_at=clock_timestamp() where id=$1",[consents.get('colleague')]);
      await expect(reader.read(actor,issued.find(x=>x.productId==='relationship')!.jobId)).rejects.toThrow();
      expect((await reader.read(actor,issued.find(x=>x.productId==='compatibility')!.jobId)).productId).toBe('compatibility');
      const monthly=issued.find(x=>x.productId==='month')!;await monthly.cancel();await expect(reader.read(actor,monthly.jobId)).rejects.toThrow();
      const reportCutoff=(await admin.query("select max(report_expires_at)+interval '1 second' as cutoff_at from expert_v11_foundation_private.v3_retention")).rows[0].cutoff_at;
      await admin.query("select * from expert_v11_foundation_private.sweep_v3_retention($1,32)",[reportCutoff]);
      await expect(reader.read(actor,annual.jobId)).rejects.toThrow();await expect(reader.pdf(actor,annual.jobId)).rejects.toThrow();
      console.log('INDEPENDENT_REVOKE_RETENTION_PASS');
     }finally{await ap.end();await wp.end()}
     return;
    }
    if(retentionPolicy){
     const fresh=await buy('wealth',base,undefined,true);
     const finalCheckout=process.env.MYEONGHA_V3_CHECKOUT_FINAL==='1';
     const chapter=finalCheckout?await buy('wealth',{kind:'chapter',chapterId:'wealth.acquire'},fresh.f.readingId,true):undefined;
     const old=await buy('business',base,undefined,true);
     const policy='saju-v11-retention-20261206';
     await expect(admin.query('select expert_v11_foundation_private.record_v3_checkout_retention($1,$2,$3)',[old.intentId,subjectId,policy])).rejects.toThrow('V3_CHECKOUT_RETENTION_DENIED');
     const apiPassword=randomBytes(24).toString('hex');
     await admin.query("alter role expert_v11_fixture_api password '"+apiPassword+"'");
     const apiPool=pool('expert_v11_fixture_api',apiPassword);
     try{
      const {ExpertV11V3Postgres}=await import('./saju-expert-v11-v3-postgres.js');
      const {EXPERT_V11_V3_VERSION}=await import('./saju-expert-v11-v3-adapter.js');
      const api=new ExpertV11V3Postgres(apiPool,'api');
      const actor={userId:authId,subjectId};
      const spec=(p:typeof fresh)=>({deliveryVersion:EXPERT_V11_V3_VERSION,readingId:p.f.readingId,grantId:p.f.grantId,specialtyId:p.f.specialty,target:p.f.target,birthRevisionId:nextRevision,referenceDateTime:'2026-12-01T00:00:00.000Z',period:{startMonth:{year:1986,month:2},monthCount:1}});
      await expect(api.enqueue({userId:otherAuthId,subjectId:otherSubjectId},spec(fresh))).rejects.toThrow();
      const job=await api.enqueue(actor,spec(fresh));
      expect(await api.enqueue(actor,spec(fresh))).toEqual(job);
      const chapterJob=chapter?await api.enqueue(actor,spec(chapter)):undefined;
      const historical=await api.enqueue(actor,spec(old));
      const r=await admin.query('select job_id::text,terms_revision,checkout_purchase_intent_id::text,issued_at,evidence_expires_at,report_expires_at from expert_v11_foundation_private.v3_retention where job_id in ($1,$2)',[job.jobId,historical.jobId]);
      expect(r.rows).toEqual([{job_id:job.jobId,terms_revision:policy,checkout_purchase_intent_id:fresh.intentId,issued_at:null,evidence_expires_at:null,report_expires_at:null}]);
      await expect(apiPool.query('select * from expert_v11_foundation_private.v3_checkout_retention')).rejects.toThrow(/permission denied/i);
      await expect(apiPool.query('select expert_v11_foundation_private.record_v3_checkout_retention($1,$2,$3)',[old.intentId,subjectId,policy])).rejects.toThrow(/permission denied/i);
      if(finalCheckout&&chapterJob){
       // Execute the two purchased scopes through the existing restricted V3 worker.
       const {ExpertV11V3Worker,ExpertV11V3Reader}=await import('./saju-expert-v11-v3-worker.js');
       const {loadPinnedExpertV11V3,v3Trust}=await import('./saju-expert-v11-v3-adapter.js');
       const workerPassword=randomBytes(24).toString('hex');
       await admin.query("alter role expert_v11_fixture_worker password '"+workerPassword+"'");
       const wp=pool('expert_v11_fixture_worker',workerPassword);
       const source=generateKeyPairSync('ed25519'),request=generateKeyPairSync('ed25519'),issuer=generateKeyPairSync('ed25519');
       const engine=loadPinnedExpertV11V3(),trust=v3Trust(source.publicKey,request.publicKey);
       const {SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1:k}=await import('./saju-narrative-keyring-v1.js');
       const keys=createSajuNarrativeEnvironmentKeyProviderV1({[k.activeKeyRef]:'fixture-checkout-final',[k.keyringJson]:JSON.stringify({'fixture-checkout-final':randomBytes(32).toString('base64')})});
       const config={engine,trust,keys,issuer:{id:'isolated-myeongha-v3-service',signingKey:issuer.privateKey,verificationKey:issuer.publicKey}};
       try{
        // Keep the historical purchase unprocessed; its enrollment check above is the non-retroactivity proof.
        const worker=new ExpertV11V3Worker(new ExpertV11V3Postgres(wp,'worker'),{...config,engineSigningKey:source.privateKey,requestSigningKey:request.privateKey});
        const reader=new ExpertV11V3Reader(api,config);
        for(const j of [job,chapterJob]){
         expect(await worker.runOnce()).toBe('ready');
         const m=await reader.metadata(actor,j.jobId);expect(m?.pdfAvailable).toBe(true);
         const pdf=await reader.pdf(actor,j.jobId);expect(pdf.subarray(0,5).toString()).toBe('%PDF-');
         expect((await admin.query("select evidence_expires_at=((issued_at at time zone 'Asia/Seoul')+interval '1 month') at time zone 'Asia/Seoul' as month_ok,report_expires_at=((issued_at at time zone 'Asia/Seoul')+interval '1 year') at time zone 'Asia/Seoul' as year_ok from expert_v11_foundation_private.v3_retention where job_id=$1",[j.jobId])).rows[0]).toEqual({month_ok:true,year_ok:true});
         await expect(reader.pdf({userId:otherAuthId,subjectId:otherSubjectId},j.jobId)).rejects.toThrow();
         console.log('V11_EXPERT_CHECKOUT_ISSUE_PDF_PASS',j===job?'base':'chapter',pdf.length);
        }
       }finally{await wp.end()}
      }
      if(process.env.MYEONGHA_V11_COMBINED_RECOVERY==='1'){console.log('COMBINED_EXPERT_FIXTURES_READY');return}
      await fresh.cancel();
      await expect(api.enqueue(actor,spec(fresh))).rejects.toThrow();
      console.log('V3_CHECKOUT_RETENTION_AUTO_LINK_PASS');
     }finally{await apiPool.end()}
     return;
    }
    if(foundation&&ui){
     const {runExpertV11UserRehearsal}=await import('../../../scripts/local/expert-v11-user-rehearsal.js');
     await runExpertV11UserRehearsal({admin,pool:adapt(member),owner:{userId:authId,subjectId},
      other:{userId:otherAuthId,subjectId:otherSubjectId},birthRevisionId:nextRevision,
      purchase:(specialty,target,readingId)=>buy(specialty,target,readingId,true),
      independentPurchase:(productId,consentId)=>buy('wealth',base,undefined,true,{subjectId,authId,recordId,otherAuthId,otherSubjectId,otherLibraryEmpty:true},{productId,...(consentId?{consentId}:{})}),
      readLibrary:async(userId,sub)=>(await scoped(userId).query('select * from public.qry_saju_narrative_owned_library_v1($1::uuid)',[sub])).rows,
      async erase(){
       const deletionJobId=randomUUID(),outboxEventId=randomUUID();
       await admin.query("update public.outbox_events set status='processed',processed_at=coalesce(processed_at,clock_timestamp()),locked_at=null,lock_owner=null,lease_expires_at=null where status<>'processed'");
       await admin.query("select * from public.cmd_start_account_deletion_v1($1::uuid,$2::uuid,$3::text,$4::uuid)",[subjectId,deletionJobId,'v11-ui-erasure-'+deletionJobId,outboxEventId]);
       const runtime=createAccountDeletionWorkerRuntimeV1({ports:createPostgresAccountDeletionWorkerPortsV1({pool:adapt(admin)}),authDeletionPort:{async deleteUser({authUserId:target}){expect(target).toBe(authId);await admin.query('delete from auth.users where id=$1',[target]);return {outcome:'deleted' as const}}}});
       expect((await runtime.run({outboxEventId,lockOwner:'v11-ui-erasure-'+randomUUID(),leaseExpiresAt:new Date(Date.now()+120000).toISOString()})).worker.status).toBe('completed');
       expect((await admin.query('select count(*)::int n from expert_v11_foundation_private.job where subject_id=$1',[subjectId])).rows[0].n).toBe(0);
       expect((await admin.query('select count(*)::int n from expert_v11_foundation_private.pair_consent where subject_id=$1 or counterpart_subject_id=$1',[subjectId])).rows[0].n).toBe(0);
       expect((await admin.query('select status from public.subjects where id=$1',[otherSubjectId])).rows[0].status).toBe('active');
       console.log('EXPERT_V11_UI_ERASURE_PASS');
      }});
     return;
    }
    if(foundation){
     const {verifyExpertV11FoundationPg}=await import('../../../scripts/local/verify-saju-expert-v11-foundation-pg.js');
     const basePurchase=await buy('romance',base,undefined,true);
     const pairPurchase=await buy('romance',{kind:'chapter',chapterId:'romance.develop'},basePurchase.f.readingId,true);
     const singlePurchase=await buy('wealth',base,undefined,true);
     for(const fixturePool of [admin,member,worker,owner,commerce])fixturePool.on('error',()=>{});
     const restart=async()=>{
      docker(['restart',containerName]);
      for(let attempt=0;attempt<60;attempt++){
       try{
        docker(['exec',containerName,'pg_isready','-h','127.0.0.1','-U','postgres','-d',dbname]);
        if(docker(['port',containerName,'5432/tcp'])!=='127.0.0.1:'+port)throw Error('EXPERT_V11_RESTART_PORT_CHANGED');
        await admin.query('select 1');return;
       }catch{await new Promise(resolve=>setTimeout(resolve,500));}
      }
      throw Error('EXPERT_V11_RESTART_UNAVAILABLE');
     };
     const preservation=await verifyExpertV11FoundationPg({admin,owner:{userId:authId,subjectId},
      other:{userId:otherAuthId,subjectId:otherSubjectId},birthRevisionId:nextRevision,basePurchase,pairPurchase,singlePurchase,restart,
      async purchaseOther(revisionId){
       const otherRecordId=randomUUID();
       await admin.query("insert into public.commerce_saju_records_v1(id,subject_id,birth_revision_id) values($1,$2,$3)",[otherRecordId,otherSubjectId,revisionId]);
       return buy('academic',base,undefined,true,{subjectId:otherSubjectId,authId:otherAuthId,recordId:otherRecordId,
        otherSubjectId:subjectId,otherAuthId:authId,otherLibraryEmpty:false});
      }});
     const deletionJobId=randomUUID(),outboxEventId=randomUUID();
     await admin.query("update public.outbox_events set status='processed',processed_at=coalesce(processed_at,clock_timestamp()),locked_at=null,lock_owner=null,lease_expires_at=null where status<>'processed'");
     await admin.query("select * from public.cmd_start_account_deletion_v1($1::uuid,$2::uuid,$3::text,$4::uuid)",[subjectId,deletionJobId,'foundation-v11-erasure-'+deletionJobId,outboxEventId]);
     const runtime=createAccountDeletionWorkerRuntimeV1({ports:createPostgresAccountDeletionWorkerPortsV1({pool:adapt(admin)}),authDeletionPort:{async deleteUser({authUserId:target}){expect(target).toBe(authId);await admin.query('delete from auth.users where id=$1',[target]);return {outcome:'deleted' as const}}}});
     expect((await runtime.run({outboxEventId,lockOwner:'foundation-v11-erasure-'+randomUUID(),
      leaseExpiresAt:new Date(Date.now()+120000).toISOString()})).worker.status).toBe('completed');
     expect((await admin.query('select id::text from expert_v11_foundation_private.job')).rows)
      .toEqual([{id:preservation.otherJobId}]);
     for(const table of ['archive','packet','raw_part','artifact']){
      expect((await admin.query('select distinct job_id::text from expert_v11_foundation_private.'+table)).rows)
       .toEqual([{job_id:preservation.otherJobId}]);
     }
     expect((await admin.query('select count(*)::int n from expert_v11_foundation_private.pair_consent')).rows[0].n).toBe(0);
     await preservation.assertPreserved();
     expect((await admin.query('select state from expert_v11_foundation_private.dispatch where job_id is null order by state')).rows)
      .toEqual([{state:'settled'},{state:'settled'},{state:'unknown'}]);
     expect((await admin.query('select status from public.subjects where id=$1',[otherSubjectId])).rows[0].status).toBe('active');
     console.log('EXPERT_V11_FOUNDATION_PG_ERASURE_PASS');
     return;
    }
    const person={subjectId,profile};
    const engine=loadPinnedExpertV11(pinnedExpertV11Root());
    const engineKey=generateKeyPairSync('ed25519'),serviceKey=generateKeyPairSync('ed25519');
    const engineTrust={issuer:'saju-engine-synthetic',audience:'myeongha-adapter-synthetic',keyId:'synthetic-db-v11',engineCommit:SAJU_EXPERT_V11_COMMIT,verificationKey:engineKey.publicKey};
    const issuer={keyId:'isolated-db-v11',verificationKey:serviceKey.publicKey,signingKey:serviceKey.privateKey};
    const archives=new IsolatedExpertV11ArchiveRepository(admin,keyProvider);
    const paidBase=await buy('wealth',base,undefined,true);
    const paidChapter=await buy('wealth',chapter,paidBase.f.readingId,true);
    const createArgs=(f:Fixture)=>({engine,person,grants:grants(f),engineTrust,engineSigningKey:engineKey.privateKey,issuer,binding:{subjectId,readingId:f.readingId,grantId:f.grantId,attemptId:randomUUID(),specialtyId:f.specialty,target:f.target,birthRevisionId:profile.currentRevision.revisionId,referenceDateTime:'2026-12-01T00:00:00.000Z',period:{startMonth:{year:1986,month:2},monthCount:1}}});
    const ba=createArgs(paidBase.f),ca=createArgs(paidChapter.f);
    const reunion=await seed('romance',{kind:'chapter',chapterId:'romance.reunion'});
    await expect(admitSajuNarrativePurchaseV1({pool:adapt(member),verifiedEvidence:identity,mode,offerId:reunion,recordId,baseReadingId:paidBase.f.readingId,idempotencyKey:randomUUID()})).rejects.toThrow('NARRATIVE_OFFER_HELD');
    const baseIssue=await archives.issue(ba);
    expect(baseIssue.projection.length).toBe(4);
    const savedBase=await archives.reopen(ba);
    expect(savedBase.source).toBe(expertV11Digest(baseIssue.stored.issue));
    console.log('EXPERT_V11_DB_BASE '+JSON.stringify({...baseIssue.metrics,...baseIssue.storage,chapters:baseIssue.projection.length}));
    const issued=await archives.issue(ca);
    expect(issued.projection.length).toBe(1);
    await expect(archives.issue(ca)).rejects.toThrow();
    const reopened=await archives.reopen(ca);
    expect(reopened.source).toBe(expertV11Digest(issued.stored.issue));
    expect(reopened.projection).toEqual(issued.projection);
    console.log('EXPERT_V11_DB_CHAPTER '+JSON.stringify({...issued.metrics,...issued.storage,chapters:issued.projection.length,panelState:issued.projection[0]?.chapter.panel.state,coverage:issued.projection[0]?.chapter.panel.coverage}));
    const beforeHeld=dispatches;
    await expect(projectExpertV11ChapterForIsolatedNarrative({...ca,stored:reopened.stored})).rejects.toThrow('EXPERT_V11_PANEL_NOT_COMPATIBLE');
    expect(dispatches).toBe(beforeHeld);
    console.log('EXPERT_V11_WITHHELD_NO_DISPATCH');
    const familyBase=await buy('family',base,undefined,true);
    const familyTarget={kind:'chapter',chapterId:'family.parents'} as const;
    const familyChapter=await buy('family',familyTarget,familyBase.f.readingId,true);
    const fa=createArgs(familyChapter.f);
    const familyIssued=await archives.issue(fa);
    const familyReopened=await archives.reopen(fa);
    expect(familyReopened.source).toBe(expertV11Digest(familyIssued.stored.issue));
    console.log('EXPERT_V11_DB_POSITIVE '+JSON.stringify({...familyIssued.metrics,...familyIssued.storage,panelState:familyIssued.projection[0]?.chapter.panel.state,coverage:familyIssued.projection[0]?.chapter.panel.coverage}));
    const src=await projectExpertV11ChapterForIsolatedNarrative({...fa,stored:familyReopened.stored});
    const generation=make(familyChapter.f,SAJU_NARRATIVE_PROMPT_VERSION_V1,{source:src});
    const before=dispatches;
    const result=await generation.run();expect(result.state).toBe('ready');
    expect((await generation.run()).state).toBe('already_ready');expect(dispatches-before).toBe(1);
    const preview=await read(familyChapter.f);
    expect(preview).toMatchObject({state:'ready',authority:'preview_only',sourcePayloadHash:'sha256:v1:'+familyReopened.source});
    expect((await readSajuNarrativeArtifactV1({subjectId,readingId:familyChapter.f.readingId,specialtyId:'family',target:familyTarget,grants:grants(familyChapter.f),repository:repository().actual,keyProvider})).state).toBe('not_found');
    await expect(archives.reopen({...fa,grants:grants(familyChapter.f,scoped(otherAuthId))})).rejects.toThrow();
    await familyChapter.cancel();await expect(archives.reopen(fa)).rejects.toThrow();
    await paidChapter.cancel();await expect(archives.reopen(ca)).rejects.toThrow();
    expect((await archives.reopen(ba)).source).toBe(savedBase.source);
    const deletionJobId=randomUUID(),outboxEventId=randomUUID();
    await admin.query("update public.outbox_events set status='processed',processed_at=coalesce(processed_at,clock_timestamp()),locked_at=null,lock_owner=null,lease_expires_at=null where status<>'processed'");
    await admin.query("select * from public.cmd_start_account_deletion_v1($1::uuid,$2::uuid,$3::text,$4::uuid)",[subjectId,deletionJobId,'expert-v11-erasure-'+deletionJobId,outboxEventId]);
    const runtime=createAccountDeletionWorkerRuntimeV1({ports:createPostgresAccountDeletionWorkerPortsV1({pool:adapt(admin)}),authDeletionPort:{async deleteUser({authUserId:target}){expect(target).toBe(authId);await admin.query('delete from auth.users where id=$1',[target]);return {outcome:'deleted' as const}}}});
    const deleted=await runtime.run({outboxEventId,lockOwner:'expert-v11-erasure-'+randomUUID(),leaseExpiresAt:new Date(Date.now()+120000).toISOString()});
    expect(deleted.worker.status).toBe('completed');
    expect((await admin.query('select count(*)::int n from expert_v11_private.issue_v1')).rows[0].n).toBe(0);
    expect((await admin.query('select count(*)::int n from expert_v11_private.part_v1')).rows[0].n).toBe(0);
    await expect(archives.reopen(ba)).rejects.toThrow();
    console.log('EXPERT_V11_DB_E2E_PASS');
    return;
   }
   if(ui){
    const {runNarrativeUiRehearsal}=await import('../../../scripts/local/narrative-rehearsal-server.js');
    const purchased: Awaited<ReturnType<typeof buy>>[]=[];
    const pending=new Set<Promise<unknown>>();
    const find=(id:string,specialty:SajuNarrativeSpecialtyIdV1,target:SajuNarrativeTargetDraft)=>purchased.find(x=>x.f.readingId===id&&x.f.specialty===specialty&&JSON.stringify(x.f.target)===JSON.stringify(target));
    const owner=(e:unknown)=>typeof e==='object'&&e!==null&&'verifiedAuthUserId' in e&&e.verifiedAuthUserId===authId;
    const readLibrary=async(e:unknown)=>{
     const id=owner(e)?authId:otherAuthId,sub=owner(e)?subjectId:otherSubjectId;
     const rows=await scoped(id).query('select * from public.qry_saju_narrative_owned_library_v1($1::uuid)',[sub]);
     return Promise.all(rows.rows.map(async row=>{
      const target=row.chapter_id===null?base:{kind:'chapter' as const,chapterId:String(row.chapter_id)};
      const f=find(String(row.reading_id),row.specialty as SajuNarrativeSpecialtyIdV1,target)?.f;
      const result=f&&row.job_status==='held'?await read(f,'synthetic_fixture',id):null;
      return {readingId:row.reading_id,specialtyId:row.specialty,chapterId:row.chapter_id,jobId:row.job_id,status:result?.state==='ready'?'ready':row.job_status,purchasedAt:new Date(row.purchased_at as string).toISOString()};
     }));
    };
    const legacyMode=process.env.MYEONGHA_LEGACY_UI_FIXTURE==='explicit-local-only';
    const legacyRows=legacyMode?(await admin.query("select substring(p.idempotency_key from 8) offer,p.id::text purchase_intent_id,p.subject_id::text,s.auth_user_id::text from public.purchase_intents p join public.subjects s on s.id=p.subject_id where p.idempotency_key in ('atomic-career','atomic-business','atomic-wealth','atomic-relationship','atomic-year','atomic-month','atomic-first-counterpart','atomic-additional-counterpart','atomic-relationship-plus-first','atomic-career-economy','atomic-basic','atomic-basic-year','atomic-basic-month','atomic-basic-year-month') order by p.idempotency_key")).rows:[];
    if(legacyMode){expect(legacyRows).toHaveLength(14);expect(new Set(legacyRows.map(x=>x.subject_id)).size).toBe(1)}
    try{
     await runNarrativeUiRehearsal({
      pool:adapt(member),ownerId:legacyMode?String(legacyRows[0].auth_user_id):authId,otherId:otherAuthId,ownerSubject:legacyMode?String(legacyRows[0].subject_id):subjectId,otherSubject:otherSubjectId,
      ...(legacyMode?{legacyOrders:legacyRows.map(x=>({offer:String(x.offer),purchaseIntentId:String(x.purchase_intent_id)}))}:{}),
      active:async id=>(await admin.query("select 1 from public.subjects where auth_user_id=$1 and status='active'",[id])).rowCount===1,
      async purchase(specialty,target,readingId){
       const existing=purchased.find(x=>x.f.specialty===specialty&&JSON.stringify(x.f.target)===JSON.stringify(target)&&(target.kind==='base'||x.f.readingId===readingId));
       if(existing)throw Error('ALREADY_PURCHASED');
       purchased.push(await buy(specialty,target,readingId,true));
      },
      library:{read:readLibrary},
      reader:{async read(i){
       const f=find(i.readingId,i.specialtyId,i.target)?.f;
       return f?read(f,'synthetic_fixture',owner(i.identityEvidence)?authId:otherAuthId):{state:'not_found'};
      }},
      generation:{async request(i){
       if(!owner(i.identityEvidence))return {state:'not_found'};
       const f=find(i.readingId,i.specialtyId,i.target)?.f;if(!f)return {state:'not_found'};
       if(!await grants(f).resolve({subjectId,readingId:f.readingId,specialtyId:f.specialty,target:f.target,originatingGrantId:f.grantId}))return {state:'not_found'};
       const run=make(f,SAJU_NARRATIVE_PROMPT_VERSION_V1,{duringTransport:()=>new Promise(r=>setTimeout(r,f.specialty==='business'?30000:1800))});
       let resolveJob!:(id:string)=>void,rejectJob!:(e:unknown)=>void;
       const registered=new Promise<string>((r,j)=>{resolveJob=r;rejectJob=j});
       const task=generateSajuNarrativeSyntheticArtifactV1({...run.input,onPhase:(phase,id)=>{if(phase==='job_registered')resolveJob(id)}});
       pending.add(task);void task.then(result=>{console.log('UI_DB_GENERATION_RESULT',result.state);if(result.state==='held')rejectJob(Error(result.code));},rejectJob).finally(()=>pending.delete(task));
       const jobId=await registered;
       return {state:'queued',jobId};
      }},
      jobs:{async read(i){
       const id=owner(i.identityEvidence)?authId:otherAuthId,sub=owner(i.identityEvidence)?subjectId:otherSubjectId;
       const r=await scoped(id).query("select j.job_id::text,j.status,j.attempt,j.failure_code,(select a.artifact_id::text from public.saju_narrative_artifacts_v1 a where a.job_id=j.job_id and a.status='ready' limit 1) artifact_id from public.saju_narrative_generation_jobs_v1 j where j.subject_id=$1 and j.job_id=$2",[sub,i.jobId]);
       const row=r.rows[0];if(!row)return {state:'not_found'};
       return {state:'found',jobId:String(row.job_id),status:row.status as 'ready',attempt:Number(row.attempt),failureCode:row.failure_code as string|null,artifactId:row.artifact_id as string|null};
      }},
      async cancelChapter(){const c=purchased.find(x=>x.f.target.kind==='chapter');if(!c)throw Error('NO_CHAPTER');await c.cancel();},
      async cancelBase(){
        if(legacyMode){
         const order=legacyRows.find(x=>x.offer==='wealth');expect(order).toBeDefined();
         const c=await admin.connect();
         try{
          expect((await c.query('select current_database() name')).rows[0].name).toBe('myeongha_saju_sandbox_v1');
          const source=readFileSync('test/db/approved_saju_purchase_fixtures.sql','utf8').replace(/\r\n/g,'\n');
          const start=source.indexOf('create function pg_temp.approved_fixture_full_cancellation(');
          const end=source.indexOf('\n$function$;',start)+'\n$function$;'.length;
          expect(start).toBeGreaterThanOrEqual(0);expect(end).toBeGreaterThan(start);
          await c.query(source.slice(start,end));
          const receipt=await c.query('select id::text from public.commerce_receipts where purchase_intent_id=$1::uuid',[order!.purchase_intent_id]);
          expect(receipt.rows).toHaveLength(1);
          const result=await c.query('select pg_temp.approved_fixture_full_cancellation($1::uuid,clock_timestamp()) result',[receipt.rows[0].id]);
          expect(result.rows[0].result.disposition).toBe('revoked');
         }finally{c.release()}
         return;
        }
        const b=purchased.find(x=>x.f.specialty==='business'&&x.f.target.kind==='base');if(!b)throw Error('NO_BASE');await b.cancel();
       },
      async erase(){
       await Promise.all([...pending]);
       expect((await admin.query("select status from public.subjects where id=$1",[otherSubjectId])).rows[0].status).toBe('active');
       await admin.query("update public.outbox_events set status='processed',processed_at=coalesce(processed_at,clock_timestamp()),locked_at=null,lock_owner=null,lease_expires_at=null where status<>'processed'");
       const deletionJobId=randomUUID(),outboxEventId=randomUUID();
       await admin.query("select * from public.cmd_start_account_deletion_v1($1::uuid,$2::uuid,$3::text,$4::uuid)",[subjectId,deletionJobId,'ui-erasure-'+deletionJobId,outboxEventId]);
       const runtime=createAccountDeletionWorkerRuntimeV1({ports:createPostgresAccountDeletionWorkerPortsV1({pool:adapt(admin)}),authDeletionPort:{async deleteUser({authUserId:target}){expect(target).toBe(authId);await admin.query('delete from auth.users where id=$1',[target]);return {outcome:'deleted' as const}}}});
       const result=await runtime.run({outboxEventId,lockOwner:'ui-erasure-'+randomUUID(),leaseExpiresAt:new Date(Date.now()+120000).toISOString()});
       expect(result.worker).toMatchObject({status:'completed',dbFinalizerInvoked:true,authDeletionInvoked:true});
       expect((await admin.query('select count(*)::int n from public.saju_narrative_artifacts_v1 where subject_id=$1',[subjectId])).rows[0].n).toBe(0);
       expect((await admin.query('select count(*)::int n from public.saju_narrative_generation_jobs_v1 where subject_id=$1',[subjectId])).rows[0].n).toBe(0);
       expect((await admin.query("select status from public.subjects where id=$1",[otherSubjectId])).rows[0].status).toBe('active');
       expect((await admin.query('select 1 from auth.users where id=$1',[otherAuthId])).rowCount).toBe(1);
       console.log('UI_DB_ERASURE_VERIFIED');
      },
      async audit(){
       const rows=await admin.query("select count(*)::int as artifacts,count(*) filter(where body_ciphertext is not null and body_auth_tag is not null and key_ref is not null)::int as encrypted,count(*) filter(where metadata_jsonb ? 'validatedSections')::int as plaintext from public.saju_narrative_artifacts_v1 where subject_id=$1",[subjectId]);
       return {...rows.rows[0],dispatches,grants:purchased.length};
      }
     });
    }finally{await Promise.allSettled([...pending]);}
    return;
   }
   const results=[];
   const unboughtChapter={kind:'chapter',chapterId:'wealth.accumulate'} as const;
   const unboughtOffer=await seed('wealth',unboughtChapter);
   const unboughtArgs={pool:adapt(member),verifiedEvidence:identity,mode,offerId:unboughtOffer,recordId,idempotencyKey:randomUUID()};
   await expect(admitSajuNarrativePurchaseV1({...unboughtArgs,baseReadingId:randomUUID()})).rejects.toThrow('NARRATIVE_BASE_PURCHASE_REQUIRED');
   for(const p of SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1)results.push(await buy(p.specialtyId,base));
   expect(results).toHaveLength(9);
   const wealth=results.find(r=>r.f.specialty==='wealth')!;
   const business=results.find(r=>r.f.specialty==='business')!;
   await expect(admitSajuNarrativePurchaseV1({...unboughtArgs,baseReadingId:business.f.readingId})).rejects.toThrow('NARRATIVE_BASE_PURCHASE_REQUIRED');
   expect(await grants(wealth.f).resolve({subjectId,readingId:wealth.f.readingId,specialtyId:'wealth',target:chapter,originatingGrantId:wealth.f.grantId})).toBeNull();
   const add=await buy('wealth',chapter,wealth.f.readingId);
   expect(add.f.grantId).not.toBe(wealth.f.grantId);
   expect(await grants(add.f).resolve({subjectId,readingId:add.f.readingId,specialtyId:'wealth',target:unboughtChapter,originatingGrantId:add.f.grantId})).toBeNull();
   expect(await grants(add.f).resolve({subjectId,readingId:add.f.readingId,specialtyId:'wealth',target:base,originatingGrantId:add.f.grantId})).toBeNull();
   expect((await read({...add.f,target:unboughtChapter})).state).toBe('not_found');
   await add.cancel();
   expect((await read(wealth.f)).state).toBe('ready');
   await wealth.cancel();
   expect((await read(fixtures.find(f=>f.specialty==='wealth'&&f.legacy)!)).state).toBe('ready');
   const heldOffer=await seed('health',{kind:'chapter',chapterId:'health.sleep'},false);
   await expect(admitSajuNarrativePurchaseV1({pool:adapt(member),verifiedEvidence:identity,mode,offerId:heldOffer,recordId,baseReadingId:randomUUID(),idempotencyKey:randomUUID()})).rejects.toThrow('NARRATIVE_OFFER_HELD');
  }finally{await commerce.end();}
 }
 if(process.env.MYEONGHA_V3_CAPACITY_TRIAL==='explicit-local-only')it('V3 capacity trial twenty queued two issued',()=>verifiedCommerceFixture(false,true,true),1800000);
 if(process.env.MYEONGHA_INDEPENDENT_EDITORIAL_PG==='explicit-local-only')it('V11 independent editorial paid issuance',()=>verifiedCommerceFixture(false,true,true),1800000);
 if(process.env.MYEONGHA_V3_RETENTION_POLICY==='1')it('V11 checkout retention policy linkage',()=>verifiedCommerceFixture(false,true,true,true),process.env.MYEONGHA_V3_CHECKOUT_FINAL==='1'?600000:90000);
 it('issues nine new base purchases and an independent chapter through verified Commerce, replays and revokes exact grants',()=>verifiedCommerceFixture(),60000);
 if(process.env.MYEONGHA_EXPERT_V11_DB==='explicit-local-only')it('V11 actual engine purchase archive',()=>verifiedCommerceFixture(false,true),240000);
 if(process.env.MYEONGHA_EXPERT_V11_FOUNDATION_PG==='explicit-local-only')it('V11 foundation PG pair issuance and recovery',()=>verifiedCommerceFixture(false,true,true),600000);
 if(process.env.MYEONGHA_EXPERT_V11_USER_UI==='explicit-local-only')it('V11 foundation live user surfaces',()=>verifiedCommerceFixture(true,true,true),1800000);
  if(process.env.MYEONGHA_LOCAL_NARRATIVE_REHEARSAL==='explicit-local-only')it('live UI to DB narrative rehearsal',()=>verifiedCommerceFixture(true),process.env.MYEONGHA_LEGACY_UI_FIXTURE==='explicit-local-only'?1200000:600000);
 it('runs the real account-deletion worker and erases narrative bodies while retaining anonymized cost evidence',async()=>{
  const f=fixtures[0]!;
  const attemptsBefore=await admin.query("select count(*)::int n from narrative_cost_private.attempts_v1 where job_id in(select job_id from public.saju_narrative_generation_jobs_v1 where subject_id=$1)",[subjectId]);
  const budgetBefore=await admin.query("select reserved_micro_usd::text reserved,spent_micro_usd::text spent from narrative_cost_private.budget_v1 where id");
  await admin.query("update public.outbox_events set status='processed',processed_at=coalesce(processed_at,clock_timestamp()),locked_at=null,lock_owner=null,lease_expires_at=null where status<>'processed'");
  const deletionJobId=randomUUID(),outboxEventId=randomUUID(),lockOwner='narrative-erasure-'+randomUUID();
  const started=await admin.query("select * from public.cmd_start_account_deletion_v1($1::uuid,$2::uuid,$3::text,$4::uuid)",[subjectId,deletionJobId,'narrative-erasure-'+deletionJobId,outboxEventId]);
  expect(started.rows[0]).toMatchObject({deletion_job_id:deletionJobId,deletion_job_status:'running',replayed:false});
  expect((await read(f)).state).toBe('not_found');
  let authDeleteCalls=0;
  const runtime=createAccountDeletionWorkerRuntimeV1({
   ports:createPostgresAccountDeletionWorkerPortsV1({pool:adapt(admin)}),
   authDeletionPort:{async deleteUser({authUserId:target}){expect(target).toBe(authId);authDeleteCalls++;await admin.query('delete from auth.users where id=$1',[target]);return {outcome:'deleted' as const};}},
  });
  const result=await runtime.run({outboxEventId,lockOwner,leaseExpiresAt:new Date(Date.now()+120000).toISOString()});
  expect(result.worker).toMatchObject({status:'completed',dbFinalizerInvoked:true,authDeletionInvoked:true,authDeletionOutcome:'deleted',completionInvoked:true});
  expect(authDeleteCalls).toBe(1);
  const subject=await admin.query("select status,auth_user_id::text from public.subjects where id=$1",[subjectId]);
  expect(subject.rows[0]).toEqual({status:'deleted',auth_user_id:null});
  expect((await admin.query('select count(*)::int n from commerce_saju_private.narrative_purchase_scope_v1 where subject_id=$1',[subjectId])).rows[0].n).toBe(0);
  const deletion=await admin.query("select status,finalization_policy_version,db_finalized_at is not null finalized from public.data_deletion_jobs where id=$1",[deletionJobId]);
  expect(deletion.rows[0]).toEqual({status:'completed',finalization_policy_version:'account-deletion-finalization-v1',finalized:true});
  const jobs=await admin.query("select count(*)::int n from public.saju_narrative_generation_jobs_v1 where subject_id=$1",[subjectId]);
  const artifacts=await admin.query("select count(*)::int n from public.saju_narrative_artifacts_v1 where subject_id=$1",[subjectId]);
  expect(jobs.rows[0].n).toBe(0);expect(artifacts.rows[0].n).toBe(0);
  const retained=await admin.query("select count(*)::int total,count(*) filter(where job_id is null)::int detached,count(*) filter(where erasure_job_ref ~ '^[a-f0-9]{64}$')::int anonymized,count(*) filter(where dispatch='unknown' and state='reserved')::int unknown_reserved from narrative_cost_private.attempts_v1 where erasure_job_ref is not null");
  expect(retained.rows[0]).toMatchObject({total:attemptsBefore.rows[0].n,detached:attemptsBefore.rows[0].n,anonymized:attemptsBefore.rows[0].n,unknown_reserved:2});
  const budgetAfter=await admin.query("select reserved_micro_usd::text reserved,spent_micro_usd::text spent from narrative_cost_private.budget_v1 where id");
  expect(budgetAfter.rows[0]).toEqual(budgetBefore.rows[0]);
  const auth=await admin.query("select count(*)::int n from auth.users where id=$1",[authId]);expect(auth.rows[0].n).toBe(0);
  const other=await admin.query("select status,auth_user_id::text from public.subjects where id=$1",[otherSubjectId]);
  expect(other.rows[0]).toEqual({status:'active',auth_user_id:otherAuthId});
  const event=await admin.query("select status from public.outbox_events where id=$1",[outboxEventId]);expect(event.rows[0].status).toBe('processed');
 });
});

it.skipIf(!enabled||!crashChild)('isolated generation crash child checkpoint',async()=>{
 const x=JSON.parse(crashChild!);
 const pointer=process.env.MYEONGHA_NARRATIVE_FIXTURE_FILE!;
 const cfg=JSON.parse(readFileSync(pointer,'utf8'));
 if(!/^myeongha-narrative-fixture-[a-f0-9]{12}$/.test(cfg.name)||cfg.database!=='myeongha_saju_sandbox_v1'||x.db!==cfg.database||!/^crash-[a-f0-9-]{36}\.json$/.test(x.marker.split(/[\\/]/).pop())||dirname(x.marker)!==dirname(pointer))throw Error('CRASH_CHILD_FIXTURE_INVALID');
 if(!['default','desktop-linux'].includes(docker(['context','show'])))throw Error('CRASH_CHILD_NONLOCAL_DOCKER');
 const info=JSON.parse(docker(['inspect',cfg.name]))[0];
 if(info.Config.Labels['myeongha.narrative']!=='disposable-local-only'||info.NetworkSettings.Ports['5432/tcp'][0].HostIp!=='127.0.0.1'||Number(info.NetworkSettings.Ports['5432/tcp'][0].HostPort)!==x.port)throw Error('CRASH_CHILD_UNSAFE_TARGET');
 port=x.port;dbname=x.db;subjectId=x.fixture.subjectId;authId=x.fixture.authId;
 member=pool('narrative_fixture_member',x.memberPassword);worker=pool('narrative_fixture_worker',x.workerPassword);
 if(x.phase==='read_rotated'){
  try{const keys=createSajuNarrativeEnvironmentKeyProviderV1({MYEONGHA_SAJU_NARRATIVE_ARTIFACT_ACTIVE_KEY_REF:'fixture-key-2',MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEYRING_JSON:x.keyring});
   expect((await read(x.fixture,'synthetic_fixture',authId,keys)).state).toBe('ready');
   expect((await read(x.rotated,'synthetic_fixture',authId,keys)).state).toBe('ready');
  }finally{await member.end();await worker.end();}return;
 }
 const checkpoint=async(phase:string)=>{
  if(x.phase!==phase)return;
  writeFileSync(x.marker,JSON.stringify({phase,pid:process.pid}),{flag:'wx'});
  await new Promise<void>(()=>{});
 };
 const h=make(x.fixture,SAJU_NARRATIVE_PROMPT_VERSION_V1,{duringTransport:()=>checkpoint('provider_in_flight')});
 const keyProvider=createSajuNarrativeEnvironmentKeyProviderV1({MYEONGHA_SAJU_NARRATIVE_ARTIFACT_ACTIVE_KEY_REF:'fixture-key-1',MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEYRING_JSON:x.keyring});
 const repo={...h.input.repository};
 if(x.phase==='artifact_insert_uncommitted'){
  const sql:SajuNarrativeSqlClientV1={async query<R extends Record<string,unknown>>(query:string,values?:readonly unknown[]){
   return executePostgresSubjectTransactionV1({pool:adapt(member),verifiedEvidence:{kind:'member',verifiedAuthUserId:authId},execute:async({client})=>{
    const result=await client.query<R>(query,values);
    if(query.startsWith('insert into public.saju_narrative_artifacts_v1')&&result.rows.length===1)await checkpoint('artifact_insert_uncommitted');
    return result;
   }});
  }};
  const real=new PostgresSajuNarrativeArtifactRepositoryV1(sql,true);
  repo.saveArtifact=i=>real.saveArtifact(i);
 }
 try{
  await generateSajuNarrativeSyntheticArtifactV1({...h.input,keyProvider,repository:repo,onPhase:(phase)=>checkpoint(phase)});
  throw Error('EXPECTED_CRASH_CHECKPOINT_NOT_REACHED');
 }finally{await member.end();await worker.end();}
},60000);


it.skipIf(!enabled||!handoffCrashChild)('isolated v3 handoff crash child checkpoint',async()=>{
 const x=JSON.parse(handoffCrashChild!);
 const pointer=process.env.MYEONGHA_NARRATIVE_FIXTURE_FILE!;
 const cfg=JSON.parse(readFileSync(pointer,'utf8'));
 if(!/^myeongha-narrative-fixture-[a-f0-9]{12}$/.test(cfg.name)||cfg.database!=='myeongha_saju_sandbox_v1'||x.db!==cfg.database||!/^crash-[a-f0-9-]{36}\.json$/.test(x.marker.split(/[\\/]/).pop())||dirname(x.marker)!==dirname(pointer)||process.env.MYEONGHA_V3_DURABLE_HANDOFF_TRIAL!=='explicit-local-only')throw Error('HANDOFF_CRASH_FIXTURE_INVALID');
 if(!['default','desktop-linux'].includes(docker(['context','show'])))throw Error('HANDOFF_CRASH_NONLOCAL_DOCKER');
 const info=JSON.parse(docker(['inspect',cfg.name]))[0];
 if(info.Config.Labels['myeongha.narrative']!=='disposable-local-only'||info.NetworkSettings.Ports['5432/tcp'][0].HostIp!=='127.0.0.1'||Number(info.NetworkSettings.Ports['5432/tcp'][0].HostPort)!==x.port)throw Error('HANDOFF_CRASH_UNSAFE_TARGET');
 port=x.port;dbname=x.db;
 const wp=pool('expert_v11_fixture_worker',x.workerPassword);
 try{
  const {ExpertV11V3Postgres}=await import('./saju-expert-v11-v3-postgres.js');
  const {ExpertV11V3Worker}=await import('./saju-expert-v11-v3-worker.js');
  const {loadPinnedExpertV11V3,v3Trust}=await import('./saju-expert-v11-v3-adapter.js');
  const source=createPrivateKey(x.sourceKey),request=createPrivateKey(x.requestKey),issuer=createPrivateKey(x.issuerKey);
  const keys=createSajuNarrativeEnvironmentKeyProviderV1({MYEONGHA_SAJU_NARRATIVE_ARTIFACT_ACTIVE_KEY_REF:'capacity-fixture',MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEYRING_JSON:x.keyring});
  const worker=new ExpertV11V3Worker(new ExpertV11V3Postgres(wp,'worker'),{
   engine:loadPinnedExpertV11V3(),trust:v3Trust(createPublicKey(source),createPublicKey(request)),keys,engineSigningKey:source,requestSigningKey:request,issuer:{id:'isolated-myeongha-v3-service',signingKey:issuer,verificationKey:createPublicKey(issuer)},
   checkpoint:async(boundary,job)=>{
    if(boundary!=='archive-committed')return;
    writeFileSync(x.marker,JSON.stringify({pid:process.pid,phase:boundary,jobId:job.id,lease:job.lease}),{flag:'wx',mode:0o600});
    await new Promise<void>(()=>{});
   },
  });
  await worker.runOnce('calculate');
  throw Error('HANDOFF_CRASH_CHECKPOINT_NOT_REACHED');
 }finally{await wp.end();}
},240000);
