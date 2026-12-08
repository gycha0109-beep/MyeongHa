import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { generateKeyPairSync,randomBytes,randomUUID } from 'node:crypto';
import { readdirSync,readFileSync,existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { Pool } from 'pg';
import { expect } from 'vitest';
import { ExpertV11V3Postgres,type V3Identity,type V3Spec } from '../../apps/api/src/saju-expert-v11-v3-postgres.js';
import { ExpertV11V3Reader } from '../../apps/api/src/saju-expert-v11-v3-worker.js';
import { loadPinnedExpertV11V3,v3Trust,EXPERT_V11_V3_VERSION } from '../../apps/api/src/saju-expert-v11-v3-adapter.js';
import { createSajuNarrativeEnvironmentKeyProviderV1,SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1 as keyEnv } from '../../apps/api/src/saju-narrative-keyring-v1.js';
const schema='expert_v11_foundation_private';
const delay=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
type Purchase={f:{readingId:string;grantId:string;specialty:V3Spec['specialtyId'];target:V3Spec['target']}};
type Input={admin:Pool;apiPool:Pool;owner:V3Identity;other:V3Identity;birthRevisionId:string;basePurchase:Purchase;pairPurchase:Purchase;singlePurchase:Purchase;targetRevision:string;consentId:string;workerPassword:string;restart:()=>Promise<void>};
const alive=(pid:number)=>{try{process.kill(pid,0);return true}catch(e){if((e as NodeJS.ErrnoException).code==='ESRCH')return false;throw e}};
async function until<T>(fn:()=>T|undefined,ms:number,what:string):Promise<T>{
 const end=Date.now()+ms;while(Date.now()<end){const value=fn();if(value!==undefined)return value;await delay(100)}throw Error('V3_CRASH_TIMEOUT_'+what);
}
export async function verifyV3ActualCrashPg(input:Input){
 if(process.env.MYEONGHA_V3_CRASH_MATRIX!=='1'||process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE!=='explicit-local-only')throw Error('V3_CRASH_FIXTURE_ONLY');
 const engine=loadPinnedExpertV11V3(),ek=generateKeyPairSync('ed25519'),rk=generateKeyPairSync('ed25519'),ik=generateKeyPairSync('ed25519');
 const trust=v3Trust(ek.publicKey,rk.publicKey),issuer={id:'isolated-myeongha-v3-service',verificationKey:ik.publicKey};
 const activeKey='synthetic-v3-crash',keyring={[activeKey]:randomBytes(32).toString('base64')};
 const keys=createSajuNarrativeEnvironmentKeyProviderV1({[keyEnv.activeKeyRef]:activeKey,[keyEnv.keyringJson]:JSON.stringify(keyring)});
 const api=new ExpertV11V3Postgres(input.apiPool,'api'),reader=new ExpertV11V3Reader(api,{engine,trust,issuer,keys});
 const local={workerPassword:input.workerPassword,engine:ek.privateKey.export({format:'pem',type:'pkcs8'}),request:rk.privateKey.export({format:'pem',type:'pkcs8'}),service:ik.privateKey.export({format:'pem',type:'pkcs8'}),activeKey,keyring};
 const spec=(p:Purchase):V3Spec=>({deliveryVersion:EXPERT_V11_V3_VERSION,readingId:p.f.readingId,grantId:p.f.grantId,specialtyId:p.f.specialty,target:p.f.target,birthRevisionId:input.birthRevisionId,referenceDateTime:'2026-12-01T00:00:00.000Z',period:{startMonth:{year:2026,month:12},monthCount:1}});
 async function launch(pauseAt?:string){
  const child=spawn(process.execPath,['scripts/local/run-saju-expert-v11-v3-worker.mjs'],{stdio:['pipe','pipe','pipe'],windowsHide:true});
  let out='',err='',finished=false;
  child.stdout.on('data',x=>out+=String(x));child.stderr.on('data',x=>err+=String(x));
  const done=once(child,'exit').then(([code,signal])=>{finished=true;return {code,signal,out,err}});
  child.stdin.end(JSON.stringify({...local,...(pauseAt?{pauseAt}:{})}));
  return {child,done,out:()=>out,err:()=>err,finished:()=>finished};
 }
 const spool=(id:string)=>{
  const roots=readdirSync(tmpdir()).filter(x=>x.startsWith('myeongha-v3-job-'+id+'-'));
  expect(roots.length).toBeLessThanOrEqual(1);return roots[0]?join(tmpdir(),roots[0]):undefined;
 };
 async function state(id:string){
  const {rows:[r]}=await input.admin.query("select j.state,(select state from "+schema+".v3_archive where job_id=j.id) archive,(select manifest_hash from "+schema+".v3_archive where job_id=j.id) manifest,(select count(*)::int from "+schema+".v3_attempt where job_id=j.id) attempts,(select count(*)::int from "+schema+".v3_file where job_id=j.id) files,(select file_count from "+schema+".v3_archive where job_id=j.id) expected_files,(select count(*)::int from "+schema+".v3_file_part where job_id=j.id) parts,(select state from "+schema+".dispatch where job_id=j.id) dispatch,(select count(*)::int from "+schema+".artifact where job_id=j.id) artifacts from "+schema+".job j where j.id=$1",[id]);return r;
 }
 const expire=(id:string)=>input.admin.query("update "+schema+".job set lease_until=clock_timestamp()-interval '1 second' where id=$1 and state='running'",[id]);
 const noRead=(id:string)=>expect(reader.read(input.owner,id)).rejects.toThrow('EXPERT_V11_ARTIFACT_NOT_READY');
 async function stop(run:Awaited<ReturnType<typeof launch>>){
  if(!run.finished())run.child.kill('SIGKILL');
  const r=await run.done;expect(r.code).not.toBe(0);return r;
 }
 async function holdAfterIncomplete(id:string){
  await expire(id);const recovery=await launch();try{
   const result=await recovery.done;expect(result.code).not.toBe(0);expect(result.err).toContain('EXPERT_V11_V3_ATTEMPT_ALREADY_RESERVED');
   const s=await state(id);expect(s).toMatchObject({state:'held',archive:null,attempts:1,files:0,parts:0,artifacts:0,dispatch:null});
   expect(spool(id)).toBeUndefined();await noRead(id);return s;
  }finally{if(!recovery.finished())await stop(recovery)}
 }
 if(process.env.MYEONGHA_V3_DB_WRITE_CRASH==='1'){
  // Independent test: restart PostgreSQL while an actual archive INSERT is inside an open transaction.
  const job=(await api.enqueue(input.owner,spec(input.singlePurchase))).jobId;
  const locker=await input.admin.connect();
  let lockReleased=false;
  locker.on('error',()=>{});
  let run:Awaited<ReturnType<typeof launch>>|undefined;
  try{
   await locker.query('begin');
   const lockerPid=Number((await locker.query('select pg_backend_pid() pid')).rows[0].pid);
   await locker.query('lock table '+schema+'.v3_file_part in share mode');
   run=await launch();
   let blocked:{pid:number;xact_start:string;wait_event:string}|undefined;
   const untilTime=Date.now()+120000;
   while(Date.now()<untilTime){
    if(run.finished())throw Error('DB_WRITE_WORKER_EXIT '+run.err());
    const r=await input.admin.query("select pid,xact_start::text,wait_event from pg_stat_activity where usename='expert_v11_fixture_worker' and state='active' and wait_event_type='Lock' and query like 'insert into "+schema+".v3_file_part(%' and $1=any(pg_blocking_pids(pid))",[lockerPid]);
    if(r.rows.length===1){blocked=r.rows[0];break}
    await delay(100);
   }
   expect(blocked).toBeDefined();
   const before=await state(job);
   expect(before).toMatchObject({state:'running',archive:'pending',attempts:1,files:0,parts:0,artifacts:0});
   await noRead(job);
   console.log('V3_DB_ACTIVE_INSERT_OBSERVED '+JSON.stringify({blocked,before}));
   expect(run.finished()).toBe(false);
   await input.restart();
   locker.release(true);lockReleased=true;
   await until(()=>run!.finished()?true:undefined,30000,'db-write-worker-exit');
   const interrupted=await run.done;expect(interrupted.code).not.toBe(0);
   const after=await state(job);
   expect(after.attempts).toBe(1);expect(after.files).toBe(0);expect(after.parts).toBe(0);expect(after.artifacts).toBe(0);expect(after.dispatch).toBeNull();
   const recovered=after.state==='running'?await holdAfterIncomplete(job):after;
   expect(recovered).toMatchObject({state:'held',archive:null,attempts:1,files:0,parts:0,artifacts:0,dispatch:null});
   expect(spool(job)).toBeUndefined();await noRead(job);
   console.log('V3_DB_WRITE_CRASH_PASS '+JSON.stringify({before,after,recovered,cleanup:true,duplicateGeneration:false}));
  }finally{
   if(!lockReleased){await locker.query('rollback').catch(()=>{});locker.release(true)}
   if(run&&!run.finished())await stop(run)
  }
  return;
 }
 // Kill the actual engine and its worker after the real generation entry marker.
 const engineJob=(await api.enqueue(input.owner,spec(input.singlePurchase))).jobId;
 const generation=await launch();
 let enginePid:number|undefined;
 try{
  const root=await until(()=>{if(generation.finished())throw Error('GENERATION_EXIT '+generation.err());const r=spool(engineJob);return r&&existsSync(join(r,'generation-started.json'))?r:undefined},30000,'generation-started');
  const owner=JSON.parse(readFileSync(join(root,'owner.json'),'utf8')),child=JSON.parse(readFileSync(join(root,'engine.json'),'utf8')),marker=JSON.parse(readFileSync(join(root,'generation-started.json'),'utf8'));
  expect(owner.pid).toBe(generation.child.pid);expect(marker.pid).toBe(child.pid);enginePid=child.pid;
  expect(Number.isSafeInteger(enginePid)&&enginePid!>0&&alive(enginePid!)).toBe(true);
  expect(existsSync(join(root,'delivery','receipt.json'))).toBe(false);
  await stop(generation);
  if(alive(enginePid!))process.kill(enginePid!,'SIGKILL');
  await until(()=>!alive(enginePid!)?true:undefined,10000,'engine-exit');
  expect(await state(engineJob)).toMatchObject({state:'running',attempts:1,artifacts:0});await noRead(engineJob);
  const recovered=await holdAfterIncomplete(engineJob);
  console.log('V3_ACTUAL_CRASH_PASS '+JSON.stringify({boundary:'engine-generation',workerPid:owner.pid,enginePid,recovered,cleanup:true,retry:'held-no-duplicate'}));
 }finally{if(!generation.finished())await stop(generation);if(enginePid&&alive(enginePid))process.kill(enginePid,'SIGKILL')}
 // Kill at a committed partial batch; restart only the disposable fixture database.
 const pairJob=(await api.enqueue(input.owner,{...spec(input.pairPurchase),counterpartRevisionId:input.targetRevision,relationshipContext:'married_couple',consentId:input.consentId})).jobId;
 const partial=await launch('archive-partial');
 try{
  await until(()=>{if(partial.finished())throw Error('PARTIAL_EXIT '+partial.err());return partial.out().includes('V3_CRASH_CHECKPOINT archive-partial '+pairJob)?true:undefined},120000,'partial');
  const pending=await state(pairJob);expect(pending).toMatchObject({state:'running',archive:'pending',attempts:1,artifacts:0});expect(pending.files).toBeGreaterThan(0);expect(pending.files).toBeLessThan(pending.expected_files);await noRead(pairJob);
  await stop(partial);await input.restart();expect(await state(pairJob)).toEqual(pending);
  const recovered=await holdAfterIncomplete(pairJob);
  console.log('V3_ACTUAL_CRASH_PASS '+JSON.stringify({boundary:'archive-partial-and-db-restart',pending,recovered,cleanup:true,retry:'held-no-duplicate'}));
 }finally{if(!partial.finished())await stop(partial)}
 // Complete archive and then artifact; each committed phase survives a killed worker.
 const readyJob=(await api.enqueue(input.owner,spec(input.basePurchase))).jobId;
 let manifest:string;
 const archived=await launch('archive-committed');
 try{
  await until(()=>{if(archived.finished())throw Error('ARCHIVE_EXIT '+archived.err());return archived.out().includes('V3_CRASH_CHECKPOINT archive-committed '+readyJob)?true:undefined},120000,'archive');
  const s=await state(readyJob);expect(s).toMatchObject({state:'running',archive:'ready',attempts:1,artifacts:0,dispatch:null});manifest=s.manifest;await noRead(readyJob);
  await stop(archived);await expire(readyJob);
  console.log('V3_ACTUAL_CRASH_PASS '+JSON.stringify({boundary:'archive-committed-before-render',archive:s,readerBlocked:true}));
 }finally{if(!archived.finished())await stop(archived)}
 const artifact=await launch('artifact-committed');
 try{
  await until(()=>{if(artifact.finished())throw Error('ARTIFACT_EXIT '+artifact.err());return artifact.out().includes('V3_CRASH_CHECKPOINT artifact-committed '+readyJob)?true:undefined},120000,'artifact');
  const s=await state(readyJob);expect(s).toMatchObject({state:'running',archive:'ready',manifest:manifest!,attempts:1,artifacts:1,dispatch:'observed'});await noRead(readyJob);
  await stop(artifact);await expire(readyJob);
 }finally{if(!artifact.finished())await stop(artifact)}
 const finish=await launch();
 try{
  const r=await finish.done;expect(r.code).toBe(0);expect(r.out).toContain('EXPERT_V11_V3_WORKER=ready');
  const s=await state(readyJob);expect(s).toMatchObject({state:'ready',archive:'ready',manifest:manifest!,attempts:1,artifacts:1,dispatch:'settled'});
  const report=await reader.read(input.owner,readyJob);expect(report.sections).toHaveLength(7);expect(report.authority).toBe('preview_only');expect(await reader.read(input.owner,readyJob)).toEqual(report);await expect(reader.read(input.other,readyJob)).rejects.toThrow();expect(spool(readyJob)).toBeUndefined();
  console.log('V3_ACTUAL_CRASH_PASS '+JSON.stringify({boundary:'artifact-committed-before-job-ready',recovered:s,cleanup:true,reader:true}));
 }finally{if(!finish.finished())await stop(finish)}
 console.log('V3_ACTUAL_CRASH_MATRIX_PASS');
}
