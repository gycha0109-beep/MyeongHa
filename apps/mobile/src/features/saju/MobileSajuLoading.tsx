import {useEffect,useRef} from 'react';
import {AccessibilityInfo,Animated,Easing,StyleSheet,View} from 'react-native';
import {MobileBrandTitle} from '@/ui/MobileBrandType';
import {useMobileTheme} from '@/ui/mobile-theme';
import {useMobileUiLocale} from '@/ui/mobile-ui-locale';

const copy={
 'ko-KR':'당신의 사주를 펼치고 있습니다…',
 'en-US':'Unfolding your Saju chart…',
 'ja-JP':'あなたの命式を開いています…',
 'zh-TW':'正在展開您的八字命盤…',
 'zh-CN':'正在展开您的八字命盘…',
} as const;

/** Native rendering of the production web saju-status loading CSS.
 * The web component uses CSS geometry rather than an image asset. */
export function MobileSajuLoading() {
 const {theme}=useMobileTheme();
 const {locale}=useMobileUiLocale();
 const dark=theme==='dark';
 const ring=dark?'#dcb781':'#b1824d';
 const track=dark?'#665744':'#d1bda5';
 const progress=useRef(new Animated.Value(0)).current;
 useEffect(()=>{
  let mounted=true;
  let animation:Animated.CompositeAnimation|null=null;
  const update=(reduced:boolean)=>{
   animation?.stop();animation=null;progress.setValue(0);
   if(!mounted||reduced)return;
   animation=Animated.loop(Animated.timing(progress,{toValue:1,duration:1800,easing:Easing.linear,useNativeDriver:true,isInteraction:false}));
   animation.start();
  };
  let changed=false;
  const subscription=AccessibilityInfo.addEventListener('reduceMotionChanged', value=>{changed=true;update(value);});
  void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(mounted&&!changed)update(value);}).catch(()=>undefined);
  return()=>{mounted=false;subscription.remove();animation?.stop();};
 },[progress]);
 return <View accessibilityRole="progressbar" accessibilityLabel={copy[locale]} accessibilityState={{busy:true}}
  style={[styles.card,{minHeight:210,backgroundColor:dark?'#1c2527':'#fbf5ec',borderColor:dark?'#665744':'#e7d7c7'}]}>
  <View accessible={false} style={[styles.outer,{backgroundColor:'rgba(177,130,77,0.045)'}]}>
   <View style={[styles.inner,{backgroundColor:'rgba(177,130,77,0.09)'}]}>
    <Animated.View style={[styles.orbit,{borderColor:track,borderTopColor:ring,borderRightColor:ring,transform:[{rotate:progress.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']})}]}]}/>
   </View>
  </View>
  <MobileBrandTitle style={[styles.message,{color:dark?'#eee2d2':'#593d3d'}]}>{copy[locale]}</MobileBrandTitle>
  <View accessible={false} style={styles.divider}><View style={{width:12,height:1,backgroundColor:ring,opacity:.3}}/><View style={{width:40,height:1,backgroundColor:ring}}/><View style={{width:12,height:1,backgroundColor:ring,opacity:.3}}/></View>
 </View>;
}
const styles=StyleSheet.create({
 card:{borderWidth:1,borderRadius:16,paddingHorizontal:24,paddingVertical:20,alignItems:'center',justifyContent:'center',gap:14},
 outer:{width:92,height:92,borderRadius:46,alignItems:'center',justifyContent:'center'},
 inner:{width:78,height:78,borderRadius:39,alignItems:'center',justifyContent:'center'},
 orbit:{width:62,height:62,borderRadius:31,borderWidth:2},
 message:{fontSize:19,lineHeight:31,textAlign:'center',fontWeight:'600',letterSpacing:-.38},
 divider:{flexDirection:'row',width:64,height:1},
});
