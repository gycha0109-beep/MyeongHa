import {Image,LayoutAnimation,Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useState,useEffect} from 'react';
import {router} from 'expo-router';
import {useMobileTheme} from '@/ui/mobile-theme';
import {useMobileUiLocale} from '@/ui/mobile-ui-locale';
import {SAJU_EDITORIAL_PRODUCTS_V2,getEditorialDisplayPriceKrwV2,type EditorialProductV2} from '../../../../../packages/domain/src/saju-editorial-products-v2';
import {syncedMobileCopy} from '@/ui/mobile-synced-copy';
import {MobileBrandTitle} from '@/ui/MobileBrandType';
import {editorialProductPresentation} from '../../../../web/src/reading/editorial-product-presentation';
import {resolveCharacterDisplayNameV1} from '../../../../web/character-display-locale.js';

const artwork:Record<string,number>={
 baekheon:require('../../../../web/assets/characters/baekheon-portrait-v2.webp'),
 taegyeom:require('../../../../web/assets/characters/taegyeom-portrait-v2.webp'),
 yeoul:require('../../../assets/brand/yeoul-portrait.webp'),
 mira:require('../../../assets/brand/mira-portrait.webp'),
 seyeon:require('../../../../web/assets/characters/seyeon-portrait-v2.webp'),
 rahyeon:require('../../../../web/assets/characters/rahyeon-portrait-v2.webp'),
 doyun:require('../../../../web/assets/characters/doyoon-portrait-v2.webp'),
 seorin:require('../../../../web/assets/characters/seorin-portrait-v2.webp'),
 yunho:require('../../../../web/assets/characters/yunho-portrait-v2.webp'),
};
const primary=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='base');
const special=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='separate');
const additional=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='deep');
const fades={light:require('../../../assets/brand/portrait-fade-light.png'),dark:require('../../../assets/brand/portrait-fade-dark.png')};
function ReaderPortraitHero({asset,borderColor,backgroundColor}:{asset:number;borderColor:string;backgroundColor:string}){
 const [width,setWidth]=useState(0);
 const {width:iw,height:ih}=Image.resolveAssetSource(asset);
 const height=width?Math.min(252,Math.max(214,width*.75)):238;
 const scaledHeight=width&&iw?width*ih/iw:height;
 const top=-Math.max(0,scaledHeight-height)*.14;
 return <View style={[styles.modalPortraitWrap,{height,borderColor,backgroundColor}]} onLayout={event=>setWidth(event.nativeEvent.layout.width)}>
  <Image source={asset} style={width?{position:'absolute',width,height:scaledHeight,top,left:0}:{width:'100%',height:'100%'}} resizeMode={width?'stretch':'contain'} accessible={false}/>
 </View>;
}
export function MobileEditorialCatalog({home=false,initialProduct}:{home?:boolean;initialProduct?:string}){
 const {colors,theme}=useMobileTheme();const {locale}=useMobileUiLocale();
 const tr=(s:string)=>syncedMobileCopy(s,locale);
 const [chosen,setChosen]=useState<EditorialProductV2|null>(null);
 const [expanded,setExpanded]=useState<ReadonlySet<string>>(new Set());
 const choose=(p:EditorialProductV2|null)=>{setExpanded(new Set());setChosen(p);};
 const toggleAddon=(id:string)=>{LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);setExpanded(previous=>{const next=new Set(previous);if(next.has(id))next.delete(id);else next.add(id);return next;});};
 useEffect(()=>{if(!home&&initialProduct){const target=SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===initialProduct);if(target)choose(target);router.setParams({product:''});}},[initialProduct,home]);
 const openLibrary=()=>{choose(null);router.push('/records');};
 const price=(p:EditorialProductV2)=>{const n=getEditorialDisplayPriceKrwV2(p).toLocaleString(locale);return locale==='ko-KR'?n+'원':locale==='ja-JP'?n+'ウォン':locale==='zh-CN'?n+'韩元':locale==='zh-TW'?n+'韓元':'₩'+n};
 const name=(p:EditorialProductV2)=>resolveCharacterDisplayNameV1(p.character,locale)??tr('명하');
 const card=(p:EditorialProductV2)=>{
  const portrait=artwork[p.character], closeFrame=p.character==='yeoul'||p.character==='yunho';
  const scheme=theme==='dark'?{bg:'#14212a',ink:'#fff6e9',muted:'#e7e1d7',name:'#f1d2b8'}:{bg:'#e7ddd0',ink:'#30272b',muted:'#574b46',name:'#f1d2b8'};
  return <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={tr(p.title)} onPress={()=>choose(p)} style={[styles.card,{backgroundColor:scheme.bg,borderColor:colors.border}]}>
   {portrait&&<>{closeFrame&&<Image source={portrait} style={styles.backing} blurRadius={12} resizeMode="cover" accessible={false}/>}<Image source={portrait} style={[styles.portrait,closeFrame&&styles.closePortrait]} resizeMode="cover" accessible={false}/></>}
   <Image source={fades[theme]} style={styles.fade} resizeMode="stretch" accessible={false}/>
   <View style={styles.cardCopy}><View style={styles.readerName}><View style={[styles.dot,{backgroundColor:editorialProductPresentation(p).color}]}/><Text numberOfLines={1} style={[styles.kicker,{color:scheme.name},theme==='light'&&styles.lightReaderName]}>{name(p)}</Text></View><Text style={[styles.name,{color:scheme.ink}]}>{tr(p.title)}</Text><Text numberOfLines={2} style={[styles.cardDescription,{color:scheme.muted}]}>{tr(editorialProductPresentation(p).copy)}</Text><Text style={[styles.amount,{color:scheme.ink}]}>{price(p)}  ↗</Text></View>
  </Pressable>;
 };
 return <View style={styles.root}>
  <View style={styles.headingGroup}><MobileBrandTitle style={[styles.heading,{color:colors.ink}]}>{tr(home?'나에게 필요한 해설':'분야별 해설')}</MobileBrandTitle>
   {home&&<><Text style={[styles.sectionSupport,{color:colors.muted}]}>{tr('9가지 전문 분야. 좌우로 넘기며 원하는 해설을 찾아보세요.')}</Text><Pressable accessibilityRole="button" onPress={()=>router.push('/reading')}><Text style={{color:colors.navy,fontSize:14,fontWeight:'700'}}>{tr('전체 해설 보기')} →</Text></Pressable></>}
  </View>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>{primary.map(card)}</ScrollView>
  {!home&&<><Text style={[styles.heading,{color:colors.ink}]}>{tr('특별 해설')}</Text><View style={styles.special}>{special.map(p=><Pressable key={p.id} accessibilityRole="button" onPress={()=>choose(p)} style={[styles.specialCard,{borderColor:colors.border,backgroundColor:colors.surface}]}><Text style={[styles.name,{color:colors.ink}]}>{tr(p.title)}</Text><Text style={{color:colors.gold,fontWeight:'700'}}>{price(p)}  ↗</Text></Pressable>)}</View></>}
  <Modal visible={chosen!==null} animationType="slide" onRequestClose={()=>choose(null)} presentationStyle="pageSheet">
   {chosen&&<View style={[styles.modal,{backgroundColor:colors.canvas}]}>
    <Pressable accessibilityRole="button" onPress={()=>choose(null)} style={styles.close}><Text style={{color:colors.ink,fontSize:22}}>×</Text></Pressable>
    <ScrollView contentContainerStyle={styles.details}>
     {artwork[chosen.character]!==undefined&&<ReaderPortraitHero asset={artwork[chosen.character]!} borderColor={colors.border} backgroundColor={colors.surface}/>}
     <Text style={[styles.kicker,{color:colors.gold}]}>{name(chosen)}</Text><MobileBrandTitle style={[styles.title,{color:colors.ink}]}>{tr(chosen.title)}</MobileBrandTitle>
     <Text style={[styles.amount,{color:colors.navy}]}>{price(chosen)}</Text>
     <Text style={[styles.heading,{color:colors.ink}]}>{tr('해설 목차')}</Text>
     {chosen.sections.map((s,i)=><View key={s.id} style={[styles.chapter,{borderColor:colors.border}]}><Text style={{color:colors.gold,fontSize:13}}>{String(i+1).padStart(2,'0')}</Text><Text style={[styles.chapterText,{color:colors.ink}]}>{tr(s.title)}</Text></View>)}
     {chosen.kind==='base'&&additional.filter(p=>p.domain===chosen.domain).length>0&&<><Text style={[styles.heading,{color:colors.ink}]}>{tr('추가 해설')}</Text>{additional.filter(p=>p.domain===chosen.domain).map(p=>{
       const open=expanded.has(p.id);
       return <View key={p.id} style={[styles.addonCard,{backgroundColor:colors.surface,borderColor:colors.border}]}>
         <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>toggleAddon(p.id)} style={styles.addonSummary}>
           <Text style={[styles.addonTitle,{color:colors.ink}]}>{tr(p.title)}</Text>
           <Text style={[styles.addonPrice,{color:colors.gold}]}>{price(p)}</Text>
           <Text style={[styles.addonToggle,{color:colors.gold}]}>{open?'−':'+'}</Text>
         </Pressable>
         {open&&<View style={[styles.addonBody,{borderColor:colors.border}]}>
          <Text style={[styles.sectionSupport,{color:colors.muted}]}>{tr(editorialProductPresentation(p).copy)}</Text>
          {p.sections.map((section,i)=><View key={section.id} style={[styles.chapter,{borderColor:colors.border}]}><Text style={{color:colors.gold,fontSize:13}}>{String(i+1).padStart(2,'0')}</Text><Text style={[styles.chapterText,{color:colors.ink}]}>{tr(section.title)}</Text></View>)}
          <Text style={{color:colors.muted,fontSize:13,fontWeight:'700'}}>{tr('판매 준비 중')}</Text>
          <Pressable accessibilityRole="button" onPress={openLibrary} style={[styles.addonAction,{borderColor:colors.border}]}><Text style={{color:colors.navy,fontWeight:'700'}}>{tr('내 해설서 보관함')} →</Text></Pressable>
         </View>}
       </View>;
     })}</>}
     <View style={[styles.closed,{borderColor:colors.border,backgroundColor:colors.surface}]}><Text style={{color:colors.muted,fontWeight:'700'}}>{tr('판매 준비 중')}</Text><Text style={{color:colors.muted,fontSize:13}}>{tr('이미 발급받은 해설서는 보관함에서 확인하세요.')}</Text><Pressable accessibilityRole="button" onPress={openLibrary} style={[styles.addonAction,{borderColor:colors.border}]}><Text style={{color:colors.navy,fontWeight:'700'}}>{tr('내 해설서 보관함')} →</Text></Pressable><Text style={{color:colors.muted,fontSize:13}}>{tr('발급 완료일부터 1년간 온라인 열람 및 보관용 PDF 다운로드')}</Text></View>
    </ScrollView>
   </View>}
  </Modal>
 </View>
}
const styles=StyleSheet.create({root:{gap:12},headingGroup:{gap:5},heading:{fontSize:25,fontWeight:'700',letterSpacing:-0.4},sectionSupport:{fontSize:14,lineHeight:21},carousel:{gap:12,paddingTop:2,paddingBottom:4},card:{width:171,height:250,borderRadius:12,borderWidth:1,overflow:'hidden',justifyContent:'flex-end'},portrait:{position:'absolute',top:0,left:0,width:'100%',height:'100%'},backing:{position:'absolute',top:0,left:0,width:'100%',height:'100%'},closePortrait:{width:'88%',left:'6%'},fade:{position:'absolute',left:0,bottom:0,width:'100%',height:'100%'},cardCopy:{padding:13,gap:4},readerName:{flexDirection:'row',alignItems:'center',gap:6},dot:{width:5,height:5,borderRadius:3},kicker:{fontSize:13,fontWeight:'800'},lightReaderName:{backgroundColor:'#30272b',paddingHorizontal:5,paddingVertical:1,borderRadius:3},name:{fontSize:19,fontWeight:'700',lineHeight:25},cardDescription:{fontSize:12,lineHeight:16},amount:{fontSize:13,fontWeight:'700'},modalPortraitWrap:{borderRadius:12,borderWidth:1,overflow:'hidden'},addonCard:{borderRadius:12,borderWidth:1,overflow:'hidden'},addonSummary:{minHeight:62,paddingHorizontal:14,paddingVertical:12,flexDirection:'row',alignItems:'center',gap:10},addonTitle:{fontSize:16,fontWeight:'700',flex:1},addonPrice:{fontSize:14,fontWeight:'700'},addonToggle:{fontSize:20,fontWeight:'600',width:20,textAlign:'center'},addonBody:{borderTopWidth:StyleSheet.hairlineWidth,paddingHorizontal:14,paddingVertical:12,gap:10},addonAction:{alignSelf:'flex-start',borderWidth:1,borderRadius:8,paddingHorizontal:13,paddingVertical:10},special:{gap:10},specialCard:{borderRadius:12,borderWidth:1,padding:14,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},modal:{flex:1,paddingTop:36},close:{alignSelf:'flex-end',padding:16},details:{paddingHorizontal:24,paddingBottom:56,gap:16},title:{fontSize:32,fontWeight:'700'},chapter:{borderBottomWidth:StyleSheet.hairlineWidth,paddingVertical:10,flexDirection:'row',gap:16},chapterText:{flex:1,fontSize:15},closed:{borderWidth:1,borderRadius:12,padding:16,gap:8}});
