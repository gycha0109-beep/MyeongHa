import {MobileFadeModal} from '@/ui/MobileFadeModal';
import type {ReactNode} from 'react';
import {Pressable,SafeAreaView,StyleSheet,Text,View} from 'react-native';
import {mobileColors} from '@/ui/mobile-colors';
import {MobileBrandTitle} from '@/ui/MobileBrandType';
import {MobileUiText} from '@/ui/MobileUiText';
import {useMobileThemedStyles} from '@/ui/use-mobile-themed-styles';

export function BirthPickerSheet({visible,onClose,title,kicker,closeAccessibilityLabel,children}:{visible:boolean;onClose:()=>void;title:string;kicker?:string;closeAccessibilityLabel:string;children:ReactNode}){
 const styles=useMobileThemedStyles(staticStyles);
 return <MobileFadeModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
  <SafeAreaView style={styles.overlay}>
   <Pressable accessibilityRole="button" accessibilityLabel={closeAccessibilityLabel} onPress={onClose} style={styles.scrim}/>
   <View style={styles.sheet}>
    <View style={styles.topRow}>
     <View style={styles.heading}>{kicker&&<Text style={styles.kicker}>{kicker}</Text>}<MobileBrandTitle style={styles.title}>{title}</MobileBrandTitle></View>
     <Pressable accessibilityRole="button" onPress={onClose} style={styles.close}><MobileUiText style={styles.closeText}>닫기 ✕</MobileUiText></Pressable>
    </View>
    {children}
   </View>
  </SafeAreaView>
 </MobileFadeModal>
}
const staticStyles=StyleSheet.create({
 overlay:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(6,15,26,0.6)'},
 scrim:{position:'absolute',top:0,right:0,bottom:0,left:0},
 sheet:{backgroundColor:mobileColors.canvas,borderTopLeftRadius:16,borderTopRightRadius:16,borderWidth:1,borderColor:mobileColors.border,paddingHorizontal:20,paddingTop:16,paddingBottom:20,maxHeight:'91%',gap:12},
 topRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10},
 heading:{flex:1,gap:5},
 kicker:{color:mobileColors.gold,fontSize:10,fontWeight:'900',letterSpacing:1.2},
 title:{color:mobileColors.ink,fontSize:24},
 close:{minWidth:64,minHeight:48,alignItems:'flex-end',justifyContent:'center'},
 closeText:{color:mobileColors.navy,fontSize:13,fontWeight:'800'}
});