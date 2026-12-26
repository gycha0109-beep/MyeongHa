import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { mobileBirthServiceV1 } from '@/features/birth/native-mobile-birth-service';
import { subscribeMobileSubjectCredentialChangesV1 } from '@/core/session/mobile-subject-credential-changes';
import { syncedMobileCopy } from '@/ui/mobile-synced-copy';
import { MobileEditorialCatalog } from '@/features/reading/MobileEditorialCatalog';
import {
  BirthSummaryCard,
  CalculationCompleteness,
  DayMasterCard,
  ElementBalance,
  SajuPillarGrid,
} from '@/features/saju/SajuCalculationView';
import { loadMobileCurrentSajuV1, type MobileSajuLoadStateV1 } from '@/features/saju/mobile-saju-loader';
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
  const params=useLocalSearchParams<{product?:string}>();
  const [state, setState] = useState<ScreenState>({ kind: 'loading' });
  const [expanded,setExpanded]=useState(false);
  const [chartTab,setChartTab]=useState<'pillars'|'elements'>('pillars');
  const focused = useRef(false);
  const requestEpoch = useRef(0);

  const load = useCallback(async () => {
    if (!focused.current) return;
    const epoch = ++requestEpoch.current;
    // Hide previous Subject's Birth and calculated pillars before re-reading.
    setState({ kind: 'loading' });
    const next = await loadMobileCurrentSajuV1({
      birthService: mobileBirthServiceV1,
      sajuService: mobileSajuServiceV1,
    });
    if (focused.current && epoch === requestEpoch.current) setState(next);
  }, []);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      // The signal is emitted only after a verified credential-store write.
      // Treat it as invalidation, never as Saju/Reader authorization.
      const unsubscribe = subscribeMobileSubjectCredentialChangesV1(() => {
        void load();
      });
      void load();
      return () => {
        unsubscribe();
        focused.current = false;
        requestEpoch.current += 1;
        setState({ kind: 'loading' });
      };
    }, [load]),
  );

  const { refreshing, onRefresh } = useMobilePullRefreshV1(load);

  const viewModel = state.kind === 'ready'
    ? createMobileSajuViewModelV1({
        profile: state.profile,
        calculation: state.calculation,
      })
    : null;

  return (
    <MobileScreen
      eyebrow="READING"
      decorativeHeader="saju"
      title={t('사주')}
      refreshing={refreshing}
      onRefresh={() => void onRefresh()}
      description={t('태어난 순간의 이야기를 바탕으로 나의 명식을 알아보세요.')}
    >

      {state.kind === 'loading' ? (
        <View style={styles.stateCard}>
          <ActivityIndicator color={mobileColors.navy} />
          <Text style={styles.muted}>{syncedMobileCopy("사주를 펼치고 있습니다…",locale)}</Text>
        </View>
      ) : null}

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
            <View style={styles.chartTabs}>{(['pillars','elements'] as const).map(tab=><Pressable key={tab} accessibilityRole="tab" accessibilityState={{selected:chartTab===tab}} onPress={()=>setChartTab(tab)} style={[styles.chartTab,chartTab===tab&&styles.chartTabActive]}><MobileUiText style={styles.chartTabText}>{tab==='pillars'?'나의 명식':'오행 균형'}</MobileUiText></Pressable>)}</View>
            {chartTab==='pillars'?<SajuPillarGrid pillars={viewModel.pillars.map(p=>({...p,emphasis:false}))} />:<ElementBalance elementBalance={viewModel.elementBalance} />}
            <Pressable accessibilityRole="button" onPress={()=>setExpanded(v=>!v)} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>{syncedMobileCopy(expanded?'닫기':'출생 정보 확인',locale)}</Text></Pressable>
            {expanded&&<><BirthSummaryCard birthInput={viewModel.birthInput} /><DayMasterCard dayMaster={viewModel.dayMaster} /><CalculationCompleteness completeness={viewModel.completeness} /></>}
          </View>
        </>
      ) : null}

      <MobileEditorialCatalog {...(typeof params.product==='string'?{initialProduct:params.product}:{})} />

      {state.kind === 'auth_error' ||
      state.kind === 'saju_unavailable' ||
      state.kind === 'authority_mismatch' ||
      state.kind === 'error' ? (
        <View style={styles.stateCard}>
          <Text style={styles.error}>{mobileSajuErrorCopyV1(state.kind, locale)}</Text>
          {state.retryable ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void load()}
              style={styles.secondaryButton}
            >
              <MobileUiText style={styles.secondaryButtonText}>다시 시도</MobileUiText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </MobileScreen>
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
  chartTabs:{flexDirection:'row',gap:6,padding:3,borderWidth:1,borderColor:mobileColors.border,borderRadius:10},
  chartTab:{flex:1,minHeight:42,alignItems:'center',justifyContent:'center',borderRadius:8},
  chartTabActive:{backgroundColor:mobileColors.canvas,borderWidth:1,borderColor:mobileColors.gold},
  chartTabText:{color:mobileColors.ink,fontSize:14,fontWeight:'700'},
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
