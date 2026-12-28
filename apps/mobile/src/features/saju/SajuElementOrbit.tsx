import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import type { SajuElementV1 } from '@myeongha/api-client';
import type { MobileSajuViewModelV1 } from './saju-view-model';
import { groupMobileSajuElementTokens, mobileSajuElementOrder } from './mobile-saju-element-tokens';
import { useMobileTheme, type MobileTheme } from '@/ui/mobile-theme';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { MobileBrandTitle, MobileSajuGlyph } from '@/ui/MobileBrandType';

const palette={light:['#4F7757','#AD5249','#9B722D','#6A7077','#527C9B'],dark:['#9AC8A5','#F19189','#DFC080','#CAD1D8','#9DBFDC']} as const;
const nodePosition=[[.29,.19],[.71,.19],[.80,.57],[.50,.80],[.20,.57]] as const;
const stage='#101E26', stageInk='#F1E7D7', stageMuted='#C5BDB2';
export function elementInk(theme:MobileTheme,e:SajuElementV1){return palette[theme][mobileSajuElementOrder.indexOf(e)]??palette[theme][3]}
function mixHex(a:string,b:string,ratio:number){return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*ratio+parseInt(b.slice(i,i+2),16)*(1-ratio)).toString(16).padStart(2,'0')).join('')}
const localized={
  'ko-KR':{heading:'오행의 구성',prompt:'오행을 눌러 내 명식의 글자를 확인해 보세요.',fact:(e:string,v:string)=>e+'에 해당하는 글자: '+v,empty:(e:string)=>e+'에 해당하는 확정 글자가 없습니다.',partial:'확정된 기둥의 글자만 표시합니다.',count:'글자'},
  'en-US':{heading:'Five elements',prompt:'Tap an element to see its characters in your chart.',fact:(e:string,v:string)=>e+': '+v,empty:(e:string)=>'No confirmed characters for '+e+'.',partial:'Only confirmed pillars are shown.',count:'characters'},
  'ja-JP':{heading:'五行の構成',prompt:'五行をタップして命式の文字を確認できます。',fact:(e:string,v:string)=>e+'に該当する文字：'+v,empty:(e:string)=>e+'に該当する確定文字はありません。',partial:'確定した柱の文字のみ表示します。',count:'文字'},
  'zh-CN':{heading:'五行构成',prompt:'点击五行，查看命盘中对应的文字。',fact:(e:string,v:string)=>e+'对应的文字：'+v,empty:(e:string)=>'没有已确定的'+e+'属性文字。',partial:'仅显示已确定的四柱文字。',count:'字'},
  'zh-TW':{heading:'五行構成',prompt:'點選五行，查看命盤中對應的文字。',fact:(e:string,v:string)=>e+'對應的文字：'+v,empty:(e:string)=>'沒有已確定的'+e+'屬性文字。',partial:'僅顯示已確定的四柱文字。',count:'字'},
};
export function SajuElementOrbit({pillars,selected,onSelect}:Pick<MobileSajuViewModelV1,'pillars'>&{selected:SajuElementV1|null;onSelect:(v:SajuElementV1)=>void}){
  const {theme,colors}=useMobileTheme();
  const {locale,t}=useMobileUiLocale();
  const copy=localized[locale]??localized['ko-KR'];
  const [width,setWidth]=useState(0);
  const progress=useRef(new Animated.Value(0)).current;
  const groups=groupMobileSajuElementTokens(pillars);
  const tokenCount=groups.reduce((n,g)=>n+g.tokens.length,0);
  useEffect(()=>{
    if(width<=0)return;
    let active=true;
    progress.setValue(0);
    void AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{
      if(!active)return;
      if(reduced){progress.setValue(1);return}
      Animated.timing(progress,{toValue:1,duration:1950,easing:Easing.linear,useNativeDriver:true}).start();
    }).catch(()=>{if(active)progress.setValue(1)});
    return()=>{active=false;progress.stopAnimation()};
  },[width,progress]);
  const height=width*.99;
  const diameter=Math.min(101,width*.315);
  const radius=diameter/2;
  const selectedGroup=groups.find(g=>g.element===selected);
  const ringOpacity=progress.interpolate({inputRange:[0,.08,.28,1],outputRange:[.05,.42,1,1]});
  const ringScale=progress.interpolate({inputRange:[0,.08,.34,1],outputRange:[.30,.45,1,1]});
  const ringTurn=progress.interpolate({inputRange:[0,.38,1],outputRange:['-65deg','0deg','0deg']});
  const resultOpacity=progress.interpolate({inputRange:[0,.64,.94,1],outputRange:[0,0,1,1]});
  return <View style={[styles.container,{borderTopColor:colors.border}]}>
    <MobileBrandTitle style={[styles.title,{color:colors.ink}]}>{copy.heading}</MobileBrandTitle>
    <View style={styles.stage}>
    <View onLayout={e=>{const w=Math.min(420,Math.floor(e.nativeEvent.layout.width));if(w!==width)setWidth(w)}} style={[styles.canvas,{height:width?height:310}]}>
      {width>0&&<>
       <Animated.View pointerEvents="none" style={[styles.ring,{width:width*.72,height:width*.72,borderRadius:width*.36,left:width*.14,top:(height-width*.72)/2,borderColor:'#B89D703D',borderWidth:1,opacity:ringOpacity,transform:[{scale:ringScale},{rotate:ringTurn}]}]}/>
       <Animated.View pointerEvents="none" style={[styles.ring,{width:width*.59,height:width*.59,borderRadius:width*.295,left:width*.205,top:(height-width*.59)/2,borderColor:'#D6BA8060',borderStyle:'dashed',opacity:ringOpacity,transform:[{scale:ringScale},{rotate:ringTurn}]}]}/>
       <Animated.View pointerEvents="none" style={[styles.ring,{width:width*.41,height:width*.41,borderRadius:width*.205,left:width*.295,top:(height-width*.41)/2,borderColor:'#D1B08126',opacity:ringOpacity,transform:[{scale:ringScale}]}]}/>
       {groups.map(({element,tokens},i)=>{
         const [x,y]=nodePosition[i]!;
         const ink=elementInk('dark',element);
         const isSelected=selected===element;
         const left=x*width-radius,top=y*height-radius;
         const start=.06+i*.047,end=Math.min(.50,start+.23);
         const opacity=progress.interpolate({inputRange:[0,start,end,1],outputRange:[0,0,1,1],extrapolate:'clamp'});
         const scale=progress.interpolate({inputRange:[0,start,end,1],outputRange:[.54,.54,1,1],extrapolate:'clamp'});
         return <Animated.View key={element} style={[styles.node,{left,top,width:diameter,height:diameter,borderRadius:radius,borderColor:ink,borderWidth:isSelected?1.5:.8,backgroundColor:mixHex(ink,stage,isSelected?.15:.075),opacity,transform:[{scale}]}]}>
           <View pointerEvents="none" style={[styles.halo,{top:-5,left:-5,right:-5,bottom:-5,borderRadius:radius+5,borderColor:ink,opacity:isSelected?.40:.15}]}/>
           <View pointerEvents="none" style={[styles.halo,{top:4,left:4,right:4,bottom:4,borderRadius:radius-4,borderColor:ink,opacity:isSelected?.45:.20}]}/>
           <Pressable accessibilityRole="button" accessibilityState={{selected:isSelected}} accessibilityLabel={t(element)+' '+tokens.length+' '+copy.count} onPress={()=>onSelect(element)} style={StyleSheet.absoluteFill}>
             <MobileBrandTitle style={[styles.nodeLabel,{color:ink,fontSize:Math.max(14,diameter*.17),top:Math.max(9,diameter*.13)}]}>{t(element)}</MobileBrandTitle>
           </Pressable>
         </Animated.View>
       })}
       {groups.flatMap(({element,tokens},i)=>{
         const [x,y]=nodePosition[i]!;
         const ink=elementInk('dark',element);
         const left=x*width-radius,top=y*height-radius;
         const tokenSize=tokens.length<=3?Math.min(27,diameter*.28):tokens.length<=6?Math.min(24,diameter*.225):Math.min(20,diameter*.19);
         const columns=Math.min(tokens.length||1,tokens.length<=3?3:tokens.length<=6?3:4);
         return tokens.map((token,j)=>{
           const row=Math.floor(j/columns),col=j%columns,countInRow=Math.min(columns,tokens.length-row*columns),space=tokenSize+2,rows=Math.ceil(tokens.length/columns);
           const tx=left+radius-countInRow*space/2+col*space+1;
           const ty=top+diameter*.65-rows*space/2+row*space+1;
           const rank=token.pillarIndex*2+(token.kind==='branch'?1:0);
           const start=.18+rank*.035,end=Math.min(.94,start+.48),middle=start+(end-start)*.44;
           const sx=width*(.125+token.pillarIndex*.25)-tokenSize/2,sy=token.kind==='stem'?3:18;
           const midX=width*.5-tokenSize/2,midY=Math.max(45,height*.34);
           const inputRange=[0,start,middle,end,1];
           const opacity=progress.interpolate({inputRange:[0,start,start+.055,end,1],outputRange:[0,0,1,1,1],extrapolate:'clamp'});
           const dx=progress.interpolate({inputRange,outputRange:[sx-tx,sx-tx,midX-tx,0,0],extrapolate:'clamp'});
           const dy=progress.interpolate({inputRange,outputRange:[sy-ty,sy-ty,midY-ty,0,0],extrapolate:'clamp'});
           const size=progress.interpolate({inputRange:[0,start,middle,end,1],outputRange:[.72,.72,1.21,1,1],extrapolate:'clamp'});
           return <Animated.View pointerEvents="none" accessible={false} key={token.id} style={[styles.token,{left:tx,top:ty,width:tokenSize,height:tokenSize,borderRadius:tokenSize/2,borderColor:ink,backgroundColor:mixHex(ink,stage,.16),opacity,transform:[{translateX:dx},{translateY:dy},{scale:size}]}]}><MobileSajuGlyph style={{color:ink,fontSize:Math.max(12,tokenSize*.68),lineHeight:tokenSize}}>{token.hanja}</MobileSajuGlyph></Animated.View>
         })
       })}
      </>}
    </View>
    <Animated.View style={[styles.result,{opacity:resultOpacity}]}>
     <Text accessibilityLiveRegion="polite" style={[styles.resultText,{color:selected?elementInk('dark',selected):stageMuted}]}>{selectedGroup?(selectedGroup.tokens.length?copy.fact(t(selectedGroup.element),selectedGroup.tokens.map(token=>token.hanja).join(' · ')):copy.empty(t(selectedGroup.element))):copy.prompt}</Text>
     {tokenCount<8&&<Text style={[styles.partial,{color:stageMuted}]}>{copy.partial}</Text>}
    </Animated.View>
    </View>
  </View>;
}

