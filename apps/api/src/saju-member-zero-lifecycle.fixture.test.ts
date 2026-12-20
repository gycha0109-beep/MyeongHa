import PDFDocument from 'pdfkit';
import {readFileSync} from 'node:fs';
import {createSajuMemberZeroCheckoutV1} from './saju-member-zero-checkout-v1.js';
import {createSajuMemberZeroReaderV1} from './saju-member-zero-reader-v1.js';
import {handleSajuNarrativeServiceHttpV1} from './saju-narrative-service-http-v1.js';
import {renderPersonalReadingPdf} from './saju-personal-reading-pdf.js';
import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import {expect,it,vi} from 'vitest';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {createSajuMemberZeroIssuerJobV1} from './saju-member-zero-issuer-job-v1.js';
import {FAMILY_PILOT_ENGINE_SIGNING_DOMAIN_V1,FAMILY_PILOT_RELEASE_SIGNING_DOMAIN_V1,familyPilotProofDigestV1} from './saju-family-pilot-prepared-proof-v1.js';
const engine=generateKeyPairSync('ed25519'),release=generateKeyPairSync('ed25519');
const now=Date.UTC(2026,11,18,14);
const subjectId='33333333-2222-4222-8222-333333333333',readingId='44444444-2222-4222-8222-444444444444',attemptId='55555555-2222-4222-8222-555555555555',birthRevisionId='66666666-2222-4222-8222-666666666666',productId='wealth.base' as const;
const product=getEditorialProductV2(productId), sourceHash='a'.repeat(64), sourceRef='b'.repeat(64);
const lease={subjectId,readingId,attemptId,birthRevisionId,productId};
const trust={audience:'myeongha-member-zero-live-v1',releaseRef:'member-zero-v1:'+readingId,engineCommit:'c'.repeat(40),engineVersion:'candidate-1',engine:{issuer:'engine-live',keyId:'engine-1',verificationKey:engine.publicKey},release:{issuer:'business-release',keyId:'release-1',verificationKey:release.publicKey}};
const wire={version:'myeongha-family-pilot-approved-source-v1',productId,system:'쉬운 말로 작성하세요.',user:JSON.stringify({product:{id:productId},scope:'single',period:{monthCount:12},sections:product.sections.map(s=>({id:s.id,evidenceIds:['E1']}))}),chapters:product.sections.map(s=>({id:s.id,references:[['E1',[sourceRef]]]}))};
const sample=Buffer.from(JSON.stringify(wire));
const hash=(x:Uint8Array)=>createHash('sha256').update(x).digest('hex');
const envelope=(p:Record<string,unknown>,domain:string,key:typeof engine.privateKey)=>({payload:p,signature:sign(null,Buffer.from(domain+familyPilotProofDigestV1(p)),key).toString('base64url')});
function source(input:Uint8Array,changeAttempt=false){
 const bindingHash=familyPilotProofDigestV1({...lease,attemptId:changeAttempt?'77777777-2222-4222-8222-777777777777':attemptId,sourceRequestHash:hash(input)});
 const common={purpose:'owner-only-zero-krw-pilot',audience:trust.audience,releaseRef:trust.releaseRef,bindingHash,issuedAtMs:now,expiresAtMs:now+240000};
 const e=envelope({...common,version:'saju-family-pilot-engine-proof-v1',issuer:trust.engine.issuer,keyId:trust.engine.keyId,engineCommit:trust.engineCommit,engineVersion:trust.engineVersion,nativeSourceHash:sourceHash,preparedSourceHash:hash(sample)},FAMILY_PILOT_ENGINE_SIGNING_DOMAIN_V1,engine.privateKey);
 const r=envelope({...common,version:'saju-family-pilot-release-proof-v1',issuer:trust.release.issuer,keyId:trust.release.keyId,engineProofHash:familyPilotProofDigestV1({payloadDigest:familyPilotProofDigestV1(e.payload),signature:e.signature}),amountKrw:0,maxRecipients:1,maySell:false,mayPublish:false},FAMILY_PILOT_RELEASE_SIGNING_DOMAIN_V1,release.privateKey);
 return {preparedSourceBytes:sample,engineProof:e,releaseProof:r};
}

/** Includes real service handlers, admission, sealed persistence, and readback.
 * PostgreSQL, host auth, prepared-source production, and provider I/O are fixture ports. */
