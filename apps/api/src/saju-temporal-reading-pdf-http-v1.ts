import type { PostgresSubjectPoolV1 } from './postgres-subject-execution.js';
import { executePostgresApprovedSajuPairReaderTransactionV1 } from './postgres-subject-execution.js';
import { createPostgresApprovedSajuReadingAccessV1 } from './postgres-approved-saju-reading-access-v1.js';
import type { VerifiedSubjectIdentityEvidenceV1 } from './subject-identity-resolver.js';
import type { SajuProductionIssueProofTrustV1 } from './saju-production-reading-issue-source-v1.js';
import { prepareTemporalReadingPdfV1 } from './saju-temporal-reading-pdf-v1.js';
import { renderPersonalReadingPdf } from './saju-personal-reading-pdf.js';
import { ApiCommandError } from './api-error.js';

export const TEMPORAL_READING_PDF_PATH_V1='/api/approved-saju/temporal/pdf';
export const TEMPORAL_RETENTION_PATH_V1='/api/approved-saju/temporal/retention';
type Retention={readingId:string;component:'year'|'month';issuedAt:string;expiresAt:string|null;periodReference:string;state:'legacy'|'active'|'expired'|'unknown';evidenceDeleted:boolean;reportDeleted:boolean;notices?:readonly number[]};
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu;
const HEADERS={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive',Vary:'Cookie, Authorization'};
const fail=(status:number,code:string)=>Response.json({ok:false,error:{code}},{status,headers:HEADERS});

/** Existing read-only role, exact current paid Grant, no legacy fallback, no provider call.
 * New-retention policy is intentionally NOT inferred from legacy timestamps. */
export function createIsolatedTemporalReadingPdfHttpV1(input:Readonly<{
 origin:string; pool:PostgresSubjectPoolV1; trusts:readonly SajuProductionIssueProofTrustV1[];
 verifyRequestIdentity:(request:Request)=>Promise<VerifiedSubjectIdentityEvidenceV1|null>;
 readFont:()=>Promise<Buffer>;

}>){
 if(process.env.NODE_ENV==='production'||input.trusts.length===0||new URL(input.origin).origin!==input.origin)throw Error('TEMPORAL_PDF_ISOLATED_ONLY');
 return {async handleRequest(request:Request):Promise<Response|null>{
  const url=new URL(request.url);
  if(url.pathname!==TEMPORAL_READING_PDF_PATH_V1&&url.pathname!==TEMPORAL_RETENTION_PATH_V1)return null;
  const id=url.searchParams.get('readingId');
  if(url.origin!==input.origin||url.hash||[...url.searchParams].length!==1||!id||!UUID.test(id))return fail(404,'NOT_FOUND');
  if(request.method!=='GET')return new Response(null,{status:405,headers:{...HEADERS,Allow:'GET'}});
  try{
   const evidence=await input.verifyRequestIdentity(request);
   if(evidence?.kind!=='member')return fail(401,'AUTH_REQUIRED');
   const read=()=>executePostgresApprovedSajuPairReaderTransactionV1({pool:input.pool,verifiedEvidence:evidence,execute:async({client,resolvedSubject})=>{
    const subjectId=resolvedSubject.subjectId;
    const {rows:metadata}=await client.query<{retention:Retention|null}>('select public.qry_temporal_retention_v1($1::uuid,$2::uuid) as retention',[subjectId,id]);
    const retention=metadata.length===1?metadata[0]?.retention:null;
    if(!retention||retention.readingId!==id||!['year','month'].includes(retention.component)||!['legacy','active','expired'].includes(retention.state)||typeof retention.evidenceDeleted!=='boolean'||typeof retention.reportDeleted!=='boolean'||!Number.isFinite(Date.parse(retention.issuedAt))||!Number.isFinite(Date.parse(retention.periodReference))||(retention.state==='legacy'?retention.expiresAt!==null||retention.evidenceDeleted||retention.reportDeleted:typeof retention.expiresAt!=='string'||!Number.isFinite(Date.parse(retention.expiresAt))))throw new ApiCommandError('NOT_FOUND','Temporal retention unavailable.');
    if(url.pathname===TEMPORAL_RETENTION_PATH_V1)return {kind:'metadata' as const,retention};
    if(retention.state==='expired'||retention.reportDeleted)return {kind:'expired' as const};
    const row=await createPostgresApprovedSajuReadingAccessV1(client,id).recordPort.readRecord({subjectId,readingId:id});
    if(!row||!['year','month'].includes(row.approvedComponent??''))throw new ApiCommandError('NOT_FOUND','Temporal Reading unavailable.');
    const scope={subjectId,readingId:id,issuedAt:new Date(row.completedAt).toISOString()};
    if(scope.issuedAt!==new Date(retention.issuedAt).toISOString()||row.approvedComponent!==retention.component)throw new ApiCommandError('NOT_FOUND','Temporal retention scope mismatch.');
    const policy=retention.state;
    const {rows}=await client.query<{receipt:unknown}>('select public.qry_approved_saju_source_issue_proof_v1($1::uuid,$2::uuid) as receipt',[subjectId,id]);
    if(rows.length!==1||!rows[0]?.receipt)throw new ApiCommandError('NOT_FOUND','Temporal proof unavailable.');
    return {kind:'ready' as const,scope,policy,hash:row.responseHash,document:await prepareTemporalReadingPdfV1({subjectId,row,receipt:rows[0].receipt,trusts:input.trusts,...(retention.evidenceDeleted?{deletedEvidence:{component:retention.component,periodReference:retention.periodReference}}:{})})};
   }});
   const result=await read();if(result.kind==='expired')return fail(410,'READING_EXPIRED');
   if(result.kind==='metadata')return Response.json({ok:true,data:result.retention},{headers:HEADERS});
   const bytes=await renderPersonalReadingPdf(result.document,await input.readFont());
   // Re-read current Grant, signed source and retention after rendering, before returning bytes.
   const current=await read();if(current.kind==='expired')return fail(410,'READING_EXPIRED');
   if(current.kind!=='ready'||current.hash!==result.hash||current.scope.subjectId!==result.scope.subjectId||current.scope.issuedAt!==result.scope.issuedAt||current.policy!==result.policy||JSON.stringify(current.document)!==JSON.stringify(result.document))return fail(404,'NOT_FOUND');
   return new Response(new Uint8Array(bytes),{headers:{...HEADERS,'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="myeongha-temporal-reading.pdf"'}});
  }catch(error){return error instanceof ApiCommandError&&error.code==='NOT_FOUND'?fail(404,'NOT_FOUND'):fail(503,'TEMPORAL_PDF_UNAVAILABLE')}
 }};
}
