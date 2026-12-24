import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
const read=(p:string)=>readFileSync(new URL('../apps/web/'+p,import.meta.url),'utf8');
describe('approved personal archive presentation',()=>{
 it('uses the actual records page and PNG artwork while retaining the existing library and record IDs',()=>{
  const page=read('src/records/RecordsPage.tsx'),css=read('records-v2.css');
  expect(page).toContain('archive-hero-art');expect(page).toContain('SajuPurchasePanel mode="library"');expect(page).toContain('id="saju-records-list"');expect(page).toContain('id="saju-records-count"');expect(css).toContain('records-archive-hero.png');
  expect(readFileSync(new URL('../apps/web/records-archive-hero.png',import.meta.url)).subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
 });
 it('does not invent a zero count when the library endpoints are unavailable',()=>{
  const panel=read('src/reading/SajuPurchasePanel.tsx');
  expect(panel).toContain('available:false');expect(panel).toContain("setLibraryComplete('value' in libraryResult&&'value' in ordersResult&&ordersResult.value.available)");
  expect(panel).toContain("personal==='ready'&&libraryComplete&&!narrativeRehearsal.independent?groups.length+memberOrders.length:null");expect(panel).toContain('현재 해설서 보관함을 확인할 수 없습니다.');expect(panel).toContain('setLibraryComplete(false)');
 });
 it('renders one archive selected by actual record authority, not two overlapping sections',()=>{
  const page=read('src/records/RecordsPage.tsx'),panel=read('src/reading/SajuPurchasePanel.tsx'),runtime=read('records-page.js');
  expect(page).toContain('trialArchive ? <section');expect(page).toContain('if(!trialArchive)void import');
  expect(page).toContain('archive-single-library');expect(page).not.toContain('보관된 사주 기록');
  expect(panel).not.toContain('libraryCategory');expect(panel).not.toContain('해설서 분류');
  expect(panel).toContain('const groups=groupReportLibrary(items)');expect(panel).toContain('PDF 다운로드');
  expect(runtime).toContain('아직 저장된 해설서가 없습니다.');expect(runtime).toContain("readingPayload?.status === 'unavailable'");
 });
});
