import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { createPrivateKey,createPublicKey,createHash } from 'node:crypto';
import { join,dirname } from 'node:path';
import { realpathSync,readdirSync,statSync,createReadStream,writeFileSync } from 'node:fs';
const realityPreview=process.env.NODE_ENV!=='production'&&process.env.MYEONGHA_LOCAL_REALITY_ENGINE==='explicit-local-only';
const indexed=process.env.NODE_ENV!=='production'&&process.env.MYEONGHA_LOCAL_INDEXED_ENGINE==='explicit-local-only';
const pin=indexed?'e019b3635f5519bfcdd62f0797fec9b3af00e249':realityPreview?'e825ef27d0d5983f0e633e9bb1ff5fe9b1677c96':'1645af4aa896337d53aab88da3ff325182b4a9e0',tree=indexed?'915ccc8bcf020c332e73c2bbd61b05fac68602d9':realityPreview?'9e861c302371ba78e7fdb331ba07cbba177cb490':'3f89fa52677a6fca9317df9f7cdff8ebb62505b4';
const check=(v)=>{if(!v)throw Error('V3_CHILD_INVALID')};
const digest=v=>createHash('sha256').update(JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x)).digest('hex');
async function inventory(dir){const files=[];async function walk(base=''){for(const e of readdirSync(join(dir,base),{withFileTypes:true})){const path=base?base+'/'+e.name:e.name;if(e.isDirectory()){await walk(path);continue}check(e.isFile());const hash=createHash('sha256');let bytes=0;for await(const b of createReadStream(join(dir,path),{highWaterMark:524288})){hash.update(b);bytes+=b.length}check(bytes===statSync(join(dir,path)).size);files.push({path,bytes,sha256:hash.digest('hex'),parts:Math.ceil(bytes/524288)})}}await walk();files.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);return {fileSetHash:digest(files),diskBytes:files.reduce((n,f)=>n+f.bytes,0)}}
process.once('message',async input=>{
 try{
  check(process.env.NODE_ENV!=='production'&&(process.env.MYEONGHA_EXPERT_V11_V3_VALIDATION==='explicit-local-only'||process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE==='explicit-local-only'&&process.env.MYEONGHA_EXPERT_V11_DB==='explicit-local-only'));
  const root=realpathSync(input.root);
  const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',timeout:10000}).trim();
  check(git('rev-parse','HEAD')===pin&&git('rev-parse','HEAD^{tree}')===tree&&!git('status','--porcelain','--untracked-files=normal'));
  const engine=createRequire(join(root,'package.json'))('myeonghwa-saju-engine/expert-v11-service-delivery-v3');
  const t={...input.trust,verificationKey:createPublicKey(input.trust.verificationKey),requestVerificationKey:createPublicKey(input.trust.requestVerificationKey)};
  const q=input.request,a=input.authorization;
  check(t.engineCommit===pin&&engine.verifyServiceAuthorization(q,t,a));
  const start=performance.now();
  let stored;
  if(input.operation==='generate'){
   let used=false;
   if(input.traceGenerationStart)await new Promise((resolve,reject)=>process.send({stage:'generation-started'},e=>e?reject(e):resolve()));
   const optimized=indexed&&!q.target&&q.period.monthCount===12&&q.domains.length===1&&q.domains[0]==='business'&&q.chapters.length>0;
   if(optimized)process.env.MYEONGHA_EPHEMERAL_TRIAL='explicit-local-only';
   const generate=optimized?engine.generateOptimizedStoredServiceDelivery:engine.generateStoredServiceDelivery;
   check(typeof generate==='function');
   stored=await generate(q,t,a,createPrivateKey(input.key),attempt=>{
    if(used||attempt.requestId!==q.requestId||attempt.attemptId!==q.attemptId||attempt.requestHash!==digest(q)||attempt.requesterRef!==q.requesterRef)return false;
    used=true;return true;
   },input.directory);
  }else stored=engine.openStoredServiceArchive(input.directory);
  const generatedMs=performance.now()-start,{archive,delivery}=stored;
  const verified=stored.verifiedReader??engine.openVerifiedServiceDelivery(delivery.receipt,delivery.packets,archive,q,t,a);
  if(input.operation==='field'){
   check(input.chapterId&&input.ref&&input.fieldDirectory);
   const proof=verified.createStoredFieldDelivery(createPrivateKey(input.key),input.chapterId,input.ref,input.fieldDirectory);
   engine.readServiceField(proof.receipt,h=>proof.packets.get(h),delivery.receipt,q,t,a,h=>delivery.packets.get(h),input.chapterId,input.ref);
  }
  const charts=archive.readerSource.charts;
  const periods=charts.map(chart=>{const p=verified.periodFrames(chart.role);return {role:chart.role,personRef:p.personRef,snapshotId:p.snapshotId,requestedPeriod:p.requestedPeriod,requestedInterval:p.requestedInterval,scenarios:p.scenarios.map(s=>({scenarioRef:s.scenarioRef,primaryCount:s.primaryFrames.length,parentCount:s.parentFrames.length,fullCoverage:s.fullCoverage,coverageHolds:s.series.coverageHolds,frameHash:digest(s.frames)}))}});
  const projection={charts,periods};
  const verifiedMs=performance.now()-start-generatedMs;
  let preparedWriting;
  if(input.editorialProduct){
   check(input.operation==='generate'&&!q.target&&q.period.monthCount===12);
   const {prepareVerifiedSpecialistWritingV1}=await import('../../dist/apps/api/src/saju-customer-prepared-writing-v1.js');
   const result=prepareVerifiedSpecialistWritingV1({request:q,authorization:a,receipt:delivery.receipt,productId:input.editorialProduct.id,engineProduct:input.editorialProduct.engineProduct},verified);
   writeFileSync(join(dirname(input.directory),'editorial-prepared.json'),result.bytes,{flag:'wx',mode:0o600});
   preparedWriting=result.proof;
  }
  let maxPacketBytes=0,packetBytes=0;
  for(const [h,p] of delivery.packets){const n=Buffer.byteLength(JSON.stringify(p));check(n<=131072&&digest(p)===h);maxPacketBytes=Math.max(maxPacketBytes,n);packetBytes+=n}
  const generationBreakdown=input.operation==='generate'?Object.fromEntries(['prepareMs','interpretMs','archiveMs','deliveryMs'].map(k=>{const n=stored.metrics?.[k];check(typeof n==='number'&&Number.isFinite(n)&&n>=0);return [k,n]})):undefined;
  const metrics={generatedMs,verifiedMs,...(preparedWriting?{preparedWriting}:{}),...(generationBreakdown?{generationBreakdown}:{}),peakRssKiB:process.resourceUsage().maxRSS,heapUsed:process.memoryUsage().heapUsed,rawBytes:archive.raw.byteLength,
    compressedRawBytes:archive.raw.compressedBytes,packets:delivery.packets.size,maxPacketBytes,packetBytes,projection,...await inventory(input.directory)};
  process.send({metrics},()=>process.disconnect());
 }catch(error){process.exitCode=1;process.send({error:'EXPERT_V11_V3_CHILD_FAILED',detail:error instanceof Error?error.message:'UNKNOWN_CHILD_ERROR'},()=>process.disconnect())}
});
