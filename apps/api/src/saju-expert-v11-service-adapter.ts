import {createHash, sign, verify, type KeyObject} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {realpathSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {SAJU_EXPERT_V11_COMMIT, SAJU_EXPERT_V11_PRODUCTS} from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import type {SajuNarrativeTargetDraft} from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import type {SajuNarrativeSpecialtyIdV1} from '../../../packages/domain/src/saju-narrative-product-policy-v1.js';
import type {BirthProfileReadResponseV1} from './birth-profile-read.js';
import type {SajuNarrativeGrantResolverV1} from './saju-narrative-grant-resolver-v1.js';

export const EXPERT_V11_DELIVERY_VERSION='myeongha-expert-v11-service-delivery-v2' as const;
export const EXPERT_V11_ISSUE_VERSION='myeongha-expert-v11-isolated-issue-v1' as const;
const SIGN_DOMAIN='myeongha/saju/expert-v11/isolated-issue/v1\0';
export const EXPERT_V11_ENGINE_VERSION='expert-v11-product-integration.1';
const MAX_PACKET=131072;
const SECTIONS=['domain-judgment','natal-structure','strengths-constraints','interactions','dayun-changes','period-flows','practical-guidance'] as const;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export type ChapterId=(typeof SAJU_EXPERT_V11_PRODUCTS)[number]['id'];
type RegistryRow=(typeof SAJU_EXPERT_V11_PRODUCTS)[number];
export type Json=Record<string,unknown>;
export type Period={startMonth:{year:number;month:number};monthCount:number};
export type Birth={calendarType:'solar'|'lunar';date:{year:number;month:number;day:number};time:{known:false}|{known:true;hour:number;minute:number};isLeapMonth?:boolean;sexForTraditionalCalculation:'male'|'female'|'unspecified'};
export type Person={personRef:string;birthRevisionId:string;birth:Birth};
export type Request={mode:'synthetic_validation';requestId:string;referenceDateTime:string;period:Period;subject:Person;target?:Person&{relationshipContext:string};chapters:ChapterId[]};
export type Trust={issuer:string;audience:string;keyId:string;engineCommit:string;verificationKey:KeyObject};
export type FieldRef={role:'subject'|'target';claimId:string;path:(string|number)[];nativeClaimIndex:number;tokenHash:string;metadataHash:string;kind?:string;chapterId?:ChapterId;reviewIndex?:number;observation?:string};
export type Panel={id:string;title:string;coverage:string;state:string;meaningState:string|null;nativePanelRef:Json;sourceRefs:string[];claimRefs:FieldRef[];unresolvedClaimRefs:string[];paragraphs:string[];children:Panel[];pairEvidence:{personRef:string;snapshotId:string;factPaths:string[];claimRefs:FieldRef[];unresolvedClaimRefs:string[]}[]};
export type Section={sectionId:string;domainId:string;state:string;sourceFields:FieldRef[];contextRefs:FieldRef[];unitRefs:string[];limits:{chapterId:ChapterId;limit:string;panelHash:string;claimRefs:FieldRef[]}[];reason:string|null;officialSupport:'unapproved'};
export type Selection={chapterId:ChapterId;domainId:string;approval:{chapterId:ChapterId;approval:string;limit:string};panelHash:string;panel:Panel;sections:Section[]};
export type Receipt={payload:Json;signature:string;directory:{version:string;archiveHash:string;engineVersion:string;charts:Json[];chapters:{id:ChapterId;hash:string}[];constraints:Json}};
export type Archive={raw:Buffer;envelope:{payload:Json;signature:string;readerSource:Json}};
export type Delivery={receipt:Receipt;packets:Map<string,Json>};
export type FieldDelivery={receipt:{payload:Json;signature:string};packets:Map<string,Json>};
export type PacketReader={selectChapter(id:ChapterId):Selection;resolveMetadata(ref:FieldRef):Json;panel(hash:string):Panel;packet(hash:string):Json};
export type Reader=PacketReader&{resolve(ref:FieldRef):{metadata:Json;value:unknown};resolvePanelSource(ref:Json):unknown};
export type Engine={DELIVERY_VERSION:string;MAX_DELIVERY_BYTES:number;generateSyntheticDelivery(q:Request,t:Trust,key:KeyObject):{archive:Archive;delivery:Delivery};verifyDeliveryReceipt(r:Receipt,q:Request,t:Trust):boolean;openDeliveryReader(r:Receipt,q:Request,t:Trust,read:(h:string)=>Json|undefined):PacketReader;openVerifiedDelivery(r:Receipt,p:Map<string,Json>,a:Archive,q:Request,t:Trust):Reader;resolveField(raw:Buffer,ref:FieldRef,archiveHash:string):unknown;createFieldDelivery(a:Archive,d:Delivery,q:Request,t:Trust,k:KeyObject,c:ChapterId,r:FieldRef):FieldDelivery;readVerifiedField(f:FieldDelivery['receipt'],readField:(h:string)=>Json|undefined,r:Receipt,readParent:(h:string)=>Json|undefined,q:Request,t:Trust,c:ChapterId,ref:FieldRef):{metadata:Json;value:unknown}};
function check(ok:unknown,code:string):asserts ok{if(!ok)throw Error(code)}
export function expertV11Digest(value:unknown){return createHash('sha256').update(JSON.stringify(value,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x)).digest('hex')}
const rawHash=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
function isolated(){check(process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE==='explicit-local-only'||process.env.MYEONGHA_EXPERT_V11_VALIDATION==='explicit-local-only','EXPERT_V11_ISOLATED_ONLY')}
export function loadPinnedExpertV11(root:string){
 isolated();
 check(process.versions.node.split('.')[0]==='24','EXPERT_V11_NODE_24_REQUIRED');
 const r=realpathSync(root);
 const git=(...args:string[])=>execFileSync('git',['-C',r,...args],{encoding:'utf8',timeout:10000}).trim();
 check(git('rev-parse','HEAD')===SAJU_EXPERT_V11_COMMIT&&!git('status','--porcelain','--untracked-files=normal'),'EXPERT_V11_PIN_MISMATCH');
 const req=createRequire(resolve(r,'package.json'));
 const product=req('myeonghwa-saju-engine/expert-v11-product') as {expertProductChapterRegistry():RegistryRow[]};
 const delivery=req('myeonghwa-saju-engine/expert-v11-service-delivery') as Engine;
 const rows=product.expertProductChapterRegistry().map(({id,domain,title,approval,limit,officialIssueAuthorized,productReleaseAuthorized})=>({id,domain,title,approval,limit,officialIssueAuthorized,productReleaseAuthorized}));
 check(expertV11Digest(rows)===expertV11Digest(SAJU_EXPERT_V11_PRODUCTS)&&delivery.DELIVERY_VERSION===EXPERT_V11_DELIVERY_VERSION&&delivery.MAX_DELIVERY_BYTES===MAX_PACKET,'EXPERT_V11_REGISTRY_OR_CONTRACT_MISMATCH');
 return delivery;
}
export function pinnedExpertV11Root(){return process.env.MYEONGHA_EXPERT_V11_ROOT??resolve(dirname(process.cwd()),'Saju-Expert-V11-Service-Pinned-20261203')}
export type ExpertV11Binding={subjectId:string;readingId:string;grantId:string;attemptId:string;specialtyId:SajuNarrativeSpecialtyIdV1;target:SajuNarrativeTargetDraft;birthRevisionId:string;referenceDateTime:string;period:Period;counterpartRevisionId?:string;relationshipContext?:string};
export type ExpertV11Issue={version:typeof EXPERT_V11_ISSUE_VERSION;authority:'isolated_test_only';keyId:string;engineCommit:typeof SAJU_EXPERT_V11_COMMIT;binding:ExpertV11Binding;requestHash:string;receiptHash:string;archiveHash:string;packetSetHash:string;officialIssueAuthorized:false;maySell:false};
export type Issuer={keyId:string;verificationKey:KeyObject;signingKey:KeyObject};
export type Verifier=Pick<Issuer,'keyId'|'verificationKey'>;
export type ExpertV11Stored={issue:ExpertV11Issue;signature:string;request:Request;archive:Archive;delivery:Delivery};
export type VerifiedPerson={subjectId:string;profile:BirthProfileReadResponseV1};
export function expertV11Birth(profile:BirthProfileReadResponseV1):Birth{
 const b=profile.currentRevision.input;
 check(profile.archivedAt===null,'EXPERT_V11_ARCHIVED_BIRTH');
 check(b.calendarType==='solar'||b.calendarType==='lunar','EXPERT_V11_CALENDAR');
 check(/^\d{4}-\d{2}-\d{2}$/.test(b.birthDate),'EXPERT_V11_DATE');
 const [year,month,day]=b.birthDate.split('-').map(Number) as [number,number,number];
 check(year>=1&&month>=1&&month<=12&&day>=1&&day<=31,'EXPERT_V11_DATE');
 if(b.calendarType==='solar')check(new Date(Date.UTC(year,month-1,day)).toISOString().slice(0,10)===b.birthDate,'EXPERT_V11_DATE');
 check(b.calendarType!=='lunar'||typeof b.isLeapMonth==='boolean','EXPERT_V11_LEAP_UNKNOWN');
 check(typeof b.timeKnown==='boolean','EXPERT_V11_TIME');
 let time:Birth['time']={known:false};
 if(b.timeKnown){check(typeof b.birthTime==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(b.birthTime),'EXPERT_V11_TIME');const [hour,minute]=b.birthTime.split(':').map(Number) as [number,number];time={known:true,hour,minute}}
 else check(b.birthTime===null,'EXPERT_V11_TIME_CONFLICT');
 check(b.sex===null||b.sex==='male'||b.sex==='female'||b.sex==='unspecified','EXPERT_V11_SEX');
 return {calendarType:b.calendarType,date:{year,month,day},time,...(b.calendarType==='lunar'?{isLeapMonth:b.isLeapMonth as boolean}:{}),sexForTraditionalCalculation:b.sex??'unspecified'};
}
function selection(b:ExpertV11Binding){
 const rows=SAJU_EXPERT_V11_PRODUCTS.filter(x=>x.domain===b.specialtyId&&(b.target.kind==='base'||x.id===b.target.chapterId));
 check(rows.length>0&&(b.target.kind==='base'||rows.length===1),'EXPERT_V11_PRODUCT_UNAVAILABLE');return rows;
}
export function expertV11RequestFor(b:ExpertV11Binding,person:VerifiedPerson,counterpart?:VerifiedPerson):Request{
 check([b.subjectId,b.readingId,b.grantId,b.attemptId,b.birthRevisionId].every(x=>uuid.test(x)),'EXPERT_V11_IDENTITY');
 check(b.period.monthCount===1&&Number.isInteger(b.period.startMonth.year)&&Number.isInteger(b.period.startMonth.month)&&b.period.startMonth.month>=1&&b.period.startMonth.month<=12,'EXPERT_V11_ONE_MONTH_CONTRACT');
 check(Number.isFinite(Date.parse(b.referenceDateTime))&&new Date(b.referenceDateTime).toISOString()===b.referenceDateTime,'EXPERT_V11_REFERENCE');
 check(person.subjectId===b.subjectId&&person.profile.profileKind==='self'&&person.profile.currentRevision.revisionId===b.birthRevisionId,'EXPERT_V11_SUBJECT_REVISION');
 const subject={personRef:'synthetic-'+b.subjectId,birthRevisionId:'synthetic-'+b.birthRevisionId,birth:expertV11Birth(person.profile)};
 const rows=selection(b);
 const q:Request={mode:'synthetic_validation',requestId:'synthetic-'+b.attemptId,referenceDateTime:b.referenceDateTime,period:b.period,subject,chapters:rows.map(x=>x.id)};
 if(counterpart){
  check(counterpart.subjectId===b.subjectId&&counterpart.profile.profileKind==='target'&&counterpart.profile.currentRevision.revisionId===b.counterpartRevisionId&&b.counterpartRevisionId!==b.birthRevisionId&&counterpart.profile.birthProfileId!==person.profile.birthProfileId,'EXPERT_V11_COUNTERPART_REVISION');
  check(b.target.kind==='chapter'&&['business.partner','romance.develop','marriage.conjugal'].includes(b.target.chapterId)&&typeof b.relationshipContext==='string','EXPERT_V11_PAIR_SCOPE');
  // Caller must obtain the target from an owner- and consent-scoped authority.
  q.target={personRef:'synthetic-'+counterpart.profile.birthProfileId,birthRevisionId:'synthetic-'+b.counterpartRevisionId,birth:expertV11Birth(counterpart.profile),relationshipContext:b.relationshipContext};
 }else check(b.counterpartRevisionId===undefined&&b.relationshipContext===undefined,'EXPERT_V11_PAIR_MISSING');
 return q;
}
async function currentGrant(b:ExpertV11Binding,grants:SajuNarrativeGrantResolverV1){
 const grant=await grants.resolve({subjectId:b.subjectId,readingId:b.readingId,specialtyId:b.specialtyId,target:b.target,originatingGrantId:b.grantId});
 check(grant?.grantId===b.grantId,'EXPERT_V11_CURRENT_GRANT_REQUIRED');
}
function trustCheck(t:Trust,v:Verifier){
 check(t.engineCommit===SAJU_EXPERT_V11_COMMIT&&t.issuer==='saju-engine-synthetic'&&t.audience==='myeongha-adapter-synthetic'&&t.keyId.startsWith('synthetic-')&&v.keyId.startsWith('isolated-')&&t.verificationKey.type==='public'&&v.verificationKey.type==='public'&&t.verificationKey.asymmetricKeyType==='ed25519'&&v.verificationKey.asymmetricKeyType==='ed25519'&&!t.verificationKey.equals(v.verificationKey),'EXPERT_V11_TRUST_INVALID');
}
function packetSetHash(p:Map<string,Json>){for(const [h,v] of p)check(h===expertV11Digest(v)&&Buffer.byteLength(JSON.stringify(v))<=MAX_PACKET,'EXPERT_V11_PACKET_INVALID');return expertV11Digest([...p.keys()].sort())}
function refs(c:Selection){const walk=(p:Panel):FieldRef[]=>[...p.claimRefs,...p.pairEvidence.flatMap(e=>e.claimRefs),...p.children.flatMap(walk)];return [...walk(c.panel),...c.sections.flatMap(s=>[...s.sourceFields,...s.contextRefs,...s.limits.flatMap(l=>l.claimRefs)])]}
function readSelections(engine:Engine,stored:ExpertV11Stored,trust:Trust){
 check(engine.verifyDeliveryReceipt(stored.delivery.receipt,stored.request,trust),'EXPERT_V11_RECEIPT_INVALID');
 check(stored.delivery.receipt.directory.engineVersion===EXPERT_V11_ENGINE_VERSION,'EXPERT_V11_ENGINE_VERSION');
 const reader=engine.openVerifiedDelivery(stored.delivery.receipt,stored.delivery.packets,stored.archive,stored.request,trust);
 const chapters=stored.request.chapters.map(id=>{
  const c=reader.selectChapter(id);const expected=SAJU_EXPERT_V11_PRODUCTS.find(x=>x.id===id);
  check(expected&&c.chapterId===id&&c.domainId===expected.domain&&c.approval.chapterId===id&&c.approval.approval===expected.approval&&c.approval.limit===expected.limit,'EXPERT_V11_CHAPTER_MISMATCH');
  check(c.sections.length===7&&c.sections.every((s,i)=>s.sectionId===SECTIONS[i]&&s.domainId===expected.domain&&s.officialSupport==='unapproved'),'EXPERT_V11_SECTION_MISMATCH');
  const sources=new Map<string,{ref:FieldRef;metadata:Json}>();
  for(const ref of refs(c)){
   const meta=reader.resolveMetadata(ref);
   check(ref.role==='subject'||stored.request.target&&ref.role==='target','EXPERT_V11_ROLE_MISMATCH');
   check(meta.role===ref.role&&meta.claimId===ref.claimId&&meta.nativeClaimIndex===ref.nativeClaimIndex&&meta.indexVerified===true,'EXPERT_V11_CLAIM_MISMATCH');
   const k=expertV11Digest(ref);sources.set(k,{ref,metadata:meta});
  }
  // openVerifiedDelivery rebuilds every packet from the archived native graph.
  // The actual field values remain in that graph, and are retrieved by exact refs, never fabricated.
  return {chapter:c,sources:[...sources.values()]};
 });
 return {reader,chapters};
}
export async function issueExpertV11Isolated(input:{engine:Engine;binding:ExpertV11Binding;person:VerifiedPerson;counterpart?:VerifiedPerson;grants:SajuNarrativeGrantResolverV1;engineTrust:Trust;engineSigningKey:KeyObject;issuer:Issuer}){
 isolated();trustCheck(input.engineTrust,input.issuer);
 await currentGrant(input.binding,input.grants);
 const q=expertV11RequestFor(input.binding,input.person,input.counterpart);
 const t=performance.now();
 const {archive,delivery}=input.engine.generateSyntheticDelivery(q,input.engineTrust,input.engineSigningKey);
 const generatedMs=performance.now()-t;
 const issue:ExpertV11Issue={version:EXPERT_V11_ISSUE_VERSION,authority:'isolated_test_only',keyId:input.issuer.keyId,engineCommit:SAJU_EXPERT_V11_COMMIT,binding:structuredClone(input.binding),requestHash:expertV11Digest(q),receiptHash:expertV11Digest(delivery.receipt),archiveHash:rawHash(archive.raw),packetSetHash:packetSetHash(delivery.packets),officialIssueAuthorized:false,maySell:false};
 const signature=sign(null,Buffer.from(SIGN_DOMAIN+expertV11Digest(issue)),input.issuer.signingKey).toString('base64url');
 const stored={issue,signature,request:q,archive,delivery};
 const projection=await reopenExpertV11Isolated({...input,stored});
 return {stored,projection,metrics:{generatedMs,verifiedMs:performance.now()-t-generatedMs,archiveBytes:archive.raw.length,packets:delivery.packets.size,maxPacketBytes:Math.max(...[...delivery.packets.values()].map(x=>Buffer.byteLength(JSON.stringify(x)))),packetBytes:[...delivery.packets.values()].reduce((n,p)=>n+Buffer.byteLength(JSON.stringify(p)),0),maxRssKiB:process.resourceUsage().maxRSS}};
}
export async function reopenExpertV11Isolated(input:{engine:Engine;binding:ExpertV11Binding;person:VerifiedPerson;counterpart?:VerifiedPerson;grants:SajuNarrativeGrantResolverV1;engineTrust:Trust;issuer:Verifier;stored:ExpertV11Stored}){
 isolated();trustCheck(input.engineTrust,input.issuer);await currentGrant(input.binding,input.grants);
 const s=input.stored,p=s.issue,q=expertV11RequestFor(input.binding,input.person,input.counterpart);
 check(p.version===EXPERT_V11_ISSUE_VERSION&&p.authority==='isolated_test_only'&&p.keyId===input.issuer.keyId&&p.engineCommit===SAJU_EXPERT_V11_COMMIT&&p.officialIssueAuthorized===false&&p.maySell===false&&expertV11Digest(p.binding)===expertV11Digest(input.binding)&&p.requestHash===expertV11Digest(q)&&p.requestHash===expertV11Digest(s.request)&&p.receiptHash===expertV11Digest(s.delivery.receipt)&&p.archiveHash===rawHash(s.archive.raw)&&p.packetSetHash===packetSetHash(s.delivery.packets)&&verify(null,Buffer.from(SIGN_DOMAIN+expertV11Digest(p)),input.issuer.verificationKey,Buffer.from(s.signature,'base64url')),'EXPERT_V11_ISSUE_INVALID');
 return readSelections(input.engine,s,input.engineTrust).chapters;
}
export function verifyExpertV11Field(input:{engine:Engine;stored:ExpertV11Stored;trust:Trust;signingKey:KeyObject;chapterId:ChapterId;ref:FieldRef}){
 isolated();const s=input.stored;
 const field=input.engine.createFieldDelivery(s.archive,s.delivery,s.request,input.trust,input.signingKey,input.chapterId,input.ref);
 const result=input.engine.readVerifiedField(field.receipt,h=>field.packets.get(h),s.delivery.receipt,h=>s.delivery.packets.get(h),s.request,input.trust,input.chapterId,input.ref);
 return {field,result};
}
export function verifyExpertV11DeliveryForContract(engine:Engine,request:Request,trust:Trust,key:KeyObject){
 isolated();const t=performance.now();const {archive,delivery}=engine.generateSyntheticDelivery(request,trust,key);
 const generatedMs=performance.now()-t;
 const projection=readSelections(engine,{request,archive,delivery} as ExpertV11Stored,trust);
 return {archive,delivery,...projection,generatedMs,verifiedMs:performance.now()-t-generatedMs};
}
