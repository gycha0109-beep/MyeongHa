import {describe,it,expect} from 'vitest';
import {readFile} from 'node:fs/promises';
describe('native Saju loading parity',()=>{
 it('uses the real web CSS orbit values and localized loading copy for cold loads only',async()=>{
  const [web,native,screen]=await Promise.all([
   readFile(new URL('../apps/web/saju-preview-landing.css',import.meta.url),'utf8'),
   readFile(new URL('../apps/mobile/src/features/saju/MobileSajuLoading.tsx',import.meta.url),'utf8'),
   readFile(new URL('../apps/mobile/src/app/(tabs)/reading/index.tsx',import.meta.url),'utf8'),
  ]);
  expect(web).toContain('width:62px;');
  expect(web).toContain('saju-loading-orbit 1.8s linear infinite');
  for(const token of ['#b1824d','#d1bda5','#dcb781','#665744','#593d3d','#eee2d2']){expect(web).toContain(token);expect(native).toContain(token);}
  expect(native).toContain('duration:1800');
  expect(native).toContain('width:62,height:62');
  expect(native).toContain('isReduceMotionEnabled()');
  expect(native).toContain('당신의 사주를 펼치고 있습니다…');
  for(const locale of ['ko-KR','en-US','ja-JP','zh-CN','zh-TW'])expect(native).toContain(locale);
  expect(screen).toContain("state.kind === 'loading' ? <MobileSajuLoading /> : null");
 });
});
