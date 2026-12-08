import type { SajuNarrativeOfficialCostPortV1 } from './saju-narrative-official-generation-v1.js';
import { deepseekNarrativePriceV1, type DeepSeekNarrativeObservationV1 } from './saju-narrative-deepseek-v1.js';
import { estimateSeyeonAiCallCostV1 } from './seyeon-ai-usage-cost-v1.js';
import type { PostgresSubjectPoolV1 } from './postgres-subject-execution.js';

type Row = Record<string, unknown>;
type CostModel = DeepSeekNarrativeObservationV1['model'];
const asInt=(v:unknown)=>{const n=Number(v);if(v===null||!Number.isSafeInteger(n)||n<0)throw Error('INVALID_COST_INTEGER');return n;};
const modelOf=(v:unknown):CostModel=>{if(v!=='deepseek-flash'&&v!=='deepseek-v4-pro')throw Error('UNAPPROVED_COST_MODEL');return v;};
const quote=(n:number,priceVersion:string)=>({currency:'USD',amountMinor:Math.ceil(n/10000),priceVersion});
const estimate=(model:CostModel,usage:NonNullable<DeepSeekNarrativeObservationV1['usage']>)=>{
 const n=estimateSeyeonAiCallCostV1({providerKey:'deepseek',modelKey:model,price:deepseekNarrativePriceV1(model),usage:{...usage,reasoningTokens:null}}).estimatedCostMicroUsd;
 if(n===null)throw Error('COST_UNKNOWN');return n;
};

