import {MobileChatCoachmark,MobileChatPeopleGuide,MobileChatCoachControls,type ChatCoachStage} from './MobileChatCoachmark';
import {useMobileChatGuideLayer} from './MobileChatGuideHost';
import {chatIntroGate} from './native-chat-intro-gate';
import {MobileChatGuestInvite} from './MobileChatGuestInvite';
import {MobileChatHistoryExample} from './MobileChatHistoryExample';
import {MobileFadeModal,useMobileReducedMotion} from '@/ui/MobileFadeModal';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type LayoutRectangle, type LayoutChangeEvent } from 'react-native';
import { nativeMobileRuntimeV1 as runtime } from '@/core/runtime/native-mobile-runtime';
import { subscribeMobileSubjectCredentialChangesV1 } from '@/core/session/mobile-subject-credential-changes';
import { useMobileTheme } from '@/ui/mobile-theme';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { MobileBrandTitle } from '@/ui/MobileBrandType';
import { createMobileChatTurnIdV1 as newId } from '@/features/chat/mobile-chat-turn-id';
import { createNativeFreeChatService, FREE_CHAT_PEOPLE, freeChatErrorCode, isConfirmedFreeChatRejection, reuseFreeChatRequest, type FreeChatPerson, type FreeChatRequest, type FreeChatState, type FreeChatThread } from '@/features/chat/native-free-chat-service';
import { freeChatCopy } from '@/features/chat/native-free-chat-copy';
import { resolveCharacterDisplayNameV1 } from '../../../../web/character-display-locale.js';

