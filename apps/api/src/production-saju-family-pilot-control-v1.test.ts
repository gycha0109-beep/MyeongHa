import {expect,it} from 'vitest';
import {createProductionFamilyPilotControlV1} from './production-saju-family-pilot-control-v1.js';
import type {PostgresTransactionQueryV1} from './postgres-subject-execution.js';
it('only a ready and bound worker may wake the fixed job, with durable deduplication',async()=>{
 const now=Date.UTC(2026,11,18,14);let didReserve=false;
 const q:PostgresTransactionQueryV1['query']=async <Row>()=>{const r=!didReserve;didReserve=true;return {rows:[{reserved:r}] as Row[]};};
 const calls:{url:string;body:unknown}[]=[];
 const run=createProductionFamilyPilotControlV1({job:{project:'test-project',region:'asia-northeast1',job:'private-pilot-job'},
  authenticateBoundWorker:async r=>r.headers.has('X-Test-Private-Binding'),
  fetchReadinessAttestation:async()=>({scope:'family-pilot-live-v1',readyUntilMs:now+120000}),
  getGoogleAccessToken:async()=> 't'.repeat(50),executeControl:f=>f({query:q}),now:()=>now,
  transport:async(u,opts)=>{calls.push({url:String(u),body:opts?.body});return Response.json({name:'operation'});},
 });
 const get=(path:string,method='GET')=>new Request('https://bound.internal'+path,{method,headers:{'X-Test-Private-Binding':'yes'}});
 expect((await run(new Request('https://bound.internal/ready'))).status).toBe(404);
 expect((await run(get('/ready'))).status).toBe(204);
 expect((await run(get('/wake','POST'))).status).toBe(202);
 expect((await run(get('/wake','POST'))).status).toBe(202);
 expect(calls).toEqual([{url:'https://run.googleapis.com/v2/projects/test-project/locations/asia-northeast1/jobs/private-pilot-job:run',body:'{}'}]);
});
