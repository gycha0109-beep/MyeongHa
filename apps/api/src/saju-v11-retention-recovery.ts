import {sign,verify,type KeyObject} from 'node:crypto';
import type {Pool} from 'pg';
import {ExpertV11FoundationPostgres} from './saju-expert-v11-foundation-postgres.js';
import {expertV11Digest} from './saju-expert-v11-service-adapter.js';

const schema='expert_v11_foundation_private';
const domain='myeongha/isolated-retention-recovery/v1:';
type Tombstone={jobId:string;proofHash:string;issuedAt:string;evidenceExpiresAt:string;reportExpiresAt:string;evidenceDeletedAt:string|null;reportDeletedAt:string|null};
type Snapshot={version:'retention-recovery-v1';capturedAt:string;rows:Tombstone[]};
export type SignedRetentionRecovery={payload:Snapshot;signature:string};
const iso=(v:Date|null)=>v?.toISOString()??null;

/** Export only minimal deletion lineage; caller must protect the signed snapshot outside the backup. */
export async function captureIsolatedRetentionRecovery(pool:Pool,key:KeyObject):Promise<SignedRetentionRecovery>{
 const db=new ExpertV11FoundationPostgres(pool,'admin_fixture');
 return db.transaction(async c=>{
  const {rows:[clock]}=await c.query('select statement_timestamp() captured, coalesce(jsonb_agg(to_jsonb(t) order by t.job_id),\'[]\'::jsonb) entries from '+schema+'.v3_retention t where evidence_deleted_at is not null or report_deleted_at is not null');
  const rows=(clock.entries as Record<string,any>[]).map(r=>({job_id:r.job_id,issuance_proof:r.issuance_proof,issued_at:new Date(r.issued_at),evidence_expires_at:new Date(r.evidence_expires_at),report_expires_at:new Date(r.report_expires_at),evidence_deleted_at:r.evidence_deleted_at?new Date(r.evidence_deleted_at):null,report_deleted_at:r.report_deleted_at?new Date(r.report_deleted_at):null}));
  const payload:Snapshot={version:'retention-recovery-v1',capturedAt:clock.captured.toISOString(),rows:rows.map(r=>({jobId:r.job_id,proofHash:expertV11Digest(r.issuance_proof),issuedAt:iso(r.issued_at)!,evidenceExpiresAt:iso(r.evidence_expires_at)!,reportExpiresAt:iso(r.report_expires_at)!,evidenceDeletedAt:iso(r.evidence_deleted_at),reportDeletedAt:iso(r.report_deleted_at)}))};
  return {payload,signature:sign(null,Buffer.from(domain+expertV11Digest(payload)),key).toString('base64url')};
 });
}
/** A restore must be offline. External recovery authority supplies the required capture boundary. */
export async function reconcileIsolatedRetentionRecovery(pool:Pool,snapshot:SignedRetentionRecovery,key:KeyObject,requiredCaptureAt:string){
 const p=snapshot.payload;
 if(p.version!=='retention-recovery-v1'||!Number.isFinite(Date.parse(requiredCaptureAt))||!Number.isFinite(Date.parse(p.capturedAt))||Date.parse(p.capturedAt)<Date.parse(requiredCaptureAt)||!verify(null,Buffer.from(domain+expertV11Digest(p)),key,Buffer.from(snapshot.signature,'base64url'))||new Set(p.rows.map(r=>r.jobId)).size!==p.rows.length)throw Error('RETENTION_RECOVERY_PROOF_INVALID');
 const db=new ExpertV11FoundationPostgres(pool,'admin_fixture');
 return db.transaction(async c=>{
  let applied=0;
  for(const t of p.rows){
   const {rows:[r]}=await c.query('select * from '+schema+'.v3_retention where job_id=$1 for update',[t.jobId]);
   if(!r){
    if((await c.query('select 1 from '+schema+'.job where id=$1',[t.jobId])).rowCount)throw Error('RETENTION_RECOVERY_ENROLLMENT_MISSING');
    continue;
   }
   if(expertV11Digest(r.issuance_proof)!==t.proofHash||iso(r.issued_at)!==t.issuedAt||iso(r.evidence_expires_at)!==t.evidenceExpiresAt||iso(r.report_expires_at)!==t.reportExpiresAt)throw Error('RETENTION_RECOVERY_SCOPE_MISMATCH');
   if(t.evidenceDeletedAt){
    await c.query('delete from '+schema+'.v3_archive where job_id=$1',[t.jobId]);
    // Timestamp precision is from the restored database's authoritative deadline.
    await c.query('update '+schema+'.v3_retention set evidence_deleted_at=coalesce(evidence_deleted_at,greatest(evidence_expires_at,$2::timestamptz)) where job_id=$1',[t.jobId,t.evidenceDeletedAt]);
   }
   if(t.reportDeletedAt){
    await c.query('delete from '+schema+'.artifact where job_id=$1 and issuance=$2',[t.jobId,JSON.stringify(r.issuance_proof)]);
    if((await c.query('select 1 from '+schema+'.artifact where job_id=$1',[t.jobId])).rowCount)throw Error('RETENTION_RECOVERY_ARTIFACT_MISMATCH');
    await c.query('update '+schema+'.v3_retention set report_deleted_at=coalesce(report_deleted_at,greatest(report_expires_at,$2::timestamptz)) where job_id=$1',[t.jobId,t.reportDeletedAt]);
   }
   applied++;
  }
  return {applied};
 });
}
