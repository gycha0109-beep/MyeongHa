import {getEditorialProductV2,SAJU_EDITORIAL_PRODUCTS_V2} from '../../domain/src/saju-editorial-products-v2.js';
import {NARRATIVE_JOB_STATES,type NarrativeRetention,type NarrativeReaderSection} from './saju-narrative-surface.js';
import type {MyeongHaApiClientV1} from './http.js';

export type IndependentProductId='relationship'|'compatibility'|'year'|'month';
export function independentProductId(v:unknown):IndependentProductId|null{
 return typeof v==='string'&&SAJU_EDITORIAL_PRODUCTS_V2.some(p=>p.id===v&&p.kind==='separate')?v as IndependentProductId:null;
}
export type IndependentOwnedItem={productId:IndependentProductId;readingId:string;jobId:string|null;status:typeof NARRATIVE_JOB_STATES[number]|'purchased';purchasedAt:string;retention?:NarrativeRetention};
export type IndependentOptions={canConsent:boolean;canRevoke:boolean;consentId:string|null;relationshipContext:'colleague'|'romantic_partner'};
export interface IndependentNarrativePort {
 library(client:MyeongHaApiClientV1,bearer:string):Promise<IndependentOwnedItem[]>;
 options(client:MyeongHaApiClientV1,bearer:string,id:IndependentProductId):Promise<IndependentOptions|null>;
 consent(client:MyeongHaApiClientV1,bearer:string,id:IndependentProductId,accept:boolean):Promise<void>;
 purchase(client:MyeongHaApiClientV1,bearer:string,id:IndependentProductId,consentId?:string):Promise<void>;
 generate(client:MyeongHaApiClientV1,bearer:string,item:IndependentOwnedItem):Promise<void>;
 read(client:MyeongHaApiClientV1,bearer:string,item:IndependentOwnedItem):Promise<NarrativeReaderSection[]>;
 pdf(client:MyeongHaApiClientV1,bearer:string,item:IndependentOwnedItem):Promise<Uint8Array>;
}
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const hash=/^[a-f0-9]{64}$/u;
function need(v:unknown):asserts v{if(!v)throw Error('INDEPENDENT_EDITORIAL_RESPONSE_INVALID')}
const nonempty=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
function record(v:unknown):Record<string,unknown>{need(v&&typeof v==='object'&&!Array.isArray(v));return v as Record<string,unknown>}
export function projectIndependentLibrary(value:unknown):IndependentOwnedItem[]{
 need(Array.isArray(value));
 const items=value.map(row=>{
  const r=record(row),id=independentProductId(r.productId);
  need(id&&typeof r.readingId==='string'&&uuid.test(r.readingId)&&(r.jobId===null||typeof r.jobId==='string'&&uuid.test(r.jobId))&&typeof r.purchasedAt==='string'&&Number.isFinite(Date.parse(r.purchasedAt))&&(r.status==='purchased'||NARRATIVE_JOB_STATES.includes(r.status as typeof NARRATIVE_JOB_STATES[number])));
  let retention:NarrativeRetention|undefined;
  if(r.retention!==undefined){
   const x=record(r.retention);
   need(typeof x.issuedAt==='string'&&typeof x.expiresAt==='string'&&Number.isFinite(Date.parse(x.issuedAt))&&Number.isFinite(Date.parse(x.expiresAt))&&Date.parse(x.expiresAt)>Date.parse(x.issuedAt)&&typeof x.expired==='boolean'&&typeof x.pdfAvailable==='boolean'&&(!x.expired||!x.pdfAvailable)&&Array.isArray(x.notices)&&x.notices.every(n=>n&&[30,7,1].includes(n.daysBefore)&&typeof n.deliveredAt==='string'&&Number.isFinite(Date.parse(n.deliveredAt))));
   retention={issuedAt:x.issuedAt,expiresAt:x.expiresAt,expired:x.expired,pdfAvailable:x.pdfAvailable,notices:x.notices};
  }
  return {productId:id,readingId:r.readingId,jobId:r.jobId,status:r.status as IndependentOwnedItem['status'],purchasedAt:r.purchasedAt,...(retention?{retention}:{})};
 });
 need(new Set(items.map(i=>i.readingId)).size===items.length);return items;
}
export function projectIndependentOptions(value:unknown,productId:IndependentProductId):IndependentOptions|null{
 if(value===null)return null;
 const r=record(value);
 need((productId==='relationship'||productId==='compatibility')&&typeof r.canConsent==='boolean'&&typeof r.canRevoke==='boolean'&&(r.consentId===null||typeof r.consentId==='string'&&uuid.test(r.consentId))&&r.relationshipContext===(productId==='relationship'?'colleague':'romantic_partner'));
 return r as IndependentOptions;
}
export function projectIndependentReader(value:unknown,item:IndependentOwnedItem):NarrativeReaderSection[]{
 const r=record(value),body=record(r.artifact),e=record(body.editorial),period=record(body.period),start=record(period.startMonth);
 const p=getEditorialProductV2(item.productId);
 need(item.status==='ready'&&item.jobId&&r.readingId===item.readingId&&r.jobId===item.jobId&&body.version==='myeongha-independent-editorial-v1'&&body.authority==='preview_only'&&body.productId===p.id&&body.scope===(p.route==='pair'?'pair':'single')&&Array.isArray(body.sections)&&body.sections.length===0&&Number.isInteger(start.year)&&Number(start.year)>=1801&&Number(start.year)<=2299&&Number.isInteger(start.month)&&Number(start.month)>=1&&Number(start.month)<=12&&period.monthCount===(p.id==='month'?1:12)&&(p.id!=='year'||start.month===1)&&e.version==='customer-editorial-writer-v1'&&e.productId===p.id&&e.character===p.character&&e.previewOnly===true&&e.maySell===false&&typeof e.sourceHash==='string'&&hash.test(e.sourceHash)&&typeof e.promptHash==='string'&&hash.test(e.promptHash)&&Array.isArray(e.sections)&&e.sections.length===p.sections.length);
 const rows=e.sections as unknown[];
 return p.sections.map((s,i)=>{
  const x=record(rows[i]);need(x.id===s.id&&x.title===s.title&&nonempty(x.summary)&&nonempty(x.keyPoint)&&nonempty(x.reflectionQuestion)&&Array.isArray(x.paragraphs)&&x.paragraphs.length>0&&x.paragraphs.every(nonempty)&&Array.isArray(x.evidenceIds)&&x.evidenceIds.every(nonempty));
  return {id:s.id,title:s.title,summary:x.summary,keyPoint:x.keyPoint,reflectionQuestion:x.reflectionQuestion,paragraphs:x.paragraphs as string[],...(nonempty(x.basis)&&x.evidenceIds.length>0?{basis:x.basis}:{} )};
 });
}
