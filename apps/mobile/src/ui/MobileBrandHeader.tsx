import { useState } from 'react';
import { Image, ImageBackground, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useMobileTheme } from './mobile-theme';
import { useMobileUiLocale } from './mobile-ui-locale';
import { MobileBrandTitle } from './MobileBrandType';
import type { MobileUiLocale } from './mobile-ui-copy';
const options:readonly {value:MobileUiLocale,label:string}[]=[{value:'ko-KR',label:'한국어'},{value:'en-US',label:'English'},{value:'ja-JP',label:'日本語'},{value:'zh-TW',label:'繁體中文'},{value:'zh-CN',label:'简体中文'}];
const art={light:require('../../assets/brand/header-light.webp'),dark:require('../../assets/brand/header-dark.webp')};
const icons={light:require('../../assets/brand/nav-light.png'),dark:require('../../assets/brand/nav-dark.png'),language:require('../../assets/brand/nav-language.png')};
export function MobileBrandHeader(){
 const {theme,colors,setTheme}=useMobileTheme();const {t,locale,setLocale}=useMobileUiLocale();const [show,setShow]=useState(false);
 const iconColor=theme==='dark'?'#f1e4d2':'#523e34';
 return <ImageBackground source={art[theme]} resizeMode="stretch" style={[s.header,{backgroundColor:colors.surface,borderColor:colors.border}]}>
  <Pressable accessibilityRole="button" accessibilityLabel={t('명하 홈')} onPress={()=>router.push('/')} style={s.brand}>
   <View><MobileBrandTitle style={[s.word,{color:colors.ink}]}>명하</MobileBrandTitle><Text style={[s.roman,{color:colors.muted}]}>MyeongHa</Text></View>
   <View style={[s.seal,{borderColor:colors.seal}]}><Text style={[s.sealText,{color:colors.seal}]}>命{ '\n' }河</Text></View>
  </Pressable>
  <View style={s.buttons}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('화면 테마 전환')} onPress={()=>setTheme(theme==='light'?'dark':'light')} style={[s.control,{borderColor:colors.border}]}><Image source={icons[theme==='light'?'dark':'light']} style={[s.icon,{tintColor:iconColor}]} accessible={false}/></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={t('언어 선택')} onPress={()=>setShow(true)} style={[s.control,{borderColor:colors.border}]}><Image source={icons.language} style={[s.icon,{tintColor:iconColor}]} accessible={false}/></Pressable>
  </View>
  <Modal visible={show} animationType="fade" transparent onRequestClose={()=>setShow(false)}><Pressable onPress={()=>setShow(false)} style={s.scrim}><View style={[s.sheet,{backgroundColor:colors.surface,borderColor:colors.border}]}>{options.map(o=><Pressable key={o.value} accessibilityRole="radio" accessibilityState={{selected:locale===o.value}} onPress={()=>{setLocale(o.value);setShow(false)}} style={s.locale}><Text numberOfLines={1} style={{color:colors.ink,fontSize:16,fontWeight:locale===o.value?'700':'500',flex:1}}>{o.label}</Text><Text style={{color:colors.gold}}>{locale===o.value?'✓':''}</Text></Pressable>)}</View></Pressable></Modal>
 </ImageBackground>
}
const s=StyleSheet.create({header:{minHeight:70,paddingHorizontal:20,paddingVertical:10,borderBottomWidth:StyleSheet.hairlineWidth,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},brand:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44},word:{fontSize:26,lineHeight:32,letterSpacing:1},roman:{fontSize:10,letterSpacing:1.4,marginTop:1},seal:{borderWidth:1,borderRadius:3,minWidth:21,paddingVertical:3,paddingHorizontal:4,alignItems:'center'},sealText:{fontSize:11,lineHeight:14,fontWeight:'600',textAlign:'center'},buttons:{flexDirection:'row',gap:10},control:{width:43,height:43,borderWidth:1,borderRadius:24,alignItems:'center',justifyContent:'center'},icon:{width:25,height:25,resizeMode:'contain'},scrim:{flex:1,backgroundColor:'#11151c88',justifyContent:'center',padding:32},sheet:{borderWidth:1,borderRadius:16,padding:12},locale:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:15}});
