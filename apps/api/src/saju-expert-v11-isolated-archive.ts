import {gzipSync,gunzipSync} from 'node:zlib';
import type {Pool,PoolClient} from 'pg';
import {expertV11Digest,issueExpertV11Isolated,reopenExpertV11Isolated,type ExpertV11Binding,type ExpertV11Stored} from './saju-expert-v11-service-adapter.js';
import {encryptSajuNarrativeArtifactBodyV1,decryptSajuNarrativeArtifactBodyV1,type SajuNarrativeArtifactKeyProviderV1,type EncryptedSajuNarrativeArtifactBodyV1} from './saju-narrative-artifact-crypto-v1.js';

type IssueInput=Parameters<typeof issueExpertV11Isolated>[0];
type OpenInput=Omit<Parameters<typeof reopenExpertV11Isolated>[0],'stored'>;
const CHUNK=512*1024;
const MAX_ARCHIVE=512*1024*1024;
const check=(ok:unknown,code:string)=>{if(!ok)throw Error(code)};
function guard(){check(process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE==='explicit-local-only'&&process.env.MYEONGHA_EXPERT_V11_DB==='explicit-local-only','EXPERT_V11_ISOLATED_DB_ONLY')}
const identity=(b:ExpertV11Binding,source:string,no:number)=>({subjectId:b.subjectId,readingId:b.readingId,artifactId:b.attemptId+':'+no,originatingGrantId:b.grantId,target:b.target,sourcePayloadHash:source,editionRef:'expert-v11-isolated-archive-v1'});
export class IsolatedExpertV11ArchiveRepository {
 constructor(private readonly pool:Pool,private readonly keys:SajuNarrativeArtifactKeyProviderV1){guard()}
 private async transaction<T>(fn:(c:PoolClient)=>Promise<T>):Promise<T>{
  guard();const c=await this.pool.connect();
  try{await c.query('begin');const g=await c.query("select current_database() db,current_setting('server_version_num')::int version");
   check(g.rows[0].db==='myeongha_saju_sandbox_v1'&&Math.floor(g.rows[0].version/10000)===17,'EXPERT_V11_ISOLATED_DATABASE_REQUIRED');
   const r=await fn(c);await c.query('commit');return r;
  }catch(e){await c.query('rollback');throw e}finally{c.release()}
 }
 private async active(c:PoolClient,b:ExpertV11Binding){const s=await c.query("select id from public.subjects where id=$1 and status='active' for share",[b.subjectId]);check(s.rowCount===1,'EXPERT_V11_SUBJECT_INACTIVE')}
 private async purchaseRevision(c:PoolClient,b:ExpertV11Binding){const q=await c.query("select r.birth_revision_id::text revision from commerce_saju_private.narrative_purchase_scope_v1 s join public.commerce_saju_records_v1 r on r.id=s.record_id and r.subject_id=s.subject_id join public.commerce_receipts cr on cr.purchase_intent_id=s.purchase_intent_id join public.entitlement_grants g on g.source_receipt_id=cr.id where s.subject_id=$1 and s.reading_id=$2 and g.id=$3 and s.specialty=$4 and s.chapter_id is not distinct from $5 and g.status='active' and cr.verification_status='verified'",[b.subjectId,b.readingId,b.grantId,b.specialtyId,b.target.kind==='chapter'?b.target.chapterId:null]);check(q.rowCount===1&&q.rows[0].revision===b.birthRevisionId,'EXPERT_V11_PURCHASE_REVISION_MISMATCH')}
 private async authorized(input:OpenInput){const b=input.binding,g=await input.grants.resolve({subjectId:b.subjectId,readingId:b.readingId,specialtyId:b.specialtyId,target:b.target,originatingGrantId:b.grantId});check(g?.grantId===b.grantId,'EXPERT_V11_CURRENT_GRANT_REQUIRED')}
 async issue(input:IssueInput){
  await this.authorized(input);const b=input.binding;
  await this.transaction(async c=>{await this.active(c,b);await this.purchaseRevision(c,b);await c.query("insert into expert_v11_private.issue_v1(attempt_id,subject_id,reading_id,grant_id,binding_hash,state) values($1,$2,$3,$4,$5,'pending')",[b.attemptId,b.subjectId,b.readingId,b.grantId,expertV11Digest(b)])});
  // A pending attempt is not automatically retried. No paid provider is connected.
  const result=await issueExpertV11Isolated(input);
  const s=result.stored,source=expertV11Digest(s.issue);
  const header=Buffer.from(JSON.stringify({issue:s.issue,signature:s.signature,request:s.request,envelope:s.archive.envelope,receipt:s.delivery.receipt,packets:[...s.delivery.packets]}),'utf8');
  const raw=s.archive.raw;
  check(header.length+raw.length<=MAX_ARCHIVE,'EXPERT_V11_ARCHIVE_SIZE');
  const size=Buffer.alloc(8);size.writeBigUInt64BE(BigInt(header.length));
  const compressed=gzipSync(Buffer.concat([size,header,raw]),{level:4});
  const count=Math.ceil(compressed.length/CHUNK);
  await this.authorized(input);
  await this.transaction(async c=>{
   await this.active(c,b);await this.purchaseRevision(c,b);
   const row=await c.query("select state,binding_hash from expert_v11_private.issue_v1 where attempt_id=$1 and subject_id=$2 for update",[b.attemptId,b.subjectId]);
   check(row.rows[0]?.state==='pending'&&row.rows[0]?.binding_hash===expertV11Digest(b),'EXPERT_V11_ARCHIVE_CONFLICT');
   for(let n=0;n<count;n++){const encrypted=await encryptSajuNarrativeArtifactBodyV1({identity:identity(b,source,n),plaintext:compressed.subarray(n*CHUNK,(n+1)*CHUNK).toString('base64'),keyProvider:this.keys});await c.query('insert into expert_v11_private.part_v1(attempt_id,part_no,encrypted) values($1,$2,$3)',[b.attemptId,n,JSON.stringify(encrypted)])}
   await c.query("update expert_v11_private.issue_v1 set state='ready',source_hash=$2,part_count=$3 where attempt_id=$1",[b.attemptId,source,count]);
  });
  return {...result,storage:{encryptedParts:count,compressedBytes:compressed.length}};
 }
 async reopen(input:OpenInput){
  await this.authorized(input);const b=input.binding;
  const {stored,source}=await this.transaction(async c=>{
   await this.active(c,b);await this.purchaseRevision(c,b);const row=await c.query("select source_hash,part_count,binding_hash from expert_v11_private.issue_v1 where attempt_id=$1 and subject_id=$2 and reading_id=$3 and grant_id=$4 and state='ready'",[b.attemptId,b.subjectId,b.readingId,b.grantId]);
   const h=row.rows[0];check(h&&h.binding_hash===expertV11Digest(b),'EXPERT_V11_ARCHIVE_UNAVAILABLE');
   const parts=await c.query('select part_no,encrypted from expert_v11_private.part_v1 where attempt_id=$1 order by part_no',[b.attemptId]);
   check(parts.rowCount===h.part_count&&parts.rows.every((p,i)=>p.part_no===i),'EXPERT_V11_ARCHIVE_INCOMPLETE');
   const data:Buffer[]=[];for(const p of parts.rows){const plain=await decryptSajuNarrativeArtifactBodyV1({identity:identity(b,h.source_hash,p.part_no),encrypted:p.encrypted as EncryptedSajuNarrativeArtifactBodyV1,keyProvider:this.keys});data.push(Buffer.from(plain,'base64'))}
   const all=gunzipSync(Buffer.concat(data),{maxOutputLength:MAX_ARCHIVE+8});const n=Number(all.readBigUInt64BE());check(Number.isSafeInteger(n)&&n>0&&n<all.length-8,'EXPERT_V11_ARCHIVE_INVALID');
   const v=JSON.parse(all.subarray(8,n+8).toString('utf8'));
   const stored:ExpertV11Stored={issue:v.issue,signature:v.signature,request:v.request,archive:{raw:all.subarray(n+8),envelope:v.envelope},delivery:{receipt:v.receipt,packets:new Map(v.packets)}};
   check(expertV11Digest(stored.issue)===h.source_hash,'EXPERT_V11_ARCHIVE_HASH_MISMATCH');
   return {stored,source:h.source_hash as string};
  });
  const projection=await reopenExpertV11Isolated({...input,stored});return {stored,projection,source};
 }
}
