import {createHash} from 'node:crypto';
import {lstat,readFile} from 'node:fs/promises';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {assembleEditorialPlanV2} from './saju-expert-v11-editorial-plan-v2.js';
import {projectCustomerSpecialistPlanV1} from './saju-customer-reading-source-v1.js';
import {buildCustomerCharacterFirstPreviewV1} from './saju-customer-character-writing-v1.js';
import {loadCustomerEditorialQuestions,prepareCustomerEditorialPrompt,type CustomerEditorialIdentity} from './saju-customer-editorial-writer-v1.js';
import {expertV11Digest} from './saju-expert-v11-service-adapter.js';
import {assertV3Isolated,type V3VerifiedReader,type V3Request,type V3Receipt,type V3Authorization} from './saju-expert-v11-v3-adapter.js';
import type {ExpertV11Product} from './saju-expert-v11-consumption.js';

const version='isolated-prepared-specialist-writing-v1';
const maxBytes=128*1024*1024; // temporary local transfer only; real provider limit unchanged
const hex=/^[a-f0-9]{64}$/u;
const sha=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
function check(ok:unknown,code:string):asserts ok{if(!ok)throw Error(code)}
type Prompt=ReturnType<typeof prepareCustomerEditorialPrompt>;
type Binding={request:V3Request;authorization:V3Authorization;receipt:V3Receipt;productId:string;engineProduct:ExpertV11Product};
type Wire={version:string;bindingHash:string;identity:CustomerEditorialIdentity;prompt:{system:string;user:string;promptHash:string;allowed:[string,string[]][];references:[string,[string,string[]][]][];evidenceMetrics?:NonNullable<Prompt['evidenceMetrics']>};prepareMs:number};
export type PreparedWritingProof={bytes:number;sha256:string;prepareMs:number};
function bindingHash(b:Binding){return expertV11Digest({request:b.request,authorization:b.authorization,receipt:b.receipt,productId:b.productId,engineProduct:b.engineProduct})}
function assertScope(b:Binding){
 assertV3Isolated();
 const p=getEditorialProductV2(b.productId);
 check(p.route==='specialist'&&!b.request.target&&b.request.period.monthCount===12&&p.domain===b.engineProduct.domain&&hex.test(b.receipt.payload.nativeGraphHash),'PREPARED_WRITING_SCOPE');
 return p;
}
/** Call only with the original verified reader in the trusted pinned-engine child.
 * The complete original archive is still generated, checked and stored normally. */
export function prepareVerifiedSpecialistWritingV1(b:Binding,reader:V3VerifiedReader){
 const p=assertScope(b),started=performance.now();
 const plan=assembleEditorialPlanV2(p,b.engineProduct,b.request,b.receipt.payload.nativeGraphHash,reader);
 const preview=buildCustomerCharacterFirstPreviewV1(projectCustomerSpecialistPlanV1(plan,'single'));
 const design=loadCustomerEditorialQuestions().get(p.id);
 check(design,'PREPARED_WRITING_DESIGN');
 const prompt=prepareCustomerEditorialPrompt(preview,design);
 const wire:Wire={version,bindingHash:bindingHash(b),identity:{productId:preview.productId,source:{sourceHash:preview.source.sourceHash}},prompt:{system:prompt.system,user:prompt.user,promptHash:prompt.promptHash,allowed:[...prompt.allowed],references:[...prompt.references].map(([id,refs])=>[id,[...refs]]),...(prompt.evidenceMetrics?{evidenceMetrics:prompt.evidenceMetrics}:{})},prepareMs:performance.now()-started};
 const bytes=Buffer.from(JSON.stringify(wire),'utf8');
 check(bytes.length>0&&bytes.length<=maxBytes,'PREPARED_WRITING_TRANSFER_LIMIT');
 return {bytes,proof:{bytes:bytes.length,sha256:sha(bytes),prepareMs:wire.prepareMs}};
}
/** Proof arrives through the completed child process, not from the filesystem.
 * Bind transfer to the authenticated purchase request, receipt and exact bytes. */
export async function readVerifiedSpecialistWritingV1(b:Binding,path:string,proof:PreparedWritingProof){
 const p=assertScope(b),stat=await lstat(path);
 check(stat.isFile()&&!stat.isSymbolicLink()&&Number.isSafeInteger(proof.bytes)&&proof.bytes>0&&proof.bytes<=maxBytes&&stat.size===proof.bytes&&hex.test(proof.sha256),'PREPARED_WRITING_TRANSFER_INVALID');
 const bytes=await readFile(path);
 check(bytes.length===proof.bytes&&sha(bytes)===proof.sha256,'PREPARED_WRITING_TRANSFER_INVALID');
 const wire=JSON.parse(bytes.toString('utf8')) as Wire;
 check(wire.version===version&&wire.bindingHash===bindingHash(b)&&wire.identity.productId===p.id&&wire.identity.source.sourceHash===b.receipt.payload.nativeGraphHash&&wire.prepareMs===proof.prepareMs&&Number.isFinite(wire.prepareMs)&&wire.prepareMs>=0,'PREPARED_WRITING_BINDING');
 const x=wire.prompt;
 check(typeof x.system==='string'&&typeof x.user==='string'&&hex.test(x.promptHash)&&expertV11Digest({system:x.system,user:x.user})===x.promptHash,'PREPARED_WRITING_PROMPT_HASH');
 const allowed=new Map(x.allowed),references=new Map(x.references.map(([id,refs])=>[id,new Map(refs)]));
 check(x.allowed.length===p.sections.length&&x.references.length===p.sections.length&&allowed.size===p.sections.length&&references.size===p.sections.length,'PREPARED_WRITING_OUTLINE');
 for(const section of p.sections){
  const ids=allowed.get(section.id),refs=references.get(section.id);
  check(ids&&refs&&new Set(ids).size===ids.length&&refs.size===ids.length&&ids.every(id=>/^E[1-9][0-9]*$/u.test(id)&&refs.has(id)&&refs.get(id)!.length>0&&refs.get(id)!.every(v=>typeof v==='string'&&v.length>0)),'PREPARED_WRITING_EVIDENCE_SCOPE');
 }
 const prompt:Prompt={system:x.system,user:x.user,promptHash:x.promptHash,allowed,references,evidenceMetrics:x.evidenceMetrics};
 return {identity:wire.identity,prompt,prepareMs:wire.prepareMs};
}
