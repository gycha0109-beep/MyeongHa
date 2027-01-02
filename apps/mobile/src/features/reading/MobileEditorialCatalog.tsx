import {MobileFadeModal} from '@/ui/MobileFadeModal';
import {Animated,AppState,Image,LayoutAnimation,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useState,useEffect,useRef,type ReactNode,type RefObject} from 'react';
import {router} from 'expo-router';
import {carouselCardWidth} from './mobile-carousel-hint';
import {useCatalogSwipeHint} from './use-catalog-swipe-hint';
import {readNarrativeLibrary} from '@myeongha/api-client';
import {nativeMobileRuntimeV1 as runtime} from '@/core/runtime/native-mobile-runtime';
import {subscribeMobileSubjectCredentialChangesV1} from '@/core/session/mobile-subject-credential-changes';
import {readMobileReportOrders} from '@/features/records/mobile-current-report-service';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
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
const fullArtwork:Record<string,number>={
 baekheon:require('../../../../web/assets/characters/rooms/baekheon-room.webp'),
 taegyeom:require('../../../../web/assets/characters/rooms/taegyeom-room.webp'),
 yeoul:require('../../../assets/characters/yeoul-room-current.webp'),
 mira:require('../../../assets/characters/mira-room-current.webp'),
 seyeon:require('../../../../web/assets/characters/rooms/seyeon-room.webp'),
 rahyeon:require('../../../../web/assets/characters/rooms/rahyeon-room.webp'),
 doyun:require('../../../../web/assets/characters/rooms/doyoon-room.webp'),
 seorin:require('../../../../web/assets/characters/rooms/seorin-room.webp'),
 yunho:require('../../../../web/assets/characters/rooms/yunho-room.webp'),
};
function ReaderPortraitHero({asset,backgroundColor,children}:{asset:number;backgroundColor:string;children:ReactNode}){
 const [width,setWidth]=useState(0);
 const {width:iw,height:ih}=Image.resolveAssetSource(asset);
 const height=width&&iw?width*ih/iw*1.07:510;
 return <View style={[styles.modalPortraitWrap,{minHeight:height,backgroundColor}]} onLayout={event=>setWidth(event.nativeEvent.layout.width)}>
  <Image source={asset} style={{position:'absolute',width:'100%',height:'100%',left:0,top:0}} resizeMode="cover" accessible={false}/>
  <Image source={fades.dark} style={{position:'absolute',bottom:0,left:0,width:'100%',height:'50%',tintColor:backgroundColor}} resizeMode="stretch" accessible={false}/>
  <View style={styles.heroCopy}>{children}</View>
 </View>;
}
export function MobileEditorialCatalog({home=false,initialProduct,viewportRef,interactionRef,tutorialOpen=false,tutorialNudge=false}:{home?:boolean;initialProduct?:string;viewportRef?:RefObject<View|null>;interactionRef?:RefObject<(()=>void)|null>;tutorialOpen?:boolean;tutorialNudge?:boolean}){
 const {colors,theme}=useMobileTheme();const {locale}=useMobileUiLocale();const insets=useSafeAreaInsets();
 const tr=(s:string)=>syncedMobileCopy(s,locale);
 const carouselRef=useRef<View>(null),scrollRef=useRef<ScrollView>(null),scrollOffset=useRef(0);
 const [carouselWidth,setCarouselWidth]=useState(0);
 const [backAvailable,setBackAvailable]=useState(false),[nextAvailable,setNextAvailable]=useState(true),[scrollProgress,setScrollProgress]=useState(0);
 const cardWidth=carouselCardWidth(carouselWidth);
 const maxOffset=Math.max(0,primary.length*(cardWidth+12)-12-carouselWidth);
 const thumbWidth=carouselWidth>0?Math.min(100,Math.max(14,100*carouselWidth/(maxOffset+carouselWidth))):24;
 const [chosen,setChosen]=useState<EditorialProductV2|null>(null);
 const hint=useCatalogSwipeHint(carouselRef,viewportRef,interactionRef,chosen===null&&!tutorialOpen,tutorialNudge);
 const stepCarousel=(direction:number)=>{
  hint.interact();
  const target=Math.max(0,Math.min(maxOffset,scrollOffset.current+direction*(cardWidth+12)));
  scrollRef.current?.scrollTo({x:target,animated:true});
 };
 const carouselLabels=({'ko-KR':['이전 카드','다음 카드'],'en-US':['Previous card','Next card'],'ja-JP':['前のカード','次のカード'],'zh-CN':['上一张卡片','下一张卡片'],'zh-TW':['上一張卡片','下一張卡片']} as const)[locale]??['Previous card','Next card'];
 const [expanded,setExpanded]=useState<ReadonlySet<string>>(new Set()); const [addonsOpen,setAddonsOpen]=useState(false);
 const choose=(p:EditorialProductV2|null)=>{issuedEpoch.current++;currentIssued.current=null;setIssued(null);setExpanded(new Set());setAddonsOpen(false);setChosen(p);};
 const toggleAddon=(id:string)=>{LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);setExpanded(previous=>{const next=new Set(previous);if(next.has(id))next.delete(id);else next.add(id);return next;});};
 useEffect(()=>{if(!home&&initialProduct){const target=SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===initialProduct);if(target)choose(target);router.setParams({product:''});}},[initialProduct,home]);
 const [issued,setIssued]=useState<{owner:string;ids:ReadonlySet<string>}|null>(null);
 const issuedEpoch=useRef(0);
 const currentIssued=useRef<{owner:string;ids:ReadonlySet<string>}|null>(null);
 useEffect(()=>{
  currentIssued.current=null;setIssued(null);
  if(!chosen)return;
  let alive=true;
  const clear=()=>{issuedEpoch.current++;currentIssued.current=null;setIssued(null);};
  const refresh=async()=>{
   clear();const n=issuedEpoch.current;
   const current=()=>alive&&n===issuedEpoch.current&&AppState.currentState==='active';
   try{
    const session=await runtime.memberSession.read();
    if(!current()||!session?.user.id)return;
    const owner=session.user.id;
    const results=await runtime.memberSession.withMemberBearer(b=>Promise.allSettled([readNarrativeLibrary(runtime.apiClient,b),readMobileReportOrders(runtime.config.apiOrigin,b)]));
    const next=await runtime.memberSession.read();
    if(!current()||next?.user.id!==owner)return;
    const ids=new Set<string>();
    if(results[0].status==='fulfilled')for(const row of results[0].value){
     const p=SAJU_EDITORIAL_PRODUCTS_V2.find(x=>x.id===row.editorialProductId);
     if(p&&(p.route==='specialist'||p.route==='seasonal')&&p.domain===row.specialtyId&&row.chapterId===(p.kind==='base'?null:p.id)&&row.status==='ready'&&!row.retention?.expired)ids.add(p.id);
    }
    if(results[1].status==='fulfilled')for(const order of results[1].value)if(order.phase==='ready')ids.add(order.productId);
    const value={owner,ids};currentIssued.current=value;setIssued(value);
   }catch{/* Unproven ownership never exposes the archive action. */}
  };
  const unsubscribe=subscribeMobileSubjectCredentialChangesV1(()=>{clear();choose(null);});
  const app=AppState.addEventListener('change',state=>{if(state==='active')void refresh();else clear();});
  void refresh();
  return()=>{alive=false;issuedEpoch.current++;currentIssued.current=null;unsubscribe();app.remove();};
 },[chosen]);
 const openLibrary=async(id:string)=>{
  const owned=currentIssued.current,n=issuedEpoch.current;
  if(!owned?.ids.has(id)||AppState.currentState!=='active')return;
  try{const next=await runtime.memberSession.read();if(n===issuedEpoch.current&&currentIssued.current===owned&&next?.user.id===owned.owner&&AppState.currentState==='active'){choose(null);router.push('/records');}}catch{/* No verified member session. */}
 };
 const price=(p:EditorialProductV2)=>{const n=getEditorialDisplayPriceKrwV2(p).toLocaleString(locale);return locale==='ko-KR'?n+'원':locale==='ja-JP'?n+'ウォン':locale==='zh-CN'?n+'韩元':locale==='zh-TW'?n+'韓元':'₩'+n};
 const name=(p:EditorialProductV2)=>resolveCharacterDisplayNameV1(p.character,locale)??tr('명하');
 const card=(p:EditorialProductV2)=>{
  const portrait=artwork[p.character], closeFrame=p.character==='yeoul'||p.character==='yunho';
  const scheme=theme==='dark'?{bg:'#14212a',ink:'#fff6e9',muted:'#e7e1d7',name:'#f1d2b8'}:{bg:'#e7ddd0',ink:'#30272b',muted:'#574b46',name:'#30272b'};
  return <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={tr(p.title)} onPress={()=>choose(p)} style={[styles.card,{width:cardWidth,backgroundColor:scheme.bg,borderColor:colors.border}]}>
   {portrait&&<>{closeFrame&&<Image source={portrait} style={styles.backing} blurRadius={12} resizeMode="cover" accessible={false}/>}<Image source={portrait} style={[styles.portrait,closeFrame&&styles.closePortrait]} resizeMode="cover" accessible={false}/></>}
   <Image source={fades[theme]} style={styles.fade} resizeMode="stretch" accessible={false}/>
   <View style={styles.cardCopy}><View style={styles.readerName}><View style={[styles.dot,{backgroundColor:editorialProductPresentation(p).color}]}/><Text numberOfLines={1} style={[styles.kicker,{color:scheme.name}]}>{name(p)}</Text></View><Text style={[styles.name,{color:scheme.ink}]}>{tr(p.title)}</Text><Text numberOfLines={2} style={[styles.cardDescription,{color:scheme.muted}]}>{tr(editorialProductPresentation(p).copy)}</Text></View>
  </Pressable>;
 };
 return <View style={styles.root}>
  <View style={styles.headingGroup}><MobileBrandTitle style={[styles.heading,{color:colors.ink}]}>{tr(home?'나에게 필요한 해설':'분야별 해설')}</MobileBrandTitle>
   {home&&<><Text style={[styles.sectionSupport,{color:colors.muted}]}>{tr('9가지 전문 분야. 좌우로 넘기며 원하는 해설을 찾아보세요.')}</Text><Pressable accessibilityRole="button" onPress={()=>router.push('/reading')}><Text style={{color:colors.navy,fontSize:14,fontWeight:'700'}}>{tr('전체 해설 보기')} →</Text></Pressable></>}
  </View>
  <View ref={carouselRef} collapsable={false} onLayout={e=>setCarouselWidth(e.nativeEvent.layout.width)}>
   <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} onTouchStart={hint.interact} onScrollBeginDrag={hint.interact} scrollEventThrottle={32}
    onScroll={e=>{const {contentOffset,contentSize,layoutMeasurement}=e.nativeEvent;scrollOffset.current=contentOffset.x;setBackAvailable(contentOffset.x>4);setNextAvailable(contentOffset.x<contentSize.width-layoutMeasurement.width-4);const limit=Math.max(0,contentSize.width-layoutMeasurement.width);setScrollProgress(limit?Math.round(100*Math.max(0,Math.min(1,contentOffset.x/limit))):0);}}>
    <Animated.View style={[styles.carousel,{transform:[{translateX:hint.shift}]}]}>{primary.map(card)}</Animated.View>
   </ScrollView>
  </View>
  <View style={styles.carouselControls}>
   <View accessible={false} style={[styles.carouselTrack,{backgroundColor:theme==='dark'?'#36434B':'#E0D3C3'}]}><View style={[styles.carouselThumb,{backgroundColor:colors.gold,width:`${thumbWidth}%`,left:`${(100-thumbWidth)*scrollProgress/100}%`}]}/></View>
   <View style={styles.carouselButtonGroup}>
    {([-1,1] as const).map((direction,i)=>{const enabled=direction===-1?backAvailable:nextAvailable;const ink=enabled?(theme==='dark'?'#17212A':'#FFFBF6'):colors.muted;return <Pressable key={direction} accessibilityRole="button" accessibilityLabel={carouselLabels[i]} accessibilityState={{disabled:!enabled}} disabled={!enabled} onPress={()=>stepCarousel(direction)} style={({pressed})=>[styles.carouselArrow,{borderColor:enabled?colors.gold:colors.border,backgroundColor:enabled?colors.gold:colors.surface,opacity:pressed?.8:enabled?1:.56}]}><View style={[styles.carouselGlyph,{transform:[{scaleX:direction}]}]}><View style={[styles.carouselGlyphStem,{backgroundColor:ink}]}/><View style={[styles.carouselGlyphHead,{borderColor:ink}]}/></View></Pressable>})}
   </View>
  </View>
  {!home&&<><Text style={[styles.heading,{color:colors.ink}]}>{tr('특별 해설')}</Text><View style={styles.special}>{special.map(p=><Pressable key={p.id} accessibilityRole="button" onPress={()=>choose(p)} style={[styles.specialCard,{borderColor:colors.border,backgroundColor:colors.surface}]}><Text style={[styles.name,{color:colors.ink}]}>{tr(p.title)}</Text><Text style={{color:colors.gold,fontWeight:'700'}}>↗</Text></Pressable>)}</View></>}
  <MobileFadeModal retainOnClose visible={chosen!==null} animationType="slide" onRequestClose={()=>choose(null)} presentationStyle="fullScreen" statusBarTranslucent>
   {chosen&&<View style={[styles.modal,{backgroundColor:colors.canvas}]}>
    <ScrollView contentContainerStyle={{paddingBottom:Math.max(24,insets.bottom)}}>
     {fullArtwork[chosen.character]!==undefined&&<ReaderPortraitHero asset={fullArtwork[chosen.character]!} backgroundColor={colors.canvas}>
      <Text style={[styles.kicker,{color:colors.gold}]}>{name(chosen)}</Text><MobileBrandTitle style={[styles.title,{color:colors.ink}]}>{tr(chosen.title)}</MobileBrandTitle>

     </ReaderPortraitHero>}
     <View style={styles.details}>
     <Text style={[styles.heading,{color:colors.ink}]}>{tr('해설 목차')}</Text>
     {chosen.sections.map((s,i)=><View key={s.id} style={[styles.chapter,{borderColor:colors.border}]}><Text style={{color:colors.gold,fontSize:13}}>{String(i+1).padStart(2,'0')}</Text><Text style={[styles.chapterText,{color:colors.ink}]}>{tr(s.title)}</Text></View>)}
     {chosen.kind==='base'&&additional.filter(p=>p.domain===chosen.domain).length>0&&<><Pressable accessibilityRole="button" accessibilityState={{expanded:addonsOpen}} onPress={()=>{LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);setAddonsOpen(v=>!v)}} style={[styles.addonsHeading,{borderColor:colors.border,borderBottomWidth:addonsOpen?StyleSheet.hairlineWidth:0}]}><Text style={[styles.heading,{color:colors.ink}]}>{tr('추가 해설')}</Text><Text style={{color:colors.gold,fontSize:25,lineHeight:30}}>{addonsOpen?'−':'+'}</Text></Pressable>{addonsOpen&&additional.filter(p=>p.domain===chosen.domain).map(p=>{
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
          {issued?.ids.has(p.id)&&<Pressable accessibilityRole="button" onPress={()=>void openLibrary(p.id)} style={[styles.addonAction,{borderColor:colors.border}]}><Text style={{color:colors.navy,fontWeight:'700'}}>{tr('내 해설서 보관함')} →</Text></Pressable>}
         </View>}
       </View>;
     })}</>}
     <View style={[styles.closed,{borderColor:colors.border}]}><View style={styles.purchaseRow}><View style={styles.priceColumn}><Text style={[styles.purchaseLabel,{color:colors.muted}]}>{tr(chosen.kind==='base'?'분야별 해설':'특별 해설')}</Text><Text adjustsFontSizeToFit numberOfLines={1} style={[styles.purchasePrice,{color:colors.ink}]}>{price(chosen)}</Text></View><View style={styles.purchaseAction}><Pressable disabled accessibilityRole="button" accessibilityState={{disabled:true}} style={[styles.purchaseDisabled,{backgroundColor:theme==='dark'?'#D2D4D1':'#DEDFDA'}]}><Text style={{color:theme==='dark'?'#272C29':'#343C36',fontWeight:'700',fontSize:15,textAlign:'center'}}>{tr('판매 준비 중')}</Text></Pressable></View></View>{issued?.ids.has(chosen.id)&&<><Text style={{color:colors.muted,fontSize:13}}>{tr('이미 발급받은 해설서는 보관함에서 확인하세요.')}</Text><Pressable accessibilityRole="button" onPress={()=>void openLibrary(chosen.id)} style={[styles.addonAction,{borderColor:colors.border}]}><Text style={{color:colors.navy,fontWeight:'700'}}>{tr('내 해설서 보관함')} →</Text></Pressable></>}<Text style={{color:colors.muted,fontSize:13}}>{tr('발급 완료일부터 1년간 온라인 열람 및 보관용 PDF 다운로드')}</Text></View>
     </View>
    </ScrollView>
    <Pressable accessibilityRole='button' accessibilityLabel={tr('닫기')} onPress={()=>choose(null)} style={[styles.close,{top:Math.max(insets.top,24)+6}]}><Text style={{color:'#fff',fontSize:31,textShadowColor:'rgba(0,0,0,0.85)',textShadowRadius:5,textShadowOffset:{width:0,height:1}}}>×</Text></Pressable>
   </View>}
  </MobileFadeModal>
 </View>
}
const styles=StyleSheet.create({root:{gap:12},headingGroup:{gap:5},heading:{fontSize:25,fontWeight:'700',letterSpacing:-0.4},sectionSupport:{fontSize:14,lineHeight:21},carousel:{flexDirection:'row',gap:12,paddingTop:2,paddingBottom:4},carouselControls:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:20,paddingTop:1,paddingBottom:5},carouselTrack:{flex:1,maxWidth:144,height:4,borderRadius:2,overflow:'hidden'},carouselThumb:{position:'absolute',height:4,borderRadius:2},carouselButtonGroup:{flexDirection:'row',gap:8},carouselArrow:{width:44,height:44,borderWidth:1,borderRadius:14,alignItems:'center',justifyContent:'center'},carouselGlyph:{width:22,height:22,alignItems:'center',justifyContent:'center'},carouselGlyphStem:{width:17,height:2,borderRadius:1},carouselGlyphHead:{position:'absolute',right:3,width:10,height:10,borderTopWidth:2,borderRightWidth:2,transform:[{rotate:'45deg'}]},card:{width:171,height:250,borderRadius:12,borderWidth:1,overflow:'hidden',justifyContent:'flex-end'},portrait:{position:'absolute',top:0,left:0,width:'100%',height:'100%'},backing:{position:'absolute',top:0,left:0,width:'100%',height:'100%'},closePortrait:{width:'88%',left:'6%'},fade:{position:'absolute',left:0,bottom:0,width:'100%',height:'100%'},cardCopy:{padding:13,gap:4},readerName:{flexDirection:'row',alignItems:'center',gap:6},dot:{width:5,height:5,borderRadius:3},kicker:{fontSize:13,fontWeight:'800'},name:{fontSize:19,fontWeight:'700',lineHeight:25},cardDescription:{fontSize:12,lineHeight:16},amount:{fontSize:13,fontWeight:'700'},modalPortraitWrap:{width:'100%',position:'relative',overflow:'hidden',justifyContent:'flex-end'},heroCopy:{paddingHorizontal:24,paddingTop:16,paddingBottom:20,gap:5},addonsHeading:{minHeight:54,flexDirection:"row",alignItems:"center",justifyContent:"space-between",borderBottomWidth:StyleSheet.hairlineWidth,paddingVertical:8},addonCard:{borderRadius:12,borderWidth:1,overflow:'hidden'},addonSummary:{minHeight:62,paddingHorizontal:14,paddingVertical:12,flexDirection:'row',alignItems:'center',gap:10},addonTitle:{fontSize:16,fontWeight:'700',flex:1},addonPrice:{fontSize:14,fontWeight:'700'},addonToggle:{fontSize:20,fontWeight:'600',width:20,textAlign:'center'},addonBody:{borderTopWidth:StyleSheet.hairlineWidth,paddingHorizontal:14,paddingVertical:12,gap:10},addonAction:{alignSelf:'flex-start',borderWidth:1,borderRadius:8,paddingHorizontal:13,paddingVertical:10},special:{gap:10},specialCard:{borderRadius:12,borderWidth:1,padding:14,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},modal:{flex:1},close:{position:'absolute',right:12,width:48,height:48,alignItems:'center',justifyContent:'center',zIndex:3},details:{paddingHorizontal:24,paddingTop:12,paddingBottom:56,gap:16},title:{fontSize:32,fontWeight:'700'},chapter:{borderBottomWidth:StyleSheet.hairlineWidth,paddingVertical:10,flexDirection:'row',gap:16},chapterText:{flex:1,fontSize:15,fontWeight:"600",lineHeight:23},purchaseRow:{flexDirection:'row',alignItems:'center',gap:14},priceColumn:{flex:1,minWidth:0,gap:3},purchaseLabel:{fontSize:13,lineHeight:18,fontWeight:'500'},purchasePrice:{fontSize:25,lineHeight:31,fontWeight:'700',letterSpacing:-0.6},purchaseAction:{flex:1.2,minWidth:0},purchaseDisabled:{minHeight:48,borderRadius:7,alignItems:'center',justifyContent:'center',paddingHorizontal:8,paddingVertical:10},closed:{borderTopWidth:StyleSheet.hairlineWidth,paddingTop:18,gap:15}});
