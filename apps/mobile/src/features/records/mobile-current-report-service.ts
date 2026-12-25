import {MyeongHaApiClientErrorV1} from '@myeongha/api-client';
import {SAJU_EDITORIAL_PRODUCTS_V2} from '../../../../../packages/domain/src/saju-editorial-products-v2';
import {reportLocaleOrKorean,type SajuReportLocale} from '../../../../../packages/domain/src/saju-report-locale';
const ids=new Set(SAJU_EDITORIAL_PRODUCTS_V2.map(p=>p.id));
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const phases=['queued','generating','held','ready'] as const;
export type MobileReportPhase=typeof phases[number];
export type MobileReportOrder={readingId:string;productId:string;phase:MobileReportPhase;orderedAt:string};
export type MobileReportSection={id:string;title:string;summary?:string;keyPoint?:string;paragraphs:string[];reflectionQuestion?:string;basis?:string};
export type MobileReport={readingId:string;productId:string;phase:MobileReportPhase;reportLocale:SajuReportLocale;sections?:MobileReportSection[];pdfAvailable:boolean};
function object(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v)}
function valid(v:unknown):v is Record<string,unknown>&Pick<MobileReport,'readingId'|'productId'|'phase'>{return object(v)&&typeof v.readingId==='string'&&uuid.test(v.readingId)&&typeof v.productId==='string'&&ids.has(v.productId)&&phases.some(p=>p===v.phase)}
export function parseMobileReportOrders(v:unknown):MobileReportOrder[]{
 if(!object(v)||!Array.isArray(v.items))throw Error('INVALID_REPORT_ORDERS');
 const list=v.items.map(x=>{if(!valid(x)||typeof x.orderedAt!=='string'||!Number.isFinite(Date.parse(x.orderedAt)))throw Error('INVALID_REPORT_ORDER');return {readingId:x.readingId,productId:x.productId,phase:x.phase,orderedAt:x.orderedAt}});
 return [...new Map(list.map(x=>[x.readingId,x])).values()].sort((a,b)=>Date.parse(b.orderedAt)-Date.parse(a.orderedAt));
}
export function parseMobileReport(v:unknown,id:string):MobileReport{
 if(!valid(v)||v.readingId!==id)throw Error('INVALID_REPORT');
 const p=SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===v.productId)!;
 if(v.phase!=='ready')return {readingId:v.readingId,productId:v.productId,phase:v.phase,reportLocale:'ko-KR',pdfAvailable:false};
 if(!Array.isArray(v.sections)||v.sections.length!==p.sections.length)throw Error('INVALID_REPORT_SECTIONS');
 const sections=v.sections.map((s,i)=>{
  const expected=p.sections[i]!;
  if(!object(s)||s.id!==expected.id||!Array.isArray(s.paragraphs)||!s.paragraphs.every(x=>typeof x==='string'))throw Error('INVALID_REPORT_SECTION');
  return {id:expected.id,title:expected.title,paragraphs:s.paragraphs as string[],...Object.fromEntries(['summary','keyPoint','reflectionQuestion','basis'].flatMap(k=>typeof s[k]==='string'?[[k,s[k]]]:[]))};
 });
 return {readingId:v.readingId,productId:v.productId,phase:v.phase,reportLocale:reportLocaleOrKorean(v.reportLocale),sections,pdfAvailable:v.pdfAvailable===true};
}
const path='/api/saju/narrative/member-order/';
export function mobileReportPath(id:string,pdf=false){if(!uuid.test(id))throw Error('INVALID_REPORT_ID');return path+encodeURIComponent(id)+(pdf?'/pdf':'')}
async function request(origin:string,bearer:string,path:string,fetcher:typeof fetch=fetch){
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);
 let r:Response;try{r=await fetcher(origin+path,{headers:{Authorization:'Bearer '+bearer},cache:'no-store',signal:controller.signal});}finally{clearTimeout(timer)}
 if(!r.ok)throw new MyeongHaApiClientErrorV1('http','MOBILE_REPORT_UNAVAILABLE','Report unavailable',r.status);
 return r;
}
export async function readMobileReportOrders(origin:string,bearer:string,fetcher:typeof fetch=fetch){return parseMobileReportOrders(await (await request(origin,bearer,'/api/saju/narrative/member-orders',fetcher)).json())}
export async function readMobileReport(origin:string,bearer:string,id:string,fetcher:typeof fetch=fetch){return parseMobileReport(await (await request(origin,bearer,mobileReportPath(id),fetcher)).json(),id)}
export async function readMobileReportPdf(origin:string,bearer:string,id:string,fetcher:typeof fetch=fetch){
 const r=await request(origin,bearer,mobileReportPath(id,true),fetcher);
 if(!r.headers.get('content-type')?.startsWith('application/pdf'))throw Error('INVALID_PDF');
 const bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length<8||String.fromCharCode(...bytes.subarray(0,5))!=='%PDF-')throw Error('INVALID_PDF');
 return bytes;
}
