import {describe,it,expect,vi} from 'vitest';
import {MyeongHaApiClientV1} from './http.js';
import {parseTemporalReadingRetentionV1,readTemporalReadingRetentionV1,downloadTemporalReadingPdfV1} from './saju-temporal-retention.js';
const readingId='11111111-1111-4111-8111-111111111111';
const metadata={readingId,component:'month',issuedAt:'2026-12-07T00:00:00.000Z',expiresAt:'2099-12-07T00:00:00.000Z',periodReference:'2026-12-01T00:00:00.000Z',state:'active',evidenceDeleted:true,reportDeleted:false,notices:[30,7,1]};
describe('temporal retention client',()=>{
 it('only admits the exact reading and valid expiration metadata',()=>{
  expect(parseTemporalReadingRetentionV1(metadata,readingId).notices).toEqual([30,7,1]);
  for(const invalid of [{readingId:'bad'},{state:'unknown'},{notices:[30,30]},{reportDeleted:true},{expiresAt:null},{periodReference:'bad'}]){
   expect(()=>parseTemporalReadingRetentionV1({...metadata,...invalid},readingId)).toThrow();
  }
 });
 it('uses a bearer-only metadata GET and authenticated PDF with no request after expiry',async()=>{
  const fetchImpl=vi.fn(async(input:RequestInfo|URL,init?:RequestInit)=>{
   const url=new URL(String(input));expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer fixture');expect(init?.credentials).toBe('omit');
   expect(url.searchParams.get('readingId')).toBe(readingId);
   if(url.pathname.endsWith('/retention'))return Response.json({ok:true,data:metadata});
   expect(url.pathname).toBe('/api/approved-saju/temporal/pdf');
   return new Response('%PDF-fixture',{headers:{'Content-Type':'application/pdf'}});
  });
  const client=new MyeongHaApiClientV1({origin:'http://127.0.0.1:4173',fetchImpl});
  const r=await readTemporalReadingRetentionV1(client,'fixture',readingId);
  expect(new TextDecoder().decode(await downloadTemporalReadingPdfV1(client,'fixture',r))).toBe('%PDF-fixture');
  await expect(downloadTemporalReadingPdfV1(client,'fixture',{...r,state:'expired'})).rejects.toThrow();
  expect(fetchImpl).toHaveBeenCalledTimes(2);
 });
});
