import {sign,verify,type KeyObject} from 'node:crypto';
import type {Pool} from 'pg';
import {ExpertV11FoundationPostgres} from './saju-expert-v11-foundation-postgres.js';
import {expertV11Digest} from './saju-expert-v11-service-adapter.js';
const domain='myeongha/isolated-v11-legal-recovery/v1:';
const table='commerce_saju_private.v11_legal_tombstone_v1';
type Marker={kind:'claim'|'notice'|'purchase';objectId:string;fingerprint:string;deadline:string;purgedAt:string;resolvedAt:string|null};
type Payload={version:'v11-legal-recovery-v1';capturedAt:string;rows:Marker[]};
export type SignedLegalRecovery={payload:Payload;signature:string};
export async function hasIsolatedLegalRecovery(pool:Pool){
 return new ExpertV11FoundationPostgres(pool,'admin_fixture').transaction(async c=>(await c.query("select to_regclass($1) is not null installed",[table])).rows[0]?.installed===true);
}
export async function captureIsolatedLegalRecovery(pool:Pool,key:KeyObject):Promise<SignedLegalRecovery>{
 return new ExpertV11FoundationPostgres(pool,'admin_fixture').transaction(async c=>{
  await c.query("set local timezone='UTC'");
  const {rows:[r]}=await c.query(`select statement_timestamp() captured,coalesce(jsonb_agg(to_jsonb(m) order by m.seq),'[]'::jsonb) markers from (
    select sequence_no seq,kind,object_id::text "objectId",fingerprint,deadline::text deadline,purged_at::text "purgedAt",resolved_at::text "resolvedAt" from ${table}
  )m`);
  const payload:Payload={version:'v11-legal-recovery-v1',capturedAt:r.captured.toISOString(),rows:r.markers.map(({seq,...m}:Marker&{seq:number})=>m)};
  return {payload,signature:sign(null,Buffer.from(domain+expertV11Digest(payload)),key).toString('base64url')};
 });
}
export function verifyLegalRecovery(snapshot:SignedLegalRecovery,key:KeyObject,required:string){
 const p=snapshot?.payload;
 if(!p||p.version!=='v11-legal-recovery-v1'||!Number.isFinite(Date.parse(required))||!Number.isFinite(Date.parse(p.capturedAt))||Date.parse(p.capturedAt)<Date.parse(required)||!Array.isArray(p.rows)||!verify(null,Buffer.from(domain+expertV11Digest(p)),key,Buffer.from(snapshot.signature,'base64url'))||new Set(p.rows.map(r=>r.kind+':'+r.objectId)).size!==p.rows.length)throw Error('V11_LEGAL_RECOVERY_PROOF_INVALID');
 for(const r of p.rows)if(!['claim','notice','purchase'].includes(r.kind)||!/^[a-f0-9-]{36}$/.test(r.objectId)||!/^[a-f0-9]{64}$/.test(r.fingerprint)||!Number.isFinite(Date.parse(r.deadline))||!Number.isFinite(Date.parse(r.purgedAt))||Date.parse(r.deadline)>Date.parse(r.purgedAt)||(r.kind==='claim'?r.resolvedAt===null||!Number.isFinite(Date.parse(r.resolvedAt)):r.resolvedAt!==null))throw Error('V11_LEGAL_RECOVERY_MARKER_INVALID');
}
export async function reconcileIsolatedLegalRecovery(pool:Pool,snapshot:SignedLegalRecovery,key:KeyObject,required:string){
 verifyLegalRecovery(snapshot,key,required);
 return new ExpertV11FoundationPostgres(pool,'admin_fixture').transaction(async c=>{
  await c.query("set local timezone='UTC'");
  let applied=0;
  // Claims precede notices, and original purchase deletion order (chapter before base) is retained.
  const rows=[...snapshot.payload.rows].sort((a,b)=>['claim','notice','purchase'].indexOf(a.kind)-['claim','notice','purchase'].indexOf(b.kind));
  for(const r of rows){
   const {rows:[v]}=await c.query('select commerce_saju_private.replay_v11_legal_tombstone_v1($1,$2,$3,$4,$5,$6) ok',[r.kind,r.objectId,r.fingerprint,r.deadline,r.purgedAt,r.resolvedAt]);
   if(v?.ok!==true)throw Error('V11_LEGAL_REPLAY_BLOCKED');
   applied++;
  }
  return {applied};
 });
}
