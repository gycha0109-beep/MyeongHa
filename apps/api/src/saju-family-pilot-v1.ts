import {createHash} from 'node:crypto';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';

const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
const codePattern=/^[A-Za-z0-9_-]{43}$/u;
const products=['business.base','romance.base','wealth.base'] as const;
export type FamilyPilotProduct=(typeof products)[number];
type Phase='queued'|'generating'|'ready'|'held';
type Member={subjectId:string;birthRevisionId:string|null};
type Job={readingId:string;productId:FamilyPilotProduct;phase:Phase};
type BoundArtifact={subjectId:string;readingId:string;productId:FamilyPilotProduct;sections:readonly unknown[];pdf?:Uint8Array};

export interface SajuFamilyPilotStoreV1 {
  canRedeem(subjectId:string):Promise<boolean>;
  /** Atomic claim + queue. The store verifies the pre-bound subject, expiry,
   * canonical birth revision, product binding and unique idempotent claim. */
  redeem(input:{subjectId:string;birthRevisionId:string;inviteHash:string}):Promise<Job|null>;
  /** Looks up a scoped non-revoked job by the canonical member subject. */
  read(input:{subjectId:string;readingId:string}):Promise<Job|null>;
}
export interface SajuFamilyPilotPortsV1 {
  /** Must consult a separately configured live issuer. A missing issuer must not
   * give an entitlement the appearance of eventual fulfillment. */
  issuerAvailable():Promise<boolean>;
  /** Signal a private single-claim processor after the grant transaction commits. */
  wakeIssuer?():Promise<boolean>;
  /** Resolve the authenticated member and CURRENT stored birth revision server-side. */
  verifiedMember(request:Request):Promise<Member|null>;
  store:SajuFamilyPilotStoreV1;
  /** Return only a decrypted, already-validated artifact after rechecking grant ownership. */
  readArtifact(input:{subjectId:string;readingId:string;productId:FamilyPilotProduct}):Promise<BoundArtifact|null>;
}

function reply(status:number,data:unknown){
  return Response.json(data,{status,headers:{'Cache-Control':'private, no-store, max-age=0','Vary':'Authorization','X-Content-Type-Options':'nosniff'}});
}
async function readCode(request:Request):Promise<string|null>{
  if(request.headers.get('content-type')?.split(';',1)[0]?.trim()!=='application/json')return null;
  const reader=request.body?.getReader();if(!reader)return null;
  const chunks:Uint8Array[]=[];let size=0;
  try{
    for(;;){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>256){await reader.cancel();return null;}chunks.push(next.value);}
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks,size)));
    if(!data||Object.keys(data).length!==1||typeof data.inviteCode!=='string'||!codePattern.test(data.inviteCode))return null;
    return data.inviteCode;
  }catch{return null;}finally{reader.releaseLock();}
}
type PublicSection={
  id:string;title:string;summary?:string;keyPoint?:string;reflectionQuestion?:string;
  paragraphs:string[];basis?:string;
};
const nonempty=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
/** Never expose the stored manuscript's internal evidence IDs or unknown fields.
 * A basis is customer prose already admitted by the writer, not a raw calculation. */
function projectPublicSections(productId:FamilyPilotProduct,sections:readonly unknown[]):PublicSection[]|null{
 const expected=getEditorialProductV2(productId).sections;
 if(sections.length!==expected.length)return null;
 const projected:PublicSection[]=[];
 for(const [i,item] of sections.entries()){
  if(!item||typeof item!=='object'||Array.isArray(item))return null;
  const row=item as Record<string,unknown>;
  const section=expected[i];
  if(!section||row.id!==section.id||row.title!==section.title||
     !Array.isArray(row.paragraphs)||!row.paragraphs.length||!row.paragraphs.every(nonempty))return null;
  projected.push({id:section.id,title:section.title,paragraphs:row.paragraphs,
   ...(nonempty(row.summary)?{summary:row.summary}:{}),
   ...(nonempty(row.keyPoint)?{keyPoint:row.keyPoint}:{}),
   ...(nonempty(row.reflectionQuestion)?{reflectionQuestion:row.reflectionQuestion}:{}),
   ...(nonempty(row.basis)?{basis:row.basis}:{})});
 }
 return projected;
}
function validJob(job:Job):boolean{
  return uuid.test(job.readingId)&&products.includes(job.productId)&&['queued','generating','ready','held'].includes(job.phase);
}
/** Separate pilot only; no dependence on or modification of paid checkout, price
 * lists, receipt vendors, or the global issuance gate. Default when unmounted is OFF. */
