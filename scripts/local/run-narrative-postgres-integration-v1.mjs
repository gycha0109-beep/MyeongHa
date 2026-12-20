import {execFileSync,spawnSync} from 'node:child_process';
import {legacyUiFixture} from './narrative-legacy-ui-fixture.mjs';
import {randomBytes} from 'node:crypto';
import {createServer} from 'node:net';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
const root=process.cwd();
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(PATH|PATHEXT|SYSTEMROOT|WINDIR|TEMP|TMP|USERPROFILE|HOME|APPDATA|LOCALAPPDATA|COMSPEC|SYSTEMDRIVE|PROGRAMFILES|PROGRAMFILES\(X86\)|ANDROID_AVD_HOME|MYEONGHA_REUSE_ANDROID_EMULATOR|MYEONGHA_STOP_REUSED_ANDROID_EMULATOR)$/i.test(k)));
const v3Ui=process.argv.includes('--expert-v11-v3-ui');
const manualUi=process.argv.includes('--manual-editorial-ui');
if(manualUi){
 if(!v3Ui||!process.argv.includes('--editorial-ui')||!process.argv.includes('--retention-ui')||process.argv.includes('--editorial-transport-fixture'))throw Error('MANUAL_EDITORIAL_REAL_PROVIDER_REQUIRED');
 env.MYEONGHA_MANUAL_EDITORIAL_UI='explicit-local-only';
 if(process.env.MYEONGHA_SEED_LIBRARY==='explicit-local-only')env.MYEONGHA_SEED_LIBRARY='explicit-local-only';
 env.MYEONGHA_V3_BOUNDED_RESOURCE_TRIAL='explicit-local-only';
 env.MYEONGHA_V3_PREPARED_WRITING_TRIAL='explicit-local-only';
}
const retentionUi=process.argv.includes('--retention-ui');
const editorialUi=process.argv.includes('--editorial-ui');
const independentUi=process.argv.includes('--independent-editorial-ui');
if(independentUi&&!editorialUi)throw Error('INDEPENDENT_UI_REQUIRES_EDITORIAL');
if(independentUi)env.MYEONGHA_INDEPENDENT_EDITORIAL_UI='explicit-local-only';
const editorialMock=process.argv.includes('--editorial-transport-fixture');
if(editorialMock&&!editorialUi)throw Error('EDITORIAL_TRANSPORT_REQUIRES_UI');
if(editorialUi&&(!retentionUi||!v3Ui))throw Error('EDITORIAL_UI_REQUIRES_V3_RETENTION');
if(editorialUi){
 env.MYEONGHA_CUSTOMER_EDITORIAL_UI='explicit-local-only';
 if(editorialMock){
  env.MYEONGHA_EDITORIAL_TRANSPORT_FIXTURE='explicit-synthetic-only';
  if(process.env.MYEONGHA_V3_BOUNDED_RESOURCE_TRIAL==='explicit-local-only')env.MYEONGHA_V3_BOUNDED_RESOURCE_TRIAL='explicit-local-only';
 }
 else{
  if(!process.env.OPENROUTER_API_KEY||!Number.isSafeInteger(Number(process.env.MYEONGHA_EDITORIAL_JOB_BUDGET_MICRO_USD))||Number(process.env.MYEONGHA_EDITORIAL_JOB_BUDGET_MICRO_USD)<=0)throw Error('EDITORIAL_EXPLICIT_PROVIDER_BUDGET_REQUIRED');
  env.OPENROUTER_API_KEY=process.env.OPENROUTER_API_KEY;
  env.MYEONGHA_EDITORIAL_JOB_BUDGET_MICRO_USD=process.env.MYEONGHA_EDITORIAL_JOB_BUDGET_MICRO_USD;
 }
 for(const name of ['MYEONGHA_READING_PDF_FONT','MYEONGHA_EDITORIAL_BROWSER_PATH','MYEONGHA_EXPERT_V11_V3_ROOT','MYEONGHA_REHEARSAL_CHART_SAJU_ROOT'])if(process.env[name])env[name]=process.env[name];
}
if(retentionUi&&!v3Ui)throw Error('RETENTION_UI_REQUIRES_V3');
const foundationUi=process.argv.includes('--expert-v11-ui')||v3Ui;
const retentionPolicy=process.argv.includes('--retention-policy');
const independentEditorial=process.argv.includes('--independent-editorial');
const capacityTrial=process.argv.includes('--capacity-trial');
if(capacityTrial&&(foundationUi||retentionPolicy||independentEditorial))throw Error('CAPACITY_EXCLUSIVE_FIXTURE_REQUIRED');
if(capacityTrial){
 env.MYEONGHA_V3_CAPACITY_TRIAL='explicit-local-only';
 env.MYEONGHA_V3_BOUNDED_RESOURCE_TRIAL='explicit-local-only';
 env.MYEONGHA_V3_PARALLEL_TRIAL='explicit-local-only';
 // These flags are deliberately confined to the disposable capacity fixture.
 const prepared=process.env.MYEONGHA_V3_PREPARED_WRITING_TRIAL;
 if(prepared!==undefined&&prepared!=='explicit-local-only')throw Error('CAPACITY_PREPARED_FLAG_INVALID');
 if(prepared)env.MYEONGHA_V3_PREPARED_WRITING_TRIAL=prepared;
 const lanes=process.env.MYEONGHA_V3_CAPACITY_LANES??'2';
 if(!['2','3'].includes(lanes))throw Error('CAPACITY_LANES_INVALID');
 env.MYEONGHA_V3_CAPACITY_LANES=lanes;
 const pipeline=process.env.MYEONGHA_V3_CAPACITY_PIPELINE_TRIAL;
 if(pipeline!==undefined&&pipeline!==''&&(pipeline!=='explicit-local-only'||lanes!=='3'))throw Error('CAPACITY_PIPELINE_FLAG_INVALID');
 if(pipeline)env.MYEONGHA_V3_CAPACITY_PIPELINE_TRIAL=pipeline;

 env.MYEONGHA_CUSTOMER_EDITORIAL_UI='explicit-local-only';
 env.MYEONGHA_EDITORIAL_TRANSPORT_FIXTURE='explicit-synthetic-only';
}
if(independentEditorial&&(foundationUi||retentionPolicy||editorialUi||!process.env.MYEONGHA_READING_PDF_FONT))throw Error('INDEPENDENT_EDITORIAL_EXCLUSIVE_FIXTURE_REQUIRED');
if(independentEditorial){
 env.MYEONGHA_INDEPENDENT_EDITORIAL_PG='explicit-local-only';
 env.MYEONGHA_READING_PDF_FONT=process.env.MYEONGHA_READING_PDF_FONT;
 if(process.env.MYEONGHA_EXPERT_V11_V3_ROOT)env.MYEONGHA_EXPERT_V11_V3_ROOT=process.env.MYEONGHA_EXPERT_V11_V3_ROOT;
}
const combinedFinal=process.argv.includes('--combined-retention-final');
const finalCheckout=process.argv.includes('--retention-checkout-final');
if(finalCheckout&&!retentionPolicy)throw Error('CHECKOUT_FINAL_REQUIRES_POLICY');
const transientEvidence=process.argv.includes('--transient-evidence')||manualUi;
if(transientEvidence&&(!finalCheckout&&!independentEditorial&&!independentUi||combinedFinal))throw Error('TRANSIENT_EVIDENCE_REQUIRES_ISOLATED_NEW_CHECKOUT');
if(transientEvidence)env.MYEONGHA_TRANSIENT_EVIDENCE='explicit-local-only';
if(manualUi)env.MYEONGHA_CUSTOMER_RETRY='explicit-local-only';
const temporalPolicy=process.argv.includes('--temporal-retention-policy');
const temporalSigned=process.argv.includes('--temporal-signed');
if(temporalSigned&&!temporalPolicy)throw Error('TEMPORAL_SIGNED_REQUIRES_POLICY');
if(combinedFinal&&(!temporalPolicy||!temporalSigned||!process.argv.includes('--temporal-legal')))throw Error('COMBINED_REQUIRES_SIGNED_TEMPORAL_AND_LEGAL');
const foundationRoles=process.argv.includes('--expert-v11-roles')||v3Ui||retentionPolicy||independentEditorial||capacityTrial;
const foundation=process.argv.includes('--expert-v11-foundation')||foundationUi||foundationRoles;
const run=(cmd,args,opts={})=>execFileSync(cmd,args,{cwd:root,env,encoding:'utf8',maxBuffer:32*1024*1024,timeout:180000,...opts});
const docker=(...args)=>run('docker',args);
const context=docker('context','show').trim();
const endpoint=JSON.parse(docker('context','inspect',context))[0]?.Endpoints?.docker?.Host;
if(!['desktop-linux','default'].includes(context)||! /^(npipe:|unix:)/.test(endpoint??''))throw Error('LOCAL_DOCKER_REQUIRED');
const name='myeongha-narrative-fixture-'+randomBytes(6).toString('hex');
const password=randomBytes(24).toString('hex');
const database='myeongha_saju_sandbox_v1';
const dir=mkdtempSync(join(tmpdir(),'narrative-isolated-'));
const pointer=join(dir,'fixture.json');
let created=false;
// A fixed loopback port is required across container restarts; the bind itself remains Docker's collision check.
const probe=createServer();
await new Promise((ok,fail)=>{probe.once('error',fail);probe.listen(0,'127.0.0.1',ok)});
const fixturePort=probe.address().port;
await new Promise((ok,fail)=>probe.close(e=>e?fail(e):ok()));
const psql=(file)=>docker('exec','-w','/app',name,'psql','-X','-U','postgres','-d',database,'-v','ON_ERROR_STOP=1','-f',file);
const stdin=(sql)=>run('docker',['exec','-i','-w','/app',name,'psql','-X','-U','postgres','-d',database,'-v','ON_ERROR_STOP=1','-f','-'],{input:sql});
try{
 docker('run','--pull','never','-d','--name',name,'--label','myeongha.narrative=disposable-local-only','-p','127.0.0.1:'+fixturePort+':5432','-e','POSTGRES_PASSWORD='+password,'-e','POSTGRES_DB='+database,'-e','MYEONGHA_DISPOSABLE_SAJU14=explicit-local-only','-e','PGHOST=/var/run/postgresql','--mount','type=bind,source='+root+',target=/app,readonly','postgres:17.11');created=true;
 let ready=false;
 for(let i=0;i<40;i++){const p=spawnSync('docker',['exec',name,'pg_isready','-h','127.0.0.1','-U','postgres','-d',database],{env,stdio:'ignore'});if(p.status===0){ready=true;break;}await new Promise(r=>setTimeout(r,500));}
 if(!ready)throw Error('PG_NOT_READY');
 const binding=docker('port',name,'5432/tcp').trim();const m=/^127\.0\.0\.1:(\d+)$/.exec(binding);if(!m)throw Error('NONLOCAL_BINDING');
 writeFileSync(pointer,JSON.stringify({name,password,database,port:Number(m[1])}),{mode:0o600});
 console.log(docker('exec',name,'bash','-c',"tr -d '\\r' </app/scripts/local/install-approved-saju14-isolated-pg17.sh >/tmp/install-saju.sh; bash /tmp/install-saju.sh"));
 for(const f of ['docs/operations/candidates/2500_saju_narrative_base_grant_reader_v1.sql','apps/admin/database/operator-audit-local-v1.sql','apps/admin/database/operator-roles-offline-v1.sql','docs/operations/candidates/2510_saju_narrative_cost_and_chapter_authority_v1.sql','docs/operations/candidates/2540_saju_narrative_product_base_grant_v1.sql','docs/operations/candidates/2550_saju_narrative_commerce_scope_v1.sql','docs/operations/candidates/2520_saju_narrative_durable_recovery_v1.sql','docs/operations/candidates/2530_saju_narrative_account_erasure_v1.sql','docs/operations/candidates/2560_saju_narrative_owned_library_v1.sql','apps/admin/database/reading-ai-call-cost-offline-v1.sql']){psql('/app/'+f);console.log('APPLIED '+f);}
 const legacy=run(process.execPath,['test/db/commerce_stored_portone_hmac_lineage_pg17_generator.mjs','--fixture']);stdin(legacy);console.log('LEGACY_FIXTURE_COMMITTED');
 const legacyUi=process.argv.includes('--legacy-ui');
 const source=readFileSync(resolve(root,'test/db/commerce_approved_saju_purchase_scope_pg17.sql'),'utf8').replace(/\r\n/g,'\n');
 const a=source.indexOf('insert into public.saju_domain_runtime'),b=source.indexOf('do $disabled$');
 if(a<0||b<=a)throw Error('FIXTURE_BOUNDARY_CHANGED');
 if(temporalPolicy){
  for(const file of ['2580_saju_expert_v11_service_foundation.sql','2590_saju_expert_v11_isolated_roles.sql','2600_saju_expert_v11_v3_disk_archive.sql','2610_saju_temporal_retention_v1.sql',...(process.argv.includes('--temporal-legal')?['2620_saju_v11_checkout_legal_retention.sql']:[]),...(combinedFinal?['2630_saju_v11_legal_purge_recovery.sql']:[])])stdin("set myeongha.expert_v11_fixture='explicit-local-only';\n\\i /app/docs/operations/candidates/"+file+"\n");
  let fixture=source.slice(a,b);
  const inject=(anchor,addition)=>{if(fixture.split(anchor).length!==2)throw Error('TEMPORAL_FIXTURE_ANCHOR');fixture=fixture.replace(anchor,addition+anchor)};
  inject("    select * into strict result from commerce_saju_private.create_approved_saju_sandbox_attempt_v1(", process.argv.includes('--temporal-legal')? `    if offer_key in ('year','month') then
    if not commerce_saju_private.present_v11_retention_notice_v1(intent_id,actor,repeat('a',64),repeat('b',64)) then raise exception 'NOTICE_PRESENT';end if;
    begin
     perform commerce_saju_private.confirm_v11_retention_notice_v1(intent_id,actor,repeat('a',64),repeat('c',64));
     raise exception 'WRONG_CHALLENGE_ACCEPTED';
    exception when raise_exception then if sqlerrm<>'V11_NOTICE_DENIED' then raise;end if;end;
    begin
     perform commerce_saju_private.confirm_v11_retention_notice_v1(intent_id,gen_random_uuid(),repeat('a',64),repeat('b',64));
     raise exception 'WRONG_SUBJECT_ACCEPTED';
    exception when raise_exception then if sqlerrm<>'V11_NOTICE_DENIED' then raise;end if;end;
    begin
     perform commerce_saju_private.create_approved_saju_sandbox_attempt_v1(actor,gen_random_uuid(),intent_id,'sandbox','attempt-before-notice-'||offer_key,'sandbox-before-notice-'||offer_key);
     raise exception 'UNACKNOWLEDGED_PAYMENT_ACCEPTED';
    exception when raise_exception then if sqlerrm<>'V11_RETENTION_NOTICE_REQUIRED' then raise;end if;end;
    perform commerce_saju_private.confirm_v11_retention_notice_v1(intent_id,actor,repeat('a',64),repeat('b',64));
    end if;
` : "    if offer_key in ('year','month') then perform commerce_saju_private.record_temporal_checkout_retention_v1(intent_id,actor,'saju-v11-retention-20261206'); end if;\n");
  if(temporalSigned){
   fixture=fixture.replaceAll("'fixture-self'","'sha256:v1:"+'b'.repeat(64)+"'");
   const call="        perform pg_temp.approved_fixture_reading(actor,intent_id,offer_key);";
   if(fixture.split(call).length!==2)throw Error('TEMPORAL_SIGNED_FIXTURE_ANCHOR');
   fixture=fixture.replace(call,"        if offer_key not in ('year','month') then perform pg_temp.approved_fixture_reading(actor,intent_id,offer_key); end if;");
  }else inject("  if not exists (\n    select 1 from commerce_saju_private.approved_stored_lineage_v1(actor,reading_id,attempt_id) source", "  if exists(select 1 from commerce_saju_private.temporal_checkout_retention_v1 where purchase_intent_id=intent_id) and field in ('year','month') then\n    insert into commerce_saju_private.approved_source_issue_proofs_v1(reading_id,execution_attempt_id,subject_id,proof_envelope,accepted_at) values(reading_id,attempt_id,actor,jsonb_build_object('payload',jsonb_build_object('readerSourceHash',repeat('a',64)),'signature',repeat('A',86),'readerSource',jsonb_build_object('temporal',jsonb_build_object('calendar',jsonb_build_object('referenceDateTime',(select admission->>'periodReferenceDateTime' from commerce_saju_private.approved_purchase_scope_v1 where purchase_intent_id=intent_id),'scope',case field when 'year' then 'annual' else 'monthly' end)))),clock_timestamp());\n  end if;\n");
  console.log(stdin('begin;\n'+fixture.replace('\\ir approved_saju_purchase_fixtures.sql','\\i /app/test/db/approved_saju_purchase_fixtures.sql')+'\ncommit;\n'));
  if(temporalSigned){
   const check=spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run','apps/api/src/saju-production-reading-temporal-issue-source.test.ts','-t','real DB signed temporal delivery','--reporter=default'],{cwd:root,env:{...env,MYEONGHA_TEMPORAL_SIGNED:'explicit-local-only',...(combinedFinal?{MYEONGHA_V11_COMBINED_RECOVERY:'1'}:{}),...(process.argv.includes('--temporal-browser')?{MYEONGHA_TEMPORAL_BROWSER:'1'}:{}),...(process.argv.includes('--temporal-android')?{MYEONGHA_TEMPORAL_ANDROID:'1'}:{}),MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,MYEONGHA_READING_PDF_FONT:process.env.MYEONGHA_READING_PDF_FONT??join(env.WINDIR??'C:/Windows','Fonts','NotoSansKR-VF.ttf')},stdio:'inherit',timeout:process.argv.includes('--temporal-android')?660000:300000});
   if(check.status!==0)throw Error('TEMPORAL_SIGNED_TEST_FAILED');
  }else console.log(psql('/app/scripts/local/verify-saju-temporal-retention-pg.sql'));
  if(combinedFinal){
   const combinedEnv={...env,MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE:'explicit-local-only',MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,MYEONGHA_V3_RETENTION_POLICY:'1',MYEONGHA_V3_CHECKOUT_FINAL:'1',MYEONGHA_V11_COMBINED_RECOVERY:'1',MYEONGHA_EXPERT_V11_DB:'explicit-local-only',MYEONGHA_EXPERT_V11_FOUNDATION_PG:'explicit-local-only',MYEONGHA_EXPERT_V11_ROLES:'explicit-local-only',MYEONGHA_READING_PDF_FONT:process.env.MYEONGHA_READING_PDF_FONT??join(env.WINDIR??'C:/Windows','Fonts','NotoSansKR-VF.ttf'),NODE_OPTIONS:'--max-old-space-size=8192',...(process.env.MYEONGHA_EXPERT_V11_ROOT?{MYEONGHA_EXPERT_V11_ROOT:process.env.MYEONGHA_EXPERT_V11_ROOT}:{})};
   stdin('create role narrative_fixture_member nologin; create role narrative_fixture_worker nologin; grant execute on function public.cmd_admit_saju_narrative_purchase_v1(uuid,uuid,uuid,uuid,text) to myeongha_api_executor; grant execute on function public.internal_fulfill_verified_saju_narrative_receipt_v1(uuid), public.internal_apply_narrative_full_cancellation_v1(text,text,text,timestamptz,bigint,text,text,text,text) to myeongha_commerce_internal_executor;');
   const expert=spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run','saju-narrative-postgres-integration-v1','-t','V11 checkout retention policy linkage','--reporter=default'],{cwd:root,env:combinedEnv,stdio:'inherit',timeout:660000});
   if(expert.status!==0)throw Error('COMBINED_EXPERT_FIXTURE_FAILED');
   const replay=spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run','apps/api/src/saju-v11-combined-retention-pg.test.ts','--reporter=default'],{cwd:root,env:combinedEnv,stdio:'inherit',timeout:300000});
   if(replay.status!==0)throw Error('COMBINED_RETENTION_REPLAY_FAILED');
  }else if(process.argv.includes('--temporal-legal'))console.log(psql('/app/scripts/local/verify-saju-v11-legal-retention-pg.sql'));
  if(process.argv.includes('--temporal-recovery')){
   const check=spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run','apps/api/src/saju-temporal-retention-recovery-pg.test.ts','--reporter=default'],{cwd:root,env:{...env,MYEONGHA_TEMPORAL_RECOVERY:'explicit-local-only',MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE:'explicit-local-only',MYEONGHA_EXPERT_V11_DB:'explicit-local-only',MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer},stdio:'inherit',timeout:300000});
   if(check.status!==0)throw Error('TEMPORAL_RECOVERY_TEST_FAILED');
  }
  console.log('TEMPORAL_RETENTION_PG_EXIT=0');
 }else{
 console.log(stdin('begin;\n'+(legacyUi?legacyUiFixture(source.slice(a,b)):source.slice(a,b)).replace('\\ir approved_saju_purchase_fixtures.sql','\\i /app/test/db/approved_saju_purchase_fixtures.sql')+'\ncommit;\n'));
 stdin('create role narrative_fixture_member nologin; create role narrative_fixture_worker nologin; grant execute on function public.cmd_admit_saju_narrative_purchase_v1(uuid,uuid,uuid,uuid,text) to myeongha_api_executor; grant execute on function public.internal_fulfill_verified_saju_narrative_receipt_v1(uuid), public.internal_apply_narrative_full_cancellation_v1(text,text,text,timestamptz,bigint,text,text,text,text) to myeongha_commerce_internal_executor;');
 const ui=process.argv.includes('--ui-rehearsal')||foundationUi;
 const v11=process.argv.includes('--expert-v11')||foundation;
 if(v11)psql('/app/docs/operations/candidates/2570_saju_expert_v11_isolated_archive.sql');
 if(foundation){
  stdin("set myeongha.expert_v11_fixture='explicit-local-only';\n\\i /app/docs/operations/candidates/2580_saju_expert_v11_service_foundation.sql\n");
   if(foundationRoles)stdin("set myeongha.expert_v11_fixture='explicit-local-only';\n\\i /app/docs/operations/candidates/2590_saju_expert_v11_isolated_roles.sql\n");
  if(v3Ui||retentionPolicy||independentEditorial||capacityTrial)stdin("set myeongha.expert_v11_fixture='explicit-local-only';\n\\i /app/docs/operations/candidates/2600_saju_expert_v11_v3_disk_archive.sql\n");
  if(finalCheckout||independentEditorial||independentUi)for(const file of ['2610_saju_temporal_retention_v1.sql','2620_saju_v11_checkout_legal_retention.sql',...(independentEditorial||independentUi?['2640_saju_independent_editorial_checkout.sql']:[])])stdin("set myeongha.expert_v11_fixture='explicit-local-only';\n\\i /app/docs/operations/candidates/"+file+"\n");
  if(transientEvidence)stdin("set myeongha.expert_v11_fixture='explicit-local-only';\n\\i /app/docs/operations/candidates/2650_saju_transient_evidence_after_issue.sql\n");
  if(manualUi)stdin("set myeongha.expert_v11_fixture='explicit-local-only';\n\\i /app/docs/operations/candidates/2660_saju_editorial_customer_retry.sql\n");
  run(process.execPath,['node_modules/typescript/bin/tsc','-p','tsconfig.build.json']);
 }
 const test=spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run','saju-narrative-postgres-integration-v1','--reporter=default',...(capacityTrial?['-t','V3 capacity trial twenty queued two issued']:independentEditorial?['-t','V11 independent editorial paid issuance']:retentionPolicy?['-t','V11 checkout retention policy linkage']:foundationUi?['-t','V11 foundation live user surfaces']:foundation?['-t','V11 foundation PG pair issuance and recovery']:v11?['-t','V11 actual engine purchase archive']:ui?['-t','live UI to DB narrative rehearsal']:[])],{cwd:root,env:{...env,MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE:'explicit-local-only',MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,...(retentionPolicy?{MYEONGHA_V3_RETENTION_POLICY:'1',...(finalCheckout?{MYEONGHA_V3_CHECKOUT_FINAL:'1',MYEONGHA_READING_PDF_FONT:process.env.MYEONGHA_READING_PDF_FONT??join(env.WINDIR??'C:/Windows','Fonts','NotoSansKR-VF.ttf')}: {})}:{}),...(v11?{MYEONGHA_EXPERT_V11_DB:'explicit-local-only',NODE_OPTIONS:'--max-old-space-size=8192',...(process.env.MYEONGHA_EXPERT_V11_ROOT?{MYEONGHA_EXPERT_V11_ROOT:process.env.MYEONGHA_EXPERT_V11_ROOT}:{})}:{}),...(foundation?{MYEONGHA_EXPERT_V11_FOUNDATION_PG:'explicit-local-only'}:{}),...(foundationRoles?{MYEONGHA_EXPERT_V11_ROLES:'explicit-local-only'}:{}),...(foundationUi?{MYEONGHA_EXPERT_V11_USER_UI:'explicit-local-only',...(process.argv.includes('--android-closure')?{MYEONGHA_ANDROID_CLOSURE:'1'}:{})}:{}),...(v3Ui?{MYEONGHA_EXPERT_V11_V3_UI:'explicit-local-only',...(retentionUi?{MYEONGHA_V3_RETENTION_UI:'1'}:{}),...(process.argv.includes('--split-ui')?{MYEONGHA_V3_SPLIT_UI:'1'}:{}),...(process.argv.includes('--residual-ui')?{MYEONGHA_V3_RESIDUAL_UI:'1'}:{})}:{}),...(ui?{MYEONGHA_LOCAL_NARRATIVE_REHEARSAL:'explicit-local-only',...(legacyUi?{MYEONGHA_LEGACY_UI_FIXTURE:'explicit-local-only',...(process.argv.includes('--legacy-diagnostic')?{MYEONGHA_CLOSURE_DIAG:'1'}:{}),...(process.argv.includes('--legacy-security-only')?{MYEONGHA_CLOSURE_SECURITY_ONLY:'1'}:{})}:{})}:{})},stdio:'inherit',timeout:manualUi?0:capacityTrial||independentEditorial||foundationUi?1860000:legacyUi?1260000:ui||foundation?660000:v11?360000:180000});
 if(test.status!==0)throw Error('PG_INTEGRATION_FAILED');
 console.log('PG_INTEGRATION_EXIT=0');
 }
}finally{
 if(created){const label=JSON.parse(docker('inspect',name))[0]?.Config?.Labels?.['myeongha.narrative'];if(label==='disposable-local-only')docker('rm','-f','-v',name);}
 rmSync(dir,{recursive:true,force:true});
}
