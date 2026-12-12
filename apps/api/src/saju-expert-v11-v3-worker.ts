import type { KeyObject } from 'node:crypto';
import { join } from 'node:path';
import {v3CapacityTrialSlots,v3CapacityTrialResources,v3CapacityPipelineTrial} from './saju-expert-v11-capacity-policy.js';
import { mkdir } from 'node:fs/promises';
import { expertV11Digest,type ChapterId,type FieldRef } from './saju-expert-v11-service-adapter.js';
import { requireExpertV11,consumeExpertV11V3 } from './saju-expert-v11-consumption.js';
import { recoverV3JobSpool,releaseV3ComputedSpool,adoptV3ComputedSpool } from './saju-expert-v11-v3-spool.js';
import { ExpertV11V3Archive,type V3Header,type V3ArchiveOpen } from './saju-expert-v11-v3-archive.js';
import { ExpertV11V3Postgres,type V3Job,type V3Identity,type V3WorkPhase } from './saju-expert-v11-v3-postgres.js';
import { executeV3Child,v3TemporaryRoot,v3Cleanup,type V3Scope,type V3Engine,type V3Trust } from './saju-expert-v11-v3-adapter.js';
import { encryptExpertV11Narrative,openExpertV11Narrative,planExpertV11Narrative,writeExpertV11SyntheticNarrative,expertV11NarrativeBindings,EXPERT_V11_NARRATIVE_VERSION } from './saju-expert-v11-narrative.js';
import { sign,verify } from 'node:crypto';
import { renderPersonalReadingPdf,readIsolatedPdfFont } from './saju-personal-reading-pdf.js';
import { prepareExpertReadingPdfV1 } from './saju-expert-reading-pdf-v1.js';
import type { SajuNarrativeArtifactKeyProviderV1 } from './saju-narrative-artifact-crypto-v1.js';
import { expertV11FoundationSchema as schema } from './saju-expert-v11-foundation-postgres.js';
import { prepareCustomerCharacterFirstPreviewV1,buildCustomerCharacterFirstPreviewV1 } from './saju-customer-character-writing-v1.js';
import { projectCustomerReadingSourceV1 } from './saju-customer-reading-source-v1.js';
import { generateCustomerEditorialManuscript,generatePreparedCustomerEditorialManuscript,type CustomerEditorialProvider } from './saju-customer-editorial-writer-v1.js';
import { readVerifiedSpecialistWritingV1,type PreparedWritingProof } from './saju-customer-prepared-writing-v1.js';

type Binding={artifactHash:string;planHash:string;renderHash:string;groundingHash:string};
type Issuer={id:string;verificationKey:KeyObject;signingKey:KeyObject};
type Boundary='claimed'|'engine-verified'|'archive-partial'|'archive-committed'|'before-dispatch'|'during-dispatch'|'artifact-committed'|'ready';
type Issuance={payload:{version:'myeongha-expert-v11-service-issuance-v3';authority:'isolated_test_only';issuer:string;jobId:string;manifestHash:string;receiptHash:string;scopeHash:string;artifact:Binding;officialIssueAuthorized:false;maySell:false};signature:string};
const issueDomain='myeongha/saju/expert-v11/issuance-v3/v1\0';
const identity=(scope:V3Scope,binding:Binding)=>({subjectId:scope.binding.subjectId,readingId:scope.binding.readingId,originatingGrantId:scope.binding.grantId,artifactId:scope.binding.attemptId,target:scope.binding.target,editionRef:scope.purchase.editionRef,sourcePayloadHash:binding.groundingHash});
const scopeHash=(s:V3Scope)=>expertV11Digest({binding:s.binding,purchase:s.purchase,product:s.product});
const denied=(e:unknown)=>e instanceof Error&&['EXPERT_V11_CURRENT_PURCHASE_REQUIRED','EXPERT_V11_PAIR_CONSENT_REQUIRED','EXPERT_V11_BIRTH_REVISION_UNAVAILABLE','EXPERT_V11_V3_SCOPE_CHANGED'].includes(e.message);
function checkV3Issue(issuer:Pick<Issuer,'id'|'verificationKey'>,scope:V3Scope,header:V3Header|undefined,issue:Issuance){
  const p=issue.payload;
  requireExpertV11(p.version==='myeongha-expert-v11-service-issuance-v3'&&p.authority==='isolated_test_only'&&p.issuer===issuer.id&&p.jobId===scope.binding.attemptId&&p.scopeHash===scopeHash(scope)&&[p.manifestHash,p.receiptHash,p.artifact?.artifactHash,p.artifact?.planHash,p.artifact?.renderHash,p.artifact?.groundingHash].every(h=>typeof h==='string'&&/^[a-f0-9]{64}$/u.test(h))&&(!header||(p.manifestHash===expertV11Digest(header.manifest)&&p.receiptHash===expertV11Digest(header.receipt)))&&p.officialIssueAuthorized===false&&p.maySell===false&&verify(null,Buffer.from(issueDomain+expertV11Digest(p)),issuer.verificationKey,Buffer.from(issue.signature,'base64url')),'EXPERT_V11_V3_ISSUANCE_INVALID');
  return p.artifact;
 }

