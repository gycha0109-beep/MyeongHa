import { setTimeout as delay } from 'node:timers/promises';
import type { Pool } from 'pg';
import { ExpertV11FoundationPostgres } from './saju-expert-v11-foundation-postgres.js';

export class IsolatedReadingRetentionScheduler {
  private readonly db:ExpertV11FoundationPostgres;
  constructor(pool:Pool){this.db=new ExpertV11FoundationPostgres(pool,'admin_fixture')}
  async tick(){
    const deletion=await this.db.transaction(async c=>(await c.query('select * from expert_v11_foundation_private.sweep_v3_retention()')).rows[0]);
    const queued=await this.db.transaction(async c=>(await c.query('select expert_v11_foundation_private.queue_v3_expiry_notices() n')).rows[0].n);
    const delivered=await this.db.transaction(async c=>(await c.query('select expert_v11_foundation_private.deliver_v3_expiry_notices() n')).rows[0].n);
    const temporal=await this.db.transaction(async c=>{
      const installed=(await c.query("select to_regprocedure('commerce_saju_private.sweep_temporal_retention_v1(timestamptz,integer)') is not null as installed")).rows[0]?.installed===true;
      if(!installed)return undefined;
      const deletion=(await c.query('select * from commerce_saju_private.sweep_temporal_retention_v1()')).rows[0];
      const notices=(await c.query('select * from commerce_saju_private.tick_temporal_expiry_notices_v1()')).rows[0];
      return {deletion,notices};
    });
    return {deletion,queued,delivered,...(temporal?{temporal}:{})};
  }
  async run(signal:AbortSignal, intervalMs=60_000,onError:(error:unknown)=>void=()=>{}){
    if(!Number.isSafeInteger(intervalMs)||intervalMs<1000)throw Error('RETENTION_INTERVAL_INVALID');
    while(!signal.aborted){
      try{await this.tick()}catch(error){onError(error)}
      try{await delay(intervalMs,undefined,{signal})}catch(error){if(!signal.aborted)throw error}
    }
  }
}
