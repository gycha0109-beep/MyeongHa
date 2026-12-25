import {describe,expect,it,vi} from 'vitest';
import {SAJU_EDITORIAL_PRODUCTS_V2,getEditorialDisplayPriceKrwV2} from '../packages/domain/src/saju-editorial-products-v2.js';
import {syncedMobileCopy} from '../apps/mobile/src/ui/mobile-synced-copy.js';
import {parseMobileReportOrders,parseMobileReport,readMobileReportPdf,readMobileReportOrders,mobileReportPath} from '../apps/mobile/src/features/records/mobile-current-report-service.js';
const id='11111111-1111-4111-8111-111111111111';
const product=SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id==='romance.base')!;
const order={readingId:id,productId:product.id,phase:'ready',orderedAt:'2026-12-25T00:00:00Z'};
describe('Native app uses the current web product and report contract',()=>{
 it('shares all 45 products, nine base prices, and the two pair prices',()=>{
  expect(SAJU_EDITORIAL_PRODUCTS_V2).toHaveLength(45);
  expect(SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='base')).toHaveLength(9);
  for(const p of SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='base'||p.id==='relationship'||p.id==='compatibility'))expect(getEditorialDisplayPriceKrwV2(p)).toBe(8900);
 });
 for(const locale of ['en-US','ja-JP','zh-CN','zh-TW'] as const)it('localizes product names and chapters in '+locale,()=>{
  for(const p of SAJU_EDITORIAL_PRODUCTS_V2){expect(syncedMobileCopy(p.title,locale)).not.toMatch(/[가-힣]/u);for(const s of p.sections)expect(syncedMobileCopy(s.title,locale)).not.toMatch(/[가-힣]/u);}
 });
 it('deduplicates records by reading, preserves original report language, and does not accept a different reading',()=>{
  expect(parseMobileReportOrders({items:[order,order]})).toEqual([order]);
  const original={...order,reportLocale:'en-US',sections:product.sections.map(s=>({id:s.id,title:s.title,paragraphs:['Original English content.']})),pdfAvailable:true};
  expect(parseMobileReport(original,id).reportLocale).toBe('en-US');
  expect(parseMobileReport(original,id).sections?.[0]?.paragraphs).toEqual(['Original English content.']);
  expect(()=>parseMobileReport(original,'22222222-2222-4222-8222-222222222222')).toThrow();
  expect(()=>parseMobileReportOrders({items:[{...order,phase:'unknown'}]})).toThrow();
  expect(()=>mobileReportPath('../other')).toThrow();
 });
 it('uses the ordinary authenticated endpoints, never the trial route, and validates PDF',async()=>{
  const fake=vi.fn(async()=>new Response(JSON.stringify({items:[order]}),{status:200,headers:{'content-type':'application/json'}}));
  expect(await readMobileReportOrders('https://example.test','fixture',fake as typeof fetch)).toHaveLength(1);
  expect(fake.mock.calls[0]?.[0]).toBe('https://example.test/api/saju/narrative/member-orders');
  const opts=(fake.mock.calls as unknown as [string,RequestInit][])[0]?.[1];expect(opts?.headers).toEqual({Authorization:'Bearer fixture'});
  await expect(readMobileReportPdf('https://example.test','fixture',id,async()=>new Response('no',{status:200,headers:{'content-type':'application/pdf'}}))).rejects.toThrow();
  await expect(readMobileReportOrders('https://example.test','fixture',async()=>new Response('{}',{status:503}))).rejects.toThrow();
 });
});
