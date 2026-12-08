import {sign,verify,type KeyObject} from 'node:crypto';
import type {Pool} from 'pg';
import {ExpertV11FoundationPostgres} from './saju-expert-v11-foundation-postgres.js';
import {expertV11Digest} from './saju-expert-v11-service-adapter.js';

const domain='myeongha/isolated-temporal-retention-recovery/v1:';
const table='commerce_saju_private.temporal_retention_v1';
const binding='commerce_saju_private.approved_component_reading_v1';
const proof='commerce_saju_private.approved_source_issue_proofs_v1';
type Marker={readingId:string;purchaseId:string;responseHash:string;proofHash:string;period:string;issued:string;evidenceExpires:string;reportExpires:string;evidenceDeleted:string|null;reportDeleted:string|null};
type Payload={version:'temporal-retention-recovery-v1';capturedAt:string;rows:Marker[]};
export type SignedTemporalRecovery={payload:Payload;signature:string};
const select=`select t.reading_id::text "readingId",t.purchase_intent_id::text "purchaseId",t.stored_response_hash "responseHash",
 t.period_reference period,t.issued_at::text issued,t.evidence_expires_at::text "evidenceExpires",t.report_expires_at::text "reportExpires",
 t.evidence_deleted_at::text "evidenceDeleted",t.report_deleted_at::text "reportDeleted",p.proof_envelope-'readerSource' as envelope
 from ${table} t join ${proof} p on p.reading_id=t.reading_id`;
const captureSelect=select.replace(' join '+proof+' p',' left join '+proof+' p');
const marker=(r:Omit<Marker,'proofHash'>&{envelope:unknown}):Marker=>{const {envelope,...fields}=r;return {...fields,proofHash:expertV11Digest(envelope)}};
const same=(a:Marker,b:Marker)=>a.readingId===b.readingId&&a.purchaseId===b.purchaseId&&a.responseHash===b.responseHash&&a.proofHash===b.proofHash&&a.period===b.period&&a.issued===b.issued&&a.evidenceExpires===b.evidenceExpires&&a.reportExpires===b.reportExpires;

/** Offline only. The independent recovery authority retains the signed ledger and required capture boundary. */
export async function captureIsolatedTemporalRecovery(pool:Pool,key:KeyObject):Promise<SignedTemporalRecovery>{
 const db=new ExpertV11FoundationPostgres(pool,'admin_fixture');
 return db.transaction(async c=>{
  await c.query("set local timezone='UTC'");
  // The clock and every marker use one MVCC statement snapshot. A missing proof must not silently omit a deletion.
  const {rows:[snapshot]}=await c.query(`select statement_timestamp() as captured,coalesce(jsonb_agg(to_jsonb(m) order by m."readingId"),'[]'::jsonb) as markers from (${captureSelect} where t.evidence_deleted_at is not null or t.report_deleted_at is not null) m`);
  if(!snapshot||!Array.isArray(snapshot.markers)||snapshot.markers.some((r:{envelope:unknown})=>!r.envelope||typeof r.envelope!=='object'))throw Error('TEMPORAL_RECOVERY_LEDGER_INCOMPLETE');
  const payload:Payload={version:'temporal-retention-recovery-v1',capturedAt:snapshot.captured.toISOString(),rows:snapshot.markers.map(marker)};
  return {payload,signature:sign(null,Buffer.from(domain+expertV11Digest(payload)),key).toString('base64url')};
 });
}
export async function reconcileIsolatedTemporalRecovery(pool:Pool,snapshot:SignedTemporalRecovery,key:KeyObject,requiredCaptureAt:string){
 const p=snapshot.payload;
 if(p.version!=='temporal-retention-recovery-v1'||!Number.isFinite(Date.parse(requiredCaptureAt))||!Number.isFinite(Date.parse(p.capturedAt))||Date.parse(p.capturedAt)<Date.parse(requiredCaptureAt)||!verify(null,Buffer.from(domain+expertV11Digest(p)),key,Buffer.from(snapshot.signature,'base64url'))||new Set(p.rows.map(r=>r.readingId)).size!==p.rows.length)throw Error('TEMPORAL_RECOVERY_PROOF_INVALID');
 const db=new ExpertV11FoundationPostgres(pool,'admin_fixture');
 return db.transaction(async c=>{
  await c.query("set local timezone='UTC'");
  let applied=0;
  for(const t of p.rows){
   const {rows:[r]}=await c.query(select+' where t.reading_id=$1 for update of t,p',[t.readingId]);
   if(!r){
    if((await c.query('select 1 from '+binding+' where reading_id=$1 union all select 1 from public.readings where id=$1',[t.readingId])).rowCount)throw Error('TEMPORAL_RECOVERY_ENROLLMENT_MISSING');
    continue;
   }
   if(!same(marker(r),t))throw Error('TEMPORAL_RECOVERY_SCOPE_MISMATCH');
   if(t.evidenceDeleted){
    await c.query("update "+proof+" set proof_envelope=proof_envelope-'readerSource' where reading_id=$1 and proof_envelope ? 'readerSource'",[t.readingId]);
    await c.query('update '+table+' set evidence_deleted_at=coalesce(evidence_deleted_at,$2::timestamptz) where reading_id=$1',[t.readingId,t.evidenceDeleted]);
   }
   if(t.reportDeleted){
    await c.query('update '+table+' set report_deleted_at=coalesce(report_deleted_at,$2::timestamptz) where reading_id=$1',[t.readingId,t.reportDeleted]);
    const result=await c.query("update public.reading_refs set response_snapshot_jsonb='{}'::jsonb,required_action_jsonb=null,clarifications_jsonb=null,calculation_ambiguity_jsonb=null where reading_id=$1 and response_hash=$2",[t.readingId,t.responseHash]);
    if(result.rowCount!==1)throw Error('TEMPORAL_RECOVERY_REPORT_MISMATCH');
   }
   applied++;
  }
  return {applied};
 });
}
