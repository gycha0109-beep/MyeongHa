import { readFileSync } from 'node:fs';
import { Pool } from 'pg';
import { IsolatedReadingRetentionScheduler } from '../../dist/apps/api/src/saju-v11-retention-scheduler.js';
if(process.env.NODE_ENV==='production'||process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE!=='explicit-local-only'||process.env.MYEONGHA_EXPERT_V11_DB!=='explicit-local-only')throw Error('RETENTION_ISOLATED_ONLY');
const f=JSON.parse(readFileSync(process.env.MYEONGHA_NARRATIVE_FIXTURE_FILE,'utf8'));
if(f.database!=='myeongha_saju_sandbox_v1'||!/^myeongha-narrative-fixture-[a-f0-9]{12}$/u.test(f.name)||!Number.isInteger(f.port)||f.port<1024||f.port>65535)throw Error('RETENTION_FIXTURE_INVALID');
const pool=new Pool({host:'127.0.0.1',port:f.port,database:f.database,user:'postgres',password:f.password,max:2,connectionTimeoutMillis:5000});
const ctl=new AbortController();
process.once('SIGINT',()=>ctl.abort());process.once('SIGTERM',()=>ctl.abort());
try{
 const runner=new IsolatedReadingRetentionScheduler(pool);
 if(process.argv.includes('--once'))console.log(JSON.stringify(await runner.tick()));
 else await runner.run(ctl.signal,60000,()=>console.error('RETENTION_TICK_FAILED'));
}finally{await pool.end()}
