import { readFileSync,writeFileSync,unlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
const longScope=process.env.MYEONGHA_V3_LONG_SCOPE;
if(longScope!==undefined&&(!['single','pair'].includes(longScope)||process.env.MYEONGHA_V3_CRASH_MATRIX==='1'||process.env.MYEONGHA_V3_ERASURE_SHORT==='1'))throw Error('V3_LONG_SCOPE_INVALID');
const nonce=randomBytes(5).toString('hex');
const testPath='apps/api/src/saju-narrative-v3-pg-'+nonce+'.test.ts';
const helperPath='scripts/local/v3-pg-fixture-'+nonce+'.ts';
const runnerPath='scripts/local/v3-pg-runner-'+nonce+'.mjs';
const files=[testPath,helperPath,runnerPath],created=[];
const read=f=>readFileSync(f,'utf8').replace(/\r\n/g,'\n');
function replace(s,a,b){if(s.split(a).length!==2)throw Error('V3_FIXTURE_ANCHOR_CHANGED: '+a.slice(0,100));return s.replace(a,b)}
function write(f,s){writeFileSync(f,s,{flag:'wx'});created.push(f)}
try{
 let test=read('apps/api/src/saju-narrative-postgres-integration-v1.test.ts');
 test=replace(test,"../../../scripts/local/verify-saju-expert-v11-foundation-pg.js","../../../"+helperPath.replace(/\.ts$/,'.js'));
 test=replace(test,"const basePurchase=await buy('romance',base,undefined,true);","const basePurchase=await buy('marriage',base,undefined,true);");
 test=replace(test,"const pairPurchase=await buy('romance',{kind:'chapter',chapterId:'romance.develop'},basePurchase.f.readingId,true);","const pairPurchase=await buy('marriage',{kind:'chapter',chapterId:'marriage.conjugal'},basePurchase.f.readingId,true);");
 test=replace(test,"const singlePurchase=await buy('wealth',base,undefined,true);","const wealthBase=await buy('wealth',base,undefined,true);\n     const singlePurchase=await buy('wealth',{kind:'chapter',chapterId:'wealth.invest'},wealthBase.f.readingId,true);");
 const start=test.indexOf('     const deletionJobId=randomUUID(),outboxEventId=randomUUID();',test.indexOf('const preservation=await verifyExpertV11FoundationPg'));
 const end=test.indexOf('     return;\n    }\n    const person=',start);
 if(start<0||end<start)throw Error('V3_FIXTURE_ERASURE_BOUNDARY_CHANGED');
 const preservedStart=test.indexOf("     expect((await admin.query('select id::text from expert_v11_foundation_private.job')).rows)",start);
 if(preservedStart<start||preservedStart>=end)throw Error('V3_FIXTURE_ERASURE_ASSERTIONS_CHANGED');
 test=test.slice(0,preservedStart)+"     for(const table of ['job','pair_consent','v3_attempt','v3_archive','v3_file','v3_file_part','artifact'])expect((await admin.query('select count(*)::int n from expert_v11_foundation_private.'+table)).rows[0].n).toBe(0);\n     expect((await admin.query(\"select status from public.subjects where id=$1\",[otherSubjectId])).rows[0].status).toBe('active');\n     console.log('V3_PG_ERASURE_PASS');\n"+test.slice(end);
 test=replace(test,"'V11 foundation PG pair issuance and recovery',()=>verifiedCommerceFixture(false,true,true),600000","'V3 archive PG isolated rehearsal',()=>verifiedCommerceFixture(false,true,true),"+(longScope?7200000:1200000));
 let helper=read('scripts/local/verify-saju-expert-v11-foundation-pg.ts');
 helper=replace(helper,"values($1,$2,$3,$4,$5,$6,'romantic_partner')","values($1,$2,$3,$4,$5,$6,'married_couple')");
 const hstart=helper.indexOf('  const makeSpec =');
 const hend=helper.lastIndexOf('  } finally');
 if(hstart<0||hend<hstart)throw Error('V3_FIXTURE_HELPER_BOUNDARY_CHANGED');
 // Reuse original restricted role and paired birth setup; v3 exercise is a separate module.
 helper=helper.slice(0,hstart)+
 "  if(!apiPool||!workerPool)throw Error('V3_FIXTURE_ROLES_REQUIRED');\n  const {verifyV3ArchivePg}=await import('./verify-saju-expert-v11-v3-pg.js');\n  if(process.env.MYEONGHA_V3_CRASH_MATRIX==='1'){const {verifyV3ActualCrashPg}=await import('./verify-saju-expert-v11-v3-crash-pg.js');await verifyV3ActualCrashPg({...input,apiPool,targetRevision,consentId,workerPassword});}else await verifyV3ArchivePg({...input,apiPool,workerPool,targetRevision,consentId});\n  return;\n"+helper.slice(hend);
 let runner=read('scripts/local/run-narrative-postgres-integration-v1.mjs');
 runner=replace(runner,"  run(process.execPath,['node_modules/typescript/bin/tsc','-p','tsconfig.build.json']);","  stdin(\"set myeongha.expert_v11_fixture='explicit-local-only';\\n\\\\i /app/docs/operations/candidates/2600_saju_expert_v11_v3_disk_archive.sql\\n\");");
 runner=replace(runner,"'saju-narrative-postgres-integration-v1','--reporter=default'","'"+testPath+"','--reporter=default'");
 runner=replace(runner,"'V11 foundation PG pair issuance and recovery'","'V3 archive PG isolated rehearsal'");
 if(process.env.MYEONGHA_V3_RETENTION_ONLY==='1')runner=replace(runner,'MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,','MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,MYEONGHA_V3_RETENTION_ONLY:\'1\',');
 if(process.env.MYEONGHA_V3_RETENTION_RECOVERY_ONLY==='1'){
  if(process.env.MYEONGHA_V3_RETENTION_ONLY!=='1')throw Error('RETENTION_RECOVERY_ONLY_REQUIRES_RETENTION');
  runner=replace(runner,'MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,','MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,MYEONGHA_V3_RETENTION_RECOVERY_ONLY:\'1\',');
 }
 if(process.env.MYEONGHA_V3_ERASURE_SHORT==='1')runner=replace(runner,'MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,','MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,MYEONGHA_V3_ERASURE_SHORT:\'1\',');
 if(process.env.MYEONGHA_V3_CRASH_MATRIX==='1')runner=replace(runner,'MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,','MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,MYEONGHA_V3_CRASH_MATRIX:\'1\',');
 if(process.env.MYEONGHA_V3_DB_WRITE_CRASH==='1'){
  if(process.env.MYEONGHA_V3_CRASH_MATRIX!=='1'||longScope)throw Error('V3_DB_CRASH_MODE_INVALID');
  runner=replace(runner,'MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,','MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,MYEONGHA_V3_DB_WRITE_CRASH:\'1\',');
 }
 if(longScope)runner=replace(runner,'MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,','MYEONGHA_NARRATIVE_FIXTURE_FILE:pointer,MYEONGHA_V3_LONG_SCOPE:'+JSON.stringify(longScope)+',');
 if(!/timeout:foundationUi[^;]+\?360000:180000/.test(runner))throw Error('V3_FIXTURE_TIMEOUT_ANCHOR'); runner=runner.replace(/timeout:foundationUi[^;]+\?360000:180000/,'timeout:'+(longScope?7260000:1260000));
 write(testPath,test);write(helperPath,helper);write(runnerPath,runner);
 const result=spawnSync(process.execPath,[runnerPath,'--expert-v11-roles'],{stdio:'inherit'});
 if(result.status!==0)throw Error('V3_ISOLATED_PG_FAILED');
 console.log('V3_ISOLATED_PG_EXIT=0');
}finally{for(const f of created)unlinkSync(f)}
