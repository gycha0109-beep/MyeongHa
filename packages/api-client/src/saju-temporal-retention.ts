import {MyeongHaApiClientErrorV1,type MyeongHaApiClientV1} from './http.js';

export type TemporalReadingRetentionV1=Readonly<{
 readingId:string;component:'year'|'month';issuedAt:string;expiresAt:string|null;periodReference:string;
 state:'legacy'|'active'|'expired';evidenceDeleted:boolean;reportDeleted:boolean;notices:readonly number[];
}>;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][0-9a-f]{3}-[a-f0-9]{12}$/iu;
function invalid():never{throw new MyeongHaApiClientErrorV1('malformed_response','TEMPORAL_RETENTION_INVALID','Invalid temporal archive metadata.')}
const path=(route:'retention'|'pdf',id:string)=>{if(!uuid.test(id))return invalid();return '/api/approved-saju/temporal/'+route+'?'+new URLSearchParams({readingId:id}).toString()};
export function parseTemporalReadingRetentionV1(value:unknown,readingId:string):TemporalReadingRetentionV1{
 if(!value||typeof value!=='object'||Array.isArray(value))return invalid();
 const r=value as Record<string,unknown>;
 if(r.readingId!==readingId||!uuid.test(readingId)||(r.component!=='year'&&r.component!=='month')||typeof r.issuedAt!=='string'||!Number.isFinite(Date.parse(r.issuedAt))||typeof r.periodReference!=='string'||!Number.isFinite(Date.parse(r.periodReference))||typeof r.evidenceDeleted!=='boolean'||typeof r.reportDeleted!=='boolean'||(r.state!=='legacy'&&r.state!=='active'&&r.state!=='expired'))return invalid();
 if(r.state==='legacy'?(r.expiresAt!==null||r.evidenceDeleted||r.reportDeleted):(typeof r.expiresAt!=='string'||!Number.isFinite(Date.parse(r.expiresAt))||Date.parse(r.expiresAt)<=Date.parse(r.issuedAt)||r.state==='active'&&r.reportDeleted))return invalid();
 const notices=r.notices??[];
 if(!Array.isArray(notices)||notices.some(n=>n!==30&&n!==7&&n!==1)||new Set(notices).size!==notices.length)return invalid();
 return Object.freeze({readingId,notices:Object.freeze([...notices]),component:r.component,issuedAt:r.issuedAt,expiresAt:r.expiresAt as string|null,periodReference:r.periodReference,state:r.state,evidenceDeleted:r.evidenceDeleted,reportDeleted:r.reportDeleted});
}
export async function readTemporalReadingRetentionV1(client:MyeongHaApiClientV1,bearer:string,readingId:string){
 return parseTemporalReadingRetentionV1(await client.requestData({method:'GET',path:path('retention',readingId),bearer,credentials:'omit'}),readingId);
}
export async function downloadTemporalReadingPdfV1(client:MyeongHaApiClientV1,bearer:string,retention:TemporalReadingRetentionV1){
 if(retention.state==='expired'||retention.reportDeleted||(retention.expiresAt!==null&&Date.parse(retention.expiresAt)<=Date.now()))return invalid();
 return client.requestReadingPdf(path('pdf',retention.readingId),bearer);
}
