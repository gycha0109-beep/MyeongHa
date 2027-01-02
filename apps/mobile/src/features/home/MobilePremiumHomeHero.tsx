import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { MobileBrandTitle } from '@/ui/MobileBrandType';
import { useMobileTheme } from '@/ui/mobile-theme';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';

const heroArt=require('../../../assets/brand/home-dark.webp');
const fade={light:require('../../../assets/brand/hero-fade-light.png'),dark:require('../../../assets/brand/hero-fade-dark.png')};
const copy = {
 'ko-KR':['나의 사주,','오늘의 이야기','내 사주 보기','기본 사주는 회원가입 없이 볼 수 있어요.'],
 'en-US':['My Saju,', 'Today’s story','View my Saju','View your basic chart without an account.'],
 'ja-JP':['私の四柱推命、','今日の物語','自分の命式を見る','基本命式は会員登録なしで確認できます。'],
 'zh-CN':['我的八字，','今日的故事','查看我的八字','无需注册即可查看基础命盘。'],
 'zh-TW':['我的八字，','今日的故事','查看我的八字','無需註冊即可查看基本命盤。'],
} as const;

export function MobilePremiumHomeHero(){
 const {theme,colors}=useMobileTheme();const {locale}=useMobileUiLocale();const dark=theme==='dark';
 const [line1,line2,action]=copy[locale]??copy['ko-KR'];
 const panel=dark?'#211b29':'#f8eee8', accent=dark?'#f2b7cb':'#762d48', text=dark?'#fff3ec':'#2c2030';
 return <View style={[s.hero,{backgroundColor:panel,borderColor:colors.border}]}>
  <Image source={heroArt} style={s.art} resizeMode="cover" accessible={false}/>
  <Image source={fade[theme]} resizeMode="stretch" style={s.fade} accessible={false}/>
  <View style={s.body}>
   <MobileBrandTitle accessibilityRole="header" style={[s.title,{color:text}]}>{line1}{'\n'}{line2}</MobileBrandTitle>
   <Pressable accessibilityRole="button" onPress={()=>router.push({pathname:'/reading',params:{intro:'home'}})} style={[s.button,{backgroundColor:dark?'#f3d5df':'#762d48'}]}>
    <Text style={[s.buttonText,{color:dark?'#3b2231':'#fff7f2'}]}>{action}</Text><Text style={{color:dark?'#3b2231':'#fff7f2',fontSize:19}}>→</Text>
   </Pressable>
  </View>
 </View>;
}
const s=StyleSheet.create({hero:{borderWidth:1,borderRadius:14,overflow:'hidden',position:'relative',minHeight:248},art:{position:'absolute',right:0,top:0,width:'90%',height:'100%'},fade:{position:'absolute',right:0,top:0,width:'100%',height:'100%'},body:{paddingHorizontal:20,paddingVertical:24,gap:12,justifyContent:'center',flexGrow:1},title:{fontSize:31,lineHeight:40,fontWeight:'700',letterSpacing:-.6,maxWidth:'90%',marginBottom:8},note:{fontSize:13,lineHeight:19,maxWidth:'86%'},button:{alignSelf:'flex-start',minHeight:46,minWidth:'63%',maxWidth:'100%',paddingVertical:10,paddingHorizontal:14,borderRadius:8,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12},buttonText:{fontSize:15,fontWeight:'700',flexShrink:1}});
