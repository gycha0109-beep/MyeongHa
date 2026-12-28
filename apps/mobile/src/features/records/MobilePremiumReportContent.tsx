import {useState,useEffect,type ReactNode} from 'react';
import {Image,Pressable,StyleSheet,Text,View,LayoutAnimation,type ImageSourcePropType} from 'react-native';
import type {ReportChapterNavigation} from './MobileReportChapterNavigation';
import {MobileReportText,MobileReportFontProvider} from './MobileReportTypography';
import {useMobileTheme} from '@/ui/mobile-theme';
import {useMobileUiLocale} from '@/ui/mobile-ui-locale';
import {syncedMobileCopy} from '@/ui/mobile-synced-copy';
import {resolveCharacterDisplayNameV1} from '../../../../web/character-display-locale.js';

const portraits:Record<string,ImageSourcePropType>={
 baekheon:require('../../../assets/characters/baekheon-portrait.webp'),doyun:require('../../../assets/characters/doyoon-portrait.webp'),mira:require('../../../assets/characters/mira-portrait.webp'),rahyeon:require('../../../assets/characters/rahyeon-portrait.webp'),seorin:require('../../../assets/characters/seorin-portrait.webp'),seyeon:require('../../../assets/characters/seyeon-portrait.webp'),taegyeom:require('../../../assets/characters/taegyeom-portrait.webp'),yeoul:require('../../../assets/characters/yeoul-portrait.webp'),yunho:require('../../../assets/characters/yunho-portrait.webp'),
};
const rooms:Record<string,ImageSourcePropType>={
 baekheon:require('../../../../web/assets/characters/rooms/baekheon-room.webp'),doyun:require('../../../../web/assets/characters/rooms/doyoon-room.webp'),mira:require('../../../assets/characters/mira-room-current.webp'),rahyeon:require('../../../../web/assets/characters/rooms/rahyeon-room.webp'),seorin:require('../../../../web/assets/characters/rooms/seorin-room.webp'),seyeon:require('../../../../web/assets/characters/rooms/seyeon-room.webp'),taegyeom:require('../../../../web/assets/characters/rooms/taegyeom-room.webp'),yeoul:require('../../../assets/characters/yeoul-room-current.webp'),yunho:require('../../../../web/assets/characters/rooms/yunho-room.webp'),
};
const accents:Record<string,string>={wealth:'#d6b47c',business:'#d29481',career:'#a9bfdc',academic:'#bca9dc',romance:'#df9fb6',marriage:'#d7bea1',interpersonal:'#a3c4ad',family:'#d6b386',health:'#b2c49b',relationship:'#a3c4ad',compatibility:'#df9fb6',year:'#d6b47c',month:'#bca9dc'};
export type ReportChapter = Readonly<{id:string;title:string;paragraphs:readonly string[];summary?:string;keyPoint?:string;reflectionQuestion?:string;basis?:string}>;
type Props={title:string;domain:string;characterKey?:string|undefined;date?:string;chapters:readonly ReportChapter[];notices?:readonly string[];preview?:boolean;navigation:ReportChapterNavigation;testID?:string;actions?:ReactNode;children?:ReactNode};
export function MobilePremiumReportContent({title,domain,characterKey,date,chapters,notices=[],preview=false,navigation,testID,actions,children}:Props){
 const {theme,colors}=useMobileTheme();const {locale}=useMobileUiLocale();const tr=(s:string)=>syncedMobileCopy(s,locale);
 const dark=theme==='dark';const ink=dark?'#f0e7d9':'#3c2b20';const panel=dark?'#151e23':'#fffaf2';const bg=dark?'#10191e':'#f8f0e4';const muted=dark?'#c9c0b5':'#614d3e';const line=dark?'#53616a':'#d0bda5';const accent=dark?(accents[domain]??'#d6b47c'):'#826039';
 const key=characterKey&&Object.prototype.hasOwnProperty.call(rooms,characterKey)?characterKey:undefined;
 const name=key?resolveCharacterDisplayNameV1(key,locale):null;
 const [heroSize,setHeroSize]=useState({width:0,height:0});
 const asset=key?Image.resolveAssetSource(rooms[key]!):null;
 const photoWidth=heroSize.width*.58;
 const photoHeight=asset&&photoWidth?Math.max(heroSize.height,photoWidth*asset.height/asset.width):0;
 const [expanded,setExpanded]=useState<ReadonlySet<string>>(new Set());
 const chapterSignature=JSON.stringify(chapters.map(({id,title})=>({id,title})));
 useEffect(()=>{navigation.register(JSON.parse(chapterSignature));return navigation.clear},[chapterSignature,navigation.register,navigation.clear]);
 useEffect(()=>setExpanded(new Set()),[title]);
 const toggleBasis=(id:string)=>{LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);setExpanded(prev=>{const next=new Set(prev);if(next.has(id))next.delete(id);else next.add(id);return next})};
 const sectionNumber=(i:number)=>String(i+1).padStart(2,'0');
 return <MobileReportFontProvider><View testID={testID} onLayout={e=>navigation.setRoot(e.nativeEvent.layout.y)} style={[s.root,{backgroundColor:bg}]}>
  <View onLayout={e=>{const {width,height}=e.nativeEvent.layout;setHeroSize(prev=>prev.width===width&&prev.height===height?prev:{width,height})}} style={[s.hero,{backgroundColor:bg,borderColor:accent}]}>
   {key&&<><Image source={rooms[key]} style={[s.room,photoWidth>0&&photoHeight>0?{width:photoWidth,height:photoHeight}:null]} resizeMode="cover" accessible={false}/><Image source={require('../../../assets/brand/hero-fade-dark.png')} style={[s.fade,{tintColor:bg}]} resizeMode="stretch" accessible={false}/></>}
   <View style={[s.heroCopy,!key&&{width:'100%'}]}><Text style={[s.eyebrow,{color:accent}]}>M Y E O N G H A</Text><MobileReportText accessibilityRole="header" style={[s.heroTitle,{color:ink}]}>{title}</MobileReportText><MobileReportText style={[s.heroSubtitle,{color:ink}]}>{name?`${name}${locale==='ko-KR'?'의 ': ' · '}${tr('전문 해설서')}`:tr('전문 해설서')}</MobileReportText><View style={[s.heroRule,{backgroundColor:accent}]}/><MobileReportText body style={[s.heroSmall,{color:muted}]}>{tr('당신의 삶을 명리의 시선으로 풀어낸')}{'\n'}{tr('개인 소장용 해설서입니다.')}</MobileReportText></View>
  </View>
  {chapters.map((section,i)=><View key={section.id} onLayout={e=>navigation.setPosition(i,e.nativeEvent.layout.y)} style={s.chapter}>
   <View style={[s.chapterHead,{borderBottomColor:line}]}><MobileReportText style={[s.number,{color:accent,borderRightColor:line}]}>{sectionNumber(i)}</MobileReportText><MobileReportText accessibilityRole="header" style={[s.heading,{color:ink}]}>{section.title}</MobileReportText></View>
   {section.summary&&<MobileReportText body style={[s.prose,{color:muted}]}>{section.summary}</MobileReportText>}
   {section.keyPoint&&<View style={[s.callout,{borderColor:line,backgroundColor:panel}]}><Text style={[s.label,{color:accent}]}>{tr('핵심 해석')}</Text><MobileReportText body style={[s.prose,{color:ink}]}>{section.keyPoint}</MobileReportText></View>}
   {section.paragraphs.map((paragraph,j)=><MobileReportText key={j} style={[s.prose,{color:ink}]}>{paragraph}</MobileReportText>)}
   {section.reflectionQuestion&&<View style={[s.callout,{borderColor:line,backgroundColor:panel}]}><Text style={[s.label,{color:accent}]}>{tr('스스로에게 묻는 질문')}</Text><MobileReportText body style={[s.prose,{color:ink}]}>{section.reflectionQuestion}</MobileReportText></View>}
   {section.basis&&<View style={{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:line}}><Pressable accessibilityRole="button" accessibilityState={{expanded:expanded.has(section.id)}} onPress={()=>toggleBasis(section.id)} style={s.basisRow}><Text style={[s.basisLabel,{color:ink}]}>{tr('이 사주의 근거 보기')}</Text><Text style={{color:accent,fontSize:18}}>{expanded.has(section.id)?'−':'+'}</Text></Pressable>{expanded.has(section.id)&&<MobileReportText body style={[s.basisText,{color:muted}]}>{section.basis}</MobileReportText>}</View>}
   <View style={s.divider}><View style={[s.dividerLine,{backgroundColor:line}]}/><Text style={{color:accent,fontSize:16}}>✿</Text><View style={[s.dividerLine,{backgroundColor:line}]}/></View>
  </View>)}
  {notices.length>0&&<View style={[s.notices,{borderColor:line}]}><Text style={[s.label,{color:muted}]}>{tr('읽기 범위 안내')}</Text>{notices.map((n,i)=><Text key={i} style={[s.notice,{color:muted}]}>{n}</Text>)}</View>}
  {children}
 </View></MobileReportFontProvider>;
}
export function MobileReportSidebarIdentity({title,characterKey,date,preview=false,actions}:{title:string;characterKey?:string|undefined;date?:string|undefined;preview?:boolean;actions?:ReactNode}){
 const {theme}=useMobileTheme();const {locale}=useMobileUiLocale();const tr=(s:string)=>syncedMobileCopy(s,locale);const dark=theme==='dark';const ink=dark?'#f0e7d9':'#3c2b20';const muted=dark?'#c9c0b5':'#614d3e';const line=dark?'#53616a':'#d0bda5';
 const key=characterKey&&Object.prototype.hasOwnProperty.call(portraits,characterKey)?characterKey:undefined;const name=key?resolveCharacterDisplayNameV1(key,locale):null;
 return <View testID="report-sidebar-identity" style={{gap:10,paddingHorizontal:18,paddingTop:14,paddingBottom:16,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:line}}>
  <View style={s.identity}>{key&&<Image source={portraits[key]} style={[s.portrait,{borderColor:line}]} resizeMode="cover" accessible={false}/>}<View style={s.identityText}><MobileReportText style={[s.bookTitle,{color:ink}]}>{title}</MobileReportText>{name&&<MobileReportText style={[s.bookName,{color:muted}]}>{name}</MobileReportText>}{date&&<Text style={[s.date,{color:muted}]}>{date}</Text>}</View></View>
  <Text style={[s.edition,{color:muted}]}>{preview?tr('검수용 가상 해설서'):tr('전문 해설서 · 개인 소장용')}</Text>
  {actions??(preview?<View accessibilityRole="button" accessibilityState={{disabled:true}} style={{borderWidth:1,borderColor:line,borderRadius:5,padding:11,opacity:.6}}><Text style={{color:muted,fontWeight:'600'}}>{tr('PDF 다운로드')}</Text></View>:null)}
 </View>;
}
const s=StyleSheet.create({root:{gap:0,paddingBottom:20},book:{marginLeft:28,marginRight:14,marginTop:6,marginBottom:12,padding:12,borderWidth:1,borderRadius:7,gap:8},identity:{flexDirection:'row',alignItems:'center',gap:12},portrait:{width:52,height:64,borderWidth:StyleSheet.hairlineWidth,borderRadius:4},identityText:{flex:1,gap:4},bookTitle:{fontSize:20,lineHeight:28},bookName:{fontSize:14,lineHeight:20},date:{fontSize:11},edition:{fontSize:11,alignSelf:'flex-start'},toc:{marginHorizontal:14,marginVertical:12,borderWidth:1,borderRadius:3},tocRow:{minHeight:46,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:8,justifyContent:'space-between'},tocText:{fontSize:14,fontWeight:'600',flexShrink:1,lineHeight:21},tocItem:{minHeight:44,paddingHorizontal:12,borderTopWidth:StyleSheet.hairlineWidth,flexDirection:'row',alignItems:'center',gap:9},hero:{minHeight:222,position:'relative',overflow:'hidden',borderBottomWidth:1,justifyContent:'center'},room:{position:'absolute',top:0,right:0,width:'58%',height:'100%'},fade:{position:'absolute',top:0,left:0,width:'75%',height:'100%'},heroCopy:{width:'65%',paddingLeft:28,paddingRight:12,paddingVertical:22,gap:10},eyebrow:{fontSize:10,letterSpacing:1.4,fontWeight:'700'},heroTitle:{fontSize:28,lineHeight:37},heroSubtitle:{fontSize:16,lineHeight:23},heroRule:{height:1,width:'84%',marginVertical:3},heroSmall:{fontSize:12,lineHeight:20},chapter:{paddingLeft:28,paddingRight:15,paddingTop:23,gap:15},chapterHead:{flexDirection:'row',alignItems:'center',gap:10,borderBottomWidth:StyleSheet.hairlineWidth,paddingBottom:13},number:{fontSize:25,lineHeight:33,borderRightWidth:StyleSheet.hairlineWidth,paddingRight:10},heading:{flex:1,fontSize:20,lineHeight:29},prose:{fontSize:17,lineHeight:31},callout:{borderWidth:StyleSheet.hairlineWidth,borderRadius:4,padding:13,gap:8},label:{fontSize:12,fontWeight:'700'},basisRow:{minHeight:43,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},basisLabel:{fontSize:13,fontWeight:'600'},basisText:{fontSize:14,lineHeight:23,paddingBottom:9},divider:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:10},dividerLine:{height:StyleSheet.hairlineWidth,flex:1},notices:{padding:12,marginHorizontal:14,borderTopWidth:StyleSheet.hairlineWidth,gap:5},notice:{fontSize:12,lineHeight:19}});
