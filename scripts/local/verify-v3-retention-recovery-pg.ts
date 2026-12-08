import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import {generateKeyPairSync,randomBytes} from 'node:crypto';
import type {Pool} from 'pg';
import {IsolatedReadingRetentionScheduler} from '../../apps/api/src/saju-v11-retention-scheduler.js';
import {captureIsolatedRetentionRecovery,reconcileIsolatedRetentionRecovery} from '../../apps/api/src/saju-v11-retention-recovery.js';

const schema='expert_v11_foundation_private';
function check(v:unknown,msg:string){if(!v)throw Error(msg)}
function dumpRestore(tables:string[],backup:string){
 const fixture=JSON.parse(readFileSync(process.env.MYEONGHA_NARRATIVE_FIXTURE_FILE!,'utf8'));
 check(fixture.database==='myeongha_saju_sandbox_v1'&&/^myeongha-narrative-fixture-[a-f0-9]{12}$/u.test(fixture.name),'RETENTION_FIXTURE_REQUIRED');
 const context=execFileSync('docker',['context','show'],{encoding:'utf8'}).trim();
 const endpoint=JSON.parse(execFileSync('docker',['context','inspect',context],{encoding:'utf8'}))[0]?.Endpoints?.docker?.Host;
 check(['desktop-linux','default'].includes(context)&&/^(npipe:|unix:)/.test(endpoint),'LOCAL_DOCKER_REQUIRED');
 const info=JSON.parse(execFileSync('docker',['inspect',fixture.name],{encoding:'utf8'}))[0];
 check(info.Config?.Labels?.['myeongha.narrative']==='disposable-local-only','RETENTION_FIXTURE_LABEL_REQUIRED');
 const file='/tmp/retention-'+backup+'-'+randomBytes(6).toString('hex')+'.dump';
 const run=(args:string[])=>execFileSync('docker',['exec',fixture.name,...args],{encoding:'utf8',timeout:60_000});
 run(['pg_dump','-U','postgres','-d',fixture.database,'--data-only','-Fc','-f',file,...tables.flatMap(t=>['-t',schema+'.'+t])]);
 return {restore:()=>run(['pg_restore','-U','postgres','-d',fixture.database,'--data-only','--exit-on-error','--single-transaction',file]),cleanup:()=>run(['rm','-f',file])};
}
export async function advanceFixtureRetention(pool:Pool,jobId:string,subjectId:string,phase:'evidence'|'report',afterRestore?:()=>Promise<void>){
 if((process.env.MYEONGHA_V3_RETENTION_UI!=='1'&&process.env.MYEONGHA_V3_RETENTION_ONLY!=='1')||process.env.NODE_ENV==='production')throw Error('RETENTION_UI_TEST_ONLY');
 const table=schema+'.v3_retention',t=await pool.query('select issued_at,evidence_deleted_at,report_deleted_at from '+table+' where job_id=$1',[jobId]);
 check(t.rows[0]?.issued_at&&!t.rows[0].report_deleted_at,'RETENTION_FIXTURE_ARTIFACT_REQUIRED');
 const keys=generateKeyPairSync('ed25519');
 const nonce=()=>randomBytes(32).toString('hex');
 const claim=async()=>{
   const h='hmac-sha256:k1:'+nonce(),hash='sha256:v1:'+nonce();
   const query='select '+schema+'.receive_v3_claim($1,$2,$3,$4,$5) claim';
   const a=(await pool.query(query,[jobId,subjectId,'not_as_described',h,hash])).rows[0].claim;
   check(a===(await pool.query(query,[jobId,subjectId,'not_as_described',h,hash])).rows[0].claim,'RETENTION_CLAIM_DUPLICATE');
   return a;
 };
 const resolve=async(id:string)=>pool.query('select '+schema+'.resolve_v3_claim($1,$2)',[jobId,id]);
 if(phase==='evidence'){
  check(!t.rows[0].evidence_deleted_at,'RETENTION_EVIDENCE_ALREADY_DELETED');
  await pool.query("update "+table+" set issued_at=statement_timestamp()-interval '2 months',evidence_expires_at=statement_timestamp()-interval '1 month',report_expires_at=statement_timestamp()+interval '10 months' where job_id=$1",[jobId]);
 }else{
  check(t.rows[0].evidence_deleted_at,'RETENTION_EVIDENCE_NOT_DELETED');
  await pool.query("update "+table+" set issued_at=statement_timestamp()-interval '1 year 1 day',evidence_expires_at=statement_timestamp()-interval '11 months 1 day',report_expires_at=statement_timestamp()-interval '1 day' where job_id=$1",[jobId]);
 }
 const files=phase==='evidence'?['v3_archive','v3_file','v3_file_part']:['artifact'];
 const b=dumpRestore(files,phase);
 try{
  const id=await claim();
  const held=await new IsolatedReadingRetentionScheduler(pool).tick();
  check(held.deletion.evidence_count===0&&held.deletion.report_count===0,'RETENTION_OPEN_CLAIM_NOT_HELD');
  await resolve(id);await resolve(id);
  // New scheduler instance represents a restart; due work comes from the database, not process state.
  const deleted=await new IsolatedReadingRetentionScheduler(pool).tick();
  check(deleted.deletion[phase==='evidence'?'evidence_count':'report_count']===1,'RETENTION_SCHEDULED_DELETE_FAILED');
  const capture=await captureIsolatedRetentionRecovery(pool,keys.privateKey);
  check(capture.payload.rows.some(r=>r.jobId===jobId),'RETENTION_TOMBSTONE_MISSING');
  b.restore();
  // Replay the older retention markers alongside the restored table data.
  await pool.query('update '+table+' set '+(phase==='evidence'?'evidence_deleted_at':'report_deleted_at')+'=null where job_id=$1',[jobId]);
  if(afterRestore)await afterRestore();
  const bad={...capture,signature:'bad'};
  let rejected=false;try{await reconcileIsolatedRetentionRecovery(pool,bad,keys.publicKey,capture.payload.capturedAt)}catch{rejected=true}
  check(rejected,'RETENTION_UNTRUSTED_RECOVERY_ACCEPTED');
  await reconcileIsolatedRetentionRecovery(pool,capture,keys.publicKey,capture.payload.capturedAt);
  await reconcileIsolatedRetentionRecovery(pool,capture,keys.publicKey,capture.payload.capturedAt);
  for(const name of files)check((await pool.query('select count(*)::int n from '+schema+'.'+name+' where job_id=$1',[jobId])).rows[0].n===0,'RETENTION_RESTORED_DATA_NOT_PURGED');
  if(phase==='evidence'){const after=await claim();await resolve(after)}
  console.log('RETENTION_REAL_DUMP_REPLAY_PASS '+phase);
  return {phase,held:true,scheduled:true,replayed:true};
 }finally{b.cleanup()}
}
