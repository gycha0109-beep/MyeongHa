import {describe,expect,it} from 'vitest';
import {readFile} from 'node:fs/promises';
import {createOneTimeIntroGate,createSajuIntroGate} from '../apps/mobile/src/features/saju/mobile-saju-intro.js';
const read=(p:string)=>readFile(new URL('../'+p,import.meta.url),'utf8');
function store(){let seen=false;return {exists:()=>seen,save:()=>{seen=true;}}}
describe('mobile dialog fade and independent chat onboarding',()=>{
 it('keeps independent persistent first-visit state per feature',()=>{
  const saju=store(),chat=store();const a=createSajuIntroGate(saju),b=createOneTimeIntroGate(chat,'chat');
  expect(b.begin('home')).toBe(false);expect(a.begin('home')).toBe(true);expect(a.dismiss()).toBe(true);
  expect(b.begin('chat')).toBe(true);expect(b.dismiss()).toBe(true);expect(createOneTimeIntroGate(chat,'chat').begin('chat')).toBe(false);
 });
 it('uses a shared motion-aware fade on each app-owned React Native modal',async()=>{
  const locations=['features/birth/BirthPickerSheet.tsx','features/chat/NativeFreeChatScreen.tsx','features/home/MobileDailyZodiacFortune.tsx','features/reading/MobileEditorialCatalog.tsx','features/records/MobileCurrentReportLibrary.tsx','features/records/MobileReportChapterNavigation.tsx','features/saju/MobileSajuFirstVisit.tsx','platform/media/MobileFrontCameraV1.tsx','ui/MobileBrandHeader.tsx'];
  for(const path of locations){const text=await read('apps/mobile/src/'+path);expect(text).toContain('<MobileFadeModal');expect(text).not.toMatch(/<Modal\b/);}
  const my=await read('apps/mobile/src/features/my/MyComponents.tsx');expect(my).toContain('<Modal');expect(my).toContain('animationType="none"');expect(my).not.toContain('<MobileFadeModal');
  const fade=await read('apps/mobile/src/ui/MobileFadeModal.tsx');expect(fade).toContain('isReduceMotionEnabled');expect(fade).toContain('reduceMotionChanged');expect(fade).toContain('visible||presented');expect(fade).toContain("pointerEvents={visible&&interactive?'auto':'none'}");expect(fade).toContain("toValue:open?1:0");expect(fade).toContain('subscribeMobileSubjectCredentialChangesV1');
 });
 it('does not consume the member guide from guest login or authentication changes',async()=>{
  const guest=await read('apps/mobile/src/features/chat/MobileChatGuestInvite.tsx'),marker=store(),gate=createOneTimeIntroGate(marker,'chat');
  expect(guest).toContain('chat-guest-login');expect(guest).toContain('chat-guest-later');expect(guest).not.toContain('chatIntroGate');
  expect(gate.dismiss()).toBe(false);expect(marker.exists()).toBe(false);
  expect(gate.begin('chat')).toBe(true);expect(gate.pause()).toBe(true);expect(marker.exists()).toBe(false);
  expect(gate.begin('chat')).toBe(true);expect(gate.dismiss()).toBe(true);expect(marker.exists()).toBe(true);
 });
 it('demonstrates only a synthetic history item without accessing persisted records',async()=>{
  const [screen,example,coach]=await Promise.all([read('apps/mobile/src/features/chat/NativeFreeChatScreen.tsx'),read('apps/mobile/src/features/chat/MobileChatHistoryExample.tsx'),read('apps/mobile/src/features/chat/MobileChatCoachmark.tsx')]);
  expect(screen).toContain("setCoach('historyDemo');setDialog('history-demo')");
  expect(screen).toContain("setDialog(null);setCoach('composer')");
  expect(screen).toContain("dialog==='history-demo'&&<MobileChatHistoryExample");
  expect(example).toContain('testID="chat-history-example-row" onPress={onAdvance}');
  expect(example).not.toMatch(/service\.|fetch\(|router\.|state\.|change\(/);
  expect(coach).toContain("stage==='character'||stage==='history'||stage==='composer'");
 });
 it('shows actual answer credit cost without initiating any chat or payment',async()=>{
  const [screen,modal,gate,worker]=await Promise.all([read('apps/mobile/src/features/chat/NativeFreeChatScreen.tsx'),read('apps/mobile/src/features/chat/MobileChatCoachmark.tsx'),read('apps/mobile/src/features/chat/native-chat-intro-gate.ts'),read('workers/cloudflare-free-chat.mjs')]);
  expect(worker).toContain('answerCredits:10');expect(screen).toContain('answerCredits={state?.creditPolicy.answerCredits??10}');expect(screen).toContain("chatIntroGate.begin('chat')");expect(gate).toContain('myeongha-chat-member-first-visit-v2.seen');expect(screen).toContain('onPress={openPeople}');expect(screen).toContain('creditsRef.current');expect(screen).toContain('historyRef.current');expect(screen).toContain('inputRef.current');expect(screen).toContain("setCoach('composer')");expect(screen).toContain("onFocus={()=>{if(coach==='composer')dismissIntro()}}");expect(screen).toContain('coachFocused&&!loading&&owner&&state&&!sessionError&&chatIntroGate.begin');expect(screen).toContain('const guestInvite=coachFocused&&!loading&&!owner&&!sessionError&&!guestDismissed');expect(screen).toContain('<MobileChatGuestInvite visible={guestInvite}');expect(screen).toContain('coachFocused&&state!==null&&coach!==null');expect(screen).toContain('disabled={!state||blocked} onPress={openPeople}');expect(screen).toContain('peopleScroll.current?.scrollTo({y:70,animated:true})');expect(screen).toContain('reducedMotion');expect(screen).toContain('if(peopleTouched.current)return');expect(screen).toContain('BackHandler.addEventListener');expect(modal).toContain('pointerEvents="box-none"');expect(modal).toContain('pointerEvents="none"');expect(modal).toContain('testID="chat-coach-skip" onPress={onSkip}');expect(modal).toContain('testID="chat-coach-credit-information" onPress={onNext}');expect(modal).toContain('top={8}');expect(screen).toContain("disabled={!state||blocked||coach==='credits'}");expect(modal).not.toContain('<MobileFadeModal');expect(modal).not.toMatch(/service\.(turn|rename|remove)|router\.push|fetch\(/);
 });
});
