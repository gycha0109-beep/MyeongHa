import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {generateKeyPairSync,randomBytes} from 'node:crypto';
import {Pool} from 'pg';
import {describe,it,expect} from 'vitest';
import {captureIsolatedRecoveryBundle,reconcileIsolatedRecoveryBundle,openRecoveryBundle,sealRecoveryBundle} from './saju-v11-retention-recovery-bundle.js';
const enabled=process.env.MYEONGHA_V11_COMBINED_RECOVERY==='1';
const legal='commerce_saju_private',expert='expert_v11_foundation_private';
const claimTable='public.digital_reading_withdrawal_claims_private_v1',noticeTable=legal+'.v11_retention_notice_v1';
describe.skipIf(!enabled)('V1.1 final legal and combined recovery',()=>{
 it('purges only the expired exact financial graph and restores three authenticated deletion ledgers',async()=>{
  const fixture=JSON.parse(readFileSync(process.env.MYEONGHA_NARRATIVE_FIXTURE_FILE!,'utf8'));
  expect(fixture.database).toBe('myeongha_saju_sandbox_v1');expect(fixture.name).toMatch(/^myeongha-narrative-fixture-[a-f0-9]{12}$/);
  const docker=(args:string[])=>execFileSync('docker',args,{encoding:'utf8',timeout:120000,maxBuffer:16*1024*1024});
  const context=docker(['context','show']).trim();expect(['desktop-linux','default']).toContain(context);
  expect(JSON.parse(docker(['context','inspect',context]))[0].Endpoints.docker.Host).toMatch(/^(npipe:|unix:)/);
  expect(JSON.parse(docker(['inspect',fixture.name]))[0].Config.Labels['myeongha.narrative']).toBe('disposable-local-only');
  const run=(...args:string[])=>docker(['exec',fixture.name,...args]);
  const backup='/tmp/v11-combined-'+randomBytes(6).toString('hex')+'.dump';
  const options={host:'127.0.0.1',port:fixture.port,user:'postgres',password:fixture.password,database:fixture.database};
  const keys=generateKeyPairSync('ed25519'),encryption=randomBytes(32);
  let db=new Pool(options);
  const count=async(q:string,v:unknown[]=[])=>Number((await db.query(q,v)).rows[0].n);
  const purge=async(id:string,at:string)=>(await db.query('select '+legal+'.purge_v11_financial_evidence_v1($1,$2) ok',[id,at])).rows[0].ok;
  const deadline=async(id:string)=>(await db.query('select '+legal+'.v11_legal_deadline_v1($1)::text deadline',[id])).rows[0].deadline as string;
  const sweep=async(at:string)=>{
   const x=(await db.query('select * from '+expert+'.sweep_v3_retention($1)',[at])).rows[0];
   const t=(await db.query('select * from '+legal+'.sweep_temporal_retention_v1($1)',[at])).rows[0];return {x,t};
  };
  try{
   const {rows:x}=await db.query("select t.job_id id,t.checkout_purchase_intent_id purchase,j.subject_id subject,j.grant_id grant_id,j.spec->'target'->>'kind' kind,j.user_id auth,t.report_expires_at::text expires from "+expert+".v3_retention t join "+expert+".job j on j.id=t.job_id order by kind");
   const {rows:t}=await db.query("select t.reading_id id,t.purchase_intent_id purchase,b.subject_id subject,b.entitlement_grant_id grant_id,b.component kind,u.auth_user_id auth,t.report_expires_at::text expires from "+legal+".temporal_retention_v1 t join "+legal+".approved_component_reading_v1 b using(reading_id) join public.subjects u on u.id=b.subject_id order by kind");
   expect(x.map(r=>r.kind)).toEqual(['base','chapter']);expect(t.map(r=>r.kind)).toEqual(['month','year']);
   const [base,chapter]=x,[month,year]=t,all=[...x,...t],purchases=all.map(r=>r.purchase);
   const grantIds=all.map(r=>r.grant_id),readings=t.map(r=>r.id);
   // Explicitly simulate completion of already committed disposable outbox events;
   // no provider call or live worker is involved.
   await db.query("update public.outbox_events o set status='processed',processed_at=coalesce(processed_at,clock_timestamp()),locked_at=null,lock_owner=null,lease_expires_at=null where (o.aggregate_type='reading' and o.aggregate_id=any($1::text[]) or o.aggregate_type='entitlement' and o.aggregate_id in(select e.id::text from public.entitlements e join public.entitlement_grants g on g.subject_id=e.subject_id and g.entitlement_key=e.entitlement_key and g.scope_key_norm=e.scope_key_norm where g.id=any($2::uuid[]))) and o.status<>'processed'",[readings,grantIds]);
   // The isolated purchase adapter verifies the provider event and grants the
   // receipt but does not run the separate provider event consumer. Simulate
   // its terminal acknowledgement only for the already verified, granted receipt.
   await db.query("update public.commerce_provider_events e set status='processed',processed_at=coalesce(e.processed_at,clock_timestamp()) from public.commerce_receipts r where e.resolved_receipt_id=r.id and e.resolved_subject_id=r.subject_id and r.purchase_intent_id=any($1::uuid[]) and e.status='verified' and r.verification_status='verified' and exists(select 1 from public.entitlement_grants g where g.source_receipt_id=r.id and g.subject_id=r.subject_id and g.id=any($2::uuid[]))",[purchases,grantIds]);
   // A second abandoned handoff in the legacy temporal fixture is intentionally
   // unresolved. Confirm the legal guard, then simulate its terminal cancellation
   // in the isolated fixture (not a payment/refund provider operation).
   const pending=await db.query("select a.id,a.purchase_intent_id from public.commerce_payment_attempts a where a.purchase_intent_id=any($1::uuid[]) and a.status='handed_off' and exists(select 1 from public.commerce_receipts r where r.purchase_intent_id=a.purchase_intent_id and r.subject_id=a.subject_id and r.verification_status='verified')",[purchases]);
   for(const a of pending.rows)await db.query("update public.commerce_payment_attempts set status='cancelled',updated_at=clock_timestamp() where id=$1 and status='handed_off'",[a.id]);
   const legacy=await count('select count(*) n from public.purchase_intents where not id=any($1::uuid[])',[purchases]);
   const unrelated=await count('select count(*) n from public.commerce_receipts where purchase_intent_id is null or not purchase_intent_id=any($1::uuid[])',[purchases]);
   const claims:string[]=[];
   for(const r of [chapter,month]){
    const {rows:[cl]}=await db.query("insert into "+claimTable+"(subject_id,purchase_intent_id,unit_id,reason_code,idempotency_hmac,request_hash) values($1,$2,$3,'other',$4,$5) returning id",[r.subject,r.purchase,r.grant_id,'hmac-sha256:k1:'+randomBytes(32).toString('hex'),'sha256:v1:'+randomBytes(32).toString('hex')]);claims.push(cl.id);
   }
   const old=await captureIsolatedRecoveryBundle(db,keys.privateKey,encryption);
   expect(openRecoveryBundle(old,encryption).legal?.payload.rows).toHaveLength(0);
   const cutoff=(await db.query("select greatest(max(report_expires_at),(select max(report_expires_at) from "+legal+".temporal_retention_v1))::text as cutoff from "+expert+".v3_retention")).rows[0].cutoff;
   const deadlines=await Promise.all(purchases.map(deadline));const five=deadlines.reduce((a,b)=>Date.parse(a)>Date.parse(b)?a:b);
   expect(await purge(chapter.purchase,five)).toBe(false);
   expect(await purge(month.purchase,five)).toBe(false);
   await expect(db.query('delete from public.commerce_payment_attempts where purchase_intent_id=$1',[month.purchase])).rejects.toThrow(/cannot be deleted/i);
   expect((await db.query("select has_function_privilege('myeongha_api_executor','"+legal+".purge_v11_financial_evidence_v1(uuid,timestamptz,text)','EXECUTE') ok")).rows[0].ok).toBe(false);
   // Actual full backup before content/claim/contract deletion, while disputes are open.
   await db.end();run('pg_dump','-U','postgres','-d',fixture.database,'-Fc','-f',backup);db=new Pool(options);
   expect(await sweep(cutoff)).toEqual({x:{evidence_count:1,report_count:1},t:{evidence_count:1,report_count:1}});
   expect(await count('select count(*) n from '+expert+'.artifact where job_id=$1',[chapter.id])).toBe(1);
   expect(await count("select count(*) n from public.reading_refs where reading_id=$1 and response_snapshot_jsonb<>'{}'::jsonb",[month.id])).toBe(1);
   expect(await purge(chapter.purchase,five)).toBe(false);expect(await purge(month.purchase,five)).toBe(false);
   expect((await db.query('select '+legal+'.purge_v11_resolved_claims_v1($1) n',[five])).rows[0].n).toBe(0);
   await db.query('insert into '+expert+'.v3_claim_resolution(claim_id) select unnest($1::uuid[])',[claims]);
   expect(await sweep(cutoff)).toEqual({x:{evidence_count:1,report_count:1},t:{evidence_count:1,report_count:1}});
   const three=(await db.query("select max(((greatest(c.received_at,r.resolved_at) at time zone 'Asia/Seoul')+interval '3 years') at time zone 'Asia/Seoul')::text latest,min(((greatest(c.received_at,r.resolved_at) at time zone 'Asia/Seoul')+interval '3 years') at time zone 'Asia/Seoul')-interval '1 millisecond' early from "+claimTable+" c join "+expert+".v3_claim_resolution r on r.claim_id=c.id where c.id=any($1::uuid[])",[claims])).rows[0];
   expect((await db.query('select '+legal+'.purge_v11_resolved_claims_v1($1) n',[three.early])).rows[0].n).toBe(0);
   expect((await db.query('select '+legal+'.purge_v11_resolved_claims_v1($1) n',[three.latest])).rows[0].n).toBe(2);
   expect((await db.query('select '+legal+'.purge_v11_resolved_claims_v1($1) n',[three.latest])).rows[0].n).toBe(0);
   expect((await db.query('select '+legal+'.purge_v11_notice_evidence_v1($1) n',[five])).rows[0].n).toBe(4);
   expect(await purge(base.purchase,five)).toBe(false); // dependent chapter still exists
   const beforeMonth=(await db.query("select $1::timestamptz-interval '1 microsecond' as at",[await deadline(month.purchase)])).rows[0].at;
   expect(await purge(month.purchase,beforeMonth)).toBe(false);
   expect(await purge(chapter.purchase,five)).toBe(true);
   expect(await purge(month.purchase,five)).toBe(true);
   expect(await purge(month.purchase,five)).toBe(false);
   const gone=[chapter.purchase,month.purchase];
   const checkFinal=async()=>{
    expect(await count('select count(*) n from public.purchase_intents where id=any($1::uuid[])',[gone])).toBe(0);
    expect(await count('select count(*) n from public.commerce_receipts where purchase_intent_id=any($1::uuid[])',[gone])).toBe(0);
    expect(await count('select count(*) n from public.commerce_payment_attempts where purchase_intent_id=any($1::uuid[])',[gone])).toBe(0);
    expect(await count('select count(*) n from public.entitlement_grants where id=any($1::uuid[])',[[chapter.grant_id,month.grant_id]])).toBe(0);
    expect(await count('select count(*) n from public.entitlement_events where grant_id=any($1::uuid[])',[[chapter.grant_id,month.grant_id]])).toBe(0);
    expect(await count('select count(*) n from '+claimTable+' where id=any($1::uuid[])',[claims])).toBe(0);
    expect(await count('select count(*) n from '+noticeTable+' where purchase_intent_id=any($1::uuid[])',[purchases])).toBe(0);
    expect(await count('select count(*) n from '+expert+'.job where id=$1',[chapter.id])).toBe(0);
    expect(await count('select count(*) n from public.readings where id=$1',[month.id])).toBe(0);
    expect(await count('select count(*) n from '+expert+'.artifact where job_id=any($1::uuid[])',[x.map(r=>r.id)])).toBe(0);
    expect(await count('select count(*) n from '+expert+'.v3_archive where job_id=any($1::uuid[])',[x.map(r=>r.id)])).toBe(0);
    expect(await count("select count(*) n from public.reading_refs where reading_id=$1 and response_snapshot_jsonb='{}'::jsonb",[year.id])).toBe(1);
    expect(await count("select count(*) n from "+legal+".approved_source_issue_proofs_v1 where reading_id=$1 and not(proof_envelope ? 'readerSource')",[year.id])).toBe(1);
    expect(await count('select count(*) n from public.purchase_intents where id=any($1::uuid[])',[[base.purchase,year.purchase]])).toBe(2);
    expect(await count('select count(*) n from public.purchase_intents where not id=any($1::uuid[])',[purchases])).toBe(legacy);
    expect(await count('select count(*) n from public.commerce_receipts where purchase_intent_id is null or not purchase_intent_id=any($1::uuid[])',[purchases])).toBe(unrelated);
   };
   await checkFinal();console.log('V11_FINANCIAL_5Y_AND_CLAIM_3Y_PURGE_PASS');
   const boundary=new Date().toISOString();const sealed=await captureIsolatedRecoveryBundle(db,keys.privateKey,encryption),bundle=openRecoveryBundle(sealed,encryption);
   expect(bundle.expert.payload.rows).toHaveLength(1);expect(bundle.temporal.payload.rows).toHaveLength(1);expect(bundle.legal?.payload.rows).toHaveLength(8);
   expect(bundle.legal?.payload.rows.filter(r=>r.kind==='purchase')).toHaveLength(2);
   await db.end();run('dropdb','-U','postgres',fixture.database);run('createdb','-U','postgres',fixture.database);run('pg_restore','-U','postgres','-d',fixture.database,'--exit-on-error','--single-transaction',backup);db=new Pool(options);
   expect(await count('select count(*) n from '+expert+'.artifact where job_id=any($1::uuid[])',[x.map(r=>r.id)])).toBe(2);
   expect(await count("select count(*) n from public.reading_refs where reading_id=any($1::uuid[]) and response_snapshot_jsonb<>'{}'::jsonb",[readings])).toBe(2);
   expect(await count('select count(*) n from '+claimTable+' where id=any($1::uuid[])',[claims])).toBe(2);
   expect(await count('select count(*) n from public.purchase_intents where id=any($1::uuid[])',[gone])).toBe(2);
   const bad=Buffer.from(sealed);bad[bad.length-1]=bad[bad.length-1]!^1;await expect(reconcileIsolatedRecoveryBundle(db,bad,keys.publicKey,encryption,boundary)).rejects.toThrow();
   await expect(reconcileIsolatedRecoveryBundle(db,old,keys.publicKey,encryption,boundary)).rejects.toThrow('RECOVERY_BUNDLE_STALE');
   const {legal:_,...withoutLegal}=bundle;await expect(reconcileIsolatedRecoveryBundle(db,sealRecoveryBundle(withoutLegal,encryption),keys.publicKey,encryption,boundary)).rejects.toThrow('V11_LEGAL_RECOVERY_LEDGER_REQUIRED');
   const replay=await reconcileIsolatedRecoveryBundle(db,sealed,keys.publicKey,encryption,boundary);
   expect(replay).toEqual({expert:{applied:1},temporal:{applied:1},legal:{applied:8},retentionReplayPassed:true});
   await checkFinal();expect(await reconcileIsolatedRecoveryBundle(db,sealed,keys.publicKey,encryption,boundary)).toEqual(replay);await checkFinal();
   // Current owner query cannot expose the expired year body or the purged month.
   const client=await db.connect();try{await client.query('begin');await client.query('select public.begin_member_subject_context_v1($1)',[year.auth]);for(const r of t)expect((await client.query('select * from public.qry_approved_saju_component_record_v1($1,$2,null,true)',[r.subject,r.id])).rowCount).toBe(0);await client.query('rollback')}finally{client.release()}
   console.log('V11_ENCRYPTED_FULL_DB_RESTORE_THREE_LEDGERS_PASS');
  }catch(e){const err=e as {code?:string;detail?:string;where?:string;constraint?:string};console.error("COMBINED_DIAGNOSTIC",{code:err.code,detail:err.detail,where:err.where,constraint:err.constraint});throw e;}finally{encryption.fill(0);await db.end().catch(()=>{});run('rm','-f',backup)}
 },240000);
});