export class ExpertV11V3Reader{
 readonly archive:ExpertV11V3Archive;
 constructor(private readonly db:ExpertV11V3Postgres,private readonly config:{engine:V3Engine;trust:V3Trust;issuer:Pick<Issuer,"id"|"verificationKey">;keys:SajuNarrativeArtifactKeyProviderV1}){this.archive=new ExpertV11V3Archive(config.keys)}
 private input(scope:V3Scope):V3ArchiveOpen{return {scope,engine:this.config.engine,trust:this.config.trust,issuer:this.config.issuer}}
 async metadata(actor:V3Identity,id:string){
  return this.db.transaction(async c=>{
   const {job}=await this.db.owned(c,actor,id);
   const {rows:[r]}=await c.query("select issued_at,report_expires_at,report_deleted_at,report_expires_at<=clock_timestamp() expired from "+schema+".v3_retention where job_id=$1",[id]);
   if(!r?.issued_at)return null;
   const notices=await c.query("select days_before,delivered_at from "+schema+".v3_expiry_notice where job_id=$1 and channel='in_app' and delivered_at is not null order by delivered_at desc",[id]);
   return {issuedAt:r.issued_at.toISOString(),expiresAt:r.report_expires_at.toISOString(),expired:!!r.expired||!!r.report_deleted_at,pdfAvailable:job.state==='ready'&&!r.expired&&!r.report_deleted_at,notices:notices.rows.map(n=>({daysBefore:n.days_before,deliveredAt:n.delivered_at.toISOString()}))};
  });
 }
 async read(actor:V3Identity,id:string){return this.deliver(actor,id,false)}
 async pdf(actor:V3Identity,id:string){return this.deliver(actor,id,true)}
 private async deliver<T extends boolean>(actor:V3Identity,id:string,pdf:T):Promise<T extends true?Buffer:Awaited<ReturnType<typeof openExpertV11Narrative>>>{
  return this.db.transaction(async c=>{
   const {job,scope}=await this.db.owned(c,actor,id);
   requireExpertV11(job.state==='ready','EXPERT_V11_ARTIFACT_NOT_READY');
   const {rows:[retention]}=await c.query("select issued_at, evidence_deleted_at, issuance_proof, report_deleted_at, report_expires_at<=clock_timestamp() expired from "+schema+".v3_retention where job_id=$1",[id]);
   if(retention)requireExpertV11(retention.issued_at&&retention.issuance_proof&&!retention.expired&&!retention.report_deleted_at,'EXPERT_V11_REPORT_EXPIRED');
   const {rows:[row]}=await c.query("select encrypted,issuance from "+schema+".artifact where job_id=$1",[id]);
   requireExpertV11(row,'EXPERT_V11_ARTIFACT_MISSING');
   if(retention)requireExpertV11(expertV11Digest(retention.issuance_proof)===expertV11Digest(row.issuance),'EXPERT_V11_V3_ISSUANCE_INVALID');
   const header=retention?.evidence_deleted_at?undefined:await this.archive.open(c,this.input(scope));
   requireExpertV11(header||retention?.evidence_deleted_at,'EXPERT_V11_ARTIFACT_MISSING');
   const binding=checkV3Issue(this.config.issuer,scope,header,row.issuance);
   const body=await openExpertV11Narrative({artifactHash:binding.artifactHash,encrypted:row.encrypted,identity:identity(scope,binding),keys:this.config.keys});
   requireExpertV11(body.editorial?.productId===job.spec.editorialProductId,'EXPERT_V11_EDITORIAL_ARTIFACT_MISMATCH');
   if(!pdf)return body as T extends true?Buffer:typeof body;
   requireExpertV11(retention?.issued_at,'EXPERT_V11_PDF_UNAVAILABLE');
   const result=await renderPersonalReadingPdf(prepareExpertReadingPdfV1(body,retention.issued_at.toISOString(),job.spec.referenceDateTime,job.spec.relationshipContext),await readIsolatedPdfFont());
   const current=await this.db.owned(c,actor,id);
   requireExpertV11(current.job.state==='ready'&&scopeHash(current.scope)===scopeHash(scope),'EXPERT_V11_V3_SCOPE_CHANGED');
   const {rows:[valid]}=await c.query("select report_expires_at>clock_timestamp() and report_deleted_at is null valid from "+schema+".v3_retention where job_id=$1",[id]);
   requireExpertV11(valid?.valid,'EXPERT_V11_REPORT_EXPIRED');
   return result as T extends true?Buffer:typeof body;
  });
 }
}
export class ExpertV11V3Worker{
 readonly archive:ExpertV11V3Archive;
 lastMetrics?:Record<string,unknown>;
 constructor(private readonly db:ExpertV11V3Postgres,private readonly config:{engine:V3Engine;trust:V3Trust;issuer:Issuer;engineSigningKey:KeyObject;requestSigningKey:KeyObject;keys:SajuNarrativeArtifactKeyProviderV1;editorialProvider?:CustomerEditorialProvider;checkpoint?:(boundary:Boundary,job:V3Job)=>Promise<void>}){
  this.archive=new ExpertV11V3Archive(config.keys);
 }
 private input(scope:V3Scope):V3ArchiveOpen{return {scope,engine:this.config.engine,trust:this.config.trust,issuer:this.config.issuer}}
 async runOnce(workPhase:V3WorkPhase='all'){
  if(workPhase!=='all')requireExpertV11(process.env.MYEONGHA_V3_DURABLE_HANDOFF_TRIAL==='explicit-local-only'&&process.env.MYEONGHA_V3_CAPACITY_TRIAL==='explicit-local-only','EXPERT_V11_HANDOFF_TRIAL_ONLY');
  const trial=process.env.MYEONGHA_V3_PARALLEL_TRIAL==='explicit-local-only'
   &&process.env.MYEONGHA_V3_BOUNDED_RESOURCE_TRIAL==='explicit-local-only';
  const slots=v3CapacityTrialSlots();
  if(trial&&v3CapacityTrialResources(slots).admitted){
   const result=await this.db.foundation.withBoundedWorkerSlot(async()=>{
    // Recheck after acquiring the slot; reserve extra headroom for every active engine.
    if(!v3CapacityTrialResources(slots).admitted)return 'idle' as const;
    const job=await this.db.claim(true,workPhase);
    return job?this.runClaimed(job,workPhase):'idle' as const;
   });
   if(result!=='idle')return result;
  }
  return this.db.foundation.withWorkerSlot(async()=>{
   const job=await this.db.claim(false,workPhase);
   if(!job)return 'idle' as const;
   return this.runClaimed(job,workPhase);
  });
 }
 private async runClaimed(job:V3Job,workPhase:V3WorkPhase){
  const t=performance.now();delete this.lastMetrics;
  const phase:Record<string,number>={};
  const checkpoint=async(b:Boundary)=>this.config.checkpoint?.(b,job);
  let root:string|undefined,releasedRoot:string|undefined;
  try{
   if(workPhase==='store'){
    const state=await this.db.transaction(async c=>{
     const scope=await this.db.refresh(c,job);
     const header=await this.archive.openPending(c,this.input(scope));
     requireExpertV11(header,'EXPERT_V11_HANDOFF_MANIFEST_MISSING');
     return {scope,header};
    });
    const {scope,header}=state;
    const transaction=<T>(fn:(c:import('pg').PoolClient)=>Promise<T>)=>this.db.transaction(async c=>{await this.db.refresh(c,job,scope);return fn(c)});
    await checkpoint('claimed');
    const manifestHash=expertV11Digest(header.manifest),started=performance.now();
    const store=async()=>{
     await transaction(async()=>{});
     const adopted=adoptV3ComputedSpool(job.id,manifestHash);root=adopted;
     return this.archive.storePending({...this.input(scope),directory:join(adopted,'delivery'),transaction,checkpoint},header);
    };
    const saved=v3CapacityPipelineTrial()?await this.db.foundation.withBoundedArchiveSlot(store):await store();
    if(saved==='idle'){
     await transaction(c=>this.db.releaseGenerated(c,job,scope,manifestHash));
     return 'deferred' as const;
    }
    phase.archiveMs=performance.now()-started;
    this.lastMetrics={...saved.metrics,phaseMs:phase,archiveReadyAtMs:performance.now(),endToEndMs:performance.now()-t};
    requireExpertV11(root,'EXPERT_V11_HANDOFF_SPOOL_MISSING');
    v3Cleanup(root);root=undefined;
    await transaction(c=>this.db.releaseCalculated(c,job,scope,expertV11Digest(saved.manifest)));
    return 'calculated' as const;
   }
   await this.db.transaction(async c=>{await this.db.refresh(c,job);recoverV3JobSpool(job.id)});
   await checkpoint('claimed');
   const state=await this.db.transaction(async c=>{
    const scope=await this.db.refresh(c,job);
    const header=await this.archive.open(c,this.input(scope));
    const {rows:[reserved]}=await c.query("select request_id from "+schema+".v3_attempt where job_id=$1",[job.id]);
    const {rows:[dispatch]}=await c.query("select state from "+schema+".dispatch where job_id=$1",[job.id]);
    const {rows:[artifact]}=await c.query("select issuance,encrypted from "+schema+".artifact where job_id=$1",[job.id]);
    return {scope,header,reserved,dispatch,artifact};
   });
   const {scope}=state;const input=this.input(scope);
   const heartbeat=()=>this.db.transaction(async c=>{await this.db.refresh(c,job,scope)});
   const transaction=<T>(fn:(c:import('pg').PoolClient)=>Promise<T>)=>this.db.transaction(async c=>{await this.db.refresh(c,job,scope);return fn(c)});
   let header=state.header;
   requireExpertV11(workPhase==='all'||(workPhase==='calculate'||workPhase==='generate'?!header&&!state.reserved&&!state.dispatch&&!state.artifact:!!header),'EXPERT_V11_HANDOFF_PHASE_MISMATCH');
   let preparedProof:PreparedWritingProof|undefined;
   if(state.dispatch||state.artifact){
    requireExpertV11(header&&state.artifact&&['observed','settled'].includes(state.dispatch?.state),'EXPERT_V11_V3_DISPATCH_UNKNOWN');
    const binding=checkV3Issue(this.config.issuer,scope,header,state.artifact.issuance);
    const restored=await openExpertV11Narrative({artifactHash:binding.artifactHash,encrypted:state.artifact.encrypted,identity:identity(scope,binding),keys:this.config.keys});
    requireExpertV11(restored.editorial?.productId===job.spec.editorialProductId,'EXPERT_V11_EDITORIAL_ARTIFACT_MISMATCH');
    await transaction(async c=>{await c.query("update "+schema+".dispatch set state='settled' where job_id=$1 and state in ('observed','settled')",[job.id]);await this.db.foundation.finish(c,job,'ready')});
    return 'ready';
   }
   if(!header){
    // A previously reserved but incomplete attempt is never regenerated automatically.
    requireExpertV11(!state.reserved,'EXPERT_V11_V3_ATTEMPT_ALREADY_RESERVED');
    const generate=async()=>{
     const workRoot=v3TemporaryRoot(job.id,scope.request);
     root=workRoot;
     await this.db.transaction(c=>this.db.reserve(c,job,scope));
     const authorization=this.config.engine.authorizeServiceRequest(scope.request,this.config.trust,this.config.requestSigningKey);
     const engineStartedAtMs=performance.now();
     const directory=join(workRoot,'delivery');
     const editorialProduct=workPhase==='all'&&process.env.MYEONGHA_V3_PREPARED_WRITING_TRIAL==='explicit-local-only'&&process.env.MYEONGHA_CUSTOMER_EDITORIAL_UI==='explicit-local-only'&&this.config.editorialProvider&&job.spec.editorialProductId&&job.spec.editorialProductId!=='health.seasonal'&&!scope.request.target&&scope.request.period.monthCount===12?{id:job.spec.editorialProductId,engineProduct:scope.product}:undefined;
     const metrics=await executeV3Child({operation:'generate',directory,request:scope.request,authorization,...(editorialProduct?{editorialProduct}:{})},{trust:this.config.trust,engineSigningKey:this.config.engineSigningKey,heartbeat,spool:{root:workRoot,jobId:job.id}});
     const engineFinishedAtMs=performance.now();
     phase.engineMs=engineFinishedAtMs-engineStartedAtMs;
     return {authorization,directory,editorialProduct,metrics,engineStartedAtMs,engineFinishedAtMs};
    };
    // Only the disposable comparison permits a fourth admitted job. It must
    // obtain one of the three computation locks before reserving an attempt.
    // A refused job has no attempt, spool or dispatch and returns to the queue.
    const generated=v3CapacityPipelineTrial()
     ?await this.db.foundation.withBoundedComputeSlot(async()=>v3CapacityTrialResources(v3CapacityTrialSlots()).admitted?generate():'idle' as const)
     :await generate();
    if(generated==='idle'){
     requireExpertV11(await this.db.transaction(c=>this.db.deferUnstarted(c,job)),'EXPERT_V11_PIPELINE_DEFER_FENCE');
     return 'deferred' as const;
    }
    const {authorization,directory,editorialProduct,metrics,engineStartedAtMs,engineFinishedAtMs}=generated;
    // Computation lock is released now; the existing job/lease gate still
    // protects archive publication and recovery for this purchase.
    await checkpoint('engine-verified');
    if(workPhase==='generate'){
     const prepared=await this.archive.prepare({...input,issuer:this.config.issuer,authorization,directory,metrics});
     const manifestHash=expertV11Digest(prepared.header.manifest);
     requireExpertV11(root,'EXPERT_V11_HANDOFF_SPOOL_MISSING');
     releaseV3ComputedSpool(root,job.id,manifestHash);
     // Never delete a spool after an ambiguous commit. The new lease holder
     // may already own it. On a confirmed fenced failure, clean it below.
     releasedRoot=root;root=undefined;
     await transaction(async c=>{
      await this.archive.publishPrepared(c,input,prepared.header);
      await this.db.releaseGenerated(c,job,scope,manifestHash);
     });
     releasedRoot=undefined;
     this.lastMetrics={generatedMs:metrics.generatedMs,verifiedMs:metrics.verifiedMs,rawBytes:metrics.rawBytes,phaseMs:phase,endToEndMs:performance.now()-t};
     return 'generated' as const;
    }
    const archiveStarted=performance.now();
    const store=()=>this.archive.stage({...input,issuer:this.config.issuer,authorization,directory,metrics,transaction,checkpoint});
    // The calculation child has exited. Admit storage separately so disk/DB
    // work cannot multiply with the number of calculation workers.
    const saveInArchiveSlot=async()=>{
     const waiting=performance.now();
     const deadline=waiting+180000;
     while(performance.now()<deadline){
      const result=await this.db.foundation.withBoundedArchiveSlot(async()=>{
       phase.archiveWaitMs=performance.now()-waiting;
       await heartbeat();
       return store();
      });
      if(result!=='idle')return result;
      await heartbeat();
      await new Promise<void>(resolve=>setTimeout(resolve,250));
     }
     throw Error('EXPERT_V11_ARCHIVE_SLOT_DEADLINE');
    };
    const saved=await (v3CapacityPipelineTrial()?saveInArchiveSlot():store());
    header={manifest:saved.manifest,receipt:saved.receipt,authorization:saved.authorization,projection:metrics.projection};
    const {projection,preparedWriting,...measurement}=saved.metrics;
    requireExpertV11(Boolean(editorialProduct)===Boolean(preparedWriting),'PREPARED_WRITING_TRANSFER_INVALID');
    preparedProof=preparedWriting;
    if(preparedWriting){phase.preparedInEngineMs=preparedWriting.prepareMs;phase.preparedTransferBytes=preparedWriting.bytes;}
    phase.archiveMs=performance.now()-archiveStarted;
    this.lastMetrics={...measurement,engineStartedAtMs,engineFinishedAtMs,archiveReadyAtMs:performance.now()};
    if(workPhase==='calculate'){
     // The complete original is durably committed. Clean the private spool
     // before making this job claimable by a different process. Reopening
     // the signed encrypted archive is the only finishing-worker input.
     if(root){v3Cleanup(root);root=undefined;}
     await transaction(c=>this.db.releaseCalculated(c,job,scope,expertV11Digest(header!.manifest)));
     this.lastMetrics={...this.lastMetrics,phaseMs:phase,endToEndMs:performance.now()-t};
     return 'calculated' as const;
    }
   }
   requireExpertV11(header,'EXPERT_V11_V3_ARCHIVE_MISSING');
   root??=v3TemporaryRoot(job.id);
   const projectionStarted=performance.now();
   const cache=join(root,'selection');await mkdir(cache,{mode:0o700});
   const selected=await consumeExpertV11V3(input,header,cache,h=>transaction(c=>this.archive.readPacket(c,input,header!,h)));
   // Only the explicitly opted-in local fixture may use the customer manuscript
   // writer. The historical deterministic artifact and its verification stay intact.
   let editorialPreview:ReturnType<typeof prepareCustomerCharacterFirstPreviewV1>|undefined;
   let prepared:Awaited<ReturnType<typeof readVerifiedSpecialistWritingV1>>|undefined;
   if(job.spec.editorialProductId!==undefined){
    requireExpertV11(this.config.editorialProvider&&process.env.NODE_ENV!=='production'&&process.env.MYEONGHA_CUSTOMER_EDITORIAL_UI==='explicit-local-only'&&!scope.request.target&&scope.request.period.monthCount===12,'EXPERT_V11_EDITORIAL_SCOPE_HELD');
    const productId=job.spec.editorialProductId;
    if(productId==='health.seasonal'){
     const q=scope.request;
     const source=projectCustomerReadingSourceV1({productId,seasonal:{personRef:q.subject.personRef,birth:q.subject.birth,referenceDateTime:q.referenceDateTime,period:q.period}});
     const data=source.sourceData as {snapshotId:string;calculationHash:string};
     const signedChart=selected.value.charts[0];
     requireExpertV11(source.engineCommit===header.receipt.payload.engineCommit&&signedChart&&data.snapshotId===signedChart.snapshotId&&data.calculationHash===signedChart.calculationHash,'EXPERT_V11_EDITORIAL_SOURCE_MISMATCH');
     editorialPreview=buildCustomerCharacterFirstPreviewV1(source);
    }else if(preparedProof){
     const start=performance.now();
     prepared=await readVerifiedSpecialistWritingV1({request:scope.request,authorization:header.authorization,receipt:header.receipt,productId,engineProduct:scope.product},join(root,'editorial-prepared.json'),preparedProof);
     phase.preparedReadMs=performance.now()-start;
    }else{
     const directory=join(root,state.header?'editorial-source':'delivery');
     if(state.header)await transaction(c=>this.archive.restore(c,input,header!,directory));
     editorialPreview=prepareCustomerCharacterFirstPreviewV1({productId,specialist:{engine:input.engine,trust:input.trust,authorization:header.authorization,request:scope.request,engineProduct:scope.product,directory}});
     requireExpertV11(editorialPreview.source.sourceHash===header.receipt.payload.nativeGraphHash,'EXPERT_V11_EDITORIAL_SOURCE_MISMATCH');
    }
   }
   phase.projectionMs=performance.now()-projectionStarted;
   const editorialIdentity=prepared?.identity??editorialPreview;
   await checkpoint('before-dispatch');
   await transaction(async c=>{await c.query("insert into "+schema+".dispatch(job_id,attempt_hash,state) values($1,$2,'unknown')",[job.id,expertV11Digest({v3SyntheticAttempt:job.id,...(editorialIdentity?{editorialProductId:editorialIdentity.productId,sourceHash:editorialIdentity.source.sourceHash}:{})})])});
   await checkpoint('during-dispatch');
   const plan=planExpertV11Narrative(selected.value);
   const writerStarted=performance.now();
   const observe:NonNullable<Parameters<typeof generateCustomerEditorialManuscript>[3]>=timing=>{phase.promptMs=timing.promptMs;phase.providerMs=timing.providerMs;phase.validationMs=timing.validationMs;phase.promptBytes=timing.promptBytes;if(timing.expandedEvidenceBytes!==undefined)phase.expandedEvidenceBytes=timing.expandedEvidenceBytes;if(timing.sharedEvidenceCount!==undefined)phase.sharedEvidenceCount=timing.sharedEvidenceCount;console.log('EDITORIAL_WRITER_INPUT_PROFILE '+JSON.stringify({productId:editorialIdentity?.productId,...timing,preparedInEngine:!!prepared,withinExistingInputLimit:timing.promptBytes+4096<=500000}));};
   const manuscript=this.config.editorialProvider?(prepared?await generatePreparedCustomerEditorialManuscript(prepared.identity,prepared.prompt,this.config.editorialProvider,prepared.prepareMs,observe):editorialPreview?await generateCustomerEditorialManuscript(editorialPreview,this.config.editorialProvider,undefined,observe):undefined):undefined;
   phase.writerMs=performance.now()-writerStarted;
   const finalizeStarted=performance.now();
   const body:import('./saju-expert-v11-narrative.js').ExpertV11Narrative=manuscript?{version:EXPERT_V11_NARRATIVE_VERSION,authority:'preview_only' as const,product:selected.value.product,scope:selected.value.scope,period:selected.value.requestedPeriod,sections:[],editorial:manuscript}:writeExpertV11SyntheticNarrative(selected.value,plan);
   const binding=manuscript?{
    groundingHash:expertV11Digest(selected.value),planHash:expertV11Digest({plan,productId:manuscript.productId,sourceHash:manuscript.sourceHash,promptHash:manuscript.promptHash}),
    renderHash:expertV11Digest({version:manuscript.version,body}),artifactHash:expertV11Digest(body)
   }:expertV11NarrativeBindings(selected.value,plan,body);
   requireExpertV11(binding.groundingHash===expertV11Digest(selected.value)&&binding.artifactHash===expertV11Digest(body)&&body.authority==='preview_only','EXPERT_V11_V3_RENDER_INVALID');
   const payload:Issuance['payload']={version:'myeongha-expert-v11-service-issuance-v3',authority:'isolated_test_only',issuer:this.config.issuer.id,jobId:job.id,manifestHash:expertV11Digest(header.manifest),receiptHash:expertV11Digest(header.receipt),scopeHash:scopeHash(scope),artifact:binding,officialIssueAuthorized:false,maySell:false};
   const issuance:Issuance={payload,signature:sign(null,Buffer.from(issueDomain+expertV11Digest(payload)),this.config.issuer.signingKey).toString('base64url')};
   const encrypted=await encryptExpertV11Narrative({body,identity:identity(scope,binding),keys:this.config.keys});
   await transaction(async c=>{
    await c.query("insert into "+schema+".artifact(job_id,encrypted,issuance) values($1,$2,$3)",[job.id,JSON.stringify(encrypted),JSON.stringify(issuance)]);
    const r=await c.query("update "+schema+".dispatch set state='observed' where job_id=$1 and state='unknown'",[job.id]);requireExpertV11(r.rowCount===1,'EXPERT_V11_DISPATCH_FENCE');
   });
   await checkpoint('artifact-committed');
   await transaction(async c=>{
    const r=await c.query("update "+schema+".dispatch set state='settled' where job_id=$1 and state='observed'",[job.id]);requireExpertV11(r.rowCount===1,'EXPERT_V11_DISPATCH_FENCE');
    await this.db.foundation.finish(c,job,'ready');
   });
   await checkpoint('ready');
   phase.finalizeMs=performance.now()-finalizeStarted;
   this.lastMetrics={...this.lastMetrics,phaseMs:phase,selectedPackets:selected.selectedPackets,selectedBytes:selected.selectedBytes,packetCacheHits:selected.packetCacheHits,packetDiskReads:selected.packetDiskReads,unitCount:selected.value.units.length,evidenceCount:selected.value.evidence.length,servicePeakRssKiB:process.resourceUsage().maxRSS,endToEndMs:performance.now()-t};
   return 'ready';
  }catch(e){
   if(e instanceof Error&&['EXPERT_V11_V3_SPOOL_OWNER_ACTIVE','EXPERT_V11_V3_SPOOL_ENGINE_ACTIVE'].includes(e.message))return 'deferred' as const;
   // Temporary resource shortage before any durable attempt must not consume a purchase.
   // After reservation/dispatch, keep the existing conservative hold/recovery rules.
   if(e instanceof Error&&e.message==='EXPERT_V11_V3_RESOURCE_PREFLIGHT'
     &&process.env.MYEONGHA_V3_BOUNDED_RESOURCE_TRIAL==='explicit-local-only'
     &&await this.db.transaction(c=>this.db.deferUnstarted(c,job)))return 'deferred' as const;
   const state=denied(e)?'denied':'held';
   // Fence before cleanup: a stale worker cannot delete another worker's data.
   await this.db.transaction(async c=>{await this.db.foundation.fence(c,job);await this.archive.discardPending(c,job.id);await this.db.foundation.finish(c,job,state)});
   if(releasedRoot)v3Cleanup(releasedRoot);
   throw e;
  }finally{if(root)v3Cleanup(root)}
 }
 /** Audit proof is generated only while a separately authorized worker owns the current job. */
 async auditClaimed(job:V3Job,chapterId:ChapterId,ref:FieldRef){
  const scope=await this.db.transaction(c=>this.db.refresh(c,job));
  const input=this.input(scope),root=v3TemporaryRoot(),directory=join(root,'delivery'),fieldDirectory=join(root,'field');
  try{
   const header=await this.db.transaction(async c=>{await this.db.refresh(c,job,scope);const h=await this.archive.open(c,input);requireExpertV11(h,'EXPERT_V11_V3_ARCHIVE_MISSING');await this.archive.restore(c,input,h,directory);return h});
   const metrics=await executeV3Child({operation:'field',directory,fieldDirectory,request:scope.request,authorization:header.authorization,chapterId,ref},{trust:this.config.trust,engineSigningKey:this.config.engineSigningKey,heartbeat:()=>this.db.transaction(async c=>{await this.db.refresh(c,job,scope)})});
   return {receipt:this.config.engine.openStoredServiceFieldDelivery(fieldDirectory).receipt,metrics};
  }finally{v3Cleanup(root)}
 }
}
