import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { SajuElementV1 } from '@myeongha/api-client';
import type { MobileSajuViewModelV1 } from './saju-view-model';
import { groupMobileSajuElementTokens } from './mobile-saju-element-tokens';
import { projectMobileSajuBirthFactsV1 } from './mobile-saju-birth-display';
import { elementInk } from './SajuElementOrbit';
import { MobileBrandTitle, MobileSajuGlyph } from '@/ui/MobileBrandType';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { useMobileTheme } from '@/ui/mobile-theme';

const assets={
  목:require('../../../assets/brand/saju-orb-wood.png'),
  화:require('../../../assets/brand/saju-orb-fire.png'),
  토:require('../../../assets/brand/saju-orb-earth.png'),
  금:require('../../../assets/brand/saju-orb-metal.png'),
  수:require('../../../assets/brand/saju-orb-water.png'),
};
const stage=require('../../../assets/brand/saju-orbit-stage.png');
const coords=[[.29,.20],[.71,.20],[.80,.57],[.50,.82],[.20,.57]] as const;
const copyByLocale={
 'ko-KR':{title:'나의 명식',orbitTitle:'오행의 구성',prompt:'오행을 눌러 해당하는 글자를 확인해 보세요.',fact:(e:string,v:string)=>e+'에 해당하는 글자: '+v,empty:(e:string)=>e+'에 해당하는 확정 글자가 없습니다.',partial:'확정된 글자만 표시합니다.',calendar:['양력','음력','윤달'],count:'글자'},
 'en-US':{title:'My birth chart',orbitTitle:'Five elements',prompt:'Tap an element to reveal its characters.',fact:(e:string,v:string)=>e+': '+v,empty:(e:string)=>'No confirmed characters for '+e+'.',partial:'Confirmed characters only.',calendar:['Solar','Lunar','Leap month'],count:'characters'},
 'ja-JP':{title:'私の命式',orbitTitle:'五行の構成',prompt:'五行をタップすると対応する文字を確認できます。',fact:(e:string,v:string)=>e+'に該当する文字：'+v,empty:(e:string)=>e+'に該当する確定文字はありません。',partial:'確定した文字のみ表示します。',calendar:['新暦','旧暦','閏月'],count:'文字'},
 'zh-CN':{title:'我的命盘',orbitTitle:'五行构成',prompt:'点击五行查看对应的文字。',fact:(e:string,v:string)=>e+'对应的文字：'+v,empty:(e:string)=>'没有已确定的'+e+'属性文字。',partial:'仅显示已确定的文字。',calendar:['公历','农历','闰月'],count:'字'},
 'zh-TW':{title:'我的命盤',orbitTitle:'五行構成',prompt:'點選五行查看對應的文字。',fact:(e:string,v:string)=>e+'對應的文字：'+v,empty:(e:string)=>'沒有已確定的'+e+'屬性文字。',partial:'僅顯示已確定的文字。',calendar:['國曆','農曆','閏月'],count:'字'},
};
const BASE=172;
export function SajuPillarMorph({pillars,birthInput,expanded,selected,onSelect}:Pick<MobileSajuViewModelV1,'pillars'|'birthInput'>&{expanded:boolean;selected:SajuElementV1|null;onSelect:(e:SajuElementV1)=>void}){
 const {locale,t}=useMobileUiLocale(),{colors}=useMobileTheme();
 const copy=copyByLocale[locale]??copyByLocale['ko-KR'];
 const facts=projectMobileSajuBirthFactsV1(birthInput,locale);
 const calendar=copy.calendar[birthInput.calendarType==='lunar'?1:0]+(birthInput.calendarType==='lunar'&&birthInput.isLeapMonth?' · '+copy.calendar[2]:'');
 const [width,setWidth]=useState(0);
 const progress=useRef(new Animated.Value(0)).current;
 const heightProgress=useRef(new Animated.Value(0)).current;
 useEffect(()=>{
  let active=true;
  void AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{
   if(!active)return;
   if(reduced){progress.setValue(expanded?1:0);heightProgress.setValue(expanded?1:0);return}
   const duration=expanded?1950:1550;
   Animated.parallel([Animated.timing(progress,{toValue:expanded?1:0,duration,easing:Easing.linear,useNativeDriver:true}),Animated.timing(heightProgress,{toValue:expanded?1:0,duration,easing:Easing.linear,useNativeDriver:false})]).start();
  }).catch(()=>{if(active){progress.setValue(expanded?1:0);heightProgress.setValue(expanded?1:0)}});
  return()=>{active=false;progress.stopAnimation();heightProgress.stopAnimation()};
 },[expanded,progress,heightProgress]);
 const groups=groupMobileSajuElementTokens(pillars);
 const total=groups.reduce((sum,g)=>sum+g.tokens.length,0);
 const orbitH=width*.96;
 const panelH=Math.max(BASE+80,orbitH+44+(total<8?20:0));
 const nodeD=Math.min(122,width*.39);
 const height=heightProgress.interpolate({inputRange:[0,.08,.23,.42,.64,.83,1],outputRange:[BASE,BASE,BASE+(panelH-BASE)*.08,BASE+(panelH-BASE)*.42,BASE+(panelH-BASE)*.83,panelH,panelH]});
 const basicOpacity=progress.interpolate({inputRange:[0,.13,.28,1],outputRange:[1,1,0,0]});
 const darkOpacity=progress.interpolate({inputRange:[0,.10,.32,1],outputRange:[0,0,1,1]});
 const resultOpacity=progress.interpolate({inputRange:[0,.75,.96,1],outputRange:[0,0,1,1]});
 const ringScale=progress.interpolate({inputRange:[0,.13,.47,1],outputRange:[.20,.20,1,1]});
 const detailOpacity=progress.interpolate({inputRange:[0,.13,.30,1],outputRange:[0,0,1,1]});
 const ringOpacity=progress.interpolate({inputRange:[0,.13,.36,1],outputRange:[0,0,1,1]});
 const chosen=groups.find(g=>g.element===selected);
 const originMap=new Map<string,{x:number;y:number;size:number;element:SajuElementV1}>();
 groups.forEach((g,i)=>{
  const [nx,ny]=coords[i]!;
  const cx=nx*width,cy=ny*orbitH;
  const size=g.tokens.length<=3?31:g.tokens.length<=6?26:22;
  const cols=Math.min(g.tokens.length||1,g.tokens.length<=3?3:g.tokens.length<=6?3:4);
  const rows=Math.ceil(g.tokens.length/cols);
  g.tokens.forEach((token,j)=>{
   const row=Math.floor(j/cols),col=j%cols,n=Math.min(cols,g.tokens.length-row*cols),gap=size+3;
   originMap.set(token.id,{x:cx+(col-(n-1)/2)*gap,y:cy+nodeD*.095+(row-(rows-1)/2)*gap,size,element:g.element})
  });
 });
 return <View style={styles.section}>
  <MobileBrandTitle style={[styles.heading,{color:colors.ink}]}>{expanded?copy.orbitTitle:copy.title}</MobileBrandTitle>
  <View style={styles.birth}>
   <MobileBrandTitle style={[styles.date,{color:colors.ink}]}>{facts.date}</MobileBrandTitle>
   <Text style={[styles.birthMeta,{color:colors.muted}]}>{calendar} · {facts.time}</Text>
  </View>
  <Animated.View onLayout={e=>{const next=Math.floor(e.nativeEvent.layout.width);if(next!==width)setWidth(next)}} style={[styles.panel,{height,borderColor:colors.border}]}>
   <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{opacity:darkOpacity,backgroundColor:'#0D1A23'}]}>
    <Image source={stage} resizeMode="stretch" style={{position:'absolute',left:0,top:0,width:'100%',height:'100%'}}/>
   </Animated.View>
   {width>0&&<>
    <Animated.View pointerEvents={expanded?'none':'auto'} style={[styles.columns,{height:BASE,opacity:basicOpacity}]}>
     {pillars.map((p,i)=><View key={p.key} style={[styles.column,i>0&&{borderLeftWidth:StyleSheet.hairlineWidth,borderLeftColor:colors.border}]}>
      <Text style={[styles.colLabel,{color:colors.muted}]}>{t(p.label)}</Text>
      <Text style={[styles.colName,{color:colors.muted}]}>{p.status==='resolved'?locale==='ko-KR'?p.stemHangul+p.branchHangul:p.stemHanja+p.branchHanja:t(p.status==='ambiguous'?'모호':'미확정')}</Text>
     </View>)}
    </Animated.View>
    <Animated.View pointerEvents="none" style={[styles.ring,{width:width*.69,height:width*.69,left:width*.155,top:orbitH*.50-width*.345,borderRadius:width*.345,borderColor:'#D4B47D54',opacity:ringOpacity,transform:[{scale:ringScale}]}]}/>
    <Animated.View pointerEvents="none" style={[styles.ring,{width:width*.58,height:width*.58,left:width*.21,top:orbitH*.50-width*.29,borderRadius:width*.29,borderStyle:'dashed',borderColor:'#D4B47D5A',opacity:ringOpacity,transform:[{scale:ringScale}]}]}/>
    {groups.map((g,i)=>{
     const [x,y]=coords[i]!;
     const ink=elementInk('dark',g.element);
     const start=.25+i*.028,end=start+.22;
     const opacity=progress.interpolate({inputRange:[0,start,end,1],outputRange:[0,0,1,1]});
     const scale=progress.interpolate({inputRange:[0,start,end,1],outputRange:[.45,.45,1,1]});
     return <Animated.View key={g.element} pointerEvents={expanded?'auto':'none'} style={[styles.orb,{width:nodeD,height:nodeD,left:x*width-nodeD/2,top:y*orbitH-nodeD/2,opacity,transform:[{scale}]}]}>
      <Image source={assets[g.element]} style={{position:'absolute',left:0,top:0,width:nodeD,height:nodeD,opacity:selected===null||selected===g.element?1:.73}} resizeMode="contain"/>
      {selected===g.element&&<View pointerEvents="none" style={{position:'absolute',top:nodeD*.11,left:nodeD*.11,right:nodeD*.11,bottom:nodeD*.11,borderRadius:nodeD*.39,borderColor:ink,borderWidth:1,backgroundColor:ink+'10'}}/>}
      <Pressable accessibilityRole="button" accessibilityState={{selected:selected===g.element}} accessibilityLabel={t(g.element)+' '+g.tokens.length+' '+copy.count} onPress={()=>onSelect(g.element)} style={StyleSheet.absoluteFill}>
       <MobileBrandTitle style={[styles.orbLabel,{color:ink,top:nodeD*.19}]}>{t(g.element)}</MobileBrandTitle>
      </Pressable>
     </Animated.View>
    })}
    {pillars.flatMap((p,i)=>(['stem','branch'] as const).map((kind,j)=>{
     const key=p.key+'-'+kind,hanja=kind==='stem'?p.stemHanja:p.branchHanja;
     const target=originMap.get(key),sx=width*(i+.5)/4,sy=49+j*43;
     const dx=(target?.x??sx)-sx,dy=(target?.y??sy)-sy;
     const start=.12+(i*2+j)*.019,end=Math.min(.93,start+.63);
     const inputRange=[0,start];const xs=[0,0],ys=[0,0],scales=[1,1];
     const bend=(i%2===0?-1:1)*width*.13;
     for(let k=1;k<=18;k++){
      const u=k/18,e=u*u*(3-2*u);
      const arc=Math.sin(Math.PI*e);
      inputRange.push(start+(end-start)*u);
      xs.push(dx*e+bend*arc);
      ys.push(dy*e-width*.065*arc);
      scales.push(1+((target?target.size/39:.7)-1)*e+.085*arc);
     }
     inputRange.push(1);xs.push(dx);ys.push(dy);scales.push(target?target.size/39:.7);
     const x=progress.interpolate({inputRange,outputRange:xs,extrapolate:'clamp'});
     const y=progress.interpolate({inputRange,outputRange:ys,extrapolate:'clamp'});
     const scale=progress.interpolate({inputRange,outputRange:scales,extrapolate:'clamp'});
     const tokenFrameOpacity=progress.interpolate({inputRange:[0,Math.max(start,end-.18),end,1],outputRange:[0,0,1,1],extrapolate:'clamp'});
     const opacity=target?1:progress.interpolate({inputRange:[0,.16,.42,1],outputRange:[1,1,0,0]});
     const accent=target?elementInk('dark',target.element):'#D5C5AF';
     const chosenToken=selected===null||target?.element===selected;
     return <Animated.View accessible={false} pointerEvents="none" key={key} style={[styles.movingGlyph,{left:sx-20,top:sy-20,opacity,transform:[{translateX:x},{translateY:y},{scale}]}]}>
      <Animated.View style={[styles.glyphBack,{opacity:basicOpacity}]}>
       <MobileSajuGlyph style={[styles.hanja,{color:colors.ink}]}>{hanja}</MobileSajuGlyph>
      </Animated.View>
      <Animated.View style={[styles.glyphBack,{opacity:detailOpacity}]}>
       <Animated.View style={[styles.tokenRing,{position:'absolute',borderColor:accent,backgroundColor:'#172A33',opacity:tokenFrameOpacity}]}/>
       <MobileSajuGlyph style={[styles.hanja,{color:accent,opacity:chosenToken?1:.66}]}>{hanja}</MobileSajuGlyph>
      </Animated.View>
     </Animated.View>
    }))}
    <Animated.View pointerEvents="none" style={[styles.result,{top:orbitH+1,opacity:resultOpacity}]}>
     <Text accessibilityLiveRegion="polite" style={[styles.resultText,{color:selected?elementInk('dark',selected):'#D6C8B5'}]}>{chosen?(chosen.tokens.length?copy.fact(t(chosen.element),chosen.tokens.map(token=>token.hanja).join(' · ')):copy.empty(t(chosen.element))):copy.prompt}</Text>
     {total<8&&<Text style={styles.partial}>{copy.partial}</Text>}
    </Animated.View>
   </>}
  </Animated.View>
 </View>;
}
const styles=StyleSheet.create({
 section:{gap:9},
 heading:{fontSize:22,fontWeight:'600'},
 birth:{gap:2,paddingBottom:3},
 date:{fontSize:17,letterSpacing:-.35},
 birthMeta:{fontSize:12,lineHeight:17,fontWeight:'500'},
 panel:{width:'100%',overflow:'hidden',position:'relative',borderTopWidth:StyleSheet.hairlineWidth,borderBottomWidth:StyleSheet.hairlineWidth,borderRadius:6},
 columns:{position:'absolute',left:0,right:0,top:0,flexDirection:'row'},
 column:{flex:1,alignItems:'center',position:'relative'},
 colLabel:{position:'absolute',top:9,fontSize:12,fontWeight:'600'},
 colName:{position:'absolute',top:135,fontSize:12,fontWeight:'600'},
 movingGlyph:{position:'absolute',width:40,height:40,zIndex:5},
 glyphBack:{...StyleSheet.absoluteFill,alignItems:'center',justifyContent:'center'},
 hanja:{fontSize:31,lineHeight:40,textAlign:'center',includeFontPadding:false},
 tokenRing:{width:42,height:42,borderRadius:21,borderWidth:1,alignItems:'center',justifyContent:'center'},
 ring:{position:'absolute',borderWidth:StyleSheet.hairlineWidth},
 orb:{position:'absolute',alignItems:'center',justifyContent:'center'},
 orbLabel:{position:'absolute',fontSize:16,fontWeight:'600',alignSelf:'center',textAlign:'center'},
 result:{position:'absolute',left:12,right:12,minHeight:38,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#A58B6455',paddingTop:9,gap:3},
 resultText:{fontSize:12,lineHeight:19,textAlign:'center',fontWeight:'600'},
 partial:{color:'#C6B9A9',fontSize:11,lineHeight:15,textAlign:'center'},
});
