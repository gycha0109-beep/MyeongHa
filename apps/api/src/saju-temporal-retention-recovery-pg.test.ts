import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {generateKeyPairSync,randomBytes} from 'node:crypto';
import {Pool} from 'pg';
import {describe,it,expect} from 'vitest';
import {captureIsolatedTemporalRecovery,reconcileIsolatedTemporalRecovery} from './saju-temporal-retention-recovery.js';

const enabled=process.env.MYEONGHA_TEMPORAL_RECOVERY==='explicit-local-only';
describe.skipIf(!enabled)('temporal retention offline backup recovery',()=>{
 it('replays independently signed deletion markers after a real full database restore',async()=>{
  const fixture=JSON.parse(readFileSync(process.env.MYEONGHA_NARRATIVE_FIXTURE_FILE!,'utf8'));
  expect(fixture.database).toBe('myeongha_saju_sandbox_v1');
  expect(fixture.name).toMatch(/^myeongha-narrative-fixture-[a-f0-9]{12}$/);
  const docker=(args:string[])=>execFileSync('docker',args,{encoding:'utf8',timeout:120000,maxBuffer:16*1024*1024});
  const context=docker(['context','show']).trim();
  expect(['desktop-linux','default']).toContain(context);
  expect(JSON.parse(docker(['context','inspect',context]))[0].Endpoints.docker.Host).toMatch(/^(npipe:|unix:)/);
  expect(JSON.parse(docker(['inspect',fixture.name]))[0].Config.Labels['myeongha.narrative']).toBe('disposable-local-only');
  const run=(...args:string[])=>docker(['exec',fixture.name,...args]);
  const backup='/tmp/temporal-retention-'+randomBytes(6).toString('hex')+'.dump';
  const options={host:'127.0.0.1',port:fixture.port,user:'postgres',password:fixture.password,database:fixture.database};
  let db=new Pool(options);
  const table='commerce_saju_private.temporal_retention_v1';
  const proof='commerce_saju_private.approved_source_issue_proofs_v1';
  const keys=generateKeyPairSync('ed25519');
  try{
   const {rows:original}=await db.query("select t.reading_id,t.stored_response_hash,p.proof_envelope,r.response_snapshot_jsonb from "+table+" t join "+proof+" p using(reading_id) join public.reading_refs r using(reading_id) order by t.reading_id");
   expect(original).toHaveLength(2);
   expect(original.every(r=>r.proof_envelope.readerSource&&Object.keys(r.response_snapshot_jsonb).length>0)).toBe(true);
   const old=await captureIsolatedTemporalRecovery(db,keys.privateKey);
   expect(old.payload.rows).toHaveLength(0);
   await db.end();
   run('pg_dump','-U','postgres','-d',fixture.database,'-Fc','-f',backup);
   db=new Pool(options);
   const evidence=(await db.query("select * from commerce_saju_private.sweep_temporal_retention_v1((select max(evidence_expires_at) from "+table+"))")).rows[0];
   expect(evidence).toEqual({evidence_count:2,report_count:0});
   const first=await captureIsolatedTemporalRecovery(db,keys.privateKey);
   expect(first.payload.rows).toHaveLength(2);
   const report=(await db.query("select * from commerce_saju_private.sweep_temporal_retention_v1((select max(report_expires_at) from "+table+"))")).rows[0];
   expect(report).toEqual({evidence_count:0,report_count:2});
   const final=await captureIsolatedTemporalRecovery(db,keys.privateKey);
   expect(final.payload.rows.every(r=>r.evidenceDeleted&&r.reportDeleted)).toBe(true);
   await db.end();
   run('dropdb','-U','postgres',fixture.database);
   run('createdb','-U','postgres',fixture.database);
   run('pg_restore','-U','postgres','-d',fixture.database,'--exit-on-error','--single-transaction',backup);
   db=new Pool(options);
   const read=async()=> (await db.query("select t.reading_id,t.evidence_deleted_at,t.report_deleted_at,p.proof_envelope,r.response_snapshot_jsonb,r.response_hash from "+table+" t join "+proof+" p using(reading_id) join public.reading_refs r using(reading_id) order by t.reading_id")).rows;
   const restored=await read();
   expect(restored.every(r=>r.evidence_deleted_at===null&&r.report_deleted_at===null&&r.proof_envelope.readerSource&&Object.keys(r.response_snapshot_jsonb).length>0)).toBe(true);
   await expect(reconcileIsolatedTemporalRecovery(db,{...final,signature:'bad'},keys.publicKey,final.payload.capturedAt)).rejects.toThrow('TEMPORAL_RECOVERY_PROOF_INVALID');
   await expect(reconcileIsolatedTemporalRecovery(db,old,keys.publicKey,final.payload.capturedAt)).rejects.toThrow('TEMPORAL_RECOVERY_PROOF_INVALID');
   expect(await reconcileIsolatedTemporalRecovery(db,first,keys.publicKey,first.payload.capturedAt)).toEqual({applied:2});
   const partial=await read();
   for(let i=0;i<partial.length;i++){expect(partial[i].proof_envelope).not.toHaveProperty('readerSource');expect(partial[i].response_snapshot_jsonb).toEqual(original[i].response_snapshot_jsonb);expect(partial[i].report_deleted_at).toBeNull()}
   expect(await reconcileIsolatedTemporalRecovery(db,final,keys.publicKey,final.payload.capturedAt)).toEqual({applied:2});
   expect(await reconcileIsolatedTemporalRecovery(db,final,keys.publicKey,final.payload.capturedAt)).toEqual({applied:2});
   const result=await read();
   for(let i=0;i<result.length;i++){expect(result[i].proof_envelope).not.toHaveProperty('readerSource');expect(result[i].response_snapshot_jsonb).toEqual({});expect(result[i].response_hash).toBe(original[i].stored_response_hash);expect(result[i].report_deleted_at).not.toBeNull()}
   console.log('TEMPORAL_REAL_FULL_BACKUP_REPLAY_PASS year/month');
  }finally{await db.end().catch(()=>{});run('rm','-f',backup)}
 },240000);
});
