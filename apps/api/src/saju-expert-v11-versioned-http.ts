import type { PoolClient } from 'pg';
import { createExpertV11FoundationHttp } from './saju-expert-v11-foundation-http.js';
import { ExpertV11FoundationPostgres,expertV11FoundationSchema as schema,type ExpertV11Spec } from './saju-expert-v11-foundation-postgres.js';
import type { ExpertV11FoundationWorker } from './saju-expert-v11-foundation-worker.js';
import { ExpertV11V3Postgres,type V3Identity } from './saju-expert-v11-v3-postgres.js';
import type { ExpertV11V3Reader } from './saju-expert-v11-v3-worker.js';
import { EXPERT_V11_V3_VERSION } from './saju-expert-v11-v3-adapter.js';
import { requireExpertV11 } from './saju-expert-v11-consumption.js';

const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
/** Isolated server-only version selector. No client can request a downgrade for a new job. */
export function createExpertV11VersionedHttp(ports:{v2:ExpertV11FoundationPostgres;v3:ExpertV11V3Postgres;
 v2Reader:Pick<ExpertV11FoundationWorker,'read'>;v3Reader:Pick<ExpertV11V3Reader,'read'> & Partial<Pick<ExpertV11V3Reader,'pdf'|'metadata'>>;
 authenticate:(request:Request)=>Promise<V3Identity|null>}){
 async function actor(c:PoolClient,id:V3Identity){
  requireExpertV11(uuid.test(id.userId)&&uuid.test(id.subjectId),'EXPERT_V11_AUTH_REQUIRED');
  await c.query("select set_config('myeongha.expert_v11_user',$1,true),set_config('myeongha.expert_v11_subject',$2,true)",[id.userId,id.subjectId]);
 }
 async function version(c:PoolClient,id:V3Identity,jobId:string){
  await actor(c,id);
  requireExpertV11(uuid.test(jobId),'EXPERT_V11_JOB_UNAVAILABLE');
  const {rows:[job]}=await c.query("select spec->>'deliveryVersion' as version from "+schema+".job where id=$1 and user_id=$2 and subject_id=$3",[jobId,id.userId,id.subjectId]);
  requireExpertV11(job&&(job.version===null||job.version===EXPERT_V11_V3_VERSION),'EXPERT_V11_JOB_UNAVAILABLE');
  return job.version===EXPERT_V11_V3_VERSION?'v3':'v2';
 }
 return createExpertV11FoundationHttp({
  authenticate:ports.authenticate,
  db:{
   async enqueue(id:V3Identity,spec:ExpertV11Spec){
    requireExpertV11(spec&&typeof spec==='object'&&!Object.hasOwn(spec,'deliveryVersion'),'EXPERT_V11_V3_SPEC_INVALID');
    requireExpertV11(uuid.test(spec.readingId??'')&&uuid.test(spec.grantId??''),'EXPERT_V11_V3_SPEC_INVALID');
    const old=await ports.v3.transaction(async c=>{
     await actor(c,id);
     const {rows:[row]}=await c.query("select spec->>'deliveryVersion' as version from "+schema+".job where subject_id=$1 and reading_id=$2 and grant_id=$3",[id.subjectId,spec.readingId,spec.grantId]);
     return row&&row.version===null;
    });
    // Existing v2 grants remain bound to their historical job, never regenerated with v3.
    requireExpertV11(!old||spec.editorialProductId===undefined,'EXPERT_V11_REQUEST_ALREADY_BOUND');
    return old?ports.v2.enqueue(id,spec):ports.v3.enqueue(id,{...spec,deliveryVersion:EXPERT_V11_V3_VERSION});
   },
   transaction:<T>(fn:(c:PoolClient)=>Promise<T>)=>ports.v3.transaction(fn),
   async owned(c:PoolClient,id:V3Identity,jobId:string){return (await version(c,id,jobId))==='v3'?ports.v3.owned(c,id,jobId):ports.v2.owned(c,id,jobId)}
  },
  reader:{
   async pdf(id,jobId){const v=await ports.v3.transaction(c=>version(c,id,jobId));requireExpertV11(v==='v3'&&ports.v3Reader.pdf,'EXPERT_V11_PDF_UNAVAILABLE');return ports.v3Reader.pdf(id,jobId)},
   async metadata(id,jobId){const v=await ports.v3.transaction(c=>version(c,id,jobId));return v==='v3'&&ports.v3Reader.metadata?ports.v3Reader.metadata(id,jobId):null},
   async read(id,jobId){
   const v=await ports.v3.transaction(c=>version(c,id,jobId));
   return v==='v3'?ports.v3Reader.read(id,jobId):ports.v2Reader.read(id,jobId);
  }}
 });
}
