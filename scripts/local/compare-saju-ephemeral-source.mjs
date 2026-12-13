// Synthetic only. Compile MyeongHa and both engine worktrees first.
// Run with candidate/baseline, domain, month count; compare all hashes,
// packet count, coverage, field count, section count, prompt hash and bytes.
// No model provider is called and the temporary archive is always deleted.
import {pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';
import {generateKeyPairSync} from 'node:crypto';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
const candidate=process.argv[2]==='candidate',domain=process.argv[3]??'career',months=Number(process.argv[4]??12);
const root=resolve(candidate?process.env.ENGINE_CAND??'../Saju-Expert-Ephemeral-20261213':process.env.ENGINE_BASE??'../Saju-Expert-V11-V3-Service-Pinned-20261204');
const load=path=>import(pathToFileURL(join(root,path)));
const engine=await load('scripts/expert-v11-service-delivery-v3.mjs');
const {expertProductChapterRegistry}=await load('dist/reading/expert-reading-registry.js');
const {hashCanonicalJson}=await load('scripts/expert-v11-service-storage.mjs');
const chapters=expertProductChapterRegistry().filter(c=>c.domain===domain).map(c=>c.id);
const q={version:engine.SERVICE_REQUEST_VERSION,mode:'isolated_service_delivery',requestId:'synthetic-ephemeral-parity-'+domain,attemptId:'synthetic-ephemeral-attempt-'+domain,requesterRef:'synthetic-audit-person',referenceDateTime:'2026-12-13T00:00:00.000Z',period:{startMonth:{year:2026,month:12},monthCount:months},subject:{personRef:'synthetic-audit-person',birthRevisionId:'synthetic-audit-revision',birth:{calendarType:'solar',date:{year:1974,month:2,day:6},time:{known:true,hour:4,minute:30},sexForTraditionalCalculation:'male'}},domains:[domain],chapters};
const k=generateKeyPairSync('ed25519'),req=generateKeyPairSync('ed25519');
const trust={mode:'isolated_test_only',issuer:'engine-test',audience:'service-test',keyId:'delivery-test',requestAuthorityId:'service-request-test',requestKeyId:'request-key-test',engineCommit:execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),engineVersion:'expert-v11-product-integration.1',verificationKey:k.publicKey,requestVerificationKey:req.publicKey};
const a=engine.authorizeServiceRequest(q,trust,req.privateKey);
let used=false;const reserve=()=>{if(used)return false;used=true;return true};
const temp=mkdtempSync(join(tmpdir(),'saju-ephemeral-parity-'));
try{
 const started=performance.now();let delivery,reader,metrics;
 if(candidate){
  process.env.MYEONGHA_EPHEMERAL_TRIAL='explicit-local-only';
  const result=await engine.generateEphemeralServiceDelivery(q,trust,a,k.privateKey,reserve);
  ({delivery,verifiedReader:reader,metrics}=result);
 }else{
  const result=await engine.generateStoredServiceDelivery(q,trust,a,k.privateKey,reserve,join(temp,'delivery'));
  delivery=result.delivery;reader=engine.openVerifiedServiceDelivery(delivery.receipt,delivery.packets,result.archive,q,trust,a);
  metrics={...result.metrics,totalMs:performance.now()-started,rawEquivalentBytes:result.archive.raw.byteLength,rawStoredBytes:result.archive.raw.compressedBytes};
 }
 const receipt=delivery.receipt.payload;
 const mh=resolve(process.env.MH_ROOT??process.cwd());
 const mhload=path=>import(pathToFileURL(join(mh,'dist',path)));
 const {getEditorialProductV2}=await mhload('packages/domain/src/saju-editorial-products-v2.js');
 const {assembleEditorialPlanV2}=await mhload('apps/api/src/saju-expert-v11-editorial-plan-v2.js');
 const {projectCustomerSpecialistPlanV1}=await mhload('apps/api/src/saju-customer-reading-source-v1.js');
 const {buildCustomerCharacterFirstPreviewV1}=await mhload('apps/api/src/saju-customer-character-writing-v1.js');
 const {prepareCustomerEditorialPrompt,loadCustomerEditorialQuestions}=await mhload('apps/api/src/saju-customer-editorial-writer-v1.js');
 const productId=domain+'.base';
 const plan=assembleEditorialPlanV2(getEditorialProductV2(productId),{domain,chapterId:null},q,receipt.nativeGraphHash,reader);
 const preview=buildCustomerCharacterFirstPreviewV1(projectCustomerSpecialistPlanV1(plan,'single'));
 const prompt=prepareCustomerEditorialPrompt(preview,loadCustomerEditorialQuestions(mh).get(productId));
 const packets=[...delivery.packets.keys()].sort();
 console.log('PARITY='+JSON.stringify({candidate,domain,months,metrics,hashes:Object.fromEntries(['nativeGraphHash','readerSourceHash','directoryRoot','indexRoot'].map(k=>[k,receipt[k]])),packetCount:packets.length,packetHash:hashCanonicalJson(packets),coverage:plan.coverageSummary,fields:plan.fields.length,sections:plan.sections.length,promptHash:prompt.promptHash,promptBytes:Buffer.byteLength(prompt.user)+Buffer.byteLength(prompt.system),peakRssKiB:process.resourceUsage().maxRSS,temporaryArchiveExists:existsSync(join(temp,'delivery','archive')),totalMs:performance.now()-started}));
}finally{rmSync(temp,{recursive:true,force:true})}
