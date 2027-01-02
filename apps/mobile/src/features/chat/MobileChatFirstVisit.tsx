import {useEffect,useState} from 'react';
import {Image,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {MobileFadeModal} from '@/ui/MobileFadeModal';
import {MobileBrandTitle} from '@/ui/MobileBrandType';
import {useMobileTheme} from '@/ui/mobile-theme';
import {useMobileUiLocale} from '@/ui/mobile-ui-locale';

const portraits=[
 require('../../../../web/assets/characters/seyeon-portrait-v2.webp'),
 require('../../../../web/assets/characters/seorin-portrait-v2.webp'),
 require('../../../../web/assets/characters/baekheon-portrait-v2.webp')
];
const copy={
 'ko-KR':{heading:'명하와 나누는 이야기',aTitle:'대화 상대를 선택하세요',aBody:'상단의 캐릭터를 눌러 이야기하고 싶은 상대를 고르세요. 로그인 후 대화할 수 있어요.',names:['세연','서린','백헌'],bTitle:'크레딧으로 대화해요',bBody:'궁금한 이야기를 입력해 보내세요. 답변을 받을 때마다 크레딧이 차감돼요. 상단에서 잔액을, 대화 기록에서 이전 대화를 확인할 수 있어요.',cost:'답변 1회',credit:'크레딧',example:'궁금한 이야기를 입력하세요',history:'대화 기록',next:'다음',skip:'건너뛰기',finish:'대화 화면 보기',close:'닫기',step:'안내'},
 'en-US':{heading:'Talk with MyeongHa',aTitle:'Choose a character',aBody:'Tap the character at the top to choose who to talk with. Sign in to begin chatting.',names:['Seyeon','Seorin','Baekheon'],bTitle:'Chat using credits',bBody:'Type and send your question. Each answer uses credits. Check your balance at the top and past conversations in your chat history.',cost:'Per answer',credit:'credits',example:'Type your question',history:'Chat history',next:'Next',skip:'Skip',finish:'View chat',close:'Close',step:'Guide'},
 'ja-JP':{heading:'明河との会話',aTitle:'話し相手を選ぶ',aBody:'上部のキャラクターを押して相手を選んでください。ログインすると会話できます。',names:['セヨン','ソリン','ペクホン'],bTitle:'クレジットで会話する',bBody:'質問を入力して送信しましょう。回答ごとにクレジットが消費されます。残高は上部、過去の会話は履歴から確認できます。',cost:'回答1回',credit:'クレジット',example:'質問を入力',history:'会話履歴',next:'次へ',skip:'スキップ',finish:'会話画面へ',close:'閉じる',step:'案内'},
 'zh-CN':{heading:'与明河对话',aTitle:'选择对话角色',aBody:'点击顶部的角色，选择想交流的对象。登录后即可对话。',names:['世延','瑞麟','白宪'],bTitle:'使用积分对话',bBody:'输入并发送问题。每次获得回答都会消耗积分。可查看顶部余额及对话记录中的历史对话。',cost:'每次回答',credit:'积分',example:'输入您的问题',history:'对话记录',next:'下一步',skip:'跳过',finish:'查看对话',close:'关闭',step:'指南'},
 'zh-TW':{heading:'與明河對話',aTitle:'選擇對話角色',aBody:'點擊頂部的角色，選擇想交流的對象。登入後即可對話。',names:['世延','瑞麟','白憲'],bTitle:'使用點數對話',bBody:'輸入並送出問題。每次獲得回答都會消耗點數。可查看頂部餘額及對話紀錄中的歷史對話。',cost:'每次回答',credit:'點數',example:'輸入您的問題',history:'對話紀錄',next:'下一步',skip:'略過',finish:'查看對話',close:'關閉',step:'指南'},
} as const;
export function MobileChatFirstVisit({visible,onDismiss,answerCredits}:{visible:boolean;onDismiss:()=>void;answerCredits?:number}){
 const {colors,theme}=useMobileTheme(),{locale}=useMobileUiLocale(),{height,width,fontScale}=useWindowDimensions(),insets=useSafeAreaInsets();
 const c=copy[locale]??copy['ko-KR'];const [page,setPage]=useState(0);
 useEffect(()=>{if(visible)setPage(0)},[visible]);
 const last=page===1,compact=width<350||height<710||fontScale>1.3,dark=theme==='dark',line=dark?'#3E4D55':'#E4D7C7',buttonInk=dark?'#172838':'#FFFBF6';
 const cost=answerCredits!==undefined?answerCredits.toLocaleString(locale)+' '+c.credit:c.credit;
 return <MobileFadeModal visible={visible} transparent statusBarTranslucent onRequestClose={onDismiss}>
  <View style={[s.backdrop,{paddingTop:Math.max(insets.top,12),paddingBottom:Math.max(insets.bottom,12),paddingHorizontal:compact?12:18}]}>
   <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={onDismiss}/>
   <View accessibilityViewIsModal style={[s.panel,{maxHeight:Math.max(250,height-insets.top-insets.bottom-24),backgroundColor:colors.surface,borderColor:colors.border,paddingHorizontal:compact?18:24}]}>
    <View style={s.top}><View style={{gap:8}}><Text style={[s.kicker,{color:colors.gold}]}>{c.step}  0{page+1} / 02</Text><View style={s.progress} accessible={false}>{[0,1].map(i=><View key={i} style={[s.segment,{backgroundColor:i<=page?colors.gold:line}]}/>)}</View></View><Pressable accessibilityRole="button" accessibilityLabel={c.close} testID="chat-intro-close" onPress={onDismiss} style={[s.close,{borderColor:line}]}><Text style={{color:colors.muted,fontSize:24}}>×</Text></Pressable></View>
    <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
     <View style={{gap:7}}><Text style={[s.heading,{color:colors.muted}]}>{c.heading}</Text><MobileBrandTitle accessibilityRole="header" style={[s.title,{color:colors.ink,fontSize:compact?23:26,lineHeight:compact?33:37}]}>{last?c.bTitle:c.aTitle}</MobileBrandTitle></View>
     {last?<View style={[s.preview,{backgroundColor:colors.canvas,borderColor:line}]} accessible={false}><View style={[s.cost,{backgroundColor:colors.surface,borderColor:line}]}><Text style={{color:colors.muted,fontSize:12,fontWeight:'600'}}>{c.cost}</Text><Text style={{color:colors.gold,fontSize:24,fontWeight:'700'}}>{cost}</Text></View><View style={[s.example,{borderColor:line,backgroundColor:colors.surface}]}><Text style={{color:colors.muted,flex:1,fontSize:13}}>{c.example}</Text><View style={[s.send,{backgroundColor:colors.navy}]}><Text style={{color:buttonInk,fontSize:19}}>↑</Text></View></View><Text style={{color:colors.muted,textAlign:'center',fontSize:12}}>{c.history}</Text></View>:<View style={[s.preview,{backgroundColor:colors.canvas,borderColor:line}]} accessible={false}><View style={s.cards}>{portraits.map((art,i)=><View style={[s.card,{borderColor:line,backgroundColor:colors.surface}]} key={i}><Image source={art} style={{width:'100%',height:compact?76:114}} resizeMode="cover" accessible={false}/><Text style={[s.cardLabel,{color:colors.ink}]}>{c.names[i]}</Text></View>)}</View></View>}
     <Text style={[s.body,{color:colors.muted}]}>{last?c.bBody:c.aBody}</Text>
    </ScrollView>
    <View style={[s.footer,{borderColor:line}]}><Pressable accessibilityRole="button" testID="chat-intro-next" onPress={last?onDismiss:()=>setPage(1)} style={[s.action,{backgroundColor:colors.navy}]}><Text style={[s.actionText,{color:buttonInk}]}>{last?c.finish:c.next}</Text><Text accessible={false} style={[s.arrow,{color:buttonInk}]}>→</Text></Pressable><Pressable accessibilityRole="button" testID="chat-intro-skip" onPress={onDismiss} style={s.skip}><Text style={{color:colors.muted,fontSize:14,fontWeight:'600'}}>{c.skip}</Text></Pressable></View>
   </View>
  </View>
 </MobileFadeModal>;
}
const s=StyleSheet.create({
 backdrop:{flex:1,backgroundColor:'rgba(11,21,26,0.72)',alignItems:'center',justifyContent:'center'},
 panel:{width:'100%',maxWidth:420,borderRadius:24,borderWidth:1,overflow:'hidden',paddingTop:18},
 top:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:18},
 kicker:{fontSize:12,fontWeight:'700',letterSpacing:1},progress:{flexDirection:'row',gap:5},segment:{height:3,width:31,borderRadius:2},close:{width:44,height:44,borderWidth:1,borderRadius:22,alignItems:'center',justifyContent:'center'},
 content:{gap:20,paddingBottom:20},heading:{fontSize:13,fontWeight:'500',lineHeight:20},title:{fontWeight:'700',letterSpacing:-.4},
 preview:{borderWidth:1,borderRadius:15,padding:12,gap:12},cards:{flexDirection:'row',gap:7},card:{flex:1,minWidth:0,borderWidth:1,borderRadius:8,overflow:'hidden'},cardLabel:{textAlign:'center',fontSize:12,fontWeight:'700',paddingVertical:8},
 cost:{alignItems:'center',gap:5,padding:12,borderWidth:1,borderRadius:8},example:{flexDirection:'row',alignItems:'center',gap:8,borderWidth:1,borderRadius:8,padding:8},send:{width:32,height:32,alignItems:'center',justifyContent:'center',borderRadius:7},
 body:{fontSize:15,lineHeight:25,letterSpacing:.1},footer:{borderTopWidth:StyleSheet.hairlineWidth,paddingTop:16,paddingBottom:7,gap:4},action:{minHeight:54,paddingHorizontal:44,paddingVertical:12,borderRadius:11,justifyContent:'center',alignItems:'center'},actionText:{fontSize:16,fontWeight:'700',textAlign:'center',lineHeight:23},arrow:{position:'absolute',right:17,fontSize:20},skip:{minHeight:44,alignItems:'center',justifyContent:'center'}
});
