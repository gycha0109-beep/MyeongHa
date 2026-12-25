import {DIRECT_TRIAL_PRODUCT_IDS} from '../../../packages/domain/src/saju-direct-trial-products.js';
import {renderPersonalReadingPdf} from './saju-personal-reading-pdf.js';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {isSajuReportLocale,type SajuReportLocale} from '../../../packages/domain/src/saju-report-locale.js';
import {reportText,reportPeriod} from './saju-report-localization.js';
import type {PostgresTransactionQueryV1} from './postgres-subject-execution.js';
import type {SajuNarrativeArtifactKeyProviderV1} from './saju-narrative-artifact-crypto-v1.js';
import {createProductionMemberZeroEditorialProviderV1} from './saju-customer-editorial-openrouter-v1.js';
import {createSajuMemberZeroIssuerJobV1,type Birth,type JobLease} from './saju-member-zero-issuer-job-v1.js';
import {FAMILY_PILOT_PREPARED_SOURCE_MAX_BYTES_V1,type FamilyPilotSourceTrustV1} from './saju-family-pilot-prepared-proof-v1.js';
const MAX_ENVELOPE_BYTES=3_000_000;
const sourcePath='/internal/family-pilot/source/v1';
const base64=/^[A-Za-z0-9+/]+={0,2}$/u;
function need(v:unknown):asserts v{if(!v)throw Error('FAMILY_PILOT_HOST_NOT_READY');}

/** Private production job assembly. Platform config supplies the pinned producer,
 * workload identity scoped to its audience, and separate job DB/provider secrets
 * via the secret manager. The web API cannot construct this private job. */