/** Server-only candidate. Each operation commits before network dispatch. Never shares a customer transaction. */
export class PostgresNarrativeCostLedgerV1 implements SajuNarrativeOfficialCostPortV1 {
 constructor(private readonly pool:PostgresSubjectPoolV1,private readonly perCallMicroUsd:number,private readonly synthetic:boolean){
  if(!Number.isSafeInteger(perCallMicroUsd)||perCallMicroUsd<1)throw Error('INVALID_RESERVATION');
 }
 private async tx<T>(fn:(client:Awaited<ReturnType<PostgresSubjectPoolV1['connect']>>)=>Promise<T>):Promise<T>{
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const r=await c.query<{role:string}>('select current_user::text as role');
   if(r.rows[0]?.role!=='myeongha_narrative_cost_executor')throw Error('DEDICATED_NARRATIVE_COST_ROLE_REQUIRED');
   const lock=await c.query('select id from narrative_cost_private.budget_v1 where id=true for update');
   if(lock.rows.length!==1)throw Error('NARRATIVE_BUDGET_NOT_CONFIGURED');
   const result=await fn(c);await c.query('COMMIT');return result;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async reserve(i:Parameters<SajuNarrativeOfficialCostPortV1['reserve']>[0]){
  const model=modelOf(i.model),price=deepseekNarrativePriceV1(model);
  if(i.provider!==(this.synthetic?'synthetic-fake':'deepseek'))throw Error('COST_PROVIDER_MISMATCH');
  return this.tx(async c=>{
   const r=await c.query('select * from narrative_cost_private.attempts_v1 where job_id=$1::uuid and attempt=$2',[i.jobId,i.attempt]);
   if(r.rows.length)throw Error('RESERVATION_ALREADY_USED');
   const u=await c.query('update narrative_cost_private.budget_v1 set reserved_micro_usd=reserved_micro_usd+$1 where id and spent_micro_usd+reserved_micro_usd+$1<=cap_micro_usd returning id',[this.perCallMicroUsd]);
   if(u.rows.length!==1)throw Error('NARRATIVE_TOTAL_BUDGET_LIMIT');
   const a=await c.query(`insert into narrative_cost_private.attempts_v1(job_id,attempt,edition_ref,target_kind,chapter_id,provider,model,prompt_version,price_version,reserved_micro_usd,synthetic)
    select job_id,attempt,edition_ref,target_kind,chapter_id,$5,$6,prompt_version,$7,$8,$9
    from public.saju_narrative_generation_jobs_v1 where job_id=$1::uuid and subject_id=$2::uuid and attempt=$3
      and budget_reservation_ref=$4 and status='leased' and lease_until>clock_timestamp() returning id`,
    [i.jobId,i.subjectId,i.attempt,i.reservationRef,i.provider,model,price.priceVersion,this.perCallMicroUsd,this.synthetic]);
   if(a.rows.length!==1)throw Error('UNBOUND_COST_RESERVATION');
   return {reservationRef:i.reservationRef,priceVersion:price.priceVersion};
  });
 }
 async markDispatch(jobId:string,attempt:number){
  await this.tx(async c=>{
   const r=await c.query(`update narrative_cost_private.attempts_v1 a set dispatch='unknown'
    from public.saju_narrative_generation_jobs_v1 j where a.job_id=j.job_id and a.job_id=$1::uuid and a.attempt=$2
    and a.state='reserved' and a.dispatch='not_dispatched' and j.attempt=a.attempt and j.status='generating' and j.lease_until>clock_timestamp() returning a.id`,[jobId,attempt]);
   if(r.rows.length!==1)throw Error('DISPATCH_FENCE_REFUSED');
  });
 }
 async record(o:DeepSeekNarrativeObservationV1){
  if(!o.jobId||!o.attempt||o.synthetic!==this.synthetic)throw Error('UNBOUND_COST_OBSERVATION');
  const price=deepseekNarrativePriceV1(o.model);
  const amount=o.usage?estimate(o.model,o.usage):null;
  if(amount!==o.estimatedCostMicroUsd||price.priceVersion!==o.priceVersion)throw Error('COST_QUOTE_MISMATCH');
  await this.tx(async c=>{
   const r=await c.query(`update narrative_cost_private.attempts_v1 a set dispatch=$3,input_tokens=$4,cached_input_tokens=$5,output_tokens=$6,estimated_micro_usd=$7,outcome=$8,elapsed_ms=$9,observed_at=$10,documented_model_version=$11
   from public.saju_narrative_generation_jobs_v1 j
   where a.job_id=j.job_id and a.job_id=$1::uuid and a.attempt=$2 and a.state='reserved' and a.dispatch='unknown' and a.observed_at is null
   and j.source_reading_id=$12::uuid and a.edition_ref=$13 and a.prompt_version=$14 and a.model=$15 and a.price_version=$16 and a.synthetic=$17 returning a.id`,
   [o.jobId,o.attempt,o.usage?'observed':'unknown',o.usage?.inputTokens??null,o.usage?.cachedInputTokens??null,o.usage?.outputTokens??null,amount,o.outcome,o.elapsedMs,o.observedAt,o.documentedModelVersion,o.readingId,o.editionRef,o.promptVersion,o.model,o.priceVersion,o.synthetic]);
   if(r.rows.length!==1)throw Error('UNBOUND_OR_DUPLICATE_COST_OBSERVATION');
  });
 }
 async settle(i:Parameters<SajuNarrativeOfficialCostPortV1['settle']>[0]){
  return this.tx(async c=>{
   const r=await c.query<Row>(`select a.* from narrative_cost_private.attempts_v1 a join public.saju_narrative_generation_jobs_v1 j on j.job_id=a.job_id
    where j.budget_reservation_ref=$1 and a.job_id=$2::uuid and a.attempt=$3`,[i.reservationRef,i.jobId,i.attempt]);
   const a=r.rows[0];
   if(r.rows.length!==1||!a||a.dispatch!=='observed'||asInt(a.input_tokens)!==i.inputTokens||asInt(a.cached_input_tokens)!==i.cachedInputTokens||asInt(a.output_tokens)!==i.outputTokens)throw Error('COST_EVIDENCE_MISMATCH');
   const n=asInt(a.estimated_micro_usd),p=String(a.price_version);
   if(a.state==='settled')return quote(n,p);
   if(a.state!=='reserved')throw Error('RESERVATION_INACTIVE');
   await c.query('update narrative_cost_private.budget_v1 set reserved_micro_usd=reserved_micro_usd-$1,spent_micro_usd=spent_micro_usd+$2 where id',[asInt(a.reserved_micro_usd),n]);
   await c.query("update narrative_cost_private.attempts_v1 set state='settled',finalized_at=clock_timestamp() where id=$1::uuid",[a.id]);
   return quote(n,p);
  });
 }
 async release(i:Parameters<SajuNarrativeOfficialCostPortV1['release']>[0]){
  await this.tx(async c=>{
   const r=await c.query<Row>(`select a.* from narrative_cost_private.attempts_v1 a join public.saju_narrative_generation_jobs_v1 j on j.job_id=a.job_id
    where j.budget_reservation_ref=$1 and a.job_id=$2::uuid and a.attempt=$3`,[i.reservationRef,i.jobId,i.attempt]);
   const a=r.rows[0];
   if(r.rows.length!==1||!a||a.dispatch!=='not_dispatched')throw Error('DISPATCH_RECONCILIATION_REQUIRED');
   if(a.state==='released')return;
   if(a.state!=='reserved')throw Error('RESERVATION_INACTIVE');
   await c.query('update narrative_cost_private.budget_v1 set reserved_micro_usd=reserved_micro_usd-$1 where id',[asInt(a.reserved_micro_usd)]);
   await c.query("update narrative_cost_private.attempts_v1 set state='released',outcome=$2,finalized_at=clock_timestamp() where id=$1::uuid",[a.id,i.reason]);
  });
 }
}