const service=createNativeFreeChatService(runtime.apiClient,runtime.memberSession);
const art={
 seorin:require('../../../../web/assets/characters/seorin-portrait-v2.webp'),
 seyeon:require('../../../../web/assets/characters/seyeon-portrait-v2.webp'),
 yeoul:require('../../../assets/brand/yeoul-portrait.webp'),
 baekheon:require('../../../../web/assets/characters/baekheon-portrait-v2.webp'),
 rahyeon:require('../../../../web/assets/characters/rahyeon-portrait-v2.webp'),
 mira:require('../../../assets/brand/mira-portrait.webp'),
 taegyeom:require('../../../../web/assets/characters/taegyeom-portrait-v2.webp'),
 yunho:require('../../../../web/assets/characters/yunho-portrait-v2.webp'),
 doyoon:require('../../../../web/assets/characters/doyoon-portrait-v2.webp')
};
const tone:Record<FreeChatPerson,string>={seorin:'서린',seyeon:'세연',yeoul:'여울',baekheon:'백헌',rahyeon:'라현',mira:'미라',taegyeom:'태겸',yunho:'윤호',doyoon:'도윤'};
const errorText:Record<string,string>={MEMBER_IDENTITY_UNAVAILABLE:'로그인 정보를 확인할 수 없습니다. 마이페이지에서 로그인 상태를 확인해 주세요.',AUTH_REQUIRED:'로그인이 필요합니다.',MEMBER_REQUIRED:'로그인이 필요합니다.',MOBILE_MEMBER_REQUIRED:'로그인이 필요합니다.',MEMBER_SETUP_REQUIRED:'회원 정보 연결이 필요합니다. 마이페이지에서 다시 로그인해 주세요.',CREDIT_INSUFFICIENT:'크레딧이 부족합니다.',BIRTH_REQUIRED:'마이페이지에서 출생정보를 먼저 등록해 주세요.',BIRTH_CHANGED:'출생정보가 변경되었습니다. 다시 질문해 주세요.',CALCULATION_MISMATCH:'명식을 확인할 수 없습니다. 다시 시도해 주세요.',SAJU_UNAVAILABLE:'사주 계산을 잠시 이용할 수 없습니다.',BUSY:'답변을 작성 중입니다. 잠시 뒤 같은 요청을 다시 확인해 주세요.',DELETED:'이미 삭제된 대화입니다.',CONFLICT:'요청이 충돌했습니다.',RATE_LIMITED:'잠시 후 다시 시도해 주세요.'};
const noThread:FreeChatThread={id:'',label:'',messages:[]};
export default function FreeChatScreen(){
 const {colors,theme}=useMobileTheme(),{locale,t:baseT}=useMobileUiLocale(); const t=(key:string)=>freeChatCopy(key,locale,baseT);
 const name=(p:FreeChatPerson)=>resolveCharacterDisplayNameV1(p==='doyoon'?'doyun':p,locale)??tone[p];
 const [state,setState]=useState<FreeChatState|null>(null),[owner,setOwner]=useState<string|null>(null),[loading,setLoading]=useState(true),[sessionError,setSessionError]=useState(false),[busy,setBusy]=useState(false);
 const [selected,setSelected]=useState<FreeChatPerson>('seyeon'),[active,setActive]=useState(newId),[draft,setDraft]=useState(''),[pending,setPending]=useState<FreeChatRequest|null>(null),[notice,setNotice]=useState('');
 const [coach,setCoach]=useState<ChatCoachStage|null>(null),[coachFocused,setCoachFocused]=useState(false);
 const [guestDismissed,setGuestDismissed]=useState(false);
 const introVisible=useRef(false);
 const dismissIntro=useCallback(()=>{if(chatIntroGate.dismiss()){introVisible.current=false;setCoach(null)}},[]);
 const pauseIntro=useCallback(()=>{chatIntroGate.pause();introVisible.current=false;setCoach(null)},[]);
 useFocusEffect(useCallback(()=>{setGuestDismissed(false);setCoachFocused(true);return()=>{setCoachFocused(false);if(introVisible.current)dismissIntro()}},[dismissIntro]));
 useEffect(()=>{if(coachFocused&&!loading&&owner&&state&&!sessionError&&chatIntroGate.begin('chat')){introVisible.current=true;setCoach('character')}},[coachFocused,loading,owner,state,sessionError]);
 const guestInvite=coachFocused&&!loading&&!owner&&!sessionError&&!guestDismissed;
 const [dialog,setDialog]=useState<'people'|'history'|'history-demo'|'credits'|'rename'|null>(null),[edit,setEdit]=useState<FreeChatThread|null>(null),[title,setTitle]=useState('');
 const guideLayer=useMobileChatGuideLayer();
 const personRef=useRef<View>(null),creditsRef=useRef<View>(null),historyRef=useRef<View>(null),inputRef=useRef<TextInput>(null);
 const [targetRect,setTargetRect]=useState<LayoutRectangle|null>(null);
 const frame=guideLayer?.frame;
 const measureTarget=useCallback(()=>{if(!frame||!coach||coach==='people'||coach==='historyDemo')return;const target=coach==='character'?personRef.current:coach==='credits'?creditsRef.current:coach==='history'?historyRef.current:inputRef.current;target?.measureInWindow((x,y,width,height)=>{if(width>0&&height>0)setTargetRect({x:x-frame.x,y:y-frame.y,width,height})})},[frame,coach,state!==null]);
 useEffect(()=>{setTargetRect(null);const timer=setTimeout(measureTarget,90);return()=>clearTimeout(timer)},[measureTarget,dialog,coachFocused]);
 const peopleScroll=useRef<ScrollView>(null),peopleTouched=useRef(false),reducedMotion=useMobileReducedMotion();
 const openPeople=useCallback(()=>{if(coach==='character'){peopleTouched.current=false;setCoach('people')}setDialog('people')},[coach]);
 const advancePeople=useCallback(()=>{setDialog(null);if(coach==='people')setCoach('credits')},[coach]);
 const openHistoryDemo=useCallback(()=>{setCoach('historyDemo');setDialog('history-demo')},[]);
 const advanceHistoryDemo=useCallback(()=>{setDialog(null);setCoach('composer')},[]);
 const skipPeople=useCallback(()=>{setDialog(null);dismissIntro()},[dismissIntro]);
 useEffect(()=>{if(!coach||dialog!==null)return;const sub=BackHandler.addEventListener('hardwareBackPress',()=>{dismissIntro();return true});return()=>sub.remove()},[coach,dialog,dismissIntro]);
 useEffect(()=>{if(coach!=='people'||dialog!=='people'||reducedMotion)return;let first:ReturnType<typeof setTimeout>|undefined,second:ReturnType<typeof setTimeout>|undefined;first=setTimeout(()=>{if(peopleTouched.current)return;peopleScroll.current?.scrollTo({y:70,animated:true});second=setTimeout(()=>{if(!peopleTouched.current)peopleScroll.current?.scrollTo({y:0,animated:true})},720)},520);return()=>{clearTimeout(first);clearTimeout(second)}},[coach,dialog,reducedMotion]);
 const epoch=useRef(0),lock=useRef(false),ownerRef=useRef<string|null>(null),pendingRef=useRef<FreeChatRequest|null>(null),activeRef=useRef(active),scroll=useRef<ScrollView>(null);
 const selectThread=(id:string)=>{activeRef.current=id;setActive(id);setDraft('');setNotice('')};
 const clear=useCallback(()=>{pauseIntro();epoch.current++;ownerRef.current=null;pendingRef.current=null;lock.current=false;setOwner(null);setState(null);setSessionError(false);setLoading(true);setBusy(false);setDraft('');setPending(null);setNotice('');setDialog(null);setEdit(null);setTitle('');setSelected('seyeon');const id=newId();activeRef.current=id;setActive(id)},[pauseIntro]);
 const reload=useCallback(async()=>{
  if(lock.current)return;
  const seq=++epoch.current;setLoading(true);setSessionError(false);
  try{const id=await service.resolveOwner();if(seq!==epoch.current)return;
   const newOwner=ownerRef.current!==id; if(!id){ownerRef.current=null;setOwner(null);setState(null);return}
   if(ownerRef.current!==id){ownerRef.current=id;pendingRef.current=null;setPending(null);setDraft('');setNotice('');setState(null);setSelected('seyeon');activeRef.current=newId();setActive(activeRef.current)}
   setOwner(id);
   const next=await service.state(id);if(seq!==epoch.current)return;
   setState(next);setNotice('');
   if(newOwner&&!pendingRef.current&&!next.threads.some(x=>x.id===activeRef.current)){const a=next.threads[0]?.id??activeRef.current;activeRef.current=a;setActive(a)}
  }catch(e){if(seq===epoch.current){setSessionError(true);setState(null);setNotice(errorText[freeChatErrorCode(e)]??'대화를 불러오지 못했습니다. 다시 시도해 주세요.')}}
  finally{if(seq===epoch.current)setLoading(false)}
 },[]);
 useEffect(()=>subscribeMobileSubjectCredentialChangesV1(()=>{clear();void reload()}),[clear,reload]);
 useFocusEffect(useCallback(()=>{void reload()},[reload]));
 const thread=state?.threads.find(x=>x.id===active)??noThread;
 const blocked=busy||loading||pending!==null;
 const openLogin=useCallback(()=>{setGuestDismissed(true);router.push('/my')},[]);
 const advanceCoach=useCallback(()=>{if(coach==='character'){if(!blocked)openPeople()}else if(coach==='credits')setCoach('history');else if(coach==='history'){openHistoryDemo()}else if(coach==='composer'&&state){dismissIntro();inputRef.current?.focus()}},[coach,blocked,openPeople,openHistoryDemo,state!==null,dismissIntro]);
 const setGlobalOverlay=guideLayer?.setOverlay;
 const overlay=useMemo(()=>coachFocused&&state!==null&&coach!==null&&coach!=='people'&&coach!=='historyDemo'&&dialog===null&&frame?<MobileChatCoachmark stage={coach} viewport={frame} target={targetRect} answerCredits={state?.creditPolicy.answerCredits??10} hasComposer={state!==null} onNext={advanceCoach} onSkip={dismissIntro}/>:null,[coachFocused,coach,dialog,frame,targetRect,state?.creditPolicy.answerCredits,state!==null,advanceCoach,dismissIntro]);
 useEffect(()=>{setGlobalOverlay?.(overlay);return()=>setGlobalOverlay?.(null)},[setGlobalOverlay,overlay]);
 const send=async()=>{
  if(!owner||!state||lock.current||loading)return;
  const text=pending?.text??draft.trim();if(!text)return;
  const seq=epoch.current;let request:FreeChatRequest;
  try{request=reuseFreeChatRequest(pendingRef.current,activeRef.current,selected,text,newId)}catch{return}
  lock.current=true;setBusy(true);setPending(request);pendingRef.current=request;setDraft('');setNotice('');
  try{
   const result=await service.turn(owner,request);if(seq!==epoch.current)return;
   setState(prev=>prev?{...prev,balance:result.balance,threads:[result.thread,...prev.threads.filter(x=>x.id!==result.thread.id)]}:prev);
   pendingRef.current=null;setPending(null);
  }catch(e){
   if(seq!==epoch.current)return;const code=freeChatErrorCode(e);
   if(isConfirmedFreeChatRejection(code)){pendingRef.current=null;setPending(null);setDraft(text)}
   setNotice(errorText[code]??'답변을 연결하지 못했습니다. 같은 요청을 다시 확인하면 중복 차감되지 않습니다.');
  }finally{if(seq===epoch.current){lock.current=false;setBusy(false)}}
 };
 const change=async(action:'rename'|'delete',target:FreeChatThread,rename='')=>{
  if(!owner||!state||blocked||lock.current)return;const seq=epoch.current;lock.current=true;setBusy(true);
  try{const next=action==='rename'?await service.rename(owner,target.id,rename.trim()):await service.remove(owner,target.id);if(seq!==epoch.current)return;setState(next);if(action==='delete'&&activeRef.current===target.id)selectThread(newId());setDialog(null);setTitle('');setEdit(null)}catch(e){if(seq===epoch.current)setNotice(errorText[freeChatErrorCode(e)]??'기록을 변경하지 못했습니다. 다시 시도해 주세요.')}finally{if(seq===epoch.current){lock.current=false;setBusy(false)}}
 };
 const button=(label:string,onPress:()=>void,disabled=false,onLayout?:(event:LayoutChangeEvent)=>void,ref?:import('react').RefObject<View|null>)=> <Pressable ref={ref} accessibilityRole="button" onLayout={onLayout} disabled={disabled} onPress={onPress} style={[styles.button,{borderColor:colors.border,opacity:disabled?.5:1}]}><Text style={{color:colors.ink,fontWeight:'700',fontSize:13}}>{label}</Text></Pressable>;
 const avatar=(p:FreeChatPerson,size:number)=> <Image source={art[p]} accessible={false} style={{width:size,height:size,borderRadius:size/2}} resizeMode="cover"/>;
 return <KeyboardAvoidingView style={[styles.root,{backgroundColor:colors.canvas}]} behavior={Platform.OS==='ios'?'padding':undefined}>
  <View style={[styles.bar,{borderColor:colors.border,backgroundColor:colors.surface}]}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('캐릭터 변경')} ref={personRef} onLayout={measureTarget} disabled={!state||blocked} onPress={openPeople} style={styles.person}>{avatar(selected,42)}<View><MobileBrandTitle style={{fontSize:19,color:colors.ink}}>{name(selected)} ▾</MobileBrandTitle><Text style={{color:colors.muted,fontSize:11}}>{t('캐릭터 변경')}</Text></View></Pressable>
   <Pressable accessibilityRole="button" ref={creditsRef} onLayout={measureTarget} disabled={!state||blocked||coach==='credits'} onPress={()=>{if(coach!=='credits')setDialog('credits')}} style={[styles.button,{borderColor:colors.border}]}><Text style={{color:colors.gold,fontWeight:'800'}}>{state?state.balance.toLocaleString(locale)+' '+t('크레딧'):'—'}</Text></Pressable>
  </View>
  <View style={[styles.actions,{borderColor:colors.border}]}>{button(t('대화 기록'),()=>{if(coach==='history')openHistoryDemo();else setDialog('history')},!state||blocked,measureTarget,historyRef)}{button('+ '+t('새 대화'),()=>selectThread(newId()),!state||blocked)}</View>
  <ScrollView ref={scroll} style={{flex:1}} contentContainerStyle={styles.content} onContentSizeChange={()=>scroll.current?.scrollToEnd({animated:false})} keyboardShouldPersistTaps="handled">
   {loading?<ActivityIndicator color={colors.navy}/>:!owner&&!sessionError?<View style={styles.empty}><MobileBrandTitle style={{fontSize:23,color:colors.ink}}>{t('로그인 후 대화하기')}</MobileBrandTitle><Text style={{color:colors.muted,textAlign:'center'}}>{t('대화 기록과 크레딧은 계정에 저장됩니다.')}</Text>{button(t('로그인'),openLogin)}</View>:!state?<View style={styles.empty}><Text style={{color:colors.seal,textAlign:'center'}}>{t(notice)}</Text>{button(t('다시 시도'),()=>void reload())}</View>:null}
   {state&&!thread.messages.length&&!pending&&<View style={styles.empty}>{avatar(selected,88)}<MobileBrandTitle style={{color:colors.ink,fontSize:22,textAlign:'center'}}>{name(selected)}{locale==='ko-KR'?'에게 무엇이든 물어보세요':' · '+t('대화')}</MobileBrandTitle><Text style={{color:colors.muted,textAlign:'center',lineHeight:22}}>{t('궁금한 점을 편하게 이야기해 주세요.')}</Text></View>}
   {state&&thread.messages.map((m,i)=><View key={i} style={m.role==='user'?styles.userRow:styles.replyRow}>{m.role==='assistant'&&avatar(m.char,32)}<View style={[styles.bubble,{backgroundColor:colors.surface,borderColor:colors.border,borderWidth:1}]}>{m.role==='assistant'&&<Text style={{color:colors.gold,fontWeight:'700',marginBottom:5}}>{name(m.char)}</Text>}<Text selectable style={{color:colors.ink,fontSize:16,lineHeight:25,fontWeight:'500'}}>{m.text}</Text>{m.engineHash&&<Text style={{color:colors.muted,fontSize:11,marginTop:7}}>{t('명하 명식 기반 답변')}</Text>}</View></View>)}
   {pending&&<View style={styles.userRow}><View style={[styles.bubble,{backgroundColor:colors.surface,borderColor:colors.border,borderWidth:1}]}><Text style={{color:colors.ink,fontSize:16,lineHeight:24,fontWeight:'500'}}>{pending.text}</Text></View></View>}
   {busy&&<View style={styles.actions}><ActivityIndicator color={colors.navy}/><Text style={{color:colors.muted}}>{t('답변을 준비하고 있습니다…')}</Text></View>}
   {state&&notice!==''&&<Text style={{color:colors.seal,lineHeight:21,textAlign:'center'}}>{t(notice)}</Text>}
  </ScrollView>
  {state&&<View style={[styles.composer,{borderColor:colors.border,backgroundColor:colors.surface}]}>
   {pending&&!busy?button(t('같은 요청 다시 확인'),()=>void send()):<><TextInput ref={inputRef} onLayout={measureTarget} onFocus={()=>{if(coach==='composer')dismissIntro()}} editable={!busy&&!pending&&!loading} value={draft} onChangeText={setDraft} multiline maxLength={2000} placeholder={t('궁금한 이야기를 입력하세요')} placeholderTextColor={colors.muted} style={[styles.input,{color:colors.ink,borderColor:colors.border}]}/><Pressable accessibilityRole="button" accessibilityLabel={t('보내기')} disabled={!draft.trim()||blocked} onPress={()=>void send()} style={[styles.send,{backgroundColor:colors.navy,opacity:!draft.trim()||blocked?.45:1}]}><Text style={{color:colors.canvas,fontSize:20,fontWeight:'800'}}>↑</Text></Pressable></>}
  </View>}
  <MobileChatGuestInvite visible={guestInvite} onDismiss={()=>setGuestDismissed(true)} onLogin={openLogin}/>
  <MobileFadeModal retainOnClose transparent visible={dialog!==null} animationType="fade" onRequestClose={()=>{if(busy)return;if(coach==='people'||coach==='historyDemo')skipPeople();else setDialog(null)}}>
   <View style={styles.overlay}>{coach==='people'&&dialog==='people'&&<MobileChatCoachControls top={8} onNext={advancePeople} onSkip={skipPeople}/>}
   {coach==='historyDemo'&&dialog==='history-demo'&&<MobileChatCoachControls top={8} onNext={advanceHistoryDemo} onSkip={skipPeople}/>}
    {dialog==='credits'&&<Pressable testID="credits-backdrop" accessibilityRole="button" accessibilityLabel={t('닫기')} disabled={busy} onPress={()=>setDialog(null)} style={StyleSheet.absoluteFill}/>}<View style={[styles.sheet,(coach==='people'&&dialog==='people'||coach==='historyDemo'&&dialog==='history-demo')&&{marginTop:44},dialog==='credits'&&styles.creditSheet,{backgroundColor:colors.surface,borderColor:colors.border}]}>
   <View style={styles.sheetHead}><MobileBrandTitle style={{fontSize:22,color:colors.ink}}>{t(dialog==='people'?'캐릭터 변경':(dialog==='history'||dialog==='history-demo')?'대화 기록':dialog==='rename'?'대화 제목 수정':'크레딧')}</MobileBrandTitle>{button(t('닫기'),dialog==='people'?advancePeople:dialog==='history-demo'?advanceHistoryDemo:()=>setDialog(null),busy)}</View>
   {coach==='people'&&dialog==='people'&&<MobileChatPeopleGuide/>}
   <ScrollView ref={peopleScroll} onTouchStart={()=>{peopleTouched.current=true}} onScrollBeginDrag={()=>{peopleTouched.current=true}} keyboardShouldPersistTaps="handled" style={{maxHeight:coach==='people'&&dialog==='people'?300:480}}>
   {dialog==='people'&&FREE_CHAT_PEOPLE.map(p=><Pressable key={p} onPress={()=>{setSelected(p);advancePeople()}} accessibilityRole="button" accessibilityState={{selected:p===selected}} style={[styles.row,{borderColor:colors.border}]}>{avatar(p,44)}<Text style={{flex:1,color:colors.ink,fontSize:17}}>{name(p)}</Text><Text style={{color:colors.gold}}>{p===selected?'✓':''}</Text></Pressable>)}
   {dialog==='history-demo'&&<MobileChatHistoryExample onAdvance={advanceHistoryDemo}/>}
   {dialog==='history'&&state?.threads.map(th=><View key={th.id} style={[styles.row,{borderColor:colors.border}]}><Pressable style={{flex:1,minHeight:42,justifyContent:'center'}} onPress={()=>{selectThread(th.id);setDialog(null)}}><Text style={{color:colors.ink,fontWeight:th.id===active?'800':'500'}} numberOfLines={2}>{th.label}</Text></Pressable>{button(t('수정'),()=>{setEdit(th);setTitle(th.label);setDialog('rename')},busy)}{button(t('삭제'),()=>Alert.alert(t('대화 삭제'),t('삭제한 대화는 복구할 수 없습니다.'),[{text:t('취소'),style:'cancel'},{text:t('삭제'),style:'destructive',onPress:()=>void change('delete',th)}]),busy)}</View>)}
   {dialog==='history'&&!state?.threads.length&&<Text style={{color:colors.muted,padding:15}}>{t('저장된 대화가 없습니다.')}</Text>}
   {dialog==='rename'&&edit&&<View style={{gap:12}}><TextInput value={title} onChangeText={setTitle} maxLength={80} style={[styles.input,{color:colors.ink,borderColor:colors.border}]}/>{button(t('저장'),()=>void change('rename',edit,title),!title.trim()||busy)}</View>}
   {dialog==='credits'&&state&&<View style={styles.creditBody}>
    <View style={[styles.creditBalance,{backgroundColor:theme==='dark'?'#1D2B33':'#F1E9DA',borderColor:theme==='dark'?'#41515A':'#E6D6BE'}]}>
     <Text style={[styles.creditEyebrow,{color:colors.gold}]}>{t('보유 크레딧')}</Text>
     <View style={styles.creditBalanceLine}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.7} style={[styles.creditNumber,{color:colors.ink}]}>{state.balance.toLocaleString(locale)}</Text><Text style={[styles.creditUnit,{color:colors.muted}]}>{t('크레딧')}</Text></View>
     <Text style={[styles.creditRate,{color:colors.muted}]}>{t('대화 1회')}: {state.creditPolicy.answerCredits} {t('크레딧')}</Text>
    </View>
    <Text style={[styles.creditSectionTitle,{color:colors.ink}]}>{t('크레딧 구매')}</Text>
    <View style={[styles.creditOptions,{borderColor:colors.border}]}>{state.creditPolicy.packages.map((p,i)=><View key={p.credits} style={[styles.creditOption,i>0&&{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:colors.border}]}><View style={styles.creditOptionLabel}><Text style={[styles.creditOptionAmount,{color:colors.ink}]}>{p.credits.toLocaleString(locale)}</Text><Text style={[styles.creditUnit,{color:colors.muted}]}>{t('크레딧')}</Text></View><Text style={[styles.creditOptionPrice,{color:colors.gold}]}>{p.priceKrw.toLocaleString(locale)} {t('원')}</Text></View>)}</View>
    <View style={[styles.creditUnavailable,{backgroundColor:theme==='dark'?'#223038':'#EEE6DA'}]}><Text style={[styles.creditUnavailableText,{color:colors.muted}]}>{t('크레딧 구매는 준비 중입니다.')}</Text></View>
   </View>}
   </ScrollView>
   {dialog&&(dialog==='rename'||dialog==='history')&&notice!==''&&<Text style={{color:colors.seal}}>{t(notice)}</Text>}
   </View></View>
  </MobileFadeModal>
 </KeyboardAvoidingView>
}
const styles=StyleSheet.create({root:{flex:1},bar:{paddingHorizontal:16,paddingVertical:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:StyleSheet.hairlineWidth},person:{flexDirection:'row',alignItems:'center',gap:10},button:{minHeight:40,justifyContent:'center',paddingHorizontal:10,borderRadius:9,borderWidth:1},actions:{flexDirection:'row',gap:8,alignItems:'center',paddingHorizontal:12,paddingVertical:8,borderBottomWidth:StyleSheet.hairlineWidth},content:{flexGrow:1,padding:16,gap:18},empty:{alignItems:'center',justifyContent:'center',flex:1,padding:20,gap:15},replyRow:{flexDirection:'row',gap:10,alignItems:'flex-start'},userRow:{alignItems:'flex-end'},bubble:{maxWidth:'87%',paddingHorizontal:12,paddingVertical:10,borderRadius:13,flexShrink:1},composer:{flexDirection:'row',alignItems:'flex-end',gap:10,padding:12,borderTopWidth:1},input:{flex:1,minHeight:46,maxHeight:135,borderRadius:12,borderWidth:1,paddingHorizontal:12,paddingVertical:10,fontSize:16,fontWeight:'500'},send:{width:46,height:46,borderRadius:12,alignItems:'center',justifyContent:'center'},overlay:{flex:1,backgroundColor:'#0008',alignItems:'center',justifyContent:'center',padding:18},sheet:{width:'100%',maxWidth:500,borderRadius:15,borderWidth:1,padding:16,gap:12},sheetHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},creditSheet:{borderRadius:19,padding:20,gap:15},creditBody:{gap:14},creditBalance:{borderWidth:1,borderRadius:12,padding:15,gap:6},creditEyebrow:{fontSize:13,fontWeight:'700'},creditBalanceLine:{flexDirection:'row',alignItems:'baseline',gap:6},creditNumber:{fontSize:30,lineHeight:38,fontWeight:'800',letterSpacing:-.7,flexShrink:1,fontVariant:['tabular-nums']},creditUnit:{fontSize:13,fontWeight:'600'},creditRate:{fontSize:13,lineHeight:19,fontWeight:'500'},creditSectionTitle:{fontSize:15,fontWeight:'700',marginTop:1},creditOptions:{borderRadius:12,borderWidth:1,overflow:'hidden'},creditOption:{minHeight:54,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:14,gap:10},creditOptionLabel:{flexDirection:'row',alignItems:'baseline',gap:5,flex:1},creditOptionAmount:{fontSize:18,fontWeight:'700',fontVariant:['tabular-nums']},creditOptionPrice:{fontSize:16,fontWeight:'700',fontVariant:['tabular-nums']},creditUnavailable:{paddingVertical:11,paddingHorizontal:12,borderRadius:9,alignItems:'center'},creditUnavailableText:{fontSize:13,lineHeight:19,fontWeight:'600',textAlign:'center'},row:{minHeight:62,borderBottomWidth:StyleSheet.hairlineWidth,flexDirection:'row',alignItems:'center',gap:9,paddingVertical:8}});
