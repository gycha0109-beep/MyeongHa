import { createHash, createPublicKey, type KeyObject } from 'node:crypto';
import { execFileSync, fork } from 'node:child_process';
import { createRequire } from 'node:module';
import { realpathSync, statfsSync, mkdtempSync, rmSync, existsSync,writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { freemem, tmpdir } from 'node:os';
import { getEditorialProductV2 } from '../../../packages/domain/src/saju-editorial-products-v2.js';
import { SAJU_EXPERT_V11_PRODUCTS } from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import { expertV11Digest, expertV11Birth, type ChapterId, type FieldRef, type Json, type Panel, type Selection, type Birth, type Period, type ExpertV11Binding, type VerifiedPerson } from './saju-expert-v11-service-adapter.js';
import { admitExpertV11Product, requireExpertV11, type ExpertV11Product } from './saju-expert-v11-consumption.js';
import type { ExpertV11Purchase } from './saju-expert-v11-issuance.js';
import { createV3JobSpool,recordV3EnginePid } from './saju-expert-v11-v3-spool.js';

// Separate local opt-in, with independent exact commit/tree verification.
const realityPreview=process.env.NODE_ENV!=='production'&&process.env.MYEONGHA_LOCAL_REALITY_ENGINE==='explicit-local-only';
export const V3_INDEXED_LOCAL=process.env.NODE_ENV!=='production'&&process.env.MYEONGHA_LOCAL_INDEXED_ENGINE==='explicit-local-only';
export const EXPERT_V11_V3_PIN = V3_INDEXED_LOCAL?'e019b3635f5519bfcdd62f0797fec9b3af00e249':realityPreview?'e825ef27d0d5983f0e633e9bb1ff5fe9b1677c96':'1645af4aa896337d53aab88da3ff325182b4a9e0';
export const EXPERT_V11_V3_TREE = V3_INDEXED_LOCAL?'915ccc8bcf020c332e73c2bbd61b05fac68602d9':realityPreview?'9e861c302371ba78e7fdb331ba07cbba177cb490':'3f89fa52677a6fca9317df9f7cdff8ebb62505b4';
export const EXPERT_V11_V3_VERSION = 'myeongha-expert-v11-service-delivery-v3' as const;
export const EXPERT_V11_V3_REQUEST = 'myeongha-expert-v11-service-request-v1' as const;
export const EXPERT_V11_V3_PACKET_LIMIT = 131072;
const hex = /^[a-f0-9]{64}$/u;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const MiB = 1024 ** 2;
const GiB = 1024 ** 3;
type Domain = ExpertV11Product['domain'];
type Context = 'colleague' | 'romantic_partner' | 'married_couple';
type Person = { personRef: string; birthRevisionId: string; birth: Birth };
export type V3Request = { version: typeof EXPERT_V11_V3_REQUEST; mode: 'isolated_service_delivery'; requestId: string;
  attemptId: string; requesterRef: string; referenceDateTime: string; period: Period; subject: Person;
  target?: Person & { relationshipContext: Context }; domains: Domain[]; chapters: ChapterId[] };
export type V3Trust = { mode: 'isolated_test_only'; issuer: string; audience: string; keyId: string;
  requestAuthorityId: string; requestKeyId: string; engineCommit: string; engineVersion: 'expert-v11-product-integration.1';
  verificationKey: KeyObject; requestVerificationKey: KeyObject };
export type V3Authorization = { payload: Json; signature: string };
export type V3Receipt = { payload: { version: typeof EXPERT_V11_V3_VERSION; authority: 'isolated_test_only'; issuer: string;
  audience: string; keyId: string; engineCommit: string; engineVersion: string; requestId: string; attemptId: string;
  requestHash: string; authorizationHash: string; nativeGraphHash: string; readerSourceHash: string;
  directoryRoot: string; indexRoot: string; officialIssueAuthorized: false; productReleaseAuthorized: false;
  maySell: false; mayGenerateNewMeaning: false }; signature: string };
export type V3PacketStore = Iterable<[string, Json]> & { size: number; get(hash: string): Json | undefined; keys(): IterableIterator<string> };
export type V3Reader = { selectChapter(id: ChapterId): Selection; resolveMetadata(id: ChapterId, ref: FieldRef): Json;
  periodFrames(role: 'subject' | 'target'): Json };
export type V3Field = { receipt: { payload: Json; signature: string }; packets: V3PacketStore };
export type V3VerifiedReader = V3Reader & { resolve(id: ChapterId, ref: FieldRef): { metadata: Json; value: unknown };
  createStoredFieldDelivery(key: KeyObject, id: ChapterId, ref: FieldRef, dir: string): V3Field };
export type V3Archive = { raw: { storage: 'disk-gzip-v1'; byteLength: number; compressedBytes: number; partCount: number;
  readPart(index: number): Buffer; manifest: Json }; readerSource: Json };
export type V3Delivery = { receipt: V3Receipt; packets: V3PacketStore };
export type V3Engine = { SERVICE_DELIVERY_VERSION: string; SERVICE_REQUEST_VERSION: string; SERVICE_MAX_MONTHS: number;
  MAX_DELIVERY_BYTES: number; validateServiceRequest(q: V3Request): true;
  authorizeServiceRequest(q: V3Request, t: V3Trust, k: KeyObject): V3Authorization;
  verifyServiceAuthorization(q: V3Request, t: V3Trust, a: V3Authorization): boolean;
  verifyServiceReceipt(r: V3Receipt, q: V3Request, t: V3Trust, a: V3Authorization): boolean;
  generateStoredServiceDelivery(q: V3Request, t: V3Trust, a: V3Authorization, k: KeyObject,
    reserve: (a: { requestId: string; attemptId: string; requestHash: string; requesterRef: string }) => boolean | Promise<boolean>,
    dir: string): Promise<{ archive: V3Archive; delivery: V3Delivery; metrics: Json }>;
  openStoredServiceDelivery(dir: string): V3Delivery;
  openStoredServiceArchive(dir: string): { archive: V3Archive; delivery: V3Delivery };
  openServiceDeliveryReader(r: V3Receipt, q: V3Request, t: V3Trust, a: V3Authorization, get: (h: string) => Json | undefined): V3Reader;
  openVerifiedServiceDelivery(r: V3Receipt, p: V3PacketStore, archive: V3Archive, q: V3Request, t: V3Trust, a: V3Authorization): V3VerifiedReader;
  openStoredServiceFieldDelivery(dir: string): V3Field;
  readServiceField(f: V3Field['receipt'], get: (h: string) => Json | undefined, r: V3Receipt, q: V3Request, t: V3Trust,
    a: V3Authorization, getParent: (h: string) => Json | undefined, id: ChapterId, ref: FieldRef): { metadata: Json; value: unknown };
};
export type V3Scope = { binding: ExpertV11Binding; purchase: ExpertV11Purchase; product: ExpertV11Product; request: V3Request };
export function assertV3Isolated() {
  requireExpertV11(process.env.NODE_ENV !== 'production' && (process.env.MYEONGHA_EXPERT_V11_V3_VALIDATION === 'explicit-local-only'
    || (process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE === 'explicit-local-only'
      && process.env.MYEONGHA_EXPERT_V11_DB === 'explicit-local-only')), 'EXPERT_V11_V3_ISOLATED_ONLY');
}
export function pinnedExpertV11V3Root() {
  return process.env.MYEONGHA_EXPERT_V11_V3_ROOT ?? resolve(dirname(process.cwd()), V3_INDEXED_LOCAL?'Saju-Expert-Ephemeral-20261213':'Saju-Expert-V11-V3-Service-Pinned-20261204');
}
export function loadPinnedExpertV11V3(root = pinnedExpertV11V3Root()) {
  assertV3Isolated();
  requireExpertV11(process.versions.node.split('.')[0] === '24', 'EXPERT_V11_NODE_24_REQUIRED');
  const path = realpathSync(root);
  const git = (...args: string[]) => execFileSync('git', ['-C', path, ...args], { encoding: 'utf8', timeout: 10000 }).trim();
  requireExpertV11(git('rev-parse', 'HEAD') === EXPERT_V11_V3_PIN && git('rev-parse', 'HEAD^{tree}') === EXPERT_V11_V3_TREE
    && !git('status', '--porcelain', '--untracked-files=normal'), 'EXPERT_V11_V3_PIN_MISMATCH');
  const req = createRequire(join(path, 'package.json'));
  const registry = req('myeonghwa-saju-engine/expert-v11-product').expertProductChapterRegistry() as typeof SAJU_EXPERT_V11_PRODUCTS;
  const rows = registry.map(({ id, domain, title, approval, limit, officialIssueAuthorized, productReleaseAuthorized }) =>
    ({ id, domain, title, approval, limit, officialIssueAuthorized, productReleaseAuthorized }));
  const engine = req('myeonghwa-saju-engine/expert-v11-service-delivery-v3') as V3Engine;
  requireExpertV11(expertV11Digest(rows) === expertV11Digest(SAJU_EXPERT_V11_PRODUCTS)
    && engine.SERVICE_DELIVERY_VERSION === EXPERT_V11_V3_VERSION && engine.SERVICE_REQUEST_VERSION === EXPERT_V11_V3_REQUEST
    && engine.SERVICE_MAX_MONTHS === 120 && engine.MAX_DELIVERY_BYTES === EXPERT_V11_V3_PACKET_LIMIT, 'EXPERT_V11_V3_CONTRACT_MISMATCH');
  return engine;
}
export function v3PeriodPolicy(product: ExpertV11Product, context: string | undefined, months: number, editorialProductId?:string) {
  const rows=admitExpertV11Product(product, context);
  if(editorialProductId!==undefined){
    const editorial=getEditorialProductV2(editorialProductId);
    const exact=editorial.domain===product.domain&&(editorial.route==='specialist'||editorial.route==='seasonal')&&
      product.chapterId===(editorial.kind==='base'||editorial.route==='seasonal'?null:editorial.id)&&
      rows.length===editorial.engineIds.length&&rows.every(row=>editorial.engineIds.includes(row.id));
    return {engineInput:Number.isInteger(months)&&months>=1&&months<=120,isolatedCandidate:exact&&context===undefined&&months===12,productionAllowed:false as const,maySell:false as const};
  }
  const candidates = product.chapterId === null ? [1,12]
    : context === undefined && product.chapterId === 'wealth.invest' ? [1,3,6,12,36,60,120]
    : context === 'married_couple' && product.chapterId === 'marriage.conjugal' ? [1,12,36,60,120] : [1];
  return { engineInput: Number.isInteger(months) && months >= 1 && months <= 120,
    isolatedCandidate: candidates.includes(months), productionAllowed: false as const, maySell: false as const };
}
/** A seasonal report is its own purchased chapter. The underlying signed engine
 * request uses all existing health chapters; never substitute a health.base grant. */
export function v3EngineProductFor(binding:Pick<ExpertV11Binding,'specialtyId'|'target'> & {editorialProductId?:string}):ExpertV11Product {
 const chapterId=binding.target.kind==='chapter'?binding.target.chapterId:null;
 if(chapterId==='health.seasonal'){
  requireExpertV11(binding.specialtyId==='health'&&binding.editorialProductId==='health.seasonal','EXPERT_V11_EDITORIAL_SCOPE_HELD');
  return {domain:'health',chapterId:null};
 }
 return {domain:binding.specialtyId,chapterId} as ExpertV11Product;
}
export function expertV11V3RequestFor(binding: ExpertV11Binding & {editorialProductId?:string}, purchase: ExpertV11Purchase, person: VerifiedPerson, counterpart?: VerifiedPerson): V3Request {
  const b = binding;
  requireExpertV11([b.subjectId,b.readingId,b.grantId,b.attemptId,b.birthRevisionId,purchase.userId,purchase.recordId,purchase.intentId,purchase.receiptId]
    .every(x => uuid.test(x)), 'EXPERT_V11_V3_IDENTITY');
  requireExpertV11(person.subjectId === b.subjectId && person.profile.profileKind === 'self'
    && person.profile.currentRevision.revisionId === b.birthRevisionId, 'EXPERT_V11_SUBJECT_REVISION');
  requireExpertV11(b.target.kind === 'base' || b.target.kind === 'chapter', 'EXPERT_V11_PRODUCT_UNAVAILABLE');
  const product = v3EngineProductFor(b);
  const rows = admitExpertV11Product(product,b.relationshipContext);
  requireExpertV11(v3PeriodPolicy(product,b.relationshipContext,b.period.monthCount,b.editorialProductId).isolatedCandidate, 'EXPERT_V11_V3_PERIOD_NOT_VERIFIED');
  requireExpertV11(Number.isInteger(b.period.startMonth.year) && b.period.startMonth.year >= 1801 && b.period.startMonth.year <= 2299
    && Number.isInteger(b.period.startMonth.month) && b.period.startMonth.month >= 1 && b.period.startMonth.month <= 12
    && b.period.startMonth.year*12+b.period.startMonth.month-1+b.period.monthCount <= 2300*12
    && Number.isFinite(Date.parse(b.referenceDateTime)) && new Date(b.referenceDateTime).toISOString() === b.referenceDateTime, 'EXPERT_V11_V3_PERIOD_INVALID');
  const q: V3Request = { version: EXPERT_V11_V3_REQUEST, mode: 'isolated_service_delivery',
    requestId: 'request-'+expertV11Digest({ binding, purchase }), attemptId: b.attemptId, requesterRef: b.subjectId,
    referenceDateTime: b.referenceDateTime, period: structuredClone(b.period),
    subject: { personRef: b.subjectId, birthRevisionId: b.birthRevisionId, birth: expertV11Birth(person.profile) },
    domains: [product.domain], chapters: rows.map(r => r.id) };
  if (counterpart) {
    requireExpertV11(counterpart.subjectId === b.subjectId && counterpart.profile.profileKind === 'target'
      && counterpart.profile.currentRevision.revisionId === b.counterpartRevisionId
      && b.counterpartRevisionId !== b.birthRevisionId && uuid.test(b.counterpartRevisionId ?? '')
      && counterpart.profile.birthProfileId !== person.profile.birthProfileId && uuid.test(counterpart.profile.birthProfileId)
      && purchase.counterpartConsentId && uuid.test(purchase.counterpartConsentId)
      && ['colleague','romantic_partner','married_couple'].includes(b.relationshipContext ?? ''), 'EXPERT_V11_PAIR_CONSENT_REQUIRED');
    q.target = { personRef: counterpart.profile.birthProfileId, birthRevisionId: b.counterpartRevisionId!,
      birth: expertV11Birth(counterpart.profile), relationshipContext: b.relationshipContext as Context };
  } else requireExpertV11(b.counterpartRevisionId === undefined && b.relationshipContext === undefined && purchase.counterpartConsentId === null, 'EXPERT_V11_PAIR_CONSENT_REQUIRED');
  return q;
}
export function v3Trust(engineKey: KeyObject, requestKey: KeyObject): V3Trust {
  assertV3Isolated();
  requireExpertV11(engineKey.type === 'public' && requestKey.type === 'public' && engineKey.asymmetricKeyType === 'ed25519'
    && requestKey.asymmetricKeyType === 'ed25519' && !engineKey.equals(requestKey), 'EXPERT_V11_V3_TRUST_INVALID');
  return { mode: 'isolated_test_only', issuer: 'saju-engine-v3-isolated', audience: 'myeongha-v3-isolated', keyId: 'isolated-engine-v3',
    requestAuthorityId: 'myeongha-v3-request-authority', requestKeyId: 'isolated-request-v3', engineCommit: EXPERT_V11_V3_PIN,
    engineVersion: 'expert-v11-product-integration.1', verificationKey: engineKey, requestVerificationKey: requestKey };
}
export function validateV3Trust(t: V3Trust) {
  const expected = v3Trust(t.verificationKey,t.requestVerificationKey);
  requireExpertV11(expertV11Digest({...t,verificationKey:undefined,requestVerificationKey:undefined}) ===
    expertV11Digest({...expected,verificationKey:undefined,requestVerificationKey:undefined}), 'EXPERT_V11_V3_TRUST_INVALID');
}
export function validateV3Selection(q: V3Request, reader: V3Reader, id: ChapterId) {
  const selected = reader.selectChapter(id), row = SAJU_EXPERT_V11_PRODUCTS.find(r => r.id === id);
  requireExpertV11(row && q.chapters.includes(id) && selected.chapterId === id && selected.domainId === row.domain
    && selected.approval.chapterId === id && selected.approval.approval === row.approval && selected.approval.limit === row.limit
    && selected.sections.length === 7 && selected.sections.every((s,i) => s.domainId === row.domain && s.officialSupport === 'unapproved'
      && s.sectionId === ['domain-judgment','natal-structure','strengths-constraints','interactions','dayun-changes','period-flows','practical-guidance'][i]),
  'EXPERT_V11_V3_SELECTION_INVALID');
  const refs = (panel: Panel): FieldRef[] => [...panel.claimRefs,...panel.pairEvidence.flatMap(e=>e.claimRefs),...panel.children.flatMap(refs)];
  const found = new Map<string,{ref:FieldRef; metadata:Json}>();
  for (const ref of [...refs(selected.panel),...selected.sections.flatMap(s=>[...s.sourceFields,...s.contextRefs,...s.limits.flatMap(l=>l.claimRefs)])]) {
    const key=expertV11Digest(ref);
    if(found.has(key))continue;
    const metadata=reader.resolveMetadata(id,ref);
    requireExpertV11((ref.role==='subject'||q.target&&ref.role==='target')&&metadata.role===ref.role&&metadata.claimId===ref.claimId
      && metadata.nativeClaimIndex===ref.nativeClaimIndex&&metadata.indexVerified===true&&hex.test(ref.tokenHash)&&hex.test(ref.metadataHash),
    'EXPERT_V11_V3_REFERENCE_INVALID');
    found.set(key,{ref,metadata});
  }
  return { selected, evidence: found };
}
export function v3PacketBytes(hash: string, packet: Json) {
  const n=Buffer.byteLength(JSON.stringify(packet),'utf8');
  requireExpertV11(hex.test(hash)&&expertV11Digest(packet)===hash&&n<=EXPERT_V11_V3_PACKET_LIMIT,'EXPERT_V11_V3_PACKET_INVALID');
  return n;
}
export function v3FileHash(bytes: Buffer) { return createHash('sha256').update(bytes).digest('hex'); }
export function v3TimeoutMs(months: number) {
  const limit: Record<number,number>={1:180000,3:300000,6:480000,12:720000,36:1200000,60:1800000,120:2400000};
  requireExpertV11(limit[months], 'EXPERT_V11_V3_PERIOD_NOT_VERIFIED');
  return limit[months]!;
}
// Experimental profile only, based on the nine-domain 12-month baseline.
// Heap ceiling is not an RSS cap. Keep disk, trust, deadlines and long/pair paths unchanged.
export function v3ResourceProfile(request?:V3Request,operation:'generate'|'replay'|'field'='generate',trial=process.env.MYEONGHA_V3_BOUNDED_RESOURCE_TRIAL==='explicit-local-only',indexed=V3_INDEXED_LOCAL){
  const domain=request?.domains[0];
  const bounded=trial&&operation==='generate'&&request?.period.monthCount===12&&!request.target
    &&request.domains.length===1&&request.chapters.length>0
    &&new Set(request.chapters).size===request.chapters.length
    &&request.chapters.every(id=>SAJU_EXPERT_V11_PRODUCTS.some(p=>p.id===id&&p.domain===domain));
  // Lower admission only for the measured business scope; all other safety
  // limits stay conservative until their own peak-RSS tests pass.
  if(bounded&&indexed&&domain==='business')return {name:'indexed-business-local',startFreeBytes:3.25*GiB,runningFreeBytes:1.5*GiB,heapMiB:2560};
  return bounded?{name:'bounded-12m-trial',startFreeBytes:4*GiB,runningFreeBytes:2*GiB,heapMiB:3072}
    :{name:'legacy-conservative',startFreeBytes:8*GiB,runningFreeBytes:4*GiB,heapMiB:9000};
}
export function v3TemporaryRoot(jobId?:string,request?:V3Request) {
  assertV3Isolated();
  const stat=statfsSync(tmpdir(),{bigint:true});
  requireExpertV11(freemem()>=v3ResourceProfile(request).startFreeBytes&&stat.bavail*stat.bsize>=12n*1024n**3n,'EXPERT_V11_V3_RESOURCE_PREFLIGHT');
  return jobId?createV3JobSpool(jobId):mkdtempSync(join(tmpdir(),'myeongha-v3-attempt-'));
}
export function v3Cleanup(dir:string) {
  rmSync(dir,{recursive:true,force:true,maxRetries:3,retryDelay:100});
  requireExpertV11(!existsSync(dir),'EXPERT_V11_V3_TEMP_CLEANUP');
}
export type V3ChildMetrics = { generatedMs:number; verifiedMs:number; peakRssKiB:number; heapUsed:number; rawBytes:number;
  generationBreakdown?:{prepareMs:number;interpretMs:number;archiveMs:number;deliveryMs:number};
  preparedWriting?:import('./saju-customer-prepared-writing-v1.js').PreparedWritingProof;
  compressedRawBytes:number; packets:number; maxPacketBytes:number; packetBytes:number; diskBytes:number; fileSetHash:string; projection:{charts:Json[];periods:Json[]} };
type ChildInput = { operation:'generate'|'replay'|'field'; directory:string; request:V3Request; authorization:V3Authorization;
  chapterId?:ChapterId; ref?:FieldRef; fieldDirectory?:string; editorialProduct?:{id:string;engineProduct:ExpertV11Product} };
export async function executeV3Child(input:ChildInput, config:{ trust:V3Trust; engineSigningKey?:KeyObject;
  heartbeat:()=>Promise<void>; engineRoot?:string; deadlineMs?:number; spool?:{root:string;jobId:string} }):Promise<V3ChildMetrics> {
  assertV3Isolated();validateV3Trust(config.trust);
  if(input.operation!=='replay')requireExpertV11(config.engineSigningKey?.type==='private'
    &&createPublicKey(config.engineSigningKey).equals(config.trust.verificationKey),'EXPERT_V11_V3_ENGINE_KEY');
  const profile=v3ResourceProfile(input.request,input.operation);
  const stat=statfsSync(tmpdir(),{bigint:true});
  requireExpertV11(freemem()>=profile.startFreeBytes&&stat.bavail*stat.bsize>=12n*1024n**3n,'EXPERT_V11_V3_RESOURCE_PREFLIGHT');
  const t=config.trust;
  const trust={...t,verificationKey:t.verificationKey.export({type:'spki',format:'pem'}),requestVerificationKey:t.requestVerificationKey.export({type:'spki',format:'pem'})};
  const deadline=config.deadlineMs??v3TimeoutMs(input.request.period.monthCount);
  requireExpertV11(deadline>0&&deadline<=v3TimeoutMs(input.request.period.monthCount),'EXPERT_V11_V3_TIMEOUT_POLICY');
  await config.heartbeat();
  return new Promise((ok,fail)=>{
    const child=fork(resolve('scripts/local/run-saju-expert-v11-v3-engine.mjs'),[],{execArgv:['--max-old-space-size='+profile.heapMiB],
      stdio:['ignore','ignore','ignore','ipc'],
      env:{NODE_ENV:"test",...Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(PATH|PATHEXT|SYSTEMROOT|WINDIR|TEMP|TMP|USERPROFILE|HOME|APPDATA|LOCALAPPDATA|COMSPEC|SYSTEMDRIVE|PROGRAMFILES|PROGRAMFILES\(X86\)|MYEONGHA_EXPERT_V11_V3_VALIDATION|MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE|MYEONGHA_EXPERT_V11_DB|MYEONGHA_LOCAL_INDEXED_ENGINE)$/i.test(k))) } as NodeJS.ProcessEnv});
    let failure:Error|undefined, metrics:V3ChildMetrics|undefined, checking=false,closed=false;
    const stop=(e:Error)=>{failure??=e;if(!closed)child.kill('SIGKILL');};
    const timeout=setTimeout(()=>stop(Error('EXPERT_V11_V3_EXECUTION_TIMEOUT')),deadline);
    const timer=setInterval(()=>{
      if(checking||closed||failure)return;
      checking=true;
      void (async()=>{
        const stat=statfsSync(tmpdir(),{bigint:true});
        if(freemem()<profile.runningFreeBytes||stat.bavail*stat.bsize<10n*1024n**3n)throw Error('EXPERT_V11_V3_RESOURCE_GUARD');
        await config.heartbeat();
      })().catch(e=>stop(e instanceof Error?e:Error('EXPERT_V11_V3_HEARTBEAT_FAILED'))).finally(()=>{checking=false});
    },3000);
    child.on('message',(message:unknown)=>{
      if(message&&typeof message==='object'&&'stage' in message&&message.stage==='generation-started'&&config.spool&&input.operation==='generate'){
        try{requireExpertV11(child.pid,'EXPERT_V11_V3_SPOOL_ENGINE_PID');writeFileSync(join(config.spool.root,'generation-started.json'),JSON.stringify({pid:child.pid}),{flag:'wx',mode:0o600})}catch(e){stop(e instanceof Error?e:Error('EXPERT_V11_V3_SPOOL_MARKER'))}
      }else if(message&&typeof message==='object'&&'metrics' in message)metrics=message.metrics as V3ChildMetrics;
      else if(message&&typeof message==='object'&&'error' in message)stop(Error(String('detail' in message?message.detail:message.error)));
      else stop(Error('EXPERT_V11_V3_CHILD_REJECTED'));
    });
    child.on('error',e=>stop(e));
    child.once('close',(code)=>{
      closed=true;clearTimeout(timeout);clearInterval(timer);
      if(failure||code!==0||!metrics)fail(failure??Error('EXPERT_V11_V3_CHILD_FAILED'));
      else ok(metrics);
    });
    if(config.spool){try{requireExpertV11(child.pid,'EXPERT_V11_V3_SPOOL_ENGINE_PID');recordV3EnginePid(config.spool.root,config.spool.jobId,child.pid)}catch(e){stop(e instanceof Error?e:Error('EXPERT_V11_V3_SPOOL_ENGINE_PID'));return}}
    child.send({...input,root:config.engineRoot??pinnedExpertV11V3Root(),trust,traceGenerationStart:Boolean(config.spool),
      ...(config.engineSigningKey?{key:config.engineSigningKey.export({type:'pkcs8',format:'pem'})}:{})},e=>{if(e)stop(e)});
  });
}
