import { router } from 'expo-router';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { Pressable, Text, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { MobilePremiumHomeHero } from '@/features/home/MobilePremiumHomeHero';
import { MobileBrandTitle } from '@/ui/MobileBrandType';
import { syncedMobileCopy } from '@/ui/mobile-synced-copy';
import { MobileEditorialCatalog } from '@/features/reading/MobileEditorialCatalog';
import { useMobileHomeV1 } from '@/features/home/use-mobile-home';
import { mobileColors } from '@/ui/mobile-colors';
import { useMobileThemedStyles } from '@/ui/use-mobile-themed-styles';
import { useMobileTheme } from '@/ui/mobile-theme';
import { MobileDailyZodiacFortune } from '@/features/home/MobileDailyZodiacFortune';

export default function HomeScreen() {
  const styles = useMobileThemedStyles(staticStyles);
  const { colors } = useMobileTheme();
  const { locale } = useMobileUiLocale();
  const tr=(s:string)=>syncedMobileCopy(s,locale);
  const { snapshot, refresh } = useMobileHomeV1();


  return (
    <View style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={snapshot.refreshing}
            onRefresh={() => void refresh()}
            tintColor={colors.navy}
          />
        }
      >
        <MobilePremiumHomeHero />
        <MobileEditorialCatalog home />
        <View style={styles.everyday}>
          <MobileBrandTitle style={[styles.sectionTitle,{color:colors.ink}]}>{tr('일상 속 명하')}</MobileBrandTitle>
          <MobileDailyZodiacFortune snapshot={snapshot} onRefresh={refresh} />
          <UtilityCard glyph="月" title={tr('이번 달 사주 해설')} body={tr('판매 준비 중 · 구성 살펴보기')} onPress={()=>router.push({pathname:'/reading',params:{product:'month'}})}/>
          <UtilityCard glyph="命" title={tr('출생 정보 관리')} body={tr('저장된 명식 정보 확인')} onPress={()=>router.push('/my')}/>
        </View>


      </ScrollView>
    </View>  );
}

function UtilityCard({glyph,title,body,onPress}:{glyph:string;title:string;body:string;onPress:()=>void}){
 const {colors}=useMobileTheme();return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.utility,{borderColor:colors.border,backgroundColor:colors.surface}]}><View style={[styles.glyph,{borderColor:colors.border}]}><Text style={{fontSize:23,color:colors.gold}}>{glyph}</Text></View><View style={{flex:1,gap:4}}><Text style={{fontSize:16,fontWeight:'700',color:colors.ink}}>{title}</Text><Text style={{fontSize:13,lineHeight:19,color:colors.muted}}>{body}</Text></View><Text style={{fontSize:23,color:colors.gold}}>›</Text></Pressable>;
}
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: mobileColors.canvas },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
    gap: 26,
  },
  everyday:{gap:10},sectionTitle:{fontSize:25,fontWeight:'700',marginBottom:3},utility:{flexDirection:'row',alignItems:'center',gap:12,borderWidth:1,borderRadius:12,padding:12,minHeight:76},glyph:{width:44,height:44,borderRadius:22,borderWidth:1,alignItems:'center',justifyContent:'center'},
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: mobileColors.border },
});
const staticStyles = styles;
