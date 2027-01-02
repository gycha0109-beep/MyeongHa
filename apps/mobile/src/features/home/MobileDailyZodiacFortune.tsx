import {MobileFadeModal} from '@/ui/MobileFadeModal';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, AppState, Image } from 'react-native';
import { router } from 'expo-router';

import { dailyZodiacFortuneV1 } from '../../../../../packages/domain/src/daily-zodiac';
import { mobileDailyZodiacAvailabilityV1 } from './mobile-daily-zodiac';
import { resolveMobileZodiacAnimalV1 } from './mobile-zodiac-animal';
import type { MobileHomeControllerSnapshotV1 } from './mobile-home-controller';
import { subscribeMobileSubjectCredentialChangesV1 } from '@/core/session/mobile-subject-credential-changes';
import { mobileColors } from '@/ui/mobile-colors';
import { syncedMobileCopy } from '@/ui/mobile-synced-copy';
import { MobileBrandTitle } from '@/ui/MobileBrandType';
import { MobileUiText } from '@/ui/MobileUiText';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { useMobileThemedStyles } from '@/ui/use-mobile-themed-styles';
import { useMobileTheme } from '@/ui/mobile-theme';

const homeAnimals = [require('../../../../web/assets/zodiac/horse.png'),require('../../../../web/assets/zodiac/rabbit.png'),require('../../../../web/assets/zodiac/rooster.png')];
const homeFortuneNotes = {'ko-KR':'나의 띠로 오늘의 흐름을 살펴보세요.','en-US':'See what today holds for your zodiac sign.','ja-JP':'自分の干支から今日の流れを見てみましょう。','zh-CN':'按照你的生肖，看看今天的运势。','zh-TW':'依照你的生肖，看看今天的運勢。'} as const;
const homeFortuneCopy = {'ko-KR':'운세 확인','en-US':'View fortune','ja-JP':'運勢を見る','zh-CN':'查看运势','zh-TW':'查看運勢'} as const;

