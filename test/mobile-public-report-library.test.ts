import {describe,expect,it,vi} from 'vitest';
import {MyeongHaApiClientV1} from '../packages/api-client/src/index.js';
import {readMobilePublicReportLibrary} from '../apps/mobile/src/features/records/mobile-public-report-library.js';
const reading=(id:string)=>({readingId:id,readingSessionId:'session-'+id,sajuDomain:'general',readingContractVersion:'v1',productResponseState:'delivered',readerCharacterIds:['character-a'],createdAt:'2026-09-28T01:00:00.000Z',completedAt:'2026-09-28T01:01:00.000Z'});
const result=(readings:unknown[],nextCursor:string|null=null)=>Response.json({ok:true,data:{readings,pagination:{pageSize:50,hasMore:nextCursor!==null,nextCursor}},meta:{apiContractVersion:'v0.9',requestId:'req-1'}});
describe('native public archive uses the actual web API',()=>{
 it('renders a genuinely empty authorized archive and never requests the unmounted trial library',async()=>{
  const fetcher=vi.fn(async(input:RequestInfo|URL,init?:RequestInit)=>{
   expect(new URL(String(input)).pathname).toBe('/api/readings');
   expect(new Headers(init?.headers).get('authorization')).toBe('Bearer fixture-owner');
   return result([]);
  });
  const client=new MyeongHaApiClientV1({origin:'https://example.test',fetchImpl:fetcher});
  expect(await readMobilePublicReportLibrary(client,'fixture-owner')).toEqual([]);
  expect(fetcher).toHaveBeenCalledTimes(1);
 });
 it('loads all genuine owned records through cursor pagination',async()=>{
  const fetcher=vi.fn(async(input:RequestInfo|URL)=>{
   const url=new URL(String(input));expect(url.pathname).toBe('/api/readings');
   expect(url.searchParams.get('pageSize')).toBe('50');
   return url.searchParams.has('cursor')?result([reading('b')]):result([reading('a')],'opaque+/cursor==');
  });
  const client=new MyeongHaApiClientV1({origin:'https://example.test',fetchImpl:fetcher});
  expect((await readMobilePublicReportLibrary(client,'fixture-owner')).map(x=>x.readingId)).toEqual(['a','b']);
  expect(fetcher).toHaveBeenCalledTimes(2);
 });
 for(const status of [401,403,404,503])it('propagates actual '+status+' instead of falsely empty archive',async()=>{
  const client=new MyeongHaApiClientV1({origin:'https://example.test',fetchImpl:async()=>Response.json({ok:false,error:{code:'FIXTURE_ERROR',message:'Fixture'},meta:{apiContractVersion:'v0.9',requestId:'req-1'}},{status})});
  await expect(readMobilePublicReportLibrary(client,'fixture-owner')).rejects.toMatchObject({status});
 });
 it('rejects malformed repeated page cursor',async()=>{
  let count=0;
  const client=new MyeongHaApiClientV1({origin:'https://example.test',fetchImpl:async()=>result([reading(String(++count))],'repeated')});
  await expect(readMobilePublicReportLibrary(client,'fixture-owner')).rejects.toMatchObject({code:'ARCHIVE_CURSOR_INVALID'});
 });
});
