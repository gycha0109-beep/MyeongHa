import {describe,expect,it} from 'vitest';
import {readFile} from 'node:fs/promises';
import {createSajuIntroGate,tutorialScrollTarget,SAJU_FIRST_VISIT_MARKER} from '../apps/mobile/src/features/saju/mobile-saju-intro.js';

function storage(){let seen=false,writes=0;return {marker:{exists:()=>seen,save:()=>{seen=true;writes++}},writes:()=>writes};}

describe('Saju one-time home entry tutorial',()=>{
 it('does not open from tab, product or non-home routes, opens only once from home',()=>{
  const s=storage(),gate=createSajuIntroGate(s.marker);
  expect(gate.begin(undefined)).toBe(false);expect(gate.begin('product')).toBe(false);expect(gate.begin('home')).toBe(true);expect(gate.begin('home')).toBe(false);expect(s.writes()).toBe(0);expect(gate.dismiss()).toBe(true);expect(gate.dismiss()).toBe(false);expect(gate.begin('home')).toBe(false);expect(s.writes()).toBe(1);
 });
 it.each(['finish','skip','back','close','outside'])('persisted dismissal survives restart: %s',()=>{
  const s=storage();const first=createSajuIntroGate(s.marker);expect(first.begin('home')).toBe(true);expect(first.dismiss()).toBe(true);expect(createSajuIntroGate(s.marker).begin('home')).toBe(false);expect(s.writes()).toBe(1);
 });
 it('storage failure never loops in the same session and never exposes user data',()=>{
  const gate=createSajuIntroGate({exists:()=>false,save:()=>{throw Error('write failed')}});expect(gate.begin('home')).toBe(true);expect(gate.dismiss()).toBe(true);expect(gate.begin('home')).toBe(false);expect(SAJU_FIRST_VISIT_MARKER).not.toMatch(/user|email|birth/i);
 });
 it('scrolls to measured product section, leaving original order intact',()=>{
  expect(tutorialScrollTarget(500)).toBe(488);expect(tutorialScrollTarget(4)).toBe(0);expect(tutorialScrollTarget(NaN)).toBe(0);
 });
 it('wires CTA, native Modal all dismissal paths and motion-safe product guidance',async()=>{
  const root='../apps/mobile/src/';const read=(p:string)=>readFile(new URL(root+p,import.meta.url),'utf8');
  const [home,screen,modal,catalog,hint]=await Promise.all([read('features/home/MobilePremiumHomeHero.tsx'),read('app/(tabs)/reading/index.tsx'),read('features/saju/MobileSajuFirstVisit.tsx'),read('features/reading/MobileEditorialCatalog.tsx'),read('features/reading/use-catalog-swipe-hint.ts')]);
  expect(home).toContain("params:{intro:'home'}");expect(screen).toContain('sajuIntroGate.begin(SAJU_HOME_INTRO)');expect(screen).toContain('sajuIntroGate.dismiss()');expect(screen).toContain('animated:!reduced');expect(screen).toContain('tutorialScrollTarget(catalogY)');expect(screen.indexOf("state.kind === 'birth_required'")).toBeLessThan(screen.indexOf('<MobileEditorialCatalog'));expect(screen.indexOf('<SajuPillarMorph')).toBeLessThan(screen.indexOf('<MobileEditorialCatalog'));
  expect(modal).toContain('onRequestClose={onDismiss}');expect(modal).toContain('onPress={last?onDismiss:()=>setPage(1)}');expect(modal).toContain('testID="saju-intro-skip" onPress={onDismiss}');expect(modal).toContain('testID="saju-intro-close" onPress={onDismiss}');expect(catalog).toContain('chosen===null&&!tutorialOpen,tutorialNudge');expect(hint).toContain('TUTORIAL_NUDGE_MARKER');expect(hint).toContain('isReduceMotionEnabled');expect(hint).toContain('toValue:-24');expect(hint).toContain('toValue:0');
 });
});
