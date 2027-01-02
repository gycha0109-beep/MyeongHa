import {Pressable,StyleSheet,Text,View,type LayoutRectangle} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useMobileTheme} from '@/ui/mobile-theme';
import {useMobileUiLocale} from '@/ui/mobile-ui-locale';

export type ChatCoachStage='character'|'people'|'credits'|'history'|'historyDemo'|'composer';
const copy={
 'ko-KR':{character:'대화 상대 선택',characterBody:'여기를 누르면 이야기하고 싶은 캐릭터를 고를 수 있어요.',open:'캐릭터 목록 보기',people:'여기서 선택하세요',peopleBody:'목록을 위아래로 움직여 원하는 상대를 찾아보세요.',credits:'크레딧으로 대화할 수 있습니다',creditBody:'답변을 받을 때마다 {n}크레딧이 차감돼요. 여기서 남은 크레딧을 확인할 수 있어요.',history:'지난 대화 다시 보기',historyBody:'대화 기록을 눌러 이전에 나눈 이야기를 다시 볼 수 있어요.',composer:'궁금한 걸 입력해 보세요.',composerBody:'입력창을 직접 눌러 대화를 시작하세요.',loginBody:'로그인하면 이 단계에서 실제 질문 입력창을 안내해 드려요.',next:'다음',skip:'건너뛰기',finish:'확인'},
 'en-US':{character:'Choose a character',characterBody:'Tap here to choose who you want to talk with.',open:'View characters',people:'Choose here',peopleBody:'Scroll the list to find the person you want to talk with.',credits:'Chat using credits',creditBody:'Each answer uses {n} credits. You can see your remaining balance here.',history:'Find past conversations',historyBody:'Tap chat history to revisit previous conversations.',composer:'Type your question',composerBody:'Tap the input to begin your conversation.',loginBody:'Sign in and return to see the real question input.',next:'Next',skip:'Skip',finish:'Done'},
 'ja-JP':{character:'話し相手を選ぶ',characterBody:'ここを押すと、会話したいキャラクターを選べます。',open:'一覧を見る',people:'ここから選ぶ',peopleBody:'一覧を上下にスクロールして相手を選んでください。',credits:'クレジットで会話する',creditBody:'回答1回につき{n}クレジットが消費されます。ログイン後に残高を確認できます。',history:'過去の会話を見る',historyBody:'会話履歴から以前の会話を確認できます。',composer:'質問を入力してみましょう',composerBody:'入力欄を押して会話を始めてください。',loginBody:'ログイン後に実際の入力欄をご案内します。',next:'次へ',skip:'スキップ',finish:'完了'},
 'zh-CN':{character:'选择对话角色',characterBody:'点击这里，选择你想交流的角色。',open:'查看角色',people:'在这里选择',peopleBody:'上下滑动列表，找到想交流的角色。',credits:'使用积分对话',creditBody:'每次回答消耗{n}积分。登录后可在这里查看余额。',history:'查看历史对话',historyBody:'点击对话记录查看之前的交流。',composer:'输入您的问题',composerBody:'点击输入框开始对话。',loginBody:'登录后将继续介绍实际输入框。',next:'下一步',skip:'跳过',finish:'完成'},
 'zh-TW':{character:'選擇對話角色',characterBody:'點擊這裡，選擇你想交流的角色。',open:'查看角色',people:'在這裡選擇',peopleBody:'上下滑動清單，找到想交流的角色。',credits:'使用點數對話',creditBody:'每次回答消耗{n}點數。你可以在此查看餘額。',history:'查看歷史對話',historyBody:'點擊對話紀錄查看之前的交流。',composer:'輸入您的問題',composerBody:'點擊輸入框開始對話。',loginBody:'登入後將繼續介紹實際輸入框。',next:'下一步',skip:'略過',finish:'完成'},
} as const;
export function offsetCoachRect(inner:LayoutRectangle|null,outer:LayoutRectangle|null):LayoutRectangle|null{
 return inner&&outer?{x:inner.x+outer.x,y:inner.y+outer.y,width:inner.width,height:inner.height}:null;
}
export function MobileChatCoachmark({stage,target,viewport,answerCredits,hasComposer,onNext,onSkip}:{stage:Exclude<ChatCoachStage,'people'|'historyDemo'>;target:LayoutRectangle|null;viewport:LayoutRectangle|null;answerCredits:number;hasComposer:boolean;onNext:()=>void;onSkip:()=>void}){
 const {colors,theme}=useMobileTheme(),{locale}=useMobileUiLocale(),c=copy[locale]??copy['ko-KR'];
 if(!viewport||viewport.width<=0||viewport.height<=0)return null;
 if(!target)return <View pointerEvents="box-none" style={StyleSheet.absoluteFill}><MobileChatCoachControls top={8} onNext={onNext} onSkip={onSkip}/></View>;
 const margin=5,x=Math.max(0,target.x-margin),y=Math.max(0,target.y-margin),right=Math.min(viewport.width,target.x+target.width+margin),bottom=Math.min(viewport.height,target.y+target.height+margin);
 const n=stage==='character'?1:stage==='credits'?2:stage==='history'?3:4;
 const heading=stage==='character'?c.character:stage==='credits'?c.credits:stage==='history'?c.history:c.composer;
 const body=stage==='character'?c.characterBody:stage==='credits'?c.creditBody.replace('{n}',answerCredits.toLocaleString(locale)):stage==='history'?c.historyBody:hasComposer?c.composerBody:c.loginBody;
 const rects=[{left:0,top:0,width:viewport.width,height:y},{left:0,top:bottom,width:viewport.width,height:Math.max(0,viewport.height-bottom)},{left:0,top:y,width:x,height:bottom-y},{left:right,top:y,width:Math.max(0,viewport.width-right),height:bottom-y}];
 return <View testID="chat-coachmark" pointerEvents="box-none" style={StyleSheet.absoluteFill}>
  {rects.map((r,i)=><View key={i} pointerEvents="none" style={[s.dim,r]}/>)}
  {stage==='credits'&&<Pressable accessibilityRole="button" accessibilityLabel={heading} testID="chat-coach-credit-information" onPress={onNext} style={{position:'absolute',left:x,top:y,width:right-x,height:bottom-y}}/>}
  {(stage==='character'||stage==='history'||stage==='composer')&&<Pressable accessibilityRole="button" accessibilityLabel={heading} testID="chat-coach-target" onPress={onNext} style={{position:'absolute',left:x,top:y,width:right-x,height:bottom-y}}/>}
   <View pointerEvents="none" style={[s.highlight,{left:x,top:y,width:right-x,height:bottom-y,borderColor:theme==='dark'?'#F7EFE5':'#FFFFFF'}]}/>
  <View pointerEvents="auto" style={[s.callout,{top:stage==='composer'&&hasComposer?Math.max(8,y-145):Math.min(bottom+13,Math.max(8,viewport.height-180)),backgroundColor:colors.surface,borderColor:colors.gold}]}>
   <Text style={[s.kicker,{color:colors.gold}]}>{String(n).padStart(2,'0')} / 04</Text>
   <Text accessibilityRole="header" style={[s.title,{color:colors.ink}]}>{heading}</Text>
   <Text style={[s.body,{color:colors.muted}]}>{body}</Text>

  </View>
  <MobileChatCoachControls top={8} onNext={onNext} onSkip={onSkip}/>
 </View>;
}
export function MobileChatPeopleGuide(){
 const {colors}=useMobileTheme(),{locale}=useMobileUiLocale(),c=copy[locale]??copy['ko-KR'];
 return <View testID="chat-people-guide" style={[s.inline,{borderColor:colors.gold,backgroundColor:colors.canvas}]}>
  <Text style={[s.kicker,{color:colors.gold}]}>01 / 04</Text><Text accessibilityRole="header" style={[s.title,{color:colors.ink}]}>{c.people}</Text><Text style={[s.body,{color:colors.muted}]}>{c.peopleBody}</Text>

 </View>;
}
export function MobileChatCoachControls({top,onNext,onSkip}:{top?:number;onNext:()=>void;onSkip:()=>void}){
 const {colors}=useMobileTheme(),{locale}=useMobileUiLocale(),c=copy[locale]??copy['ko-KR'];const insets=useSafeAreaInsets();
 return <View testID="chat-coach-controls" pointerEvents="box-none" style={[s.controls,{top:top??Math.max(10,insets.top+4)}]}><Pressable accessibilityRole="button" testID="chat-coach-skip" onPress={onSkip} style={[s.skip,{backgroundColor:'#101B24',borderColor:'#E8DED0'}]}><Text style={{color:'#F7EFE5',fontSize:13,fontWeight:'700'}}>{c.skip}</Text></Pressable><Pressable accessibilityRole="button" testID="chat-coach-next" onPress={onNext} style={[s.next,{backgroundColor:'#F7EFE5'}]}><Text style={{color:'#172838',fontSize:14,fontWeight:'700'}}>{c.next} →</Text></Pressable></View>;
}
const s=StyleSheet.create({
 dim:{position:'absolute',backgroundColor:'rgba(9,20,26,.66)'},
 highlight:{position:'absolute',borderWidth:2,borderRadius:12},
 callout:{position:'absolute',left:14,right:14,borderWidth:1,borderRadius:15,padding:16,gap:7,elevation:7},
 inline:{borderWidth:1,borderRadius:10,padding:12,gap:5},
 kicker:{fontSize:11,fontWeight:'700',letterSpacing:1},title:{fontSize:18,lineHeight:25,fontWeight:'700'},body:{fontSize:14,lineHeight:22},
 controls:{position:'absolute',right:12,flexDirection:'row',alignItems:'center',gap:8,zIndex:3},
 skip:{minHeight:44,paddingHorizontal:10,justifyContent:'center',alignItems:'center',borderRadius:8,borderWidth:1},next:{minHeight:44,paddingHorizontal:12,paddingVertical:8,borderRadius:9,justifyContent:'center',alignItems:'center'}
});
