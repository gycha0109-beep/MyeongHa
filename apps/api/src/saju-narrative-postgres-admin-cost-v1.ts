import type { PostgresSubjectPoolV1 } from './postgres-subject-execution.js';
import { ADMIN_READ_DB_ROLE_V1, ADMIN_READ_PRINCIPAL_SQL_V1 } from './admin-postgres-read-v1.js';
import type { AdminNarrativeGenerationCostRowV1 } from './admin-reading-generation-cost-v1.js';
import type { DeepSeekNarrativeObservationV1 } from './saju-narrative-deepseek-v1.js';
import { SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1, getSajuNarrativeEditionRefV1 } from '../../../packages/domain/src/index.js';

async function readOnly<T>(pool:PostgresSubjectPoolV1,fn:(c:Awaited<ReturnType<PostgresSubjectPoolV1['connect']>>)=>Promise<T>){
 const c=await pool.connect();try{
  await c.query('BEGIN READ ONLY');
  const role=await c.query<{currentUser:string}>(ADMIN_READ_PRINCIPAL_SQL_V1);
  if(role.rows.length!==1||role.rows[0]?.currentUser!==ADMIN_READ_DB_ROLE_V1)throw Error('DEDICATED_ADMIN_READER_REQUIRED');
  const result=await fn(c);await c.query('COMMIT');return result;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
const integer=(v:unknown)=>{const n=Number(v);if(v===null||!Number.isSafeInteger(n)||n<0)throw Error('INVALID_ADMIN_COST');return n;};

export function createPostgresNarrativeAdminCostReadV1(pool:PostgresSubjectPoolV1){
 return async(readingId:string,limit:number,offset:number):Promise<readonly AdminNarrativeGenerationCostRowV1[]>=>{
  if(!/^[a-f0-9-]{36}$/i.test(readingId)||!Number.isInteger(limit)||limit<1||limit>51||!Number.isInteger(offset)||offset<0||offset>10000)throw Error('INVALID_COST_QUERY');
  return readOnly(pool,async c=>{
   const result=await c.query<Record<string,unknown>>(`select a.*,j.source_reading_id::text as reading_id,j.status as generation_status
    from narrative_cost_private.attempts_v1 a join public.saju_narrative_generation_jobs_v1 j on j.job_id=a.job_id
    where j.source_reading_id=$1::uuid order by a.created_at,a.id limit $2 offset $3`,[readingId,limit,offset]);
   return result.rows.map(r=>{
    const target=r.target_kind==='base'?{kind:'base' as const}:{kind:'chapter' as const,chapterId:String(r.chapter_id)};
    const p=SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1.find(p=>getSajuNarrativeEditionRefV1(p.specialtyId,target)===r.edition_ref);
    if(!p||!['deepseek-flash','deepseek-v4-pro'].includes(String(r.model)))throw Error('INVALID_COST_EDITION_OR_MODEL');
    const observation:DeepSeekNarrativeObservationV1={readingId:String(r.reading_id),jobId:String(r.job_id),attempt:integer(r.attempt),
     editionRef:String(r.edition_ref),specialtyId:p.specialtyId,target,promptVersion:String(r.prompt_version),
     provider:'deepseek',model:r.model as DeepSeekNarrativeObservationV1['model'],documentedModelVersion:String(r.documented_model_version??'unobserved'),
     observedAt:new Date(String(r.observed_at??r.created_at)).toISOString(),outcome:String(r.outcome??r.dispatch),elapsedMs:r.elapsed_ms===null?0:integer(r.elapsed_ms),
     usage:r.input_tokens===null?null:{inputTokens:integer(r.input_tokens),cachedInputTokens:integer(r.cached_input_tokens),outputTokens:integer(r.output_tokens)},
     estimatedCostMicroUsd:r.estimated_micro_usd===null?null:integer(r.estimated_micro_usd),priceVersion:String(r.price_version),synthetic:r.synthetic===true};
    return {observation,generationStatus:String(r.generation_status),reservationState:String(r.state),dispatchState:String(r.dispatch),reservedMicroUsd:integer(r.reserved_micro_usd)};
   });
  });
 };
}
export async function readPostgresNarrativeBudgetSummaryV1(pool:PostgresSubjectPoolV1){
 return readOnly(pool,async c=>{
  const budget=await c.query('select cap_micro_usd::text,reserved_micro_usd::text,spent_micro_usd::text from narrative_cost_private.budget_v1 where id');
  const groups=await c.query(`select edition_ref,target_kind,chapter_id,model,state,dispatch,coalesce(outcome,'unobserved') as outcome,
    count(*)::text as attempts,count(*) filter(where estimated_micro_usd is null)::text as unknown_usage,
    sum(estimated_micro_usd)::text as estimated_micro_usd,
    sum(reserved_micro_usd) filter(where state='reserved')::text as outstanding_micro_usd
    from narrative_cost_private.attempts_v1 group by edition_ref,target_kind,chapter_id,model,state,dispatch,outcome
    order by edition_ref,model,state`);
  return {budget:budget.rows[0]??null,groups:groups.rows,invoiceReconciled:false};
 });
}
