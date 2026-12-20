import {createServer} from 'node:http';
import {randomBytes,randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {startNarrativeRehearsalChart} from './narrative-rehearsal-chart.js';
import {handleCurrentSubjectSajuCalculationRequestV1} from '../../apps/api/src/current-subject-saju-calculation-http.js';
import {handleSajuNarrativeServiceHttpV1,type SajuNarrativeServiceHttpDependenciesV1} from '../../apps/api/src/saju-narrative-service-http-v1.js';
import {handleCurrentSubjectBirthProfileRequestV1} from '../../apps/api/src/current-subject-birth-profile-http.js';
import {handleReadingHistoryRequestV1} from '../../apps/api/src/reading-history-http.js';
import {handleOfficialReadingRecordRequestV1} from '../../apps/api/src/official-reading-record-http.js';
import {handleLifeRecordReadRequestV1,handleMemoryItemsReadRequestV1} from '../../apps/api/src/records-read-http.js';
import {handleCurrentSubjectProfileRequestV1} from '../../apps/api/src/current-subject-profile-http.js';
import type {PostgresSubjectPoolV1} from '../../apps/api/src/postgres-subject-execution.js';
import type {SajuNarrativeTargetDraft} from '../../packages/contracts/src/saju-narrative-consumption-draft.js';
import type {SajuNarrativeSpecialtyIdV1} from '../../packages/domain/src/index.js';

type Identity={kind:'member';verifiedAuthUserId:string};
type Ports=Required<Pick<SajuNarrativeServiceHttpDependenciesV1,'reader'|'library'|'generation'|'jobs'>> & {
 pool:PostgresSubjectPoolV1;
 ownerId:string;otherId:string;ownerSubject:string;otherSubject:string;
 active(id:string):Promise<boolean>;
 purchase(specialty:SajuNarrativeSpecialtyIdV1,target:SajuNarrativeTargetDraft,readingId?:string):Promise<void>;
 cancelChapter():Promise<void>;
 cancelBase():Promise<void>;
 erase():Promise<void>;
 audit():Promise<unknown>;
 legacyOrders?:readonly {offer:string;purchaseIntentId:string}[];
 foundation?: {route(request:Request,identity:Identity|null):Promise<Response|undefined>;browserScript:string};
};
export async function runNarrativeUiRehearsal(ports:Ports){
 if(process.env.MYEONGHA_LOCAL_NARRATIVE_REHEARSAL!=='explicit-local-only'||process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE!=='explicit-local-only')throw Error('REHEARSAL_GUARD');
 const password=process.env.MYEONGHA_MANUAL_EDITORIAL_UI==='explicit-local-only'?'qwer1234':'Test'+randomBytes(12).toString('hex');
 const email='narrative-owner@example.invalid',otherEmail='narrative-other@example.invalid';
 const sessions=new Map<string,string>(),refreshes=new Map<string,string>();
 const issue=(id:string)=>{const accessToken='fixture.'+randomBytes(24).toString('hex')+'.local';const refreshToken=randomBytes(32).toString('hex');sessions.set(accessToken,id);refreshes.set(refreshToken,id);return {accessToken,refreshToken,expiresAt:new Date(Date.now()+3600000).toISOString(),tokenType:'bearer',user:{id,email:id===ports.ownerId?email:otherEmail}}};
 const identityVerifier={async verifyRequestIdentity(req:Request):Promise<Identity|null>{const id=sessions.get((req.headers.get('authorization')??'').replace(/^Bearer /,''));return id&&await ports.active(id)?{kind:'member',verifiedAuthUserId:id}:null}};
 const ok=(data:unknown,status=200)=>Response.json({ok:true,data},{status,headers:{'cache-control':'no-store'}});
 const fail=(status:number,code:string)=>Response.json({ok:false,error:{code,message:code}},{status,headers:{'cache-control':'no-store'}});
 let chart:Awaited<ReturnType<typeof startNarrativeRehearsalChart>>|undefined;
 const handle=async(req:Request):Promise<Response>=>{
  const u=new URL(req.url),route=u.searchParams.get('__myeongha_narrative_route');
  if(u.pathname==='/api/auth/sign-in'&&req.method==='POST'){
   const b=await req.json() as {email?:string;password?:string};
   const id=b.email===email?ports.ownerId:b.email===otherEmail?ports.otherId:null;
   const passwordMatches=b.password===password;
   const accountActive=id?await ports.active(id):false;
   if(process.env.MYEONGHA_V3_RETENTION_UI==='1')console.log('REHEARSAL_LOGIN_CHECK',JSON.stringify({emailMatches:id!==null,passwordMatches,accountActive,emailLength:typeof b.email==='string'?b.email.length:-1,passwordLength:typeof b.password==='string'?b.password.length:-1}));
   if(!id||!passwordMatches||!accountActive)return fail(401,'INVALID_CREDENTIALS');
   console.log('REHEARSAL_LOGIN',id===ports.ownerId?'owner':'other',req.headers.get('x-myeongha-auth-transport')??'native');
   return ok({status:'authenticated',session:issue(id)});
  }
  if(u.pathname==='/api/auth/refresh'&&req.method==='POST'){
   const b=await req.json() as {refreshToken?:string};const id=refreshes.get(b.refreshToken??'');
   if(!id||!await ports.active(id))return fail(401,'SESSION_EXPIRED');return ok({status:'authenticated',session:issue(id)});
  }
  if(u.pathname==='/api/auth/sign-out'&&req.method==='POST'){sessions.delete((req.headers.get('authorization')??'').replace(/^Bearer /,''));return ok({signedOut:true})}
  if(u.pathname==='/api/me/saju/calculation'&&chart)return handleCurrentSubjectSajuCalculationRequestV1({request:req,requestId:randomUUID(),serverTime:new Date().toISOString(),identityEvidenceVerifier:identityVerifier,pool:ports.pool,sajuAdapter:chart.adapter});
  const id=await identityVerifier.verifyRequestIdentity(req);
  if(u.pathname==='/api/session/bootstrap'&&id)return ok({subjectId:id.verifiedAuthUserId===ports.ownerId?ports.ownerSubject:ports.otherSubject,kind:'member',guestSession:null});
  if(u.pathname==='/api/me/birth-profile')return handleCurrentSubjectBirthProfileRequestV1({request:req,requestId:randomUUID(),serverTime:new Date().toISOString(),identityEvidenceVerifier:identityVerifier,pool:ports.pool});
  if(u.pathname==='/api/me'&&!route)return handleCurrentSubjectProfileRequestV1({request:req,requestId:randomUUID(),serverTime:new Date().toISOString(),identityEvidenceVerifier:identityVerifier,pool:ports.pool});
  if(ports.foundation){const response=await ports.foundation.route(req,id);if(response)return response;}
  if(ports.legacyOrders){
   const input={request:req,requestId:randomUUID(),serverTime:new Date().toISOString(),identityEvidenceVerifier:identityVerifier,pool:ports.pool};
   if(u.pathname==='/api/readings')return u.searchParams.has('readingId')||u.searchParams.has('purchaseIntentId')?handleOfficialReadingRecordRequestV1({...input,approvedSajuArchiveEnabled:true}):handleReadingHistoryRequestV1({...input,approvedSajuArchiveEnabled:true});
   if(u.pathname==='/api/life-record')return handleLifeRecordReadRequestV1(input);
   if(u.pathname==='/api/memories')return handleMemoryItemsReadRequestV1(input);
  }
  if(u.pathname.startsWith('/__narrative_rehearsal/')){
   if(id?.verifiedAuthUserId!==ports.ownerId)return fail(403,'REHEARSAL_MEMBER_REQUIRED');
   if(u.pathname.endsWith('/legacy-orders')&&req.method==='GET'&&ports.legacyOrders)return ok(ports.legacyOrders);
   if(u.pathname.endsWith('/purchase')&&req.method==='POST'&&!ports.legacyOrders){
    const b=await req.json() as {specialtyId:string;chapterId:string|null;readingId:string|null};
    if(!['wealth','business'].includes(b.specialtyId)||!(b.chapterId===null&&b.readingId===null||b.specialtyId==='wealth'&&b.chapterId==='wealth.acquire'&&typeof b.readingId==='string'))return fail(400,'REHEARSAL_TARGET_INVALID');
    await ports.purchase(b.specialtyId as SajuNarrativeSpecialtyIdV1,b.chapterId===null?{kind:'base'}:{kind:'chapter',chapterId:b.chapterId},b.readingId??undefined);return ok({});
   }
   if(u.pathname.endsWith('/cancel-chapter')&&req.method==='POST'){await ports.cancelChapter();return ok({})}
   if(u.pathname.endsWith('/cancel-base')&&req.method==='POST'){await ports.cancelBase();return ok({})}
   if(u.pathname.endsWith('/erase')&&req.method==='POST'){await ports.erase();return ok({})}
   if(u.pathname.endsWith('/audit')&&req.method==='GET')return ok(await ports.audit());
   return fail(404,'REHEARSAL_ROUTE_NOT_FOUND');
  }
  if(u.pathname==='/api/me'&&route){
   const job=u.searchParams.get('__myeongha_narrative_job_id');
   u.searchParams.delete('__myeongha_narrative_route');u.searchParams.delete('__myeongha_narrative_job_id');
   u.pathname=route==='reader'?'/api/records/narrative':route==='job'?'/api/saju/narrative/jobs/'+job:'/api/saju/narrative/'+route;
   const canonical=new Request(u,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:await req.text()}:{})});
   const r=await handleSajuNarrativeServiceHttpV1(canonical,{identityVerifier,reader:ports.reader,generation:ports.generation,jobs:ports.jobs,library:ports.library});
   const data=await r.json();return r.ok?ok(data,r.status):fail(r.status,String(data.error??'REHEARSAL_ERROR'));
  }
  return fail(id?404:401,'REHEARSAL_ROUTE_UNAVAILABLE');
 };
 const server=createServer(async(req,res)=>{
  try{
   if(req.headers.host!=='127.0.0.1:4179'&&req.headers.host!=='127.0.0.1:4173'&&req.headers.host!=='10.0.2.2:4179'){res.writeHead(403);return res.end()}
   let chunks:Buffer[]=[];let n=0;for await(const c of req){n+=c.length;if(n>32768)throw Error('BODY_LIMIT');chunks.push(c)}
   const request=new Request('http://127.0.0.1:4179'+req.url,{method:req.method??'GET',headers:req.headers as Record<string,string>,...(req.method==='POST'?{body:Buffer.concat(chunks).toString('utf8')}:{})});
   const result=await handle(request);res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
   console.log('UI_DB_HTTP',req.method,req.url?.split('&')[0],result.status);
  }catch(e){console.error('UI_DB_HTTP_ERROR',e instanceof Error?e.message:'unknown');res.writeHead(503,{'content-type':'application/json'});res.end(JSON.stringify({ok:false,error:{code:'REHEARSAL_ERROR',message:'Isolated service error'}}))}
 });
 let child:ReturnType<typeof spawn>|undefined;
 try{
  if(ports.foundation&&process.env.MYEONGHA_CUSTOMER_EDITORIAL_UI==='explicit-local-only')chart=await startNarrativeRehearsalChart();
  server.listen(4179,'127.0.0.1');await once(server,'listening');
  if(process.env.MYEONGHA_MANUAL_EDITORIAL_UI==='explicit-local-only'){
   // Local only. The browser is operated by the owner, not the automated
   // purchase/cancellation/erasure test. The existing API/DB stays alive.
   console.log('MANUAL_EDITORIAL_LOGIN '+JSON.stringify({email,password,origin:'http://127.0.0.1:4173'}));
   const webEnv={...process.env};delete webEnv.OPENROUTER_API_KEY;delete webEnv.MYEONGHA_EDITORIAL_JOB_BUDGET_MICRO_USD;
   const webChild=spawn(process.execPath,['node_modules/vite/bin/vite.js','--config','apps/web/vite.config.ts','--mode','narrative-rehearsal','--host','127.0.0.1','--port','4173','--strictPort'],{cwd:process.cwd(),env:webEnv,stdio:'inherit',windowsHide:true});
   child=webChild;
   const [status]=await once(webChild,'exit');if(status!==0)throw Error('MANUAL_EDITORIAL_WEB_EXIT_'+status);
   return;
  }
  child=spawn(process.execPath,[ports.foundation?.browserScript??(ports.legacyOrders?'scripts/local/verify-narrative-legacy-browser.mjs':'scripts/local/verify-narrative-db-browser.mjs')],{cwd:process.cwd(),env:{...process.env,MYEONGHA_REHEARSAL_EMAIL:email,MYEONGHA_REHEARSAL_PASSWORD:password,MYEONGHA_REHEARSAL_OTHER_EMAIL:otherEmail},stdio:'inherit'});
  const [status]=await once(child,'exit');if(status!==0)throw Error('UI_DB_BROWSER_FAILED_'+status);
 }finally{if(child&&child.exitCode===null)child.kill();server.closeAllConnections();try{if(server.listening)await new Promise<void>(r=>server.close(()=>r()));}finally{sessions.clear();refreshes.clear();await chart?.close()}}
}