export function createSajuFamilyPilotV1(ports:SajuFamilyPilotPortsV1){
 return async (request:Request):Promise<Response|undefined>=>{
  const url=new URL(request.url);
  const redeem=url.pathname==='/api/saju/family-pilot/redeem';
  const available=url.pathname==='/api/saju/family-pilot/availability';
  const read=/^\/api\/saju\/family-pilot\/readings\/([^/]+)(\/pdf)?$/u.exec(url.pathname);
  if(!redeem&&!read&&!available)return undefined;
  if(request.method!==(redeem?'POST':'GET'))return reply(405,{error:'METHOD_NOT_ALLOWED'});
  if(url.search)return reply(400,{error:'INVALID_REQUEST'});
  try{
   const actor=await ports.verifiedMember(request);
   if(!actor||!uuid.test(actor.subjectId))return reply(401,{error:'AUTHENTICATION_REQUIRED'});
   if(available){
    if(!await ports.issuerAvailable()||!await ports.store.canRedeem(actor.subjectId))return reply(404,{error:'FAMILY_PILOT_NOT_FOUND'});
    return reply(200,{amountKrw:0});
   }
   if(redeem){
    const code=await readCode(request);
    if(!code)return reply(400,{error:'INVALID_REQUEST'});
    if(!actor.birthRevisionId||!uuid.test(actor.birthRevisionId))return reply(409,{error:'BIRTH_PROFILE_REQUIRED'});
    if(!await ports.issuerAvailable())return reply(503,{error:'FAMILY_PILOT_ISSUER_UNAVAILABLE'});
    const inviteHash=createHash('sha256').update(code,'utf8').digest('hex');
    const job=await ports.store.redeem({subjectId:actor.subjectId,birthRevisionId:actor.birthRevisionId,inviteHash});
    if(!job)return reply(404,{error:'FAMILY_PILOT_NOT_FOUND'});
    if(!validJob(job))return reply(503,{error:'FAMILY_PILOT_UNAVAILABLE'});
    if(job.phase==='queued'&&ports.wakeIssuer){try{await ports.wakeIssuer();}catch{/* retain queued and allow the same authorized request to resend the wake */}}
    return reply(job.phase==='queued'?202:200,{readingId:job.readingId,productId:job.productId,phase:job.phase,amountKrw:0});
   }
   const id=read![1]!;
   if(!uuid.test(id))return reply(404,{error:'FAMILY_PILOT_NOT_FOUND'});
   const job=await ports.store.read({subjectId:actor.subjectId,readingId:id});
   if(!job||job.readingId!==id||!validJob(job))return reply(404,{error:'FAMILY_PILOT_NOT_FOUND'});
   const pdfDownload=read?.[2]!==undefined;
   if(job.phase!=='ready')return pdfDownload?reply(404,{error:'FAMILY_PILOT_NOT_FOUND'}):reply(200,{readingId:id,productId:job.productId,phase:job.phase});
   const artifact=await ports.readArtifact({subjectId:actor.subjectId,readingId:id,productId:job.productId});
   if(!artifact||artifact.subjectId!==actor.subjectId||artifact.readingId!==id||artifact.productId!==job.productId)return reply(503,{error:'FAMILY_PILOT_ARTIFACT_UNAVAILABLE'});
   const sections=projectPublicSections(job.productId,artifact.sections);
   if(!sections)return reply(503,{error:'FAMILY_PILOT_ARTIFACT_UNAVAILABLE'});
   if(pdfDownload){
    if(!artifact.pdf)return reply(404,{error:'FAMILY_PILOT_NOT_FOUND'});
    return new Response(Uint8Array.from(artifact.pdf),{headers:{'Content-Type':'application/pdf',
     'Content-Disposition':'attachment; filename="myeongha-reading.pdf"','Cache-Control':'private, no-store, max-age=0',
     'X-Content-Type-Options':'nosniff','Vary':'Authorization'}});
   }
   return reply(200,{readingId:id,productId:job.productId,phase:'ready',sections,...(artifact.pdf?{pdfAvailable:true}:{})});
  }catch{return reply(503,{error:'FAMILY_PILOT_UNAVAILABLE'});}
 };
}
