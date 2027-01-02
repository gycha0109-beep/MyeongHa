import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { SajuElementV1 } from '@myeongha/api-client';
import { AccessibilityInfo, AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { mobileBirthServiceV1 } from '@/features/birth/native-mobile-birth-service';
import { syncedMobileCopy } from '@/ui/mobile-synced-copy';
import { MobileEditorialCatalog } from '@/features/reading/MobileEditorialCatalog';
import { SajuPillarMorph } from '@/features/saju/SajuPillarMorph';
import { isSameMobileSajuReadyProfileV1, loadMobileCurrentSajuV1, type MobileSajuLoadStateV1 } from '@/features/saju/mobile-saju-loader';
import { mobileSajuReuseV1 } from '@/features/saju/native-mobile-saju-reuse';
import { MobileSajuLoading } from '@/features/saju/MobileSajuLoading';
import { MobileSajuFirstVisit } from '@/features/saju/MobileSajuFirstVisit';
import { sajuIntroGate } from '@/features/saju/native-saju-intro-gate';
import { SAJU_HOME_INTRO, tutorialScrollTarget } from '@/features/saju/mobile-saju-intro';
import { mobileSajuServiceV1 } from '@/features/saju/native-mobile-saju-service';
import { mobileSajuErrorCopyV1 } from '@/features/saju/mobile-saju-error-copy';
import { createMobileSajuViewModelV1 } from '@/features/saju/saju-view-model';
import { MobileScreen } from '@/ui/MobileScreen';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { MobileUiText } from '@/ui/MobileUiText';
import { mobileColors } from '@/ui/mobile-colors';
import { useMobileThemedStyles } from '@/ui/use-mobile-themed-styles';
import { useMobilePullRefreshV1 } from '@/ui/use-mobile-pull-refresh';

type ScreenState =
  | Readonly<{ kind: 'loading' }>
  | MobileSajuLoadStateV1;

export default function SajuScreen() {
  const styles = useMobileThemedStyles(staticStyles);
  const { t, locale } = useMobileUiLocale();
  const params=useLocalSearchParams<{product?:string;intro?:string}>();
  const authorityEpoch=useSyncExternalStore(mobileSajuReuseV1.subscribeInvalidation,mobileSajuReuseV1.getAuthorityEpoch);
  const [published,setPublished]=useState<{authorityEpoch:number;state:ScreenState}>(()=>({
    authorityEpoch:mobileSajuReuseV1.getAuthorityEpoch(),state:{kind:'loading'},
  }));
  // Never render a chart from the previous owner, even if a blurred native
  // tab has not processed its local state update yet.
  const state:ScreenState=published.authorityEpoch===authorityEpoch?published.state:{kind:'loading'};
  const [orbitOpen,setOrbitOpen]=useState(false);
  const [selectedElement,setSelectedElement]=useState<SajuElementV1|null>(null);
  const chartRevision=state.kind==='ready'?state.calculation.birthRevisionRef:null;
  useEffect(()=>{setOrbitOpen(false);setSelectedElement(null)},[authorityEpoch,chartRevision]);
  const viewportRef = useRef<View>(null);
  const verticalScrollRef=useRef<ScrollView>(null);
  const introVisibleRef=useRef(false);
  const [introOpen,setIntroOpen]=useState(false);
  const [pendingScroll,setPendingScroll]=useState(false);
  const [appActive,setAppActive]=useState(AppState.currentState==='active');
  const [tutorialNudge,setTutorialNudge]=useState(false);
  const [catalogY,setCatalogY]=useState<number|null>(null);
  const dismissIntro=useCallback(()=>{
    if(!sajuIntroGate.dismiss())return;
    introVisibleRef.current=false;
    setIntroOpen(false);
    setPendingScroll(true);
  },[]);
  const carouselInteractionRef = useRef<(() => void) | null>(null);
  const onViewportScroll = useCallback(() => carouselInteractionRef.current?.(), []);
  const focused = useRef(false);
  const requestEpoch = useRef(0);

  const load = useCallback(async (force = false) => {
    if (!focused.current) return;
    const epoch = ++requestEpoch.current;
    const ownerEpoch = mobileSajuReuseV1.getAuthorityEpoch();
    const isCurrent = () => focused.current && epoch === requestEpoch.current
      && ownerEpoch === mobileSajuReuseV1.getAuthorityEpoch();
    // Tabs retain their last ready state. Do not blank a same-owner chart
    // before the authenticated Birth revision is rechecked in background.
    setPublished(previous => previous.authorityEpoch===ownerEpoch && previous.state.kind==='ready'
      ? previous : {authorityEpoch:ownerEpoch,state:{kind:'loading'}});
    const next = await loadMobileCurrentSajuV1({
      birthService: mobileBirthServiceV1,
      sajuService: mobileSajuServiceV1,
      reuse: mobileSajuReuseV1,
      force,
      onVerifiedBirthProfile: profile => {
        if (!isCurrent()) return;
        setPublished(previous => previous.authorityEpoch===ownerEpoch &&
          isSameMobileSajuReadyProfileV1(previous.state,profile)
          ? previous : {authorityEpoch:ownerEpoch,state:{kind:profile===null?'birth_required':'loading'}});
      },
    });
    if (isCurrent()) setPublished({authorityEpoch:ownerEpoch,state:next});
  }, []);

  // Keep the authority invalidation subscription active even while this
  // retained tab is blurred. Birth edit and verified credential changes
  // revoke the former chart before any later focus can paint it.
  useEffect(() => {
    const unsubscribe = mobileSajuReuseV1.subscribeInvalidation(() => {
      requestEpoch.current += 1;
      setPublished({authorityEpoch:mobileSajuReuseV1.getAuthorityEpoch(),state:{kind:'loading'}});
      if (focused.current) void load();
    });
    const app=AppState.addEventListener('change', status => {
      setAppActive(status==='active');
      if (status==='active' && focused.current) void load();
    });
    return () => {unsubscribe();app.remove();};
  },[load]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      void load();
      return () => {
        focused.current = false;
        requestEpoch.current += 1;
        if(introVisibleRef.current){sajuIntroGate.dismiss();introVisibleRef.current=false;setIntroOpen(false);}
        setPendingScroll(false);setTutorialNudge(false);
        // No authority change: leave the last ready chart in place.
      };
    }, [load]),
  );

  useFocusEffect(useCallback(()=>{
    if(params.intro!==SAJU_HOME_INTRO)return;
    router.setParams({intro:''});
    if(sajuIntroGate.begin(SAJU_HOME_INTRO)){
      introVisibleRef.current=true;
      setIntroOpen(true);
    }
  },[params.intro]));

  useEffect(()=>{
    if(!pendingScroll||introOpen||!appActive||catalogY===null||state.kind==='loading')return;
    let active=true;
    const timer=setTimeout(async()=>{
      const reduced=await AccessibilityInfo.isReduceMotionEnabled().catch(()=>true);
      if(!active||!focused.current||AppState.currentState!=='active')return;
      verticalScrollRef.current?.scrollTo({y:tutorialScrollTarget(catalogY),animated:!reduced});
      setTutorialNudge(true);
      setPendingScroll(false);
    },220);
    return()=>{active=false;clearTimeout(timer)};
  },[pendingScroll,introOpen,appActive,catalogY,state.kind]);

  const refreshChart = useCallback(() => load(true), [load]);
  const { refreshing, onRefresh } = useMobilePullRefreshV1(refreshChart);

  const viewModel = state.kind === 'ready'
    ? createMobileSajuViewModelV1({
        profile: state.profile,
        calculation: state.calculation,
      })
    : null;

  return (
    <>
    <MobileScreen
      eyebrow="READING"
      decorativeHeader="saju"
      viewportRef={viewportRef}
      scrollRef={verticalScrollRef}
      onViewportScroll={onViewportScroll}
      title={t('사주')}
      refreshing={refreshing}
      onRefresh={() => void onRefresh()}
      description={t('태어난 순간의 이야기를 바탕으로 나의 명식을 알아보세요.')}
    >

      {state.kind === 'loading' ? <MobileSajuLoading /> : null}

      {state.kind === 'birth_required' ? (
        <View style={styles.stateCard}>
          <MobileUiText style={styles.cardTitle}>출생정보가 필요합니다</MobileUiText>
          <MobileUiText style={styles.muted}>
            내 명식을 계산하려면 현재 자기 출생정보를 먼저 등록해 주세요.
          </MobileUiText>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/birth')}
            style={styles.primaryButton}
          >
            <MobileUiText style={styles.primaryButtonText}>출생정보 입력하기</MobileUiText>
          </Pressable>
        </View>
      ) : null}

      {viewModel !== null ? (
        <>
          <View style={styles.stateCard}>
            <SajuPillarMorph pillars={viewModel.pillars} birthInput={viewModel.birthInput} expanded={orbitOpen} selected={selectedElement} onSelect={setSelectedElement} />
            <Pressable accessibilityRole="button" accessibilityState={{expanded:orbitOpen}} onPress={()=>{setOrbitOpen(open=>!open);setSelectedElement(null)}} style={styles.orbitToggle}>
              <Text style={styles.orbitToggleText}>{({ 'ko-KR':['자세히 보기','접기'], 'en-US':['View details','Collapse'], 'ja-JP':['詳しく見る','閉じる'], 'zh-CN':['查看详情','收起'], 'zh-TW':['查看詳情','收合'] }[locale])[orbitOpen?1:0]}</Text><Text accessible={false} style={styles.orbitToggleIcon}>{orbitOpen?'⌃':'⌄'}</Text>
            </Pressable>


          </View>
        </>
      ) : null}

      <View onLayout={event=>setCatalogY(event.nativeEvent.layout.y)} testID='saju-product-section'>
        <MobileEditorialCatalog viewportRef={viewportRef} interactionRef={carouselInteractionRef} tutorialOpen={introOpen||pendingScroll} tutorialNudge={tutorialNudge} {...(typeof params.product==='string'?{initialProduct:params.product}:{})} />
      </View>

      {state.kind === 'auth_error' ||
      state.kind === 'saju_unavailable' ||
      state.kind === 'authority_mismatch' ||
      state.kind === 'error' ? (
        <View style={styles.stateCard}>
          <Text style={styles.error}>{mobileSajuErrorCopyV1(state.kind, locale)}</Text>
          {state.retryable ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void refreshChart()}
              style={styles.secondaryButton}
            >
              <MobileUiText style={styles.secondaryButtonText}>다시 시도</MobileUiText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </MobileScreen>
    <MobileSajuFirstVisit visible={introOpen} onDismiss={dismissIntro}/>
    </>
  );
}

const styles = StyleSheet.create({
  stateCard: {
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 18,
    backgroundColor: mobileColors.surface,
    padding: 15,
    gap: 12,
  },
  orbitToggle:{minHeight:43,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,borderRadius:8,borderWidth:StyleSheet.hairlineWidth,borderColor:mobileColors.border,backgroundColor:mobileColors.surface},
  orbitToggleText:{fontSize:14,fontWeight:'700',color:mobileColors.gold},
  orbitToggleIcon:{fontSize:18,color:mobileColors.gold,fontWeight:'700'},
  cardTitle: { color: mobileColors.ink, fontSize: 23, fontWeight: '800' },
  muted: { color: mobileColors.muted, fontSize: 16, lineHeight: 25, fontWeight: '500' },
  error: { color: mobileColors.seal, fontSize: 14, lineHeight: 20 },
  primaryButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: mobileColors.navy,
  },
  primaryButtonText: { color: mobileColors.surface, fontSize: 15, fontWeight: '800' },
  secondaryButton: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 12,
  },
  secondaryButtonText: { color: mobileColors.navy, fontSize: 15, fontWeight: '700' },
});
const staticStyles = styles;