export function assembleProductionMemberZeroJobV1(input:{
 sourceUrl:string;trust:Omit<FamilyPilotSourceTrustV1,'releaseRef'>;
 identityTokenForSource:(audience:string)=>Promise<string>;
 executeIssuer:<T>(f:(client:PostgresTransactionQueryV1)=>Promise<T>)=>Promise<T>;
 artifactKeys:SajuNarrativeArtifactKeyProviderV1;
 /** Private job font packaged with the workload, not loaded by the web Worker. */
 pdfFont:Buffer;
 dedicatedEditorialApiKey:string;
 observeCost:(costMicroUsd:number)=>void;
 sourceTransport?:typeof fetch;
 providerTransport?:typeof fetch;
}){
 need(process.env.NODE_ENV==='production'&&process.env.MYEONGHA_MEMBER_ZERO_ISSUER_MODE==='private-ordinary-checkout-v1');
 const source=new URL(input.sourceUrl);
 need(source.protocol==='https:'&&source.hostname.endsWith('.run.app')&&
  source.pathname===sourcePath&&!source.username&&!source.password&&!source.port&&!source.hash&&!source.search);
 need(input.dedicatedEditorialApiKey.trim().length>0);
 need(Buffer.isBuffer(input.pdfFont)&&input.pdfFont.length>0&&input.pdfFont.length<=64*1024*1024);
 const font=Buffer.from(input.pdfFont);
 const transport=input.sourceTransport??fetch;
 const exact=(l:JobLease)=>[l.subjectId,l.readingId,l.attemptId,l.birthRevisionId,l.productId];
 const signature='$1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::text';
 return createSajuMemberZeroIssuerJobV1({trust:input.trust,keyProvider:input.artifactKeys,now:Date.now,
  claimOne:()=>input.executeIssuer(async db=>{
   const {rows}=await db.query<{subject_id:string;reading_id:string;attempt_id:string;birth_revision_id:string;product_id:string;
    release_ref:string;provider_budget_micro_usd:number;report_locale:SajuReportLocale}>('select * from public.internal_saju_member_zero_claim_v2()');
   need(rows.length<=1);
   const r=rows[0];if(!r)return null;
   const productId=r.product_id;need(DIRECT_TRIAL_PRODUCT_IDS.has(productId)&&isSajuReportLocale(r.report_locale));
   return {subjectId:r.subject_id,readingId:r.reading_id,attemptId:r.attempt_id,birthRevisionId:r.birth_revision_id,
    productId,releaseRef:r.release_ref,providerBudgetMicroUsd:r.provider_budget_micro_usd,reportLocale:r.report_locale};
  }),
  readExactLeasedBirth:l=>input.executeIssuer(async db=>{
   const {rows}=await db.query<{calendar_type:Birth['calendarType'];birth_date:string;birth_time:string|null;time_known:boolean;
    is_leap_month:boolean|null;sex:Birth['sex']}>('select * from public.internal_saju_member_zero_birth_v1('+signature+')',exact(l));
   need(rows.length<=1);
   const r=rows[0];
   return r?{calendarType:r.calendar_type,birthDate:r.birth_date,birthTime:r.birth_time,timeKnown:r.time_known,
    isLeapMonth:r.is_leap_month,sex:r.sex}:null;
  }),
  persist:(l,result)=>input.executeIssuer(async db=>{
   const r=await db.query<{ok:boolean}>('select public.internal_saju_member_zero_finish_v1('+signature+',$6::text,$7::bytea) as ok',
    [...exact(l),result.sourceHash,Buffer.from(JSON.stringify(result.encrypted),'utf8')]);
   return r.rows.length===1&&r.rows[0]?.ok===true;
  }),
  hold:l=>input.executeIssuer(async db=>{await db.query('select public.internal_saju_member_zero_hold_v1('+signature+')',exact(l));}),
  async fetchSignedSource(_request,serialized){
   const token=await input.identityTokenForSource(source.origin);
   need(typeof token==='string'&&token.length>64&&token.length<8192&&/^[A-Za-z0-9_.-]+$/u.test(token));
   const res=await transport(source,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:Buffer.from(serialized),redirect:'error',signal:AbortSignal.timeout(360000)});
   need(res.ok&&res.body&&res.headers.get('content-type')?.toLowerCase().startsWith('application/json'));
   const reader=res.body.getReader(), chunks:Uint8Array[]=[];let length=0;
   try{for(;;){
    const next=await reader.read();if(next.done)break;length+=next.value.length;
    if(length>MAX_ENVELOPE_BYTES){await reader.cancel();throw Error('FAMILY_PILOT_SOURCE_LIMIT');}chunks.push(next.value);
   }}finally{reader.releaseLock();}
   const envelope=JSON.parse(Buffer.concat(chunks,length).toString('utf8'));
   need(envelope&&typeof envelope.preparedSourceBase64==='string'&&base64.test(envelope.preparedSourceBase64));
   const preparedSourceBytes=Buffer.from(envelope.preparedSourceBase64,'base64');
   need(preparedSourceBytes.length<=FAMILY_PILOT_PREPARED_SOURCE_MAX_BYTES_V1&&preparedSourceBytes.toString('base64')===envelope.preparedSourceBase64);
   return {preparedSourceBytes,engineProof:envelope.engineProof,releaseProof:envelope.releaseProof};
  },
  async renderPdf(report,{issuedAt,referenceAt,period,reportLocale}){
   const {year,month}=period.startMonth,end=new Date(Date.UTC(year,month+10,1));
   const character: string|undefined=({baekheon:'백헌',taegyeom:'태겸',yeoul:'여울',mira:'미라',seyeon:'세연',rahyeon:'라현',doyun:'도윤',seorin:'서린',yunho:'윤호'} as Record<string,string>)[report.character];need(character);
   return renderPersonalReadingPdf({title:reportText(getEditorialProductV2(report.productId).title,reportLocale),character,issuedAt,referenceAt,reportLocale,
    periodLabel:reportPeriod(year,month,end.getUTCFullYear(),end.getUTCMonth()+1,reportLocale),preview:false,sections:report.sections.map(s=>({...s,title:reportText(s.title,reportLocale)}))},font);
  },
  observeFailure:(stage,code)=>console.warn(JSON.stringify({event:'member-zero-issue-failure',stage,code})),
  providerForBudget:(budgetMicroUsd,timeoutMs,captureRaw)=>createProductionMemberZeroEditorialProviderV1({apiKey:input.dedicatedEditorialApiKey,timeoutMs,
   budgetMicroUsd,captureRaw,...(input.providerTransport?{transport:input.providerTransport}:{}),observe:({costMicroUsd})=>input.observeCost(costMicroUsd)}),
 });
}
