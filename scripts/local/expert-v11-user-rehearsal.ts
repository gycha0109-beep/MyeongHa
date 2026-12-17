import {drainLocalNarrativeBatch} from './narrative-queue-drain.js';
import {parseNarrativeCheckoutSelectionV1} from '../../apps/api/src/saju-narrative-service-http-v1.js';
import {SAJU_EDITORIAL_PRODUCTS_V2} from '../../packages/domain/src/saju-editorial-products-v2.js';
import { generateKeyPairSync, randomBytes, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import {setTimeout as queueTimeout,clearTimeout as clearQueueTimeout} from 'node:timers';
import { Pool } from 'pg';
import {IndependentEditorialRepository,IndependentEditorialReader} from '../../apps/api/src/saju-independent-editorial-service-v1.js';
import {isIndependentEditorialProductId,type IndependentEditorialProductId} from '../../apps/api/src/saju-independent-editorial-purchase-v1.js';
import { ExpertV11V3Postgres } from '../../apps/api/src/saju-expert-v11-v3-postgres.js';
import { ExpertV11V3Reader } from '../../apps/api/src/saju-expert-v11-v3-worker.js';
import { loadPinnedExpertV11V3,v3Trust,v3PeriodPolicy,v3EngineProductFor } from '../../apps/api/src/saju-expert-v11-v3-adapter.js';
import { createExpertV11VersionedHttp } from '../../apps/api/src/saju-expert-v11-versioned-http.js';
import { ExpertV11FoundationPostgres, type ExpertV11Spec } from '../../apps/api/src/saju-expert-v11-foundation-postgres.js';
import { ExpertV11FoundationWorker } from '../../apps/api/src/saju-expert-v11-foundation-worker.js';
import { createExpertV11FoundationHttp } from '../../apps/api/src/saju-expert-v11-foundation-http.js';
import { admitExpertV11Product } from '../../apps/api/src/saju-expert-v11-consumption.js';
import { loadPinnedExpertV11, pinnedExpertV11Root } from '../../apps/api/src/saju-expert-v11-service-adapter.js';
import { createSajuNarrativeEnvironmentKeyProviderV1, SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1 as keyEnv } from '../../apps/api/src/saju-narrative-keyring-v1.js';
import { SAJU_EXPERT_V11_COMMIT, SAJU_EXPERT_V11_PRODUCTS } from '../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import type { SajuNarrativeSpecialtyIdV1 as Specialty } from '../../packages/domain/src/index.js';
import type { SajuNarrativeTargetDraft as Target } from '../../packages/contracts/src/saju-narrative-consumption-draft.js';
import type { PostgresSubjectPoolV1 } from '../../apps/api/src/postgres-subject-execution.js';
import { runNarrativeUiRehearsal } from './narrative-rehearsal-server.js';
import {renderPersonalReadingPdf,readIsolatedPdfFont} from '../../apps/api/src/saju-personal-reading-pdf.js';
import {advanceFixtureRetention} from './verify-v3-retention-recovery-pg.js';

type Actor = { userId:string;subjectId:string };
type Purchase = {f:{readingId:string;grantId:string;specialty:Specialty;target:Target};cancel():Promise<void>};
const root='http://127.0.0.1/isolated/expert-v11/jobs';
const engineVersion='expert_v11_preview';
const schema='expert_v11_foundation_private';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const status=(state:string)=>state==='running'?'generating':state==='denied'?'revoked':state;
const sameTarget=(a:Target,b:Target)=>a.kind===b.kind&&(a.kind==='base'||b.kind==='chapter'&&a.chapterId===b.chapterId);
const json=(data:unknown,status=200)=>Response.json({ok:true,data},{status,headers:{'cache-control':'private, no-store','vary':'authorization'}});
const fail=(status:number,code:string)=>Response.json({ok:false,error:{code,message:code}},{status,headers:{'cache-control':'private, no-store','vary':'authorization'}});

export async function runExpertV11UserRehearsal(input:{
 admin:Pool;pool:PostgresSubjectPoolV1;owner:Actor;other:Actor;birthRevisionId:string;
 purchase:(specialty:Specialty,target:Target,readingId?:string)=>Promise<Purchase>;
 independentPurchase?:(productId:IndependentEditorialProductId,consentId?:string)=>Promise<Purchase>;
 readLibrary:(userId:string,subjectId:string)=>Promise<readonly Record<string,unknown>[]>;
 erase:()=>Promise<void>;
}){
 if(process.env.MYEONGHA_EXPERT_V11_USER_UI!=='explicit-local-only'||process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE!=='explicit-local-only'||process.env.NODE_ENV==='production')throw Error('V11_UI_LOCAL_ONLY');
 const {admin,owner,other,birthRevisionId}=input;
 const db=new ExpertV11FoundationPostgres(admin);
 const source=generateKeyPairSync('ed25519'),issuer=generateKeyPairSync('ed25519');
 const activeKey='synthetic-ui-v11',keyring={[activeKey]:randomBytes(32).toString('base64')};
 const worker=new ExpertV11FoundationWorker(db,{engine:loadPinnedExpertV11(pinnedExpertV11Root()),engineSigningKey:source.privateKey,
  trust:{issuer:'saju-engine-synthetic',audience:'myeongha-adapter-synthetic',keyId:'synthetic-foundation-db',engineCommit:SAJU_EXPERT_V11_COMMIT,verificationKey:source.publicKey},
  issuer:{id:'isolated-foundation-db',signingKey:issuer.privateKey,verificationKey:issuer.publicKey},
  keys:createSajuNarrativeEnvironmentKeyProviderV1({[keyEnv.activeKeyRef]:activeKey,[keyEnv.keyringJson]:JSON.stringify(keyring)})});
 const v3=process.env.MYEONGHA_EXPERT_V11_V3_UI==='explicit-local-only';
 const retentionUi=v3&&process.env.MYEONGHA_V3_RETENTION_UI==='1';
 const editorialMode=v3&&process.env.MYEONGHA_CUSTOMER_EDITORIAL_UI==='explicit-local-only';
 const independentMode=editorialMode&&process.env.MYEONGHA_INDEPENDENT_EDITORIAL_UI==='explicit-local-only';
 if(independentMode&&!input.independentPurchase)throw Error('INDEPENDENT_PURCHASE_REQUIRED');
 const editorialMock=editorialMode&&process.env.MYEONGHA_EDITORIAL_TRANSPORT_FIXTURE==='explicit-synthetic-only';
 if(editorialMode&&(!retentionUi||(!editorialMock&&(!process.env.OPENROUTER_API_KEY||!Number.isSafeInteger(Number(process.env.MYEONGHA_EDITORIAL_JOB_BUDGET_MICRO_USD))||Number(process.env.MYEONGHA_EDITORIAL_JOB_BUDGET_MICRO_USD)<=0))))throw Error('EDITORIAL_LOCAL_BUDGET_AND_RETENTION_REQUIRED');
 if(retentionUi)process.env.MYEONGHA_READING_PDF_FONT=process.env.MYEONGHA_READING_PDF_FONT??'C:/Windows/Fonts/NotoSansKR-VF.ttf';
 const requestKey=generateKeyPairSync('ed25519');
 let v3Api:ExpertV11V3Postgres|undefined,v3Reader:ExpertV11V3Reader|undefined,apiPool:Pool|undefined,workerPassword:string|undefined;
 if(v3){
  if(process.env.MYEONGHA_EXPERT_V11_ROLES!=='explicit-local-only')throw Error('V3_UI_RESTRICTED_ROLES_REQUIRED');
  const apiPassword=randomBytes(24).toString('hex');workerPassword=randomBytes(24).toString('hex');
  await admin.query("alter role expert_v11_fixture_api password '"+apiPassword+"'");
  await admin.query("alter role expert_v11_fixture_worker password '"+workerPassword+"'");
  apiPool=new Pool({host:admin.options.host,database:admin.options.database,port:admin.options.port,max:4,connectionTimeoutMillis:5000,user:'expert_v11_fixture_api',password:apiPassword});
  v3Api=new ExpertV11V3Postgres(apiPool,'api');
  v3Reader=new ExpertV11V3Reader(v3Api,{engine:loadPinnedExpertV11V3(),trust:v3Trust(source.publicKey,requestKey.publicKey),issuer:{id:'isolated-myeongha-v3-service',verificationKey:issuer.publicKey},keys:createSajuNarrativeEnvironmentKeyProviderV1({[keyEnv.activeKeyRef]:activeKey,[keyEnv.keyringJson]:JSON.stringify(keyring)})});
 }
 const independentApi=independentMode&&apiPool?new IndependentEditorialRepository(apiPool,'api'):undefined;
 const independentReader=independentApi?new IndependentEditorialReader(independentApi,{issuer:{id:'isolated-myeongha-v3-service',verificationKey:issuer.publicKey},keys:createSajuNarrativeEnvironmentKeyProviderV1({[keyEnv.activeKeyRef]:activeKey,[keyEnv.keyringJson]:JSON.stringify(keyring)})}):undefined;
 const independentPurchases=new Map<IndependentEditorialProductId,Purchase>();
 const independentConsents={relationship:randomUUID(),compatibility:randomUUID()};
 const targetRevision=randomUUID(),otherRevision=randomUUID(),consentId=randomUUID();
 // The two charts are synthetic and deliberately distinct. No consent exists until
 // the separately authenticated counterpart explicitly accepts the invitation.
 for(const [actor,kind,revision] of [[owner,'target',targetRevision],[other,'self',otherRevision]] as const){
  const profileId=randomUUID();
  await admin.query('insert into public.birth_profiles(id,subject_id,profile_kind,created_at,updated_at) values($1,$2,$3,now(),now())',[profileId,actor.subjectId,kind]);
  await admin.query("insert into public.birth_profile_revisions(id,birth_profile_id,subject_id,revision_no,calendar_type,birth_date,birth_time,time_known,is_leap_month,sex,input_hash,created_at) values($1,$2,$3,1,'solar','1987-05-29','22:30',true,false,'female',$4,now())",[revision,profileId,actor.subjectId,'synthetic-'+revision]);
  await admin.query('update public.birth_profiles set current_revision_id=$1 where id=$2',[revision,profileId]);
 }
 const edge=(actor:Actor)=>v3&&v3Api&&v3Reader?createExpertV11VersionedHttp({v2:db,v3:v3Api,v2Reader:worker,v3Reader,authenticate:async()=>actor}):createExpertV11FoundationHttp({db,reader:worker,authenticate:async()=>actor});
 const purchases=new Map<string,{purchase:Purchase;spec:ExpertV11Spec}>();
 const key=(id:string,specialty:string,target:Target)=>id+':'+specialty+':'+(target.kind==='chapter'?target.chapterId:'base');
 const find=(id:string,specialty:string,target:Target)=>purchases.get(key(id,specialty,target));
 const active=async(id:string)=>(await admin.query("select 1 from public.subjects where auth_user_id=$1 and status='active'",[id])).rowCount===1;
 const consent=async()=>Boolean((await admin.query("select 1 from "+schema+".pair_consent where id=$1 and revoked_at is null",[consentId])).rowCount);
 const inFlight=new Map<string,Promise<void>>();
 let draining:Promise<void>|undefined;
 let workerFailed=false;
 let drainTimer:ReturnType<typeof queueTimeout>|undefined;
 let closing=false;
 let waitReason:'resource_wait'|'worker_unavailable'|undefined;

 const residual=process.env.MYEONGHA_V3_RESIDUAL_UI==='1';
 if(residual&&(!v3||process.env.MYEONGHA_V3_SPLIT_UI!=='1'))throw Error('V3_RESIDUAL_REQUIRES_SPLIT');
 let screenOnly=false;
 let screenClaim:string|undefined;
 async function runWorker(seed?:'ready'|'failed'){
  return new Promise<string>((resolve,reject)=>{
   const env={...process.env};
   if(seed){
    if(env.MYEONGHA_SEED_LIBRARY!=='explicit-local-only'||env.MYEONGHA_MANUAL_EDITORIAL_UI!=='explicit-local-only')throw Error('SEED_LOCAL_ONLY');
    delete env.OPENROUTER_API_KEY;
    env.MYEONGHA_EDITORIAL_TRANSPORT_FIXTURE='explicit-synthetic-only';
    env.MYEONGHA_SEED_RESULT=seed;
   }
   const child=spawn(process.execPath,['--max-old-space-size=8192',v3?'scripts/local/run-saju-expert-v11-v3-worker.mjs':'scripts/local/run-saju-expert-v11-foundation-worker.mjs'],{stdio:['pipe','pipe','pipe'],windowsHide:true,env});
   let output='',errors='';
   const timeout=setTimeout(()=>{child.kill('SIGKILL');reject(Error('V11_UI_WORKER_TIMEOUT'))},editorialMode?1200000:v3?240000:150000);
   child.stdout.on('data',x=>{output+=x.toString()});
   child.stderr.on('data',x=>{errors+=x.toString()});
   child.on('error',e=>{clearTimeout(timeout);reject(e)});
   child.on('close',code=>{
    clearTimeout(timeout);
    for(const line of output.split(/\r?\n/u))if(line.startsWith('EXPERT_V11_WORKER=' )||line.startsWith('EXPERT_V11_WORKER_METRICS=')||line.startsWith('EXPERT_V11_V3_WORKER')||line.startsWith('EDITORIAL_STAGE_PLAN=')||line.startsWith('EDITORIAL_PROVIDER_USAGE=')||line.startsWith('EDITORIAL_OUTPUT_VALIDATION_DETAIL ')||line.startsWith('EDITORIAL_WRITER_INPUT_PROFILE '))console.log(line);
    for(const line of errors.split(/\r?\n/u))if(line.startsWith('EDITORIAL_OUTPUT_VALIDATION_DETAIL '))console.error(line);
     const state=/EXPERT_V11_(?:V3_)?WORKER=(\w+)/u.exec(output)?.[1];
    if(code===0&&state)resolve(state);else reject(Error('V11_UI_WORKER_FAILED '+(errors.match(/^Error: [A-Z0-9_]+/mu)?.[0]??'unknown')));
   });
   child.stdin.end(JSON.stringify({activeKey,keyring,engine:source.privateKey.export({format:'pem',type:'pkcs8'}),service:issuer.privateKey.export({format:'pem',type:'pkcs8'}),...(v3?{request:requestKey.privateKey.export({format:'pem',type:'pkcs8'}),workerPassword}:{})}));
  });
 }
 function clearDrainTimer(){if(drainTimer){clearQueueTimeout(drainTimer);drainTimer=undefined}}
 function scheduleDrain(delay:number){
  if(closing||screenOnly||workerFailed||drainTimer)return;
  drainTimer=queueTimeout(()=>{drainTimer=undefined;kick()},delay);
 }
 function kick(){
  if(closing||draining||workerFailed||screenOnly||drainTimer)return;
  draining=(async()=>{
   let delay=0;
   try{
    delay=await drainLocalNarrativeBatch(runWorker,state=>{
     waitReason=state==='deferred'?'resource_wait':undefined;
    });
   }catch(e){
    workerFailed=true;waitReason='worker_unavailable';
    console.error(e instanceof Error?e.message:'V11_UI_WORKER_FAILED');
   }finally{
    if(!closing&&!screenOnly&&!workerFailed){
     try{if((await admin.query('select 1 from '+schema+".job where state='queued' limit 1")).rowCount)scheduleDrain(delay||1000)}
     catch(e){workerFailed=true;waitReason='worker_unavailable';console.error('V11_UI_QUEUE_QUERY_FAILED')}
    }
    draining=undefined;
   }
  })();
 }
 const retryEnabled=process.env.MYEONGHA_CUSTOMER_RETRY==='explicit-local-only';
 // Disposable screen fixture: no signed engine result is fabricated. Only the
 // explicitly requested local seed can expose this sample manuscript.
 const sampleReports=new Map<string,{readingId:string;jobId:string;issuedAt:string;expiresAt:string}>();
 const sampleText='화면 검수용 임의 해설서입니다. 실제 명리 판정은 포함하지 않습니다.';
 const makeSample=(readingId:string,productId:string)=>{const issued=new Date(),expires=new Date(issued);expires.setFullYear(expires.getFullYear()+1);sampleReports.set(productId,{readingId,jobId:randomUUID(),issuedAt:issued.toISOString(),expiresAt:expires.toISOString()});};

 const retryable=async(id:string)=>retryEnabled&&(await admin.query('select '+schema+'.editorial_retry_available($1) as allowed',[id])).rows[0]?.allowed===true;
 const jobOf=async(actor:Actor,f:Purchase['f'])=>(await admin.query<{id:string;state:string}>('select id::text,state from '+schema+'.job where subject_id=$1 and reading_id=$2 and grant_id=$3',[actor.subjectId,f.readingId,f.grantId])).rows[0];
 async function library(actor:Actor){
  const rows=await input.readLibrary(actor.userId,actor.subjectId);
  const result=[];
  for(const row of rows){
   const chapterId=row.chapter_id===null?null:String(row.chapter_id),readingId=String(row.reading_id),specialtyId=String(row.specialty);
   if(independentMode&&isIndependentEditorialProductId(specialtyId))continue;
   const target:Target=chapterId===null?{kind:'base'}:{kind:'chapter',chapterId};
   const item=actor.userId===owner.userId?find(readingId,specialtyId,target):undefined;
   if(!item){result.push({readingId,specialtyId,chapterId,jobId:row.job_id,status:row.job_status,purchasedAt:new Date(String(row.purchased_at)).toISOString()});continue}
   const sampleProductId=chapterId??specialtyId+'.base';
   const sample=sampleReports.get(sampleProductId);
   if(sample&&actor===owner&&readingId===sample.readingId&&specialtyId==='wealth'){
    result.push({readingId,specialtyId,chapterId,jobId:sample.jobId,status:'ready',purchasedAt:new Date(String(row.purchased_at)).toISOString(),engineVersion,editorialProductId:sampleProductId,retention:{issuedAt:sample.issuedAt,expiresAt:sample.expiresAt,expired:false,pdfAvailable:true,notices:[]}});continue;
   }
   const job=await jobOf(actor,item.purchase.f);
   let state=job?status(job.state):'purchased';
   if(item.spec.consentId&&!await consent())state='revoked';
   let retention:unknown=null;
     if(job&&state!=='revoked'){
    const response=await edge(actor)(new Request(root+'/'+job.id));
    if(!response.ok)state='revoked';
      else if(v3&&job.state==='ready'){
       const m=await edge(actor)(new Request(root+'/'+job.id+'/retention'));
       if(m.ok){retention=await m.json();if(retention&&typeof retention==='object'&&'expired' in retention&&retention.expired===true)state='deleted'}
      }
   }
   if(job&&state==='held'&&await retryable(job.id))state='retryable_failed';
   result.push({readingId,specialtyId,chapterId,jobId:job?.id??null,status:state,...(state==='queued'&&waitReason?{queueReason:waitReason}:{}),purchasedAt:new Date(String(row.purchased_at)).toISOString(),engineVersion,...(item.spec.editorialProductId?{editorialProductId:item.spec.editorialProductId}:{}),...(retention?{retention}:{})});
  }
  return result;
 }
 function parseTarget(value:unknown):Target|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const t=value as Record<string,unknown>;
  if(t.kind==='base'&&Object.keys(t).length===1)return {kind:'base'};
  if(t.kind==='chapter'&&typeof t.chapterId==='string'&&Object.keys(t).length===2)return {kind:'chapter',chapterId:t.chapterId};
  return null;
 }

 async function independentRoute(req:Request,u:URL,actor:Actor):Promise<Response>{
  if(!independentApi||!independentReader||!input.independentPurchase)return fail(404,'NOT_FOUND');
  const path=u.pathname.split('/').pop();
  const isOwner=actor.userId===owner.userId;
  const activeConsent=async(id:string)=>Boolean((await admin.query('select 1 from '+schema+'.pair_consent where id=$1 and revoked_at is null',[id])).rowCount);
  if(path==='library'&&req.method==='GET'){
   const result=[];
   for(const row of await input.readLibrary(actor.userId,actor.subjectId)){
    const id=row.specialty;
    if(!isIndependentEditorialProductId(id)||!isOwner)continue;
    const purchase=independentPurchases.get(id);
    if(!purchase||purchase.f.readingId!==String(row.reading_id))continue;
    const job=await jobOf(actor,purchase.f);
    let state=job?status(job.state):'purchased',retention;
    if((id==='relationship'||id==='compatibility')&&!await activeConsent(independentConsents[id]))state='revoked';
    if(job&&state!=='revoked'){
     try{
      await independentApi.transaction(c=>independentApi.owned(c,actor,job.id));
      if(state==='ready'){retention=await independentReader.metadata(actor,job.id);if(retention?.expired)state='deleted'}
     }catch{state='revoked'}
    }
    if(job&&state==='held'&&await retryable(job.id))state='retryable_failed';
    result.push({productId:id,readingId:purchase.f.readingId,jobId:job?.id??null,status:state,purchasedAt:new Date(String(row.purchased_at)).toISOString(),...(retention?{retention}:{})});
   }
   return json(result);
  }
  const body=req.method==='POST'?await req.json() as Record<string,unknown>:{};
  const id=req.method==='POST'?body.productId:u.searchParams.get('productId');
  if(!isIndependentEditorialProductId(id))return fail(400,'INVALID_PRODUCT');
  const pair=id==='relationship'||id==='compatibility';
  const pairConsentId=pair?independentConsents[id]:undefined;
  const context=id==='relationship'?'colleague':'romantic_partner';
  if(path==='options'&&req.method==='GET'){
   if(!pairConsentId)return json(null);
   const exists=Boolean((await admin.query('select 1 from '+schema+'.pair_consent where id=$1',[pairConsentId])).rowCount);
   const current=await activeConsent(pairConsentId);
   return json({canConsent:!isOwner&&!exists,canRevoke:!isOwner&&current,consentId:isOwner&&current?pairConsentId:null,relationshipContext:context});
  }
  if(path==='consent'&&req.method==='POST'){
   if(isOwner||!pairConsentId)return fail(403,'COUNTERPART_REQUIRED');
   if(body.accept===true){
    await admin.query('insert into '+schema+'.pair_consent(id,subject_id,counterpart_subject_id,birth_revision_id,counterpart_revision_id,counterpart_owner_revision_id,relationship_context) values($1,$2,$3,$4,$5,$6,$7) on conflict(id) do nothing',[pairConsentId,owner.subjectId,other.subjectId,birthRevisionId,targetRevision,otherRevision,context]);
    if(!await activeConsent(pairConsentId))return fail(409,'CONSENT_REVOKED');
   }else if(body.accept===false)await admin.query('update '+schema+'.pair_consent set revoked_at=clock_timestamp() where id=$1 and counterpart_subject_id=$2 and revoked_at is null',[pairConsentId,actor.subjectId]);
   else return fail(400,'INVALID_CONSENT');
   return json({});
  }
  if(!isOwner)return fail(404,'NOT_FOUND');
  if(path==='purchase'&&req.method==='POST'){
   if(pairConsentId?body.consentId!==pairConsentId||!await activeConsent(pairConsentId):body.consentId!==undefined)return fail(403,'CONSENT_REQUIRED');
   if(independentPurchases.has(id))return json({});
   const dedupe='independent:'+id;
   if(inFlight.has(dedupe)){await inFlight.get(dedupe);return json({})}
   const task=(async()=>{independentPurchases.set(id,await input.independentPurchase!(id,pairConsentId))})();
   inFlight.set(dedupe,task);try{await task}finally{inFlight.delete(dedupe)}
   return json({});
  }
  const reading=req.method==='POST'?body.readingId:u.searchParams.get('readingId');
  const purchase=independentPurchases.get(id);
  if(!purchase||reading!==purchase.f.readingId)return fail(404,'NOT_FOUND');
  if(path==='retry'&&req.method==='POST'){
   const job=await jobOf(actor,purchase.f);
   if(!retryEnabled||workerFailed||!job||body.jobId!==job.id)return fail(409,'RETRY_NOT_AVAILABLE');
   try{await independentApi.retry(actor,job.id);kick();return json({})}catch{return fail(409,'RETRY_NOT_AVAILABLE')}
  }
  if(path==='generate'&&req.method==='POST'){
   if(workerFailed)return fail(503,'WORKER_UNAVAILABLE');
   try{await independentApi.enqueue(actor,{readingId:purchase.f.readingId,grantId:purchase.f.grantId,productId:id});kick();return json({})}catch{return fail(409,'GENERATION_DENIED')}
  }
  if((path==='reader'||path==='pdf')&&req.method==='GET'){
   const job=await jobOf(actor,purchase.f);if(!job)return fail(404,'NOT_FOUND');
   try{
    if(path==='pdf')return new Response(new Uint8Array(await independentReader.pdf(actor,job.id)),{headers:{'content-type':'application/pdf','cache-control':'private, no-store'}});
    return json({readingId:reading,jobId:job.id,artifact:await independentReader.read(actor,job.id)});
   }catch{return fail(404,'NOT_FOUND')}
  }
  return fail(404,'NOT_FOUND');
 }
 async function route(req:Request,identity:{verifiedAuthUserId:string}|null):Promise<Response|undefined>{
  const u=new URL(req.url),r=u.searchParams.get('__myeongha_narrative_route');
  const fixture=u.pathname.startsWith('/__narrative_rehearsal/');
  if(!fixture&&(u.pathname!=='/api/me'||!r||r==='catalog'))return;
  const actor=identity?.verifiedAuthUserId===owner.userId?owner:identity?.verifiedAuthUserId===other.userId?other:null;
  if(!actor)return fail(401,'AUTH_REQUIRED');
  if(r==='checkout'&&req.method==='POST'){
   if(!editorialMode||actor!==owner)return fail(403,'CHECKOUT_NOT_AVAILABLE');
   let selection;try{selection=parseNarrativeCheckoutSelectionV1(await req.json())}catch{return fail(400,'INVALID_CHECKOUT_REQUEST')}
   if(!selection)return fail(400,'INVALID_CHECKOUT_REQUEST');
   const p=SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===selection.productId)!;
   const isIndependent=p.route==='pair'||p.route==='temporal';
   const path=isIndependent?'/__narrative_rehearsal/independent/purchase':'/__narrative_rehearsal/purchase';
   const body=isIndependent?{productId:p.id,...(selection.consentId?{consentId:selection.consentId}:{})}:{specialtyId:p.domain,chapterId:p.kind==='base'?null:p.id,readingId:selection.readingId??null};
   const mapped=new URL(u);mapped.pathname=path;mapped.search='';
   const receipt=await route(new Request(mapped,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),identity);
    if(!receipt?.ok)return receipt;
    // Checkout is already verified. Enqueue the exact owned reading before responding.
    // Preserve successful payment if dispatch needs recovery; the UI can retry generation only.
    try{
     const generateUrl=new URL(u);
     let generateBody:Record<string,unknown>|undefined;
     if(isIndependentEditorialProductId(p.id)){
      const purchased=independentPurchases.get(p.id);
      if(purchased&&!await jobOf(actor,purchased.f)){
       generateUrl.pathname='/__narrative_rehearsal/independent/generate';generateUrl.search='';
       generateBody={productId:p.id,readingId:purchased.f.readingId};
      }
     }else{
      const target:Target=p.kind==='base'?{kind:'base'}:{kind:'chapter',chapterId:p.id};
      const purchased=[...purchases.values()].find(x=>x.spec.editorialProductId===p.id&&sameTarget(x.purchase.f.target,target)&&(!selection.readingId||x.purchase.f.readingId===selection.readingId));
      if(purchased&&!await jobOf(actor,purchased.purchase.f)){
       const readingId=purchased.purchase.f.readingId;
       generateUrl.pathname='/api/me';generateUrl.search='?__myeongha_narrative_route=generate';
       generateBody={readingId,specialtyId:purchased.purchase.f.specialty,target,requestIdempotencyKey:'narrative-ui:'+readingId+':'+(target.kind==='base'?'base':target.chapterId)};
      }
     }
     if(generateBody){const queued=await route(new Request(generateUrl,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(generateBody)}),identity);if(!queued?.ok)console.warn('EDITORIAL_AUTO_GENERATION_REQUIRES_RECOVERY');}
    }catch{console.warn('EDITORIAL_AUTO_GENERATION_REQUIRES_RECOVERY')}
    return receipt;
  }
  if(r==='pdf'&&u.searchParams.has('productId')){const pdfUrl=new URL(u);pdfUrl.pathname='/__narrative_rehearsal/independent/pdf';return independentRoute(req,pdfUrl,actor)}
  if(u.pathname.startsWith('/__narrative_rehearsal/independent/'))return independentRoute(req,u,actor);
  if(r==='library'&&req.method==='GET')return json({items:await library(actor)});
  if(r==='retry'&&req.method==='POST'){
   const b=await req.json() as Record<string,unknown>,target=parseTarget(b.target);
   const item=actor===owner&&target&&typeof b.readingId==='string'&&typeof b.specialtyId==='string'?find(b.readingId,b.specialtyId,target):undefined;
   const job=item?await jobOf(actor,item.purchase.f):undefined;
   if(!retryEnabled||workerFailed||!v3Api||!job||b.jobId!==job.id)return fail(409,'RETRY_NOT_AVAILABLE');
   try{await v3Api.retry(actor,job.id);kick();return json({})}catch{return fail(409,'RETRY_NOT_AVAILABLE')}
  }
  if(r==='generate'&&req.method==='POST'){
   const b=await req.json() as Record<string,unknown>,target=parseTarget(b.target);
   if(!target||typeof b.readingId!=='string'||typeof b.specialtyId!=='string'||!uuid.test(b.readingId)||b.requestIdempotencyKey!=='narrative-ui:'+b.readingId+':'+(target.kind==='base'?'base':target.chapterId))return fail(400,'INVALID_REQUEST');
   const item=actor===owner?find(b.readingId,b.specialtyId,target):undefined;
   if(!item)return fail(404,'NOT_FOUND');
   if(workerFailed)return fail(503,'V11_UI_WORKER_UNAVAILABLE');
   const response=await edge(actor)(new Request(root,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(item.spec)}));
   if(!response.ok)return fail(response.status,'V11_GENERATION_DENIED');
   const job=await response.json() as {jobId:string;state:string};
   if(retentionUi&&job.state==='queued'){
    const enrolled=await admin.query('select checkout_purchase_intent_id from '+schema+'.v3_retention where job_id=$1',[job.jobId]);
    if(enrolled.rows.length!==1||!enrolled.rows[0].checkout_purchase_intent_id)throw Error('V3_CHECKOUT_RETENTION_NOT_BOUND');
   }
    if(job.state==='queued'||job.state==='running')kick();
   if(job.state==='held'||job.state==='denied')return fail(409,'V11_JOB_HELD');
   return json({job:{jobId:job.jobId,state:job.state==='ready'?'already_ready':job.state==='running'?'already_running':'queued'}},202);
  }
  if(r==='job'&&req.method==='GET'){
   const id=u.searchParams.get('__myeongha_narrative_job_id');
   if(!id||!uuid.test(id))return fail(400,'INVALID_JOB');
   const response=await edge(actor)(new Request(root+'/'+id));
   if(!response.ok)return fail(response.status,'NOT_FOUND');
   const job=await response.json() as {jobId:string;state:string};
   return json({job:{jobId:job.jobId,status:status(job.state),attempt:0,failureCode:job.state==='held'?'V11_HELD':null,artifactId:job.state==='ready'?job.jobId:null}});
  }
  if((r==='reader'||r==='pdf')&&req.method==='GET'){
   const reading=u.searchParams.get('readingId'),specialty=u.searchParams.get('specialtyId'),chapter=u.searchParams.get('chapterId'),kind=u.searchParams.get('target');
   if(!reading||!uuid.test(reading)||!specialty||!(kind==='base'&&chapter===null||kind==='chapter'&&chapter))return fail(400,'INVALID_READER');
   const target:Target=kind==='base'?{kind:'base'}:{kind:'chapter',chapterId:chapter!};
   const item=actor===owner?find(reading,specialty,target):undefined;
   if(!item)return fail(404,'NOT_FOUND');
   const sampleProductId=chapter??specialty+'.base';
   const sample=sampleReports.get(sampleProductId);
   const sampleProduct=SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===sampleProductId);
   if(sample&&sampleProduct&&actor===owner&&reading===sample.readingId&&specialty==='wealth'){
    const sampleSections=sampleProduct.sections.map(x=>({id:x.id,title:x.title,summary:sampleText,keyPoint:sampleText,reflectionQuestion:sampleText,paragraphs:[sampleText],evidenceIds:[]}));
    if(r==='pdf')return new Response(new Uint8Array(await renderPersonalReadingPdf({title:sampleProduct.title,character:'\ubc31\ud5cc',issuedAt:sample.issuedAt,referenceAt:sample.issuedAt,periodLabel:'12 months',preview:true,sections:sampleSections},await readIsolatedPdfFont())),{headers:{'content-type':'application/pdf','cache-control':'private, no-store'}});
    return json({artifact:{version:'myeongha-expert-v11-narrative-v1',authority:'preview_only',engineVersion,readingId:reading,jobId:sample.jobId,product:{domain:'wealth',chapterId:chapter},scope:'single',period:item.spec.period,target,editorial:{version:'customer-editorial-writer-v1',productId:sampleProduct.id,character:sampleProduct.character,sourceHash:'0'.repeat(64),promptHash:'0'.repeat(64),previewOnly:true,maySell:false,sections:sampleSections}},sections:[]});
   }
   const job=await jobOf(actor,item.purchase.f);
   if(!job)return fail(404,'NOT_FOUND');
   const response=await edge(actor)(new Request(root+'/'+job.id+(r==='pdf'?'/pdf':'/reader')));
   if(!response.ok)return fail(response.status,'NOT_FOUND');
   if(r==='pdf')return response;
     const body=await response.json() as Awaited<ReturnType<ExpertV11FoundationWorker['read']>>;
   const {sections,...artifact}=body;
   return json({artifact:{...artifact,engineVersion,readingId:reading,jobId:job.id,target},sections});
  }
  if(!fixture)return fail(404,'V11_ROUTE_UNKNOWN');
  const path=u.pathname.substring('/__narrative_rehearsal/'.length);
  if(path==='pair-options'&&req.method==='GET')return json({canConsent:actor===other&&!(await admin.query('select 1 from '+schema+'.pair_consent where id=$1',[consentId])).rowCount,canRevoke:actor===other&&await consent(),consentId:actor===owner&&await consent()?consentId:null,relationshipContext:'romantic_partner'});
  if(path==='pair-consent'&&req.method==='POST'){
   if(actor!==other)return fail(403,'COUNTERPART_REQUIRED');
   const b=await req.json() as {accept?:boolean};
   if(b.accept!==true)return fail(400,'EXPLICIT_ACCEPT_REQUIRED');
   await admin.query("insert into "+schema+".pair_consent(id,subject_id,counterpart_subject_id,birth_revision_id,counterpart_revision_id,counterpart_owner_revision_id,relationship_context) values($1,$2,$3,$4,$5,$6,'romantic_partner') on conflict(id) do nothing",[consentId,owner.subjectId,other.subjectId,birthRevisionId,targetRevision,otherRevision]);
   if(!await consent())return fail(409,'CONSENT_REVOKED');
   return json({});
  }
  if(path==='pair-revoke'&&req.method==='POST'){
   if(actor!==other)return fail(403,'COUNTERPART_REQUIRED');
   await admin.query('update '+schema+'.pair_consent set revoked_at=clock_timestamp() where id=$1 and counterpart_subject_id=$2 and revoked_at is null',[consentId,actor.subjectId]);
   return json({});
  }
  if(actor!==owner)return fail(403,'OWNER_REQUIRED');
  if(residual&&req.method==='POST'&&path==='pause-generation'){
   screenOnly=true;clearDrainTimer();await draining;return json({});
  }
  if(residual&&req.method==='POST'&&path==='claim-screen-job'){
   if(!screenOnly||screenClaim||!workerPassword)return fail(409,'SCREEN_PHASE_REQUIRED');
   const p=new Pool({host:admin.options.host,database:admin.options.database,port:admin.options.port,max:1,connectionTimeoutMillis:5000,user:'expert_v11_fixture_worker',password:workerPassword});
   try{
    const job=await new ExpertV11V3Postgres(p,'worker').claim();
    if(!job)return fail(409,'NO_SCREEN_JOB');
    screenClaim=job.id;return json({jobId:job.id});
   }finally{await p.end()}
  }
  if(residual&&req.method==='POST'&&path==='resume-generation'){
   if(!screenOnly||!screenClaim)return fail(409,'SCREEN_PHASE_REQUIRED');
   await admin.query("update "+schema+".job set lease_until=clock_timestamp()-interval '1 second' where id=$1 and state='running'",[screenClaim]);
   screenOnly=false;screenClaim=undefined;kick();return json({});
  }
  if(path==='purchase'&&req.method==='POST'){
   const b=await req.json() as {specialtyId?:string;chapterId?:string|null;readingId?:string|null;consentId?:string};
   const specialty=b.specialtyId as Specialty;
   const chapter=b.chapterId;
   const seasonal=editorialMode&&specialty==='health'&&chapter==='health.seasonal';
   if((!seasonal&&!SAJU_EXPERT_V11_PRODUCTS.some(p=>p.domain===specialty&&(chapter===null||p.id===chapter)))||
      !(chapter===null&&b.readingId===null||typeof chapter==='string'&&typeof b.readingId==='string'&&uuid.test(b.readingId)))return fail(400,'REHEARSAL_TARGET_INVALID');
   if(b.consentId!==undefined&&(b.consentId!==consentId||chapter!=='romance.develop'||!await consent()))return fail(403,'CONSENT_REQUIRED');
   const target:Target=chapter===null?{kind:'base'}:{kind:'chapter',chapterId:chapter!};
   const editorialProductId=editorialMode?(chapter??specialty+'.base'):undefined;
   const engineProduct=v3EngineProductFor({specialtyId:specialty,target,...(editorialProductId?{editorialProductId}:{})});
   admitExpertV11Product(engineProduct,b.consentId?'romantic_partner':undefined);
   if(editorialMode&&(b.consentId!==undefined||!v3PeriodPolicy(engineProduct,undefined,12,editorialProductId).isolatedCandidate))return fail(409,'EDITORIAL_12_MONTH_SCOPE_NOT_VERIFIED');
   if(editorialMode&&chapter!==null&&!purchases.has(key(b.readingId!,specialty,{kind:'base'})))return fail(409,'EDITORIAL_BASE_PURCHASE_REQUIRED');
   const dedupe=specialty+':'+(chapter??'base')+':'+(b.readingId??'new');
   const existing=[...purchases.values()].find(x=>x.purchase.f.specialty===specialty&&sameTarget(x.purchase.f.target,target)&&(chapter===null||x.purchase.f.readingId===b.readingId));
   if(existing)return existing.spec.consentId===b.consentId?json({}):fail(409,'PURCHASE_SCOPE_CONFLICT');
   if(inFlight.has(dedupe)){await inFlight.get(dedupe);const done=[...purchases.values()].find(x=>x.purchase.f.specialty===specialty&&sameTarget(x.purchase.f.target,target)&&(chapter===null||x.purchase.f.readingId===b.readingId));return done&&done.spec.consentId===b.consentId?json({}):fail(409,'PURCHASE_SCOPE_CONFLICT')}
   const task=(async()=>{
    const purchase=await input.purchase(specialty,target,b.readingId??undefined);
    const now=new Date(),kst=new Date(now.getTime()+9*60*60*1000);
    const spec:ExpertV11Spec={readingId:purchase.f.readingId,grantId:purchase.f.grantId,specialtyId:specialty,target,birthRevisionId,
     referenceDateTime:editorialMode?now.toISOString():'2026-12-01T00:00:00.000Z',
     period:editorialMode?{startMonth:{year:kst.getUTCFullYear(),month:kst.getUTCMonth()+1},monthCount:12}:{startMonth:{year:1986,month:2},monthCount:1},
     ...(editorialProductId?{editorialProductId}:{}),
     ...(b.consentId?{consentId,counterpartRevisionId:targetRevision,relationshipContext:'romantic_partner'}:{})};
    purchases.set(key(purchase.f.readingId,specialty,target),{purchase,spec});
   })();
   inFlight.set(dedupe,task);
   try{await task;return json({})}finally{inFlight.delete(dedupe)}
  }
  if((path==='cancel-chapter'||path==='cancel-base')&&req.method==='POST'){
   const item=[...purchases.values()].find(x=>path==='cancel-chapter'?x.purchase.f.target.kind==='chapter'&&x.purchase.f.target.chapterId==='wealth.acquire':x.purchase.f.specialty==='business'&&x.purchase.f.target.kind==='base');
   if(!item)return fail(404,'NOT_FOUND');
   await item.purchase.cancel();return json({});
  }
  if(retentionUi&&path==='retention-test'&&req.method==='POST'){
   if(actor!==owner)return fail(403,'OWNER_REQUIRED');
   const b=await req.json() as {phase?:string};
   const item=[...purchases.values()].find(x=>x.purchase.f.specialty==='wealth'&&x.purchase.f.target.kind==='base');
   if(!item||!['evidence','report','refund'].includes(b.phase??''))return fail(400,'RETENTION_PHASE_INVALID');
   const job=await jobOf(actor,item.purchase.f);
   if(!job||job.state!=='ready')return fail(409,'RETENTION_JOB_NOT_READY');
   if(b.phase==='refund'){await item.purchase.cancel();return json({});}
   const result=await advanceFixtureRetention(admin,job.id,actor.subjectId,b.phase as 'evidence'|'report',b.phase==='report'?async()=>{
    const denied=await edge(actor)(new Request(root+'/'+job.id+'/pdf'));if(denied.status!==410)throw Error('RESTORED_EXPIRED_PDF_EXPOSED');
   }:undefined);
   return json(result);
  }
  if(path==='erase'&&req.method==='POST'){await draining;await input.erase();return json({})}
  if(path==='audit'&&req.method==='GET'){
   const {rows:[a]}=await admin.query('select count(*)::int artifacts,count(*) filter(where encrypted ? \'ciphertextBase64\' and encrypted ? \'authTagBase64\')::int encrypted,count(*) filter(where encrypted ? \'sections\')::int plaintext from '+schema+'.artifact');
   const {rows:[d]}=await admin.query('select count(*)::int dispatches from '+schema+'.dispatch');
   const versioned=v3?(await admin.query("select count(*)::int n from "+schema+".job j join "+schema+".v3_archive a on a.job_id=j.id where j.spec->>'deliveryVersion'='myeongha-expert-v11-service-delivery-v3' and a.state='ready'")).rows[0].n:0;
   return json({...a,...d,grants:purchases.size,workerFailed,versioned});
  }
  return fail(404,'V11_ROUTE_UNKNOWN');
 }
 try{
  if(process.env.MYEONGHA_SEED_LIBRARY==='explicit-local-only'){
   if(!v3Api||!retryEnabled||!editorialMode||process.env.MYEONGHA_MANUAL_EDITORIAL_UI!=='explicit-local-only')throw Error('SEED_LOCAL_ONLY');
   for(const [specialty,desired] of [['wealth','ready'],['business','failed']] as const){
    const response=await route(new Request('http://127.0.0.1/__narrative_rehearsal/purchase',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({specialtyId:specialty,chapterId:null,readingId:null})}),{verifiedAuthUserId:owner.userId});
    if(!response?.ok)throw Error('SEED_PURCHASE_FAILED');
    const item=[...purchases.values()].find(x=>x.spec.specialtyId===specialty&&x.spec.target.kind==='base')!;
    let state:string;
    if(desired==='ready'){
     makeSample(item.purchase.f.readingId,'wealth.base');
     state='ready';
    }else{
     const enqueued=await v3Api.enqueue(owner,{...item.spec,deliveryVersion:'myeongha-expert-v11-service-delivery-v3'});
     if(enqueued.state!=='queued')throw Error('SEED_JOB_NOT_QUEUED');
     const workerPool=new Pool({host:admin.options.host,database:admin.options.database,port:admin.options.port,user:'expert_v11_fixture_worker',password:workerPassword,max:1});
     try{
      const workerDb=new ExpertV11V3Postgres(workerPool,'worker'),job=await workerDb.claim();
      if(!job||job.id!==enqueued.jobId)throw Error('SEED_WRONG_JOB');
      await workerDb.transaction(async c=>{
       await workerDb.refresh(c,job);
       await c.query("insert into "+schema+".dispatch(job_id,attempt_hash,state) values($1,$2,'unknown')",[job.id,randomBytes(32).toString('hex')]);
       await c.query('select '+schema+'.record_editorial_retry_failure($1,$2,$3)',[job.id,job.lease,'EDITORIAL_OUTPUT_SECTION']);
       await workerDb.foundation.finish(c,job,'held');
      });
     }finally{await workerPool.end()}
     if(!await retryable(enqueued.jobId))throw Error('SEED_RETRY_NOT_AVAILABLE');
     state='held';
    }
    console.log('LIBRARY_SEED_RESULT '+JSON.stringify({specialty,state,synthetic:true,paidAi:false}));
   }
   // Synthetic owned chapter for manual UI review only. Reuse the isolated
   // fixture's existing database seeder; do not dispatch generation.
   const baseItem=[...purchases.values()].find(x=>x.spec.specialtyId==='wealth'&&x.spec.target.kind==='base');
   if(!baseItem)throw Error('SEED_BASE_REQUIRED');
   const target:Target={kind:'chapter',chapterId:'wealth.invest'};
   const fixturePurchase=await input.purchase('wealth',target,baseItem.purchase.f.readingId);
   const fixtureSpec:ExpertV11Spec={...baseItem.spec,readingId:fixturePurchase.f.readingId,grantId:fixturePurchase.f.grantId,target,editorialProductId:'wealth.invest'};
   purchases.set(key(fixturePurchase.f.readingId,'wealth',target),{purchase:fixturePurchase,spec:fixtureSpec});
   makeSample(fixturePurchase.f.readingId,'wealth.invest');
   const visible=await library(owner);
   if(!visible.some(x=>'editorialProductId' in x&&x.editorialProductId==='wealth.invest'&&x.status==='ready'))throw Error('SEED_DEEP_NOT_VISIBLE');
   const params=new URLSearchParams({__myeongha_narrative_route:'reader',readingId:fixturePurchase.f.readingId,specialtyId:'wealth',target:'chapter',chapterId:'wealth.invest'});
   const report=await route(new Request('http://127.0.0.1/api/me?'+params),{verifiedAuthUserId:owner.userId});
   if(!report?.ok)throw Error('SEED_DEEP_READER_FAILED');
   params.set('__myeongha_narrative_route','pdf');
   const pdf=await route(new Request('http://127.0.0.1/api/me?'+params),{verifiedAuthUserId:owner.userId});
   if(!pdf?.ok||Buffer.from(await pdf.arrayBuffer()).subarray(0,5).toString()!=='%PDF-')throw Error('SEED_DEEP_PDF_FAILED');
   console.log('LIBRARY_SEED_RESULT '+JSON.stringify({specialty:'wealth.invest',state:'ready',reader:true,pdf:true,synthetic:true,paidAi:false}));
  }
  await runNarrativeUiRehearsal({pool:input.pool,ownerId:owner.userId,otherId:other.userId,ownerSubject:owner.subjectId,otherSubject:other.subjectId,active,
   purchase:async()=>{throw Error('V1_ROUTE_DISABLED')},cancelChapter:async()=>{throw Error('V1_ROUTE_DISABLED')},cancelBase:async()=>{throw Error('V1_ROUTE_DISABLED')},erase:input.erase,audit:async()=>({}),
   generation:{request:async()=>({state:'held',code:'V1_ROUTE_DISABLED'})},jobs:{read:async()=>({state:'not_found'})},library:{read:async()=>[]},reader:{read:async()=>({state:'not_found'})},
   foundation:{route,browserScript:v3?'scripts/local/verify-expert-v11-v3-user-browser.mjs':'scripts/local/verify-expert-v11-user-browser.mjs'}});
 }finally{closing=true;clearDrainTimer();await draining;await apiPool?.end();}
}
