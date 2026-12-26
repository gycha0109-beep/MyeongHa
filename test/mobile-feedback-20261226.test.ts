import {readFile,stat} from 'node:fs/promises';
import {describe,it,expect} from 'vitest';
import {syncedMobileCopy} from '../apps/mobile/src/ui/mobile-synced-copy.js';
const root=new URL('../',import.meta.url);
const load=(path:string)=>readFile(new URL(path,root),'utf8');
describe('native mobile feedback refinements',()=>{
 it('blends decorative backgrounds across their frame and removes the home subtitle panel',async()=>{
  const [screen,hero]=await Promise.all(['apps/mobile/src/ui/MobileScreen.tsx','apps/mobile/src/features/home/MobilePremiumHomeHero.tsx'].map(load));
  expect(screen).toContain('headerArtFrame');expect(screen).toContain('headerBottomBlend');expect(screen).not.toContain("width:'80%'");
  expect(hero).not.toContain('copyPanel');expect(hero).toContain("maxWidth:'76%'");expect(hero).not.toContain('opacity:dark?1:.7');
 });
 it('preserves portrait assets, positions detail portrait toward its top, expands add-on in place and preserves access',async()=>{
  const catalog=await load('apps/mobile/src/features/reading/MobileEditorialCatalog.tsx');
  expect(catalog).toContain('Image.resolveAssetSource(asset)');expect(catalog).toContain('scaledHeight-height)*.14');
  expect(catalog).toContain('LayoutAnimation.configureNext');expect(catalog).toContain('accessibilityState={{expanded:open}}');expect(catalog).toContain('onPress={()=>toggleAddon(p.id)}');
  expect(catalog).toContain("router.push('/records')");expect(catalog).not.toContain('readMobileReportOrders');expect(catalog).not.toContain('requestPayment');
 });
 it('uses official service brand colors and icons without changing provider authorization routing',async()=>{
  const my=await load('apps/mobile/src/features/my/MyComponents.tsx');
  for(const color of ['#FFFFFF','#1F1F1F','#FEE500','#03A94D'])expect(my).toContain(color);
  for(const brand of ['google','kakao','naver'])expect((await stat(new URL('apps/mobile/assets/brand/login-'+brand+'.png',root))).size).toBeGreaterThan(0);
  expect(my).toContain('onPress={() => onSocialSignIn(provider)}');expect(my).toContain('secureTextEntry');
  expect(my).toContain("flexWrap:'wrap'");expect(my).toContain('numberOfLines={1} adjustsFontSizeToFit');expect(my).not.toContain('pendingSettings.map');
 });
 it('localizes new My page copy into all four additional languages',()=>{
  for(const locale of ['en-US','ja-JP','zh-CN','zh-TW'] as const)for(const label of ['마이페이지','구매 내역 · 내 이용권','출생 정보','화면 및 언어','관리자에게 문의하기'])expect(syncedMobileCopy(label,locale)).not.toBe(label);
 });
});