it('walks ordinary member access from a committed zero checkout to its archived web report and PDF',async()=>{
 const ownerAuth='11111111-2222-4222-8222-111111111111',otherAuth='22222222-2222-4222-8222-222222222222';
 const events:string[]=[];
 let phase:'empty'|'queued'|'generating'|'ready'|'held'='empty',committed=false;
 let archive:{sourceHash:string;ciphertext:Buffer}|undefined,issuedPdf:Buffer|undefined;
 const provider=vi.fn(async()=>({sections:product.sections.map(s=>({
  id:s.id,summary:'지금 흐름을 살펴봅니다.',keyPoint:'한 번에 한 가지를 선택하세요.',
  reflectionQuestion:'최근에 어떤 선택을 하셨나요?',paragraphs:['이번 달은 고정비부터 확인해 보세요.'],evidenceIds:['E1'],
 }))}));
 const keyProvider={getKey:vi.fn(async()=>({keyRef:'member-zero-test',keyBytes:Buffer.alloc(32,8)}))};
 const order=()=>({reading_id:readingId,product_id:productId,phase,amount_krw:0});
 const pool={connect:async()=>{
  let currentSubject:string|undefined;
  const query=async(sql:string,params:readonly unknown[]=[])=>{
   if(sql.includes('begin_member_subject_context')){
    currentSubject=params[0]===ownerAuth?subjectId:otherAuth;
    return {rows:[{subjectId:currentSubject,subjectKind:'member'}]};
   }
   if(sql.includes('qry_self_birth_profile'))return {rows:params[0]===subjectId?[{revision:birthRevisionId}]:[]};
   if(sql.includes('cmd_saju_member_zero_checkout')){
    expect(params).toEqual([subjectId,birthRevisionId,productId]);
    if(phase==='empty'){phase='queued';events.push('ordered');}
    return {rows:[order()]};
   }
   if(sql==='COMMIT'&&phase==='queued'&&!committed){committed=true;events.push('commit');}
   if(sql.includes('qry_saju_member_zero_library')){
    return {rows:params[0]===subjectId&&committed?[{...order(),ordered_at:new Date(now)}]:[]};
   }
   if(sql.includes('qry_saju_member_zero_reading')){
    return {rows:params[0]===subjectId&&params[1]===readingId&&committed?
     [{...order(),source_hash:archive?.sourceHash??null,ciphertext:archive?.ciphertext??null}]:[]};
   }
   return {rows:[]};
  };
  return {query,release(){}} as never;
 }};
 const identityVerifier={verifyRequestIdentity:async(r:Request)=>{
  const token=r.headers.get('Authorization');
  return token==='Bearer fixture-owner'?{kind:'member',verifiedAuthUserId:ownerAuth}:
   token==='Bearer fixture-other'?{kind:'member',verifiedAuthUserId:otherAuth}:null;
 }};
 const job=createSajuMemberZeroIssuerJobV1({
  claimOne:async()=>{
   if(!committed||phase!=='queued')return null;
   phase='generating';events.push('claim');
   return {...lease,releaseRef:trust.releaseRef,providerBudgetMicroUsd:70000};
  },
  trust,now:()=>now,fetchSignedSource:async(_,bytes)=>source(bytes),
  readExactLeasedBirth:async()=>({calendarType:'solar',birthDate:'1990-02-03',birthTime:null,timeKnown:false,isLeapMonth:null,sex:null}),
  providerForBudget:()=>provider,keyProvider,
  renderPdf:async(report,dates)=>{
   const font=process.env.MYEONGHA_READING_PDF_FONT;
   if(font){
    issuedPdf=await renderPersonalReadingPdf({title:product.title,character:product.character,issuedAt:dates.issuedAt,
     referenceAt:dates.referenceAt,periodLabel:'2026년 12월 ~ 2027년 11월',preview:false,sections:report.sections},readFileSync(font));
   }else{
    // Produce a valid PDF even on runners without a redistributable Korean font.
    const doc=new PDFDocument();const parts:Buffer[]=[];
    const content=new Promise<Buffer>((resolve,reject)=>{
     doc.on('data',bytes=>parts.push(Buffer.from(bytes)));
     doc.on('end',()=>resolve(Buffer.concat(parts)));doc.on('error',reject);
    });
    doc.text('Synthetic web report: '+report.sections.length+' sections');doc.end();issuedPdf=await content;
   }
   return issuedPdf;
  },
  persist:async(l,value)=>{
   expect(l).toMatchObject(lease);
   archive={sourceHash:value.sourceHash,ciphertext:Buffer.from(JSON.stringify(value.encrypted))};
   phase='ready';events.push('archived');return true;
  },
  hold:async()=>{phase='held';},
 });
 const wake=vi.fn(async()=>{expect(committed).toBe(true);events.push('wake');return true;});
 let admissionAvailable=true;
 const paid=vi.fn(),zeroCheckout=createSajuMemberZeroCheckoutV1({pool,issuerReady:async()=>admissionAvailable,wakeIssuer:wake});
 const reader=createSajuMemberZeroReaderV1({pool,identityVerifier,keyProvider});
 const origin='https://myeongha.invalid';
 const request=(path:string,actor:'owner'|'other'|null='owner',body?:object)=>new Request(origin+path,{
  method:body?'POST':'GET',headers:{...(actor?{Authorization:'Bearer fixture-'+actor}:{}),...(body?{'Content-Type':'application/json'}:{})},
  ...(body?{body:JSON.stringify(body)}:{}),
 });
 const buy=(actor:'owner'|null='owner',route='checkout',body:object={productId,chargeMode:'zero-krw'})=>handleSajuNarrativeServiceHttpV1(
  request('/api/saju/narrative/'+route,actor,body),{identityVerifier,zeroCheckout,checkout:{purchase:paid}});
 const orderPath='/api/saju/narrative/member-order/'+readingId;
 const read=(actor:'owner'|'other'|null='owner',pdf=false)=>reader(request(orderPath+(pdf?'/pdf':''),actor),readingId,pdf);
 const list=(actor:'owner'|'other')=>reader(request('/api/saju/narrative/member-orders',actor),null,false);
 expect(await job()).toBe('idle');
 expect((await buy(null)).status).toBe(401);
 const accepted=await buy();expect(accepted.status).toBe(200);
 expect(await accepted.json()).toEqual({ok:true,data:{readingId,productId,amountKrw:0,phase:'queued'}});
 expect(events).toEqual(['ordered','commit','wake']);
 expect(await (await read()).json()).toEqual({readingId,productId,phase:'queued'});
 expect((await read('owner',true)).status).toBe(404);
 const result=await job();expect(result,'generated PDF bytes: '+issuedPdf?.length).toBe('ready');expect(await job()).toBe('idle');
 expect(events).toEqual(['ordered','commit','wake','claim','archived']);
 expect(provider).toHaveBeenCalledTimes(1);
 expect(archive?.ciphertext.toString('utf8')).not.toContain('고정비부터');
 const replay=await buy('owner','checkout',{productId,chargeMode:'zero-krw'});
 expect(await replay.json()).toEqual({ok:true,data:{readingId,productId,amountKrw:0,phase:'ready'}});
 expect(wake).toHaveBeenCalledTimes(1);expect(paid).not.toHaveBeenCalled();
 expect(await (await list('owner')).json()).toEqual({items:[{readingId,productId,phase:'ready',orderedAt:new Date(now).toISOString()}]});
 // Closing issuer admission must not revoke an already-issued archive.
 admissionAvailable=false;
 expect((await buy()).status).toBe(503);
 expect(await (await list('owner')).json()).toEqual({items:[{readingId,productId,phase:'ready',orderedAt:new Date(now).toISOString()}]});
 keyProvider.getKey.mockClear();
 expect((await read(null)).status).toBe(401);
 expect((await read('other')).status).toBe(404);
 expect((await read('other',true)).status).toBe(404);
 expect(await (await list('other')).json()).toEqual({items:[]});
 expect(keyProvider.getKey).not.toHaveBeenCalled();
 const web=await read();expect(web.status).toBe(200);
 expect(web.headers.get('cache-control')).toContain('no-store');
 const visible=await web.json();expect(visible).toMatchObject({readingId,productId,phase:'ready',pdfAvailable:true});
 expect(visible.sections.map((s:{id:string})=>s.id)).toEqual(product.sections.map(s=>s.id));
 expect(visible.sections[0].paragraphs).toContain('이번 달은 고정비부터 확인해 보세요.');
 expect(visible.sections[0].evidenceIds).toBeUndefined();
 const pdf=await read('owner',true);
 expect(pdf.headers.get('content-type')).toBe('application/pdf');
 expect(pdf.headers.get('content-disposition')).toContain('attachment');
 const bytes=Buffer.from(await pdf.arrayBuffer());
 expect(bytes).toEqual(issuedPdf);expect(bytes.toString('ascii',0,5)).toBe('%PDF-');
 expect(bytes.toString('latin1')).toContain('/Type /Page');
 if(process.env.MYEONGHA_READING_PDF_FONT){
  const embedded=bytes.toString('latin1');
  expect(embedded).toContain('/ToUnicode');
  expect(embedded.match(/\/Subtype \/Image\b/g)).toHaveLength(3);
  console.log('MEMBER_ZERO_FIXTURE_KOREAN_PDF_BYTES',bytes.length);
 }
 expect(provider).toHaveBeenCalledTimes(1);
},30000);
