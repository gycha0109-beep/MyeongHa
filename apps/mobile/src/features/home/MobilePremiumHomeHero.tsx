import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { MobileBrandTitle } from '@/ui/MobileBrandType';
import { useMobileTheme } from '@/ui/mobile-theme';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { syncedMobileCopy } from '@/ui/mobile-synced-copy';
const heroArt={light:require('../../../assets/brand/home-dark.webp'),dark:require('../../../assets/brand/home-dark.webp')};
const fade={light:require('../../../assets/brand/hero-fade-light.png'),dark:require('../../../assets/brand/hero-fade-dark.png')};
export function MobilePremiumHomeHero(){
 const {theme,colors}=useMobileTheme();const {locale}=useMobileUiLocale();const tr=(s:string)=>syncedMobileCopy(s,locale);const dark=theme==='dark';
 const panel=dark?'#211b29':'#f8eee8', accent=dark?'#f2b7cb':'#8b3f63', text=dark?'#fff3ec':'#2c2030';
 return <View style={[s.hero,{backgroundColor:panel,borderColor:colors.border}]}>
  <Image source={heroArt[theme]} style={[s.art,{opacity:dark?1:.7}]} resizeMode="cover" accessible={false}/>
  <Image source={fade[theme]} resizeMode="stretch" style={s.fade} accessible={false}/>
  <View style={s.body}>
   <Text style={[s.eyebrow,{color:accent}]}>{tr('흐르는 시간을, 더 나은 이야기로')}</Text>
   <MobileBrandTitle accessibilityRole="header" style={[s.title,{color:text}]}>{tr('요즘, 무엇이 가장')}<Text style={{color:accent}}>{'\n'+tr('궁금하세요?')}</Text></MobileBrandTitle>
   <View style={[s.copyPanel,{backgroundColor:dark?'#211b29dc':'#f8eee8e6'}]}><Text style={[s.subtitle,{color:colors.muted}]}>{tr('내 사주를 확인하고, 궁금한 주제의 전문 해설을 찾아보세요.')}</Text></View>
   <Pressable accessibilityRole="button" onPress={()=>router.push('/reading')} style={[s.button,{backgroundColor:dark?'#f3d5df':'#762d48'}]}><Text style={[s.buttonText,{color:dark?'#3b2231':'#fff7f2'}]}>{tr('내 사주 확인하기')}</Text><Text style={{color:dark?'#3b2231':'#fff7f2',fontSize:19}}>→</Text></Pressable>
   <Pressable accessibilityRole="button" onPress={()=>router.push('/records')} style={[s.button,{backgroundColor:dark?'#211b29e8':'#f8eee8e8',borderWidth:1,borderColor:colors.border}]}><Text style={[s.buttonText,{color:text}]}>{tr('내 해설서 보관함')}</Text><Text style={{color:accent,fontSize:19}}>↗</Text></Pressable>
  </View>
 </View>;
}
const s=StyleSheet.create({hero:{borderWidth:1,borderRadius:16,overflow:'hidden',position:'relative',minHeight:305},art:{position:'absolute',right:0,top:0,width:'78%',height:'100%'},fade:{position:'absolute',right:0,top:0,width:'78%',height:'100%'},body:{padding:20,gap:12},eyebrow:{fontSize:12,fontWeight:'700',letterSpacing:.2,maxWidth:'86%'},title:{fontSize:31,lineHeight:41,fontWeight:'700',letterSpacing:-.7,maxWidth:'95%'},copyPanel:{alignSelf:'flex-start',borderRadius:7,paddingVertical:5,paddingHorizontal:3,maxWidth:'94%'},subtitle:{fontSize:15,lineHeight:23,fontWeight:'500'},button:{alignSelf:'flex-start',minHeight:47,minWidth:'71%',maxWidth:'100%',paddingVertical:10,paddingHorizontal:14,borderRadius:8,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12},buttonText:{fontSize:15,fontWeight:'700',flexShrink:1}});
