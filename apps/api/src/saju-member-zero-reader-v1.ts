import {DIRECT_TRIAL_PRODUCT_IDS} from '../../../packages/domain/src/saju-direct-trial-products.js';
import {executePostgresSubjectTransactionV1,type PostgresSubjectPoolV1} from './postgres-subject-execution.js';
import {decryptSajuNarrativeArtifactBodyV1,type SajuNarrativeArtifactKeyProviderV1} from './saju-narrative-artifact-crypto-v1.js';
import type {SajuNarrativeServiceIdentityVerifierV1} from './saju-narrative-service-http-v1.js';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {isSajuReportLocale,reportLocaleOrKorean} from '../../../packages/domain/src/saju-report-locale.js';

const id=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const products=DIRECT_TRIAL_PRODUCT_IDS;
const pending=new Set(['queued','generating','held']);
const headers={'Cache-Control':'private, no-store, max-age=0','Vary':'Authorization','X-Content-Type-Options':'nosniff'};
const reply=(status:number,data:object)=>Response.json(data,{status,headers});
export function createSajuMemberZeroReaderV1(ctx:{
 pool:PostgresSubjectPoolV1;
 identityVerifier:SajuNarrativeServiceIdentityVerifierV1;
 keyProvider:SajuNarrativeArtifactKeyProviderV1;
}){
 return async function read(request:Request,readingId:string|null,pdfOnly:boolean){
  if(request.method!=='GET')return reply(405,{error:'METHOD_NOT_ALLOWED'});
  if(readingId!==null&&!id.test(readingId))return reply(404,{error:'READING_NOT_FOUND'});
  try{
   const evidence=await ctx.identityVerifier.verifyRequestIdentity(request);
   if(!evidence||typeof evidence!=='object'||!('kind' in evidence)||evidence.kind!=='member'||
    !('verifiedAuthUserId' in evidence)||typeof evidence.verifiedAuthUserId!=='string'||!id.test(evidence.verifiedAuthUserId))
    return reply(401,{error:'AUTHENTICATION_REQUIRED'});
   if(readingId===null){
    const items=await executePostgresSubjectTransactionV1({pool:ctx.pool,
     verifiedEvidence:{kind:'member',verifiedAuthUserId:evidence.verifiedAuthUserId},execute:async({client,resolvedSubject})=>{
      if(resolvedSubject.subjectKind!=='member')return [];
      const {rows}=await client.query<{reading_id:string;product_id:string;phase:string;ordered_at:Date|string}>(
       'select * from public.qry_saju_member_zero_library_v1($1::uuid)',[resolvedSubject.subjectId]);
      return rows.map(row=>{
       if(!id.test(row.reading_id)||!products.has(row.product_id)||!(row.phase==='ready'||pending.has(row.phase)))
        throw Error('SAJU_MEMBER_ZERO_LIBRARY_INTEGRITY');
       return {readingId:row.reading_id,productId:row.product_id,phase:row.phase,orderedAt:new Date(row.ordered_at).toISOString()};
      });
     }});
    return reply(200,{items});
   }
   const result=await executePostgresSubjectTransactionV1({pool:ctx.pool,
    verifiedEvidence:{kind:'member',verifiedAuthUserId:evidence.verifiedAuthUserId},execute:async({client,resolvedSubject})=>{
     if(resolvedSubject.subjectKind!=='member')return null;
     const {rows}=await client.query<{product_id:string;phase:string;source_hash:string|null;ciphertext:Uint8Array|null}>(
      'select * from public.qry_saju_member_zero_reading_v1($1::uuid,$2::uuid)',[resolvedSubject.subjectId,readingId]);
     if(rows.length>1)throw Error('SAJU_MEMBER_ZERO_READER_INTEGRITY');
     const row=rows[0];return row&&{row,subjectId:resolvedSubject.subjectId};
   }});
   if(!result)return reply(404,{error:'READING_NOT_FOUND'});
   const {row,subjectId}=result;
   if(!products.has(row.product_id))throw Error('SAJU_MEMBER_ZERO_READER_PRODUCT');
   if(pending.has(row.phase))return pdfOnly?reply(404,{error:'READING_NOT_FOUND'}):
    reply(200,{productId:row.product_id,readingId,phase:row.phase});
   const bytes=row.ciphertext;
   if(row.phase!=='ready'||!row.source_hash||!/^[a-f0-9]{64}$/u.test(row.source_hash)||
    !(bytes instanceof Uint8Array)||bytes.length>1400000)throw Error('SAJU_MEMBER_ZERO_READER_ARTIFACT');
   const key=inputKey(row.product_id,subjectId,readingId,row.source_hash);
   const sealed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
   const body=JSON.parse(await decryptSajuNarrativeArtifactBodyV1({identity:key,encrypted:sealed,keyProvider:ctx.keyProvider}));
   const expected=getEditorialProductV2(row.product_id).sections;
   if(body.version!=='member-zero-report-pdf-v1'||!Array.isArray(body.sections)||body.sections.length!==expected.length||
    typeof body.pdfBase64!=='string'||(body.reportLocale!==undefined&&!isSajuReportLocale(body.reportLocale)))throw Error('SAJU_MEMBER_ZERO_READER_PAYLOAD');
   const pdf=Buffer.from(body.pdfBase64,'base64');
   if(pdf.length<12||pdf.length>1_000_000||pdf.subarray(0,5).toString()!=='%PDF-'||
    !pdf.subarray(-128).includes(Buffer.from('%%EOF')))throw Error('SAJU_MEMBER_ZERO_READER_PDF');
   if(pdfOnly)return new Response(Uint8Array.from(pdf),{headers:{...headers,'Content-Type':'application/pdf',
    'Content-Disposition':'attachment; filename="myeongha-reading.pdf"'}});
   const sections=expected.map((section,i)=>{
    const x=body.sections[i];
    if(x?.id!==section.id||x?.title!==section.title||!Array.isArray(x.paragraphs)||!x.paragraphs.length||
     !x.paragraphs.every((p:unknown)=>typeof p==='string'&&p.trim().length))throw Error('SAJU_MEMBER_ZERO_READER_SECTION');
    return {id:x.id,title:x.title,paragraphs:x.paragraphs,...Object.fromEntries(
     ['summary','keyPoint','reflectionQuestion','basis'].filter(k=>typeof x[k]==='string'&&x[k].trim()).map(k=>[k,x[k]]))};
   });
   return reply(200,{productId:row.product_id,readingId,phase:'ready',reportLocale:reportLocaleOrKorean(body.reportLocale),sections,pdfAvailable:true});
  }catch{return reply(503,{error:'READING_UNAVAILABLE'});}
 };
}
function inputKey(productId:string,subjectId:string,readingId:string,sourcePayloadHash:string){
 return {subjectId,readingId,artifactId:readingId,originatingGrantId:readingId,
  target:{kind:'base' as const},sourcePayloadHash,editionRef:'member-zero-v1:'+productId};
}