const styles=StyleSheet.create({
  container:{borderTopWidth:StyleSheet.hairlineWidth,paddingTop:15,gap:7},
  title:{fontSize:19,fontWeight:'700',textAlign:'left'},
  stage:{borderRadius:15,paddingHorizontal:7,paddingTop:6,paddingBottom:12,backgroundColor:stage,borderWidth:StyleSheet.hairlineWidth,borderColor:'#52616A'},
  canvas:{width:'100%',maxWidth:420,alignSelf:'center',position:'relative'},
  ring:{position:'absolute',borderWidth:StyleSheet.hairlineWidth},
  node:{position:'absolute',alignItems:'center',justifyContent:'center'},
  halo:{position:'absolute',borderWidth:StyleSheet.hairlineWidth},
  nodeLabel:{fontWeight:'800',position:'absolute',alignSelf:'center',textAlign:'center'},
  token:{position:'absolute',borderWidth:StyleSheet.hairlineWidth,justifyContent:'center',alignItems:'center',zIndex:4},
  result:{borderTopWidth:StyleSheet.hairlineWidth,borderColor:'#9E886D55',paddingTop:12,paddingHorizontal:6,minHeight:42,gap:4},
  resultText:{fontSize:13,fontWeight:'600',lineHeight:19,textAlign:'center'},
  partial:{fontSize:12,lineHeight:17,textAlign:'center'},
});
