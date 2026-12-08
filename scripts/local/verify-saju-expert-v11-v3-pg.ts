import { randomUUID,generateKeyPairSync,randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { mkdir,rm } from 'node:fs/promises';
import type { Pool } from 'pg';
import { expect } from 'vitest';
import { ExpertV11V3Postgres,type V3Identity,type V3Spec } from '../../apps/api/src/saju-expert-v11-v3-postgres.js';
import { ExpertV11V3Worker,ExpertV11V3Reader } from '../../apps/api/src/saju-expert-v11-v3-worker.js';
import { createExpertV11VersionedHttp } from '../../apps/api/src/saju-expert-v11-versioned-http.js';
import { ExpertV11V3Archive } from '../../apps/api/src/saju-expert-v11-v3-archive.js';
import { projectV3Source } from '../../apps/api/src/saju-expert-v11-v3-consumption.js';
import { executeV3Child,loadPinnedExpertV11V3,v3Trust,v3Cleanup,v3TemporaryRoot,EXPERT_V11_V3_VERSION } from '../../apps/api/src/saju-expert-v11-v3-adapter.js';
import { expertV11Digest } from '../../apps/api/src/saju-expert-v11-service-adapter.js';
import { createSajuNarrativeEnvironmentKeyProviderV1,SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1 as keyEnv } from '../../apps/api/src/saju-narrative-keyring-v1.js';

type Purchase={f:{readingId:string;grantId:string;specialty:V3Spec['specialtyId'];target:V3Spec['target']};cancel():Promise<void>};
export async function verifyV3ArchivePg(input:{admin:Pool;apiPool:Pool;workerPool:Pool;owner:V3Identity;other:V3Identity;birthRevisionId:string;basePurchase:Purchase;pairPurchase:Purchase;singlePurchase:Purchase;targetRevision:string;consentId:string}){
 const {owner,other,birthRevisionId}=input;
 const api=new ExpertV11V3Postgres(input.apiPool,'api'),worker=new ExpertV11V3Postgres(input.workerPool,'worker');
 const engine=loadPinnedExpertV11V3(),engineKeys=generateKeyPairSync('ed25519'),requestKeys=generateKeyPairSync('ed25519'),issuerKeys=generateKeyPairSync('ed25519');
 const trust=v3Trust(engineKeys.publicKey,requestKeys.publicKey),issuer={id:'isolated-myeongha-v3-service',signingKey:issuerKeys.privateKey,verificationKey:issuerKeys.publicKey};
 const old=randomBytes(32).toString('base64'),fresh=randomBytes(32).toString('base64'),materials={'synthetic-v3-old':old,'synthetic-v3-new':fresh};
 const keys=(active:string,ring:Record<string,string>=materials)=>createSajuNarrativeEnvironmentKeyProviderV1({[keyEnv.activeKeyRef]:active,[keyEnv.keyringJson]:JSON.stringify(ring)});
 const archive=new ExpertV11V3Archive(keys('synthetic-v3-old'));
 const writer=new ExpertV11V3Worker(worker,{engine,trust,issuer,engineSigningKey:engineKeys.privateKey,requestSigningKey:requestKeys.privateKey,keys:keys('synthetic-v3-new')});
 const reader=new ExpertV11V3Reader(api,{engine,trust,issuer:{id:issuer.id,verificationKey:issuer.verificationKey},keys:keys('synthetic-v3-new')});
 const http=createExpertV11VersionedHttp({v2:api.foundation,v3:api,v2Reader:{async read(){throw Error('V2_NOT_EXPECTED')}},v3Reader:reader,authenticate:async r=>r.headers.get('authorization')==='Bearer fixture-owner'?owner:r.headers.get('authorization')==='Bearer fixture-other'?other:null});
 const endpoint='http://127.0.0.1/isolated/expert-v11/jobs';
 const get=(id:string,actor='owner',suffix='/reader')=>http(new Request(endpoint+'/'+id+suffix,{headers:{authorization:'Bearer fixture-'+actor}}));
 await expect(input.apiPool.query('select * from expert_v11_foundation_private.v3_file_part')).rejects.toThrow(/permission denied/i);
 const spec=(p:Purchase,months=1):V3Spec=>({deliveryVersion:EXPERT_V11_V3_VERSION,readingId:p.f.readingId,grantId:p.f.grantId,specialtyId:p.f.specialty,target:p.f.target,birthRevisionId,referenceDateTime:'2026-12-01T00:00:00.000Z',period:{startMonth:{year:2026,month:12},monthCount:months}});
 const pair={...spec(input.pairPurchase),counterpartRevisionId:input.targetRevision,relationshipContext:'married_couple',consentId:input.consentId};
 await expect(api.enqueue(other,pair)).rejects.toThrow();
 await expect(api.enqueue(owner,{...pair,consentId:randomUUID()})).rejects.toThrow();
 await expect(api.enqueue(owner,spec(input.basePurchase,12))).rejects.toThrow();
 const longScope=process.env.MYEONGHA_V3_LONG_SCOPE;
 if(longScope!==undefined&&longScope!=='single'&&longScope!=='pair')throw Error('V3_LONG_SCOPE_INVALID');
 const months=longScope?120:process.env.MYEONGHA_V3_ERASURE_SHORT==='1'?1:12;
 const retentionOnly=process.env.MYEONGHA_V3_RETENTION_ONLY==='1';
 const cases:[number,V3Spec][]=retentionOnly?[[0,spec(input.basePurchase)]]:longScope==='single'?[[2,spec(input.singlePurchase,120)]]:longScope==='pair'?[[1,{...pair,period:{...pair.period,monthCount:120}}]]:[[0,spec(input.basePurchase)],[1,pair],[2,spec(input.singlePurchase,months)]];
 for(const [index,request] of cases){
  const caseStart=performance.now();
  const {deliveryVersion,...body}=request;
  const posted=await http(new Request(endpoint,{method:'POST',headers:{authorization:'Bearer fixture-owner'},body:JSON.stringify(body)}));
  expect(posted.status).toBe(202);const {jobId}=await posted.json() as {jobId:string};
  expect(await api.enqueue(owner,request)).toEqual({jobId,state:'queued'});
  expect((await get(jobId)).status).toBe(409);
  if(index===0){
   if(retentionOnly)await input.admin.query('select expert_v11_foundation_private.enroll_v3_retention($1,$2)',[jobId,'saju-v11-retention-20261206']);
   expect(await writer.runOnce()).toBe('ready');
   const r=await get(jobId);expect(r.status).toBe(200);const narrative=await r.json();expect(narrative.sections).toHaveLength(7);expect(narrative.authority).toBe('preview_only');expect(await (await get(jobId)).json()).toEqual(narrative);expect((await get(jobId,'other')).status).toBe(404);
   console.log('V3_WORKER_READY_METRICS '+JSON.stringify(writer.lastMetrics));
   if(retentionOnly&&process.env.MYEONGHA_V3_RETENTION_RECOVERY_ONLY==='1'){
    const {advanceFixtureRetention}=await import('./verify-v3-retention-recovery-pg.js');
    process.env.MYEONGHA_READING_PDF_FONT=process.env.MYEONGHA_READING_PDF_FONT??'C:/Windows/Fonts/NotoSansKR-VF.ttf';
    await advanceFixtureRetention(input.admin,jobId,owner.subjectId,'evidence');
    expect(await (await get(jobId)).json()).toEqual(narrative);
    expect((await get(jobId,'owner','/pdf')).status).toBe(200);
    await advanceFixtureRetention(input.admin,jobId,owner.subjectId,'report',async()=>{
      expect((await get(jobId)).status).toBe(410);
      expect((await get(jobId,'owner','/pdf')).status).toBe(410);
    });
    expect((await get(jobId)).status).toBe(410);
    expect((await get(jobId,'owner','/pdf')).status).toBe(410);
    await input.basePurchase.cancel();
    expect((await get(jobId,'owner','/pdf')).status).toBe(404);
    console.log('V3_RETENTION_REPORT_RECOVERY_PASS');
    return;
   }
   if(retentionOnly){
    const table='expert_v11_foundation_private.v3_retention';
    const sweep=async(at:Date)=> (await input.admin.query('select * from expert_v11_foundation_private.sweep_v3_retention($1)',[at])).rows[0];
    const sweepEvidence=async()=> (await input.admin.query('select * from expert_v11_foundation_private.sweep_v3_retention((select evidence_expires_at from '+table+' where job_id=$1))',[jobId])).rows[0];
    const row=(await input.admin.query('select * from '+table+' where job_id=$1',[jobId])).rows[0];
    process.env.MYEONGHA_READING_PDF_FONT=process.env.MYEONGHA_READING_PDF_FONT??'C:/Windows/Fonts/NotoSansKR-VF.ttf';
    const pdf=await get(jobId,'owner','/pdf');
    expect(pdf.status).toBe(200);expect(pdf.headers.get('content-type')).toBe('application/pdf');
    expect(pdf.headers.get('cache-control')).toContain('no-store');
    const pdfBytes=Buffer.from(await pdf.arrayBuffer());expect(pdfBytes.subarray(0,5).toString()).toBe('%PDF-');
    expect((await get(jobId,'other','/pdf')).status).toBe(404);
    const sizes=(await input.admin.query('select octet_length(a.encrypted::text) body,octet_length(r.issuance_proof::text) proof from expert_v11_foundation_private.artifact a join '+table+' r on r.job_id=a.job_id where a.job_id=$1',[jobId])).rows[0];
    console.log('V3_RETENTION_DELIVERY_BYTES '+JSON.stringify({...sizes,pdf:pdfBytes.length,bodyPlain:Buffer.byteLength(JSON.stringify(narrative))}));
    const queue=async(days:number)=>(await input.admin.query("select expert_v11_foundation_private.queue_v3_expiry_notices((select report_expires_at from "+table+" where job_id=$1)-($2::int*interval '24 hours')) n",[jobId,days])).rows[0].n;
    const deliver=async(days:number)=>(await input.admin.query("select expert_v11_foundation_private.deliver_v3_expiry_notices((select report_expires_at from "+table+" where job_id=$1)-($2::int*interval '24 hours')) n",[jobId,days])).rows[0].n;
    expect(await queue(31)).toBe(0);
    for(const days of [30,7,1]){
      expect(await queue(days)).toBe(2);expect(await queue(days)).toBe(0);
      expect(await deliver(days)).toBe(2);expect(await deliver(days)).toBe(0);
    }
    expect((await input.admin.query('select count(*)::int n from expert_v11_foundation_private.v3_expiry_notice where job_id=$1 and delivered_at is not null',[jobId])).rows[0].n).toBe(6);
    expect((await get(jobId,'owner','/retention')).status).toBe(200);
    expect((await get(jobId,'other','/retention')).status).toBe(404);
    console.log('V3_PDF_NOTICE_PASS');
    expect(row.issued_at).toBeInstanceOf(Date);
    expect(row.evidence_expires_at>row.issued_at&&row.report_expires_at>row.evidence_expires_at).toBe(true);
    expect(await sweep(new Date(row.evidence_expires_at.getTime()-1))).toEqual({evidence_count:0,report_count:0});
    await input.admin.query('update '+table+' set hold_evidence=true where job_id=$1',[jobId]);
    expect(await sweepEvidence()).toEqual({evidence_count:0,report_count:0});
    await input.admin.query('update '+table+' set hold_evidence=false where job_id=$1',[jobId]);
    const interrupted=await input.admin.connect();
    try{
     await interrupted.query('begin');
     expect((await interrupted.query('select * from expert_v11_foundation_private.sweep_v3_retention((select evidence_expires_at from '+table+' where job_id=$1))',[jobId])).rows[0]).toEqual({evidence_count:1,report_count:0});
     await interrupted.query('rollback');
    }finally{interrupted.release()}
    expect(await sweepEvidence()).toEqual({evidence_count:1,report_count:0});
    expect(await sweepEvidence()).toEqual({evidence_count:0,report_count:0});
    for(const name of ['v3_archive','v3_file','v3_file_part'])expect((await input.admin.query('select count(*)::int n from expert_v11_foundation_private.'+name+' where job_id=$1',[jobId])).rows[0].n).toBe(0);
    expect(await (await get(jobId)).json()).toEqual(narrative);
    const after=await get(jobId,'owner','/pdf');expect(after.status).toBe(200);expect(Buffer.from(await after.arrayBuffer()).subarray(0,5).toString()).toBe('%PDF-');
    expect((await get(jobId,'other')).status).toBe(404);
    await expect(input.apiPool.query('select * from expert_v11_foundation_private.sweep_v3_retention()')).rejects.toThrow(/permission denied/i);
    await expect(input.workerPool.query('select * from expert_v11_foundation_private.sweep_v3_retention()')).rejects.toThrow(/permission denied/i);
    // Advance only disposable fixture's persisted clock boundary; no production clock override.
    await input.admin.query("update "+table+" set issued_at=clock_timestamp()-interval '2 years', evidence_expires_at=clock_timestamp()-interval '23 months',report_expires_at=clock_timestamp()-interval '1 year',hold_report=true where job_id=$1",[jobId]);
    expect((await get(jobId)).status).toBe(410);expect((await get(jobId,'owner','/pdf')).status).toBe(410);
    const now=new Date();
    expect(await sweep(now)).toEqual({evidence_count:0,report_count:0});
    expect((await input.admin.query('select count(*)::int n from expert_v11_foundation_private.artifact where job_id=$1',[jobId])).rows[0].n).toBe(1);
    await input.admin.query('update '+table+' set hold_report=false where job_id=$1',[jobId]);
    expect(await sweep(now)).toEqual({evidence_count:0,report_count:1});
    expect(await sweep(now)).toEqual({evidence_count:0,report_count:0});
    expect((await get(jobId)).status).toBe(410);
    expect((await input.admin.query('select count(*)::int n from expert_v11_foundation_private.artifact where job_id=$1',[jobId])).rows[0].n).toBe(0);
    expect((await input.admin.query('select issuance_proof is not null as retained from '+table+' where job_id=$1',[jobId])).rows[0].retained).toBe(true);
    await input.basePurchase.cancel();
    expect((await get(jobId)).status).toBe(404);expect((await get(jobId,'owner','/pdf')).status).toBe(404);
    console.log('V3_RETENTION_ISOLATED_PASS');
    return;
   }
   continue;
  }
  const outcome=await worker.foundation.withWorkerSlot(async()=>{
   const job=await worker.claim();expect(job?.id).toBe(jobId);if(!job)throw Error('V3_JOB_MISSING');
   const scope=await worker.transaction(c=>worker.refresh(c,job));
   const transaction=<T>(fn:(c:import('pg').PoolClient)=>Promise<T>)=>worker.transaction(async c=>{await worker.refresh(c,job,scope);return fn(c)});
   const ctx={scope,engine,trust,issuer},root=v3TemporaryRoot(),directory=join(root,'delivery');
   try{
    await worker.transaction(c=>worker.reserve(c,job,scope));
    await expect(worker.transaction(c=>worker.reserve(c,job,scope))).rejects.toThrow('EXPERT_V11_V3_ATTEMPT_ALREADY_RESERVED');
    const auth=engine.authorizeServiceRequest(scope.request,trust,requestKeys.privateKey);
    let heartbeats=0;
    const generated=await executeV3Child({operation:'generate',directory,request:scope.request,authorization:auth},{trust,engineSigningKey:engineKeys.privateKey,heartbeat:async()=>{heartbeats++;await transaction(async()=>{})}});
    if(longScope)console.log('V3_LONG_ENGINE_VERIFIED '+JSON.stringify({scope:longScope,rawBytes:generated.rawBytes,diskBytes:generated.diskBytes,peakRssKiB:generated.peakRssKiB,generatedMs:generated.generatedMs,verifiedMs:generated.verifiedMs}));
    else await expect(archive.stage({...ctx,authorization:auth,directory,metrics:{...generated,fileSetHash:'0'.repeat(64)},transaction})).rejects.toThrow('EXPERT_V11_V3_FILE_SET');
    const started=performance.now();
    const saved=await archive.stage({...ctx,authorization:auth,directory,metrics:generated,transaction,checkpoint:async boundary=>{if(boundary==='archive-partial')expect(await transaction(c=>archive.open(c,ctx))).toBeUndefined()}});
    const storageMs=performance.now()-started;
    if(longScope)console.log('V3_LONG_ARCHIVE_SAVED '+JSON.stringify({scope:longScope,storageMs,encryptedBytes:saved.metrics.encryptedBytes,files:saved.metrics.files}));
    const rotated=new ExpertV11V3Archive(keys('synthetic-v3-new'));
    const header=await transaction(c=>rotated.open(c,ctx));expect(header?.manifest).toEqual(saved.manifest);if(!header)throw Error('V3_HEADER_MISSING');
    await expect(transaction(c=>new ExpertV11V3Archive(keys('synthetic-v3-new',{'synthetic-v3-new':fresh})).open(c,ctx))).rejects.toThrow();
    const cache=join(root,'selection');await mkdir(cache);
    const selectionStart=performance.now();
    const selected=await projectV3Source(ctx,header,cache,h=>transaction(c=>rotated.readPacket(c,ctx,header,h)));
    const selectionMs=performance.now()-selectionStart;
    expect(selected.value.archiveHash).toBe(header.receipt.payload.nativeGraphHash);
    expect(selected.value.scope).toBe(index===1?'pair':'single');
    expect(selected.value.units.length).toBeGreaterThan(0);
    expect(selected.value.evidence.length).toBeGreaterThan(0);
    if(index===0)expect(selected.value.units).toHaveLength(7);
    if(index===1)expect(new Set(selected.value.evidence.map(e=>e.person.role))).toEqual(new Set(['subject','target']));
    let fieldVerified=false;
    let replayMetrics:Record<string,unknown>|undefined;
    if(longScope){
     await rm(directory,{recursive:true,force:true});
     const restored=join(root,'restored');
     const restoreStart=performance.now();
     await transaction(c=>rotated.restore(c,ctx,header,restored));
     const restoreMs=performance.now()-restoreStart;
     const replayStart=performance.now();
     const replay=await executeV3Child({operation:'replay',directory:restored,request:scope.request,authorization:auth},{trust,heartbeat:async()=>{await transaction(async()=>{})}});
     expect(replay.fileSetHash).toBe(generated.fileSetHash);
     expect(replay.rawBytes).toBe(generated.rawBytes);
     expect(replay.projection).toEqual(generated.projection);
     replayMetrics={restoreMs,replayMs:performance.now()-replayStart,replayPeakRssKiB:replay.peakRssKiB,restoredDiskBytes:replay.diskBytes,verifiedFileSet:true};
    }else if(index===1){
     const restored=join(root,'restored');
     await transaction(c=>rotated.restore(c,ctx,header,restored));
     const chapterId=scope.request.chapters[0]!,ref=selected.value.evidence.find(e=>e.ref.role==='target')!.ref,fieldDirectory=join(root,'proof');
     await executeV3Child({operation:'field',directory:restored,request:scope.request,authorization:auth,chapterId,ref,fieldDirectory},{trust,engineSigningKey:engineKeys.privateKey,heartbeat:async()=>{await transaction(async()=>{})}});
     expect(engine.openStoredServiceFieldDelivery(fieldDirectory).receipt.payload.parentReceiptHash).toBe(expertV11Digest(header.receipt));fieldVerified=true;
    }
    const {projection,...measurement}=saved.metrics;
    console.log('V3_PG_ARCHIVE_METRICS '+JSON.stringify({months:request.period.monthCount,product:scope.product,scope:selected.value.scope,heartbeats,storageMs,selectionMs,selectedPackets:selected.selectedPackets,selectedBytes:selected.selectedBytes,units:selected.value.units.length,evidence:selected.value.evidence.length,fieldVerified,replayMetrics,servicePeakRssKiB:process.resourceUsage().maxRSS,...measurement}));
    await transaction(async c=>{await c.query("update expert_v11_foundation_private.job set lease_until=clock_timestamp()-interval '1 second' where id=$1",[job.id])});
    return 'archive-ready';
   }finally{v3Cleanup(root);expect(existsSync(root)).toBe(false)}
  });
  expect(outcome).toBe('archive-ready');
  expect(await writer.runOnce()).toBe('ready');
  expect(await api.transaction(async c=>(await api.owned(c,owner,jobId)).job.state)).toBe('ready');
  const readerStart=performance.now();
  const report=await get(jobId);expect(report.status).toBe(200);const narrative=await report.json();expect(narrative.authority).toBe('preview_only');
  const readerMs=performance.now()-readerStart;
  expect(await (await get(jobId)).json()).toEqual(narrative);expect((await get(jobId,'other')).status).toBe(404);
  if(longScope)console.log('V3_LONG_SERVICE_READER_PASS '+JSON.stringify({scope:longScope,months:120,readerMs,totalMs:performance.now()-caseStart,servicePeakRssKiB:process.resourceUsage().maxRSS,cleanup:true}));
  if(index===1)expect(narrative.sections.map((x:{perspective:string})=>x.perspective)).toEqual(expect.arrayContaining(['subject_to_target','target_to_subject']));
  console.log('V3_WORKER_RECOVERED_METRICS '+JSON.stringify(writer.lastMetrics));
  if(index===1){await input.admin.query("update expert_v11_foundation_private.pair_consent set revoked_at=clock_timestamp() where id=$1",[input.consentId]);expect((await get(jobId)).status).toBe(404);console.log('V3_PG_PAIR_REVOKED_PASS');}
  await expect(api.transaction(c=>api.owned(c,other,jobId))).rejects.toThrow();
 }
 await input.singlePurchase.cancel();
 await expect(api.enqueue(owner,spec(input.singlePurchase,months))).rejects.toThrow();
 expect(await writer.runOnce()).toBe('idle');console.log('V3_PG_ARCHIVE_AND_WORKER_PASS');
}