export function MobileDailyZodiacFortune({ snapshot, onRefresh, homeFeature = false }: {
  snapshot: MobileHomeControllerSnapshotV1;
  onRefresh: () => Promise<void>;
  homeFeature?: boolean;
}) {
  const styles = useMobileThemedStyles(staticStyles);
  const {theme, colors} = useMobileTheme();
  const { locale, t } = useMobileUiLocale();
  const [revealed, setRevealed] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const availability = mobileDailyZodiacAvailabilityV1(snapshot.state, snapshot.refreshing);
  const fortune = availability.kind === 'ready'
    ? dailyZodiacFortuneV1(availability.branch, locale, now) : null;
  const animal = fortune && availability.kind === 'ready'
    ? resolveMobileZodiacAnimalV1(availability.branch) : null;

  useEffect(() => subscribeMobileSubjectCredentialChangesV1(() => setRevealed(false)), []);
  useEffect(() => {
    if (!revealed) return;
    const update = () => setNow(new Date());
    const timer = setInterval(update, 30_000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') update();
    });
    return () => { clearInterval(timer); subscription.remove(); };
  }, [revealed]);

  function openFortune() {
    setNow(new Date());
    setRevealed(true);
  }

  const message = fortune?.text ?? (availability.kind === 'loading'
    ? t('띠를 확인하고 있습니다.')
    : availability.kind === 'member_required'
      ? t('로그인하고 출생 정보를 입력하면 오늘의 띠별 운세를 확인할 수 있습니다.')
      : availability.kind === 'birth_required'
        ? t('출생 정보를 입력하면 오늘의 띠별 운세를 확인할 수 있습니다.')
        : availability.kind === 'ambiguous'
          ? t('정확한 띠를 확인하려면 출생 시각을 확인해 주세요.')
          : t('띠 정보를 불러오지 못했습니다. 다시 시도해 주세요.'));

  return (
    <View style={styles.section}>
      {homeFeature ? <Pressable accessibilityRole="button" accessibilityLabel={t('오늘의 띠별 운세')} onPress={openFortune} style={[styles.homeCard,{backgroundColor:colors.surface,borderColor:colors.border}]}>
        <View style={styles.homeArt} accessible={false}>{homeAnimals.map((source,i)=><Image key={i} source={source} resizeMode="contain" accessible={false} style={[styles.homeAnimal,i===0?{top:0,left:36}:i===1?{bottom:1,left:4}:{bottom:1,right:0}]}/>)}</View>
        <View style={styles.homeCopy}>
          <MobileBrandTitle style={[styles.homeTitle,{color:colors.ink}]}>{t('오늘의 띠별 운세')}</MobileBrandTitle>
          <Text style={{fontSize:13,lineHeight:19,color:colors.muted}}>{homeFortuneNotes[locale]??homeFortuneNotes['ko-KR']}</Text>
          <View style={[styles.homeAction,{borderColor:theme==='dark'?'#f2b7cb':'#762d48'}]}><Text style={{color:theme==='dark'?'#f2b7cb':'#762d48',fontWeight:'700',fontSize:14}}>{homeFortuneCopy[locale]??homeFortuneCopy['ko-KR']} →</Text></View>
        </View>
      </Pressable> : <Pressable accessibilityRole="button" onPress={openFortune} style={styles.card}>
        <View style={styles.symbol}>
          <Text style={styles.symbolText}>✦</Text>
        </View>
        <View style={styles.copy}>
          <MobileUiText style={styles.callToAction}>오늘의 띠별 운세</MobileUiText>
          <Text style={styles.cardSub}>{syncedMobileCopy("출생 정보를 등록하면 오늘의 띠별 운세를 볼 수 있어요.",locale)}</Text>
        </View>
        <Text style={styles.arrow}>→</Text>
      </Pressable>}
      <MobileFadeModal visible={revealed} animationType="fade" transparent onRequestClose={() => setRevealed(false)}>
        <View style={styles.overlay}>
          <View style={styles.dialog} accessibilityLabel={t('오늘의 띠별 운세')}>
            <View style={styles.dialogTop}>
              <Text style={styles.kicker}>DAILY ZODIAC</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={t('운세 닫기')}
                onPress={() => setRevealed(false)} style={styles.closeButton}>
                <Text style={styles.closeText}>✕</Text>
              </Pressable>
            </View>
            <MobileBrandTitle style={styles.dialogTitle}>{t("오늘의 띠별 운세")}</MobileBrandTitle>
            {animal ? <Image source={animal} style={styles.animal} resizeMode="contain" accessible={false} />
              : <Text style={styles.ornament}>✦</Text>}
            {fortune && <Text style={styles.metadata}>{fortune.date} · {fortune.zodiac}</Text>}
            <Text style={styles.message}>{message}</Text>
            <Text style={styles.ornament}>◇</Text>
            {fortune && <MobileUiText style={styles.caption}>한국 시간 기준 · 개인 사주 해설과는 별개의 전통적 참고 운세입니다.</MobileUiText>}
            {availability.kind === 'member_required' && <Pressable accessibilityRole="button" style={styles.action}
              onPress={() => { setRevealed(false); router.push('/my'); }}>
              <MobileUiText style={styles.actionText}>로그인 / 회원가입</MobileUiText>
            </Pressable>}
            {availability.kind === 'birth_required' && <Pressable accessibilityRole="button" style={styles.action}
              onPress={() => { setRevealed(false); router.push('/birth'); }}>
              <MobileUiText style={styles.actionText}>출생 정보 입력하기</MobileUiText>
            </Pressable>}
            {availability.kind === 'ambiguous' && <Pressable accessibilityRole="button" style={styles.action}
              onPress={() => { setRevealed(false); router.push({ pathname: '/birth', params: { edit: '1' } }); }}>
              <MobileUiText style={styles.actionText}>출생 시각 확인하기</MobileUiText>
            </Pressable>}
            {availability.kind === 'unavailable' && <Pressable accessibilityRole="button" style={styles.action}
              onPress={() => { setNow(new Date()); void onRefresh(); }}>
              <MobileUiText style={styles.actionText}>다시 시도</MobileUiText>
            </Pressable>}
          </View>
        </View>
      </MobileFadeModal>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 11 },
  homeCard:{minHeight:170,position:'relative',borderRadius:14,borderWidth:1,overflow:'hidden',justifyContent:'center'},
  homeArt:{position:'absolute',right:12,bottom:11,width:110,height:110},
  homeAnimal:{position:'absolute',width:61,height:61},
  homeCopy:{paddingHorizontal:19,paddingVertical:18,gap:9,maxWidth:'72%'},
  homeTitle:{fontSize:25,lineHeight:33,fontWeight:'700'},
  homeAction:{minHeight:40,paddingHorizontal:13,borderRadius:8,borderWidth:1,alignSelf:'flex-start',justifyContent:'center'},
  head: { gap: 5 },
  kicker: { color: mobileColors.gold, fontSize: 11, letterSpacing: 1.1, fontWeight: '900' },
  title: { color: mobileColors.ink, fontSize: 23, fontWeight: '900' },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 15,
    borderRadius: 12, backgroundColor: mobileColors.surface,
    borderWidth: 1, borderColor: mobileColors.border,
    padding: 12, minHeight: 76,
  },
  symbol: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: mobileColors.canvas,
    borderWidth: 1, borderColor: mobileColors.gold,
    alignItems: 'center', justifyContent: 'center',
  },
  symbolText: { color: mobileColors.gold, fontSize: 25 },
  copy: { flex: 1, gap: 7 },
  callToAction: { color: mobileColors.ink, fontSize: 16, fontWeight: '900' },
  cardSub:{fontSize:13,lineHeight:19,color:mobileColors.muted},
  arrow: { color: mobileColors.navy, fontSize: 22, fontWeight: '700' },
  overlay: {
    flex: 1, justifyContent: 'center', padding: 22,
    backgroundColor: 'rgba(20, 30, 42, 0.67)',
  },
  dialog: {
    borderRadius: 22, borderWidth: 1, borderColor: mobileColors.gold,
    backgroundColor: mobileColors.surface,
    paddingHorizontal: 23, paddingVertical: 21,
    gap: 13, alignItems: 'center',
  },
  dialogTop: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  closeButton: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: mobileColors.ink, fontSize: 17 },
  dialogTitle: { color: mobileColors.ink, fontSize: 23, fontWeight: '900' },
  ornament: { color: mobileColors.gold, fontSize: 28, fontWeight: '800' },
  animal: { width: 36, height: 36 },
  metadata: { color: mobileColors.ink, fontSize: 15, textAlign: 'center' },
  action: { borderRadius: 12, backgroundColor: mobileColors.navy, paddingVertical: 12, paddingHorizontal: 18 },
  actionText: { color: mobileColors.surface, fontSize: 15, fontWeight: '800' },
  caption: { color: mobileColors.ink, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  message: {
    color: mobileColors.ink, fontSize: 21, fontWeight: '700',
    lineHeight: 32, textAlign: 'center', paddingHorizontal: 7, paddingVertical: 18,
  },
});
const staticStyles = styles;
