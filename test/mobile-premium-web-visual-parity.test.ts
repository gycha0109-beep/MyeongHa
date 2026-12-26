import {readFile,stat} from 'node:fs/promises';
import {describe,it,expect} from 'vitest';
import {syncedMobileCopy} from '../apps/mobile/src/ui/mobile-synced-copy.js';
import {SAJU_EDITORIAL_PRODUCTS_V2} from '../packages/domain/src/saju-editorial-products-v2.js';
import {editorialProductPresentation} from '../apps/web/src/reading/editorial-product-presentation.js';
const root=new URL('../',import.meta.url);const source=(p:string)=>readFile(new URL(p,root),'utf8');
describe('native premium web visual parity',()=>{
 it('uses the genuine web brand assets and bundled heading font in light and dark mode',async()=>{
  const [header,tabs,rootLayout,hero,catalog,screen]=await Promise.all(['apps/mobile/src/ui/MobileBrandHeader.tsx','apps/mobile/src/app/(tabs)/_layout.tsx','apps/mobile/src/app/_layout.tsx','apps/mobile/src/features/home/MobilePremiumHomeHero.tsx','apps/mobile/src/features/reading/MobileEditorialCatalog.tsx','apps/mobile/src/ui/MobileScreen.tsx'].map(source));
  expect(header).toContain('header-light.webp');expect(header).toContain('header-dark.webp');expect(tabs).toContain('header: () => <MobileBrandHeader />');expect(tabs).toContain('nav-saju.png');expect(tabs).toContain('href: null');expect(rootLayout).toContain('<MobileBrandTypeProvider>');expect(hero).toContain('hero-fade-light.png');expect(hero).toContain('hero-fade-dark.png');expect(catalog).toContain('portrait-fade-light.png');expect(catalog).toContain('portrait-fade-dark.png');expect(screen).toContain('decorativeHeader');
  for(const name of ['MaruBuri-SemiBold.ttf','MaruBuri-OFL.txt','nav-home.png','nav-saju.png','nav-report.png','nav-my.png','records-archive.webp','hero-fade-light.png','hero-fade-dark.png'])expect((await stat(new URL('apps/mobile/assets/brand/'+name,root))).size).toBeGreaterThan(0);
 });
 it('preserves the approved nine specialist products and translates all visible copy in every locale',()=>{
  const products=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='base');expect(products).toHaveLength(9);
  for(const locale of ['en-US','ja-JP','zh-CN','zh-TW'] as const){for(const product of products){const {copy}=editorialProductPresentation(product);expect(syncedMobileCopy(copy,locale)).not.toBe(copy)}for(const text of ['흐르는 시간을, 더 나은 이야기로','요즘, 무엇이 가장','궁금하세요?','내 사주 확인하기','내 해설서 보관함','나에게 필요한 해설','일상 속 명하','출생 정보 관리'])expect(syncedMobileCopy(text,locale)).not.toBe(text)}
 });
 it('retains customer issuance restrictions and daily zodiac feature, with unchanged chart authority',async()=>{
 const [home,catalog,saju,records]=await Promise.all(['apps/mobile/src/app/(tabs)/index.tsx','apps/mobile/src/features/reading/MobileEditorialCatalog.tsx','apps/mobile/src/app/(tabs)/reading/index.tsx','apps/mobile/src/features/records/MobileCurrentReportLibrary.tsx'].map(source));
 expect(home).toContain('<MobileDailyZodiacFortune snapshot={snapshot} onRefresh={refresh} />');expect(home).toContain('<MobilePremiumHomeHero />');expect(catalog).toContain('판매 준비 중');expect(catalog).not.toContain('requestPayment');expect(saju).toContain('loadMobileCurrentSajuV1');expect(saju).toContain('emphasis:false');expect(records).toContain('memberSession.withMemberBearer');
 });
});
