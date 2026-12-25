import {describe,expect,it,vi} from 'vitest';
import {createSajuMemberZeroReaderV1} from './saju-member-zero-reader-v1.js';
import {encryptSajuNarrativeArtifactBodyV1} from './saju-narrative-artifact-crypto-v1.js';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
const ids=(i:number)=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
const product='wealth.base',reading=ids(4),owner=ids(2),source='b'.repeat(64);
const keyProvider={getKey:vi.fn(async()=>({keyRef:'member-zero-test',keyBytes:Buffer.alloc(32,8)}))};
const pdf=Buffer.from('%PDF-1.7\nfixture\n%%EOF\n');
async function setup(actor=owner, rowVisible=true,reportLocale?:string){
 const plain={version:'member-zero-report-pdf-v1',...(reportLocale?{reportLocale}:{}),pdfBase64:pdf.toString('base64'),
  sections:getEditorialProductV2(product).sections.map(s=>({id:s.id,title:s.title,paragraphs:[reportLocale==='en-US'?'Your original English reading.':'확인용 문장.'],evidenceIds:['E1']}))};
 const artifact=await encryptSajuNarrativeArtifactBodyV1({
  identity:{subjectId:owner,readingId:reading,artifactId:reading,originatingGrantId:reading,target:{kind:'base'},
   sourcePayloadHash:source,editionRef:'member-zero-v1:'+product},
  plaintext:JSON.stringify(plain),keyProvider});
 keyProvider.getKey.mockClear();
 const query=vi.fn(async(sql:string)=>{
  if(sql.includes('begin_member_subject_context'))return {rows:[{subjectId:actor,subjectKind:'member'}]};
  if(sql.includes('qry_saju_member_zero_library'))return {rows:rowVisible?
   [{reading_id:reading,product_id:product,phase:'ready',ordered_at:new Date('2026-12-19T07:35:00.000Z'),ciphertext:'never returned'}]:[]};
  if(sql.includes('qry_saju_member_zero_reading'))return {rows:rowVisible?[{phase:'ready',product_id:product,
   source_hash:source,ciphertext:Buffer.from(JSON.stringify(artifact))}]:[]};
  return {rows:[]};
 });
 const reader=createSajuMemberZeroReaderV1({pool:{connect:async()=>({query,release(){}}) as never},keyProvider,
  identityVerifier:{verifyRequestIdentity:async r=>r.headers.get('Authorization')?{kind:'member',verifiedAuthUserId:ids(1)}:null}});
 return {query,list:(signed=true)=>reader(new Request('https://example.invalid/list',{headers:signed?{Authorization:'Bearer fixture'}:{}}),null,false),read:(wantPdf=false,signed=true)=>reader(new Request('https://example.invalid/read',
  {headers:signed?{Authorization:'Bearer fixture'}:{}}),reading,wantPdf)};
}
describe('ordinary 0 KRW order reopens the original report and PDF only for its owner',()=>{
 it('lists only the authenticated owner’s available orders without revealing ciphertext',async()=>{
  const f=await setup();expect((await f.list(false)).status).toBe(401);
  const reply=await f.list();expect(reply.status).toBe(200);
  expect(await reply.json()).toEqual({items:[{readingId:reading,productId:product,phase:'ready',orderedAt:'2026-12-19T07:35:00.000Z'}]});
  expect(f.query).toHaveBeenCalledWith(expect.stringContaining('qry_saju_member_zero_library'),[owner]);
  expect(keyProvider.getKey).not.toHaveBeenCalled();
  const unrelated=await setup(ids(3),false);expect(await (await unrelated.list()).json()).toEqual({items:[]});
 });
 it('renders the stored owner report and PDF from the same sealed artifact',async()=>{
  const f=await setup();const a=await f.read();expect(a.status).toBe(200);const v=await a.json();
  expect(v.pdfAvailable).toBe(true);expect(v.reportLocale).toBe('ko-KR');expect(v.sections.length).toBe(8);expect(v.sections[0].evidenceIds).toBeUndefined();
  const b=await f.read(true);expect(b.headers.get('content-type')).toBe('application/pdf');
  expect(Buffer.from(await b.arrayBuffer())).toEqual(pdf);
 });
 it('reopens the original English report regardless of the reader UI language',async()=>{
  const f=await setup(owner,true,'en-US');const r=await f.read();expect(r.status).toBe(200);const v=await r.json();expect(v.reportLocale).toBe('en-US');expect(v.sections[0].paragraphs).toEqual(['Your original English reading.']);
 });
 it('denies unsigned and unrelated accounts without opening their artifact',async()=>{
  const a=await setup(ids(3),false);
  expect((await a.read(false,false)).status).toBe(401);expect(a.query).not.toHaveBeenCalled();
  expect((await a.read(true)).status).toBe(404);expect(keyProvider.getKey).not.toHaveBeenCalled();
 });
 it('refuses mismatched subject even if the database returns a ciphertext',async()=>{
  const a=await setup(ids(3));expect((await a.read()).status).toBe(503);
 });
});
