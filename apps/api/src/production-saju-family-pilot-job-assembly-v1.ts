import {renderPersonalReadingPdf} from './saju-personal-reading-pdf.js';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import type {PostgresTransactionQueryV1} from './postgres-subject-execution.js';
import type {SajuNarrativeArtifactKeyProviderV1} from './saju-narrative-artifact-crypto-v1.js';
import {createProductionFamilyPilotEditorialProviderV1} from './saju-customer-editorial-openrouter-v1.js';
import {createProductionFamilyPilotIssuerJobV1} from './production-saju-family-pilot-issuer-job-v1.js';
import {FAMILY_PILOT_PREPARED_SOURCE_MAX_BYTES_V1,type FamilyPilotSourceTrustV1} from './saju-family-pilot-prepared-proof-v1.js';
const MAX_ENVELOPE_BYTES=3_000_000;
const sourcePath='/internal/family-pilot/source/v1';
const base64=/^[A-Za-z0-9+/]+={0,2}$/u;
function need(v:unknown):asserts v{if(!v)throw Error('FAMILY_PILOT_HOST_NOT_READY');}

/** Private production job assembly. Platform config supplies the pinned producer,
 * workload identity scoped to its audience, and separate job DB/provider secrets
 * via the secret manager. The web API cannot construct this private job. */
export function assembleProductionFamilyPilotJobV1(input:{
 sourceUrl:string;trust:FamilyPilotSourceTrustV1;
 identityTokenForSource:(audience:string)=>Promise<string>;
 executeIssuer:<T>(f:(client:PostgresTransactionQueryV1)=>Promise<T>)=>Promise<T>;
 artifactKeys:SajuNarrativeArtifactKeyProviderV1;
 /** Private job font packaged with the workload, not loaded by the web Worker. */
 pdfFont:Buffer;
 dedicatedEditorialApiKey:string;
 providerBudgetMicroUsd:number;
 observeCost:(costMicroUsd:number)=>void;
 sourceTransport?:typeof fetch;
 providerTransport?:typeof fetch;
}){
 need(process.env.NODE_ENV==='production'&&process.env.MYEONGHA_FAMILY_PILOT_ISSUER_MODE==='private-single-claim-v1');
 const source=new URL(input.sourceUrl);
 need(source.protocol==='https:'&&source.hostname.endsWith('.run.app')&&
  source.pathname===sourcePath&&!source.username&&!source.password&&!source.port&&!source.hash&&!source.search);
 need(input.dedicatedEditorialApiKey.trim().length>0&&Number.isSafeInteger(input.providerBudgetMicroUsd)&&input.providerBudgetMicroUsd>0&&input.providerBudgetMicroUsd<=250000);
 need(Buffer.isBuffer(input.pdfFont)&&input.pdfFont.length>0&&input.pdfFont.length<=64*1024*1024);
 const font=Buffer.from(input.pdfFont);
 const transport=input.sourceTransport??fetch;
 return createProductionFamilyPilotIssuerJobV1({executeIssuer:input.executeIssuer,trust:input.trust,keyProvider:input.artifactKeys,now:Date.now,
  async fetchApprovedSource(_request,serialized){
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
  async renderPdf(report,{issuedAt,referenceAt,period}){
   const {year,month}=period.startMonth,end=new Date(Date.UTC(year,month+10,1));
   const character={'baekheon':'백헌','taegyeom':'태겸','seyeon':'세연'}[report.character as 'baekheon'|'taegyeom'|'seyeon'];need(character);
   return renderPersonalReadingPdf({title:getEditorialProductV2(report.productId).title,character,issuedAt,referenceAt,
    periodLabel:year+'년 '+month+'월 ~ '+end.getUTCFullYear()+'년 '+(end.getUTCMonth()+1)+'월',preview:false,sections:report.sections},font);
  },
  providerForAttempt:()=>createProductionFamilyPilotEditorialProviderV1({purpose:'family-pilot-live-v1',apiKey:input.dedicatedEditorialApiKey,
   budgetMicroUsd:input.providerBudgetMicroUsd,...(input.providerTransport?{transport:input.providerTransport}:{}),observe:({costMicroUsd})=>input.observeCost(costMicroUsd)}),
 });
}
