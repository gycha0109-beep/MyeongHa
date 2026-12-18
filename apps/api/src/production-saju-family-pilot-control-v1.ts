import type {PostgresTransactionQueryV1} from './postgres-subject-execution.js';

type JobName=Readonly<{project:string;region:string;job:string}>;
const pathToken=/^[a-z][a-z0-9-]{1,61}[a-z0-9]$/u;
const hdrs={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const contract='family-pilot-live-v1';
function headers(readinessUntil?:number){
 return {...hdrs,'X-Family-Issuer-Contract':contract,...(readinessUntil?{'X-Family-Issuer-Ready-Until':new Date(readinessUntil).toUTCString()}:{})};
}
/** The private control's identity can invoke only this single Cloud Run Job.
 * Its DB connection only executes the short, durable wake gate; it does not read birth
 * data or keep the model key. The bound target cannot be chosen by a request. */
export function createProductionFamilyPilotControlV1(cfg:{
 job:JobName;
 authenticateBoundWorker:(request:Request)=>Promise<boolean>;
 fetchReadinessAttestation:()=>Promise<{readyUntilMs:number;scope:'family-pilot-live-v1'}|null>;
 getGoogleAccessToken:()=>Promise<string>;
 executeControl:<T>(op:(client:PostgresTransactionQueryV1)=>Promise<T>)=>Promise<T>;
 transport?:typeof fetch;
 now:()=>number;
}){
 if(![cfg.job.project,cfg.job.region,cfg.job.job].every(s=>typeof s==='string'&&pathToken.test(s)))throw Error('FAMILY_PILOT_JOB_TARGET');
 const url='https://run.googleapis.com/v2/projects/'+cfg.job.project+'/locations/'+cfg.job.region+'/jobs/'+cfg.job.job+':run';
 const transport=cfg.transport??fetch;
 return async(request:Request):Promise<Response>=>{
  const u=new URL(request.url),ready=u.pathname==='/ready',wake=u.pathname==='/wake';
  if((!ready&&!wake)||u.search||!await cfg.authenticateBoundWorker(request))return new Response(null,{status:404,headers:hdrs});
  if(request.method!==(ready?'GET':'POST')||request.body!==null)return new Response(null,{status:405,headers:hdrs});
  try{
   const proof=await cfg.fetchReadinessAttestation(),now=cfg.now();
   if(!proof||proof.scope!==contract||proof.readyUntilMs<now+1000||proof.readyUntilMs>now+300000)return new Response(null,{status:503,headers:hdrs});
   if(ready)return new Response(null,{status:204,headers:headers(proof.readyUntilMs)});
   const reserved=await cfg.executeControl(async client=>{
    const {rows}=await client.query<{reserved:boolean}>('select public.internal_saju_family_pilot_reserve_wake_v1() as reserved');
    return rows.length===1&&rows[0]?.reserved===true;
   });
   if(!reserved)return new Response(null,{status:202,headers:headers()}); // a durable wake is already in flight or there is no queued claim
   const token=await cfg.getGoogleAccessToken();
   if(!/^[A-Za-z0-9_.-]{40,8192}$/u.test(token))return new Response(null,{status:503,headers:hdrs});
   const response=await transport(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{}',redirect:'error',signal:AbortSignal.timeout(2500)});
   return new Response(null,{status:response.ok?202:503,headers:response.ok?headers():hdrs});
  }catch{return new Response(null,{status:503,headers:hdrs});}
 };
}
