import { router } from 'expo-router';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MobilePremiumHomeHero } from '@/features/home/MobilePremiumHomeHero';
import { MobileBrandTitle } from '@/ui/MobileBrandType';
import { useMobileHomeV1 } from '@/features/home/use-mobile-home';
import { useMobileTheme } from '@/ui/mobile-theme';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { MobileDailyZodiacFortune } from '@/features/home/MobileDailyZodiacFortune';

const talkIcon=require('../../../assets/brand/nav-talk.png');
const plum=require('../../../../web/home-v5-plum-corner.webp');
const chatCopy={
 'ko-KR':['대화','대화 시작하기','사주를 바탕으로 질문해 보세요.'],
 'en-US':['Conversation','Start a conversation','Ask a question based on your birth chart.'],
 'ja-JP':['会話','会話を始める','四柱推命をもとに気になることを聞いてみましょう。'],
 'zh-CN':['对话','开始对话','根据自己的命盘，聊聊想知道的事。'],
 'zh-TW':['對話','開始對話','根據自己的命盤，聊聊想知道的事。'],
} as const;

export default function HomeScreen() {
 const { colors,theme } = useMobileTheme();
 const { locale } = useMobileUiLocale();
 const [title,action,note]=chatCopy[locale]??chatCopy['ko-KR'];
 const { snapshot, refresh } = useMobileHomeV1();
 const dark=theme==='dark';
 return (
   <View style={[styles.safeArea,{backgroundColor:colors.canvas}]}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={snapshot.refreshing} onRefresh={()=>void refresh()} tintColor={colors.navy}/>}>
     <MobilePremiumHomeHero />
     <Pressable accessibilityRole="button" accessibilityLabel={action} onPress={()=>router.push('/chat')} style={[styles.feature,{backgroundColor:colors.surface,borderColor:colors.border}]}>
      <Image source={plum} style={[styles.plum,{opacity:dark?.35:.8}]} accessible={false}/>
      <Image source={talkIcon} style={[styles.art,{tintColor:colors.gold,opacity:dark?.85:.75}]} resizeMode="contain" accessible={false}/>
      <View style={styles.copy}>
       <MobileBrandTitle style={[styles.title,{color:colors.ink}]}>{title}</MobileBrandTitle>
       <Text style={{fontSize:13,lineHeight:19,color:colors.muted}}>{note}</Text>
       <View style={[styles.action,{backgroundColor:dark?'#f3d5df':'#762d48'}]}><Text style={[styles.actionText,{color:dark?'#3b2231':'#fff7f2'}]}>{action} →</Text></View>
      </View>
     </Pressable>
     <MobileDailyZodiacFortune snapshot={snapshot} onRefresh={refresh} homeFeature />
    </ScrollView>
   </View>
 );
}
const styles=StyleSheet.create({safeArea:{flex:1},content:{flexGrow:1,paddingHorizontal:20,paddingTop:16,paddingBottom:24,gap:16},feature:{minHeight:170,position:'relative',borderRadius:14,borderWidth:1,overflow:'hidden',justifyContent:'center'},plum:{position:'absolute',right:0,top:0,width:98,height:112,resizeMode:'contain'},art:{position:'absolute',right:20,bottom:16,width:83,height:83},copy:{paddingHorizontal:19,paddingVertical:18,gap:9,maxWidth:'72%'},title:{fontSize:25,lineHeight:33,fontWeight:'700'},action:{minHeight:40,paddingHorizontal:13,borderRadius:8,alignSelf:'flex-start',justifyContent:'center'},actionText:{fontSize:14,fontWeight:'700',flexShrink:1}});
