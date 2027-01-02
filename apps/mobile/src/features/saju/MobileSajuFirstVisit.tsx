import {AccessibilityInfo, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {useEffect,useState,useRef} from 'react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useMobileTheme} from '@/ui/mobile-theme';
import {useMobileUiLocale} from '@/ui/mobile-ui-locale';
import {MobileBrandTitle,MobileSajuGlyph} from '@/ui/MobileBrandType';

const portraits=[require('../../../../web/assets/characters/baekheon-portrait-v2.webp'),require('../../../../web/assets/characters/doyoon-portrait-v2.webp'),require('../../../../web/assets/characters/yunho-portrait-v2.webp')];
const copy={
 'ko-KR':{heading:'나의 사주, 이렇게 보세요',aTitle:'나만의 여덟 글자, 명식',aBody:'생년월일과 태어난 시간을 입력하면 태어난 순간을 담은 8글자의 명식을 볼 수 있어요.',bTitle:'궁금한 분야의 해설을\n선택하세요',bBody:'캐릭터별 해설 카드를 좌우로 넘기며 재물, 직업, 연애 등 원하는 분야를 찾아보세요.',chart:['시','일','월','년'],sample:'명식 예시',cards:['재물','인간관계','건강'],next:'다음',skip:'건너뛰기',finish:'내 사주 보기',close:'닫기',step:'안내'},
 'en-US':{heading:'Explore your Saju',aTitle:'Your eight-character birth chart',aBody:'Enter your birth date and time to see the eight characters that represent your moment of birth.',bTitle:'Choose a reading that interests you',bBody:'Swipe through the character cards to find readings about wealth, career, relationships and more.',chart:['Hour','Day','Month','Year'],sample:'Example chart',cards:['Wealth','Relationships','Health'],next:'Next',skip:'Skip',finish:'View my Saju',close:'Close',step:'Guide'},
 'ja-JP':{heading:'四柱推命の楽しみ方',aTitle:'自分だけの八文字の命式',aBody:'生年月日と生まれた時刻を入力すると、誕生の瞬間を表す八文字の命式が表示されます。',bTitle:'気になる分野の解説を選ぶ',bBody:'キャラクターのカードを左右にスワイプして、財運・仕事・恋愛など気になる解説を探しましょう。',chart:['時','日','月','年'],sample:'命式の例',cards:['財運','人間関係','健康'],next:'次へ',skip:'スキップ',finish:'自分の命式を見る',close:'閉じる',step:'ガイド'},
 'zh-CN':{heading:'如何查看自己的八字',aTitle:'属于你的八字命盘',aBody:'输入出生日期和时间，即可查看代表出生时刻的八字命盘。',bTitle:'选择感兴趣的解读',bBody:'左右滑动人物卡片，选择财运、事业、感情等你想了解的主题。',chart:['时','日','月','年'],sample:'命盘示例',cards:['财运','人际关系','健康'],next:'下一步',skip:'跳过',finish:'查看我的八字',close:'关闭',step:'指南'},
 'zh-TW':{heading:'如何查看自己的八字',aTitle:'屬於你的八字命盤',aBody:'輸入出生日期和時間，即可查看代表出生時刻的八字命盤。',bTitle:'選擇感興趣的解讀',bBody:'左右滑動人物卡片，選擇財運、事業、感情等想了解的主題。',chart:['時','日','月','年'],sample:'命盤範例',cards:['財運','人際關係','健康'],next:'下一步',skip:'略過',finish:'查看我的八字',close:'關閉',step:'指南'},
} as const;
const glyphs=[['甲','子'],['乙','丑'],['丙','寅'],['丁','卯']] as const;


export function MobileSajuFirstVisit({visible,onDismiss}:{visible:boolean;onDismiss:()=>void}){
 const {colors,theme}=useMobileTheme(),{locale}=useMobileUiLocale(),{height,width,fontScale}=useWindowDimensions(),insets=useSafeAreaInsets();
 const c=copy[locale]??copy['ko-KR'];
 const [page,setPage]=useState(0),[reduced,setReduced]=useState(true);
 const bodyScroll=useRef<ScrollView>(null);
 useEffect(()=>{let alive=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(alive)setReduced(v)}).catch(()=>{});const s=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{alive=false;s.remove()}},[]);
 useEffect(()=>{if(visible)setPage(0)},[visible]);
 useEffect(()=>{bodyScroll.current?.scrollTo({y:0,animated:false})},[page]);
 const last=page===1,dark=theme==='dark',buttonBg=colors.navy,buttonInk=dark?'#172838':'#FFFBF6';
 const compact=width<350||height<710||fontScale>1.3;
 const softBorder=dark?'#3E4D55':'#E4D7C7';
 return <Modal visible={visible} transparent animationType={reduced?'none':'fade'} statusBarTranslucent onRequestClose={onDismiss}>
  <View style={[s.backdrop,{paddingTop:Math.max(insets.top,12),paddingBottom:Math.max(insets.bottom,12),paddingHorizontal:compact?12:18}]}>
   <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={onDismiss}/>
   <View accessibilityViewIsModal style={[s.panel,{maxHeight:Math.max(250,height-insets.top-insets.bottom-24),backgroundColor:colors.surface,borderColor:colors.border,paddingHorizontal:compact?18:24}]}>
    <View style={s.top}>
     <View style={s.topCopy}>
      <Text style={[s.kicker,{color:colors.gold}]}>{c.step}  0{page+1} / 02</Text>
      <View style={s.progress} accessible={false}>{[0,1].map(i=><View key={i} style={[s.progressSegment,{backgroundColor:i<=page?colors.gold:softBorder}]}/>)}</View>
     </View>
     <Pressable accessibilityRole="button" accessibilityLabel={c.close} testID="saju-intro-close" onPress={onDismiss} style={({pressed})=>[s.close,{borderColor:softBorder,backgroundColor:pressed?colors.canvas:colors.surface}]}><Text style={[s.closeText,{color:colors.muted}]}>{'\u00d7'}</Text></Pressable>
    </View>
    <ScrollView ref={bodyScroll} bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
     <View style={s.introCopy}>
      <Text style={[s.heading,{color:colors.muted}]}>{c.heading}</Text>
      <MobileBrandTitle accessibilityRole="header" style={[s.title,{color:colors.ink,fontSize:compact?23:26,lineHeight:compact?33:37}]}>{last?c.bTitle:c.aTitle}</MobileBrandTitle>
     </View>
     {last?
      <View style={[s.preview,{backgroundColor:colors.canvas,borderColor:softBorder}]} accessible={false}>
       <View style={s.cards}>{portraits.map((art,i)=><View key={i} style={[s.readerCard,{borderColor:softBorder,backgroundColor:colors.surface}]}>
        <Image source={art} style={[s.readerArt,{height:compact?76:114}]} resizeMode="cover" accessible={false}/>
        <View style={[s.readerCaption,{borderColor:softBorder}]}><Text style={[s.readerLabel,{color:colors.ink}]}>{c.cards[i]}</Text></View>
       </View>)}</View>
       <View style={s.swipeDemo}><View style={[s.swipeLine,{backgroundColor:softBorder}]}/><Text style={[s.swipeArrow,{color:colors.gold}]}>{'\u2190     \u2192'}</Text><View style={[s.swipeLine,{backgroundColor:softBorder}]}/></View>
      </View>:
      <View style={[s.preview,{backgroundColor:colors.canvas,borderColor:softBorder}]} accessible={false}>
       <View style={s.sampleRow}><View style={[s.sampleRule,{backgroundColor:softBorder}]}/><Text style={[s.sample,{color:colors.muted}]}>{c.sample}</Text><View style={[s.sampleRule,{backgroundColor:softBorder}]}/></View>
       <View style={s.pillars}>{glyphs.map((pair,i)=><View key={i} style={s.pillar}>
        <Text style={[s.columnTitle,{color:colors.muted}]}>{c.chart[i]}</Text>
        {pair.map((glyph,j)=><View key={j} style={[s.glyphBox,{height:compact?39:46,backgroundColor:colors.surface,borderColor:softBorder}]}><MobileSajuGlyph style={[s.glyph,{color:colors.ink}]}>{glyph}</MobileSajuGlyph></View>)}
       </View>)}</View>
      </View>}
     <Text style={[s.body,{color:colors.muted}]}>{last?c.bBody:c.aBody}</Text>
    </ScrollView>
    <View style={[s.footer,{borderColor:softBorder}]}>
     <Pressable accessibilityRole="button" testID="saju-intro-next" onPress={last?onDismiss:()=>setPage(1)} style={({pressed})=>[s.action,{backgroundColor:buttonBg,opacity:pressed?.82:1}]}><Text style={[s.actionText,{color:buttonInk}]}>{last?c.finish:c.next}</Text><Text style={[s.actionArrow,{color:buttonInk}]} accessible={false}>{'\u2192'}</Text></Pressable>
     <Pressable accessibilityRole="button" testID="saju-intro-skip" onPress={onDismiss} style={({pressed})=>[s.skip,{opacity:pressed?.65:1}]}><Text style={[s.skipText,{color:colors.muted}]}>{c.skip}</Text></Pressable>
    </View>
   </View>
  </View>
 </Modal>;
}
const s=StyleSheet.create({
 backdrop:{flex:1,backgroundColor:'rgba(11,21,26,0.72)',alignItems:'center',justifyContent:'center'},
 panel:{width:'100%',maxWidth:420,borderRadius:24,borderWidth:1,overflow:'hidden',paddingTop:18},
 top:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:18},
 topCopy:{gap:8,flexShrink:1},
 kicker:{fontSize:12,fontWeight:'700',letterSpacing:1},
 progress:{flexDirection:'row',gap:5},
 progressSegment:{height:3,width:31,borderRadius:2},
 close:{width:44,height:44,borderWidth:1,borderRadius:22,alignItems:'center',justifyContent:'center'},
 closeText:{fontSize:24,lineHeight:28},
 content:{gap:20,paddingBottom:20},
 introCopy:{gap:7},
 heading:{fontSize:13,fontWeight:'500',lineHeight:20},
 title:{fontWeight:'700',letterSpacing:-.4},
 preview:{borderWidth:1,borderRadius:15,padding:12,gap:12},
 sampleRow:{flexDirection:'row',alignItems:'center',gap:10},
 sampleRule:{flex:1,height:1},
 sample:{fontSize:11,fontWeight:'600',textAlign:'center'},
 pillars:{flexDirection:'row',gap:7},
 pillar:{flex:1,minWidth:0,gap:6},
 columnTitle:{fontSize:11,textAlign:'center',fontWeight:'600'},
 glyphBox:{borderWidth:1,borderRadius:6,justifyContent:'center',alignItems:'center'},
 glyph:{fontSize:24,lineHeight:30,fontWeight:'600'},
 cards:{flexDirection:'row',gap:7},
 readerCard:{flex:1,minWidth:0,borderWidth:1,borderRadius:8,overflow:'hidden'},
 readerArt:{width:'100%'},
 readerCaption:{minHeight:35,paddingVertical:8,paddingHorizontal:3,borderTopWidth:StyleSheet.hairlineWidth,justifyContent:'center'},
 readerLabel:{textAlign:'center',fontSize:11,fontWeight:'700',lineHeight:16},
 swipeDemo:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:12},
 swipeLine:{height:1,flex:1},
 swipeArrow:{fontSize:19,lineHeight:24,fontWeight:'600',textAlign:'center'},
 body:{fontSize:15,lineHeight:25,letterSpacing:.1},
 footer:{borderTopWidth:StyleSheet.hairlineWidth,paddingTop:16,paddingBottom:7,gap:4},
 action:{minHeight:54,paddingHorizontal:44,paddingVertical:12,borderRadius:11,justifyContent:'center',alignItems:'center'},
 actionText:{fontSize:16,fontWeight:'700',textAlign:'center',lineHeight:23},
 actionArrow:{fontSize:20,position:'absolute',right:17},
 skip:{minHeight:44,alignItems:'center',justifyContent:'center'},
 skipText:{fontSize:14,fontWeight:'600'}
});
