import {
  MyeongHaApiClientErrorV1,
  type OfficialReadingRecordV1,
  type TemporalReadingRetentionV1,
} from '@myeongha/api-client';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState, useEffect } from 'react';
import {
  ActivityIndicator,
  AppState,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { saveAndOpenReadingPdf } from '@/features/narrative/narrative-pdf-storage';
import {localPreviewPdfBytes} from '@/features/records/local-preview-pdf';
import { MobileReportChapterSidebar, useMobileReportChapterNavigation } from '@/features/records/MobileReportChapterNavigation';
import { MobilePremiumReportContent, MobileReportSidebarIdentity } from '@/features/records/MobilePremiumReportContent';
import { MobileOfficialReadingReaderEntry } from '@/features/reading/MobileOfficialReadingReaderEntry';
import { subscribeMobileSubjectCredentialChangesV1 } from '@/core/session/mobile-subject-credential-changes';
import { mobileRecordsServiceV1 } from '@/features/records/native-mobile-records-service';
import { LOCAL_REPORT_PREVIEW_ENABLED, LOCAL_REPORT_PREVIEW_ID, LOCAL_REPORT_PREVIEW_RECORD,LOCAL_REPORT_PREVIEW_DEEP_ID,LOCAL_REPORT_PREVIEW_DEEP_RECORD,LOCAL_REPORT_PREVIEW_DOYUN_ID,LOCAL_REPORT_PREVIEW_DOYUN_RECORD,isLocalReportPreview } from '@/features/records/local-report-preview';
import {
  formatRecordDateV1,
  readingReaderLabelV1,
  readingTitleV1,
  approvedReadingTitleV1,
} from '@/features/records/records-view-model';
import { mobileColors } from '@/ui/mobile-colors';
import { MobileUiText } from '@/ui/MobileUiText';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { formatMobileUiCopy } from '@/ui/mobile-ui-copy';
import { useMobileThemedStyles } from '@/ui/use-mobile-themed-styles';
import { useMobilePullRefreshV1 } from '@/ui/use-mobile-pull-refresh';

type DetailStateV1 =
  | Readonly<{ kind: 'loading' }>
  | Readonly<{ kind: 'ready'; record: OfficialReadingRecordV1; retention?:TemporalReadingRetentionV1 }>
  | Readonly<{kind:'expired'}>
  | Readonly<{ kind: 'error'; message: string; retryable: boolean }>;

function errorState(error: unknown): Extract<DetailStateV1, { kind: 'error' }> {
  if (error instanceof MyeongHaApiClientErrorV1) {
    if (error.code === 'CLIENT_RECORDS_SESSION_CHANGED') {
      return Object.freeze({
        kind: 'error' as const,
        message: '로그인 상태가 변경되어 이전 계정의 공식 풀이를 표시하지 않았습니다.',
        retryable: false,
      });
    }
    if (
      error.code === 'CLIENT_OFFICIAL_READING_ID_INVALID' ||
      error.code === 'NOT_FOUND'
    ) {
      return Object.freeze({
        kind: 'error' as const,
        message: '현재 기록에서 이 저장된 풀이를 찾을 수 없습니다.',
        retryable: false,
      });
    }
    if (
      error.code === 'API_RECORDS_RESPONSE_INVALID' ||
      error.code === 'API_PRODUCT_READING_RESPONSE_INVALID'
    ) {
      return Object.freeze({
        kind: 'error' as const,
        message: '저장된 공식 풀이를 안전하게 표시할 수 없습니다.',
        retryable: false,
      });
    }
    if (error.kind === 'network' || error.retryable) {
      return Object.freeze({
        kind: 'error' as const,
        message: '저장된 풀이를 불러오지 못했습니다.',
        retryable: true,
      });
    }
  }
  return Object.freeze({
    kind: 'error' as const,
    message: '저장된 풀이를 불러오지 못했습니다.',
    retryable: false,
  });
}

const isExpired=(m:TemporalReadingRetentionV1)=>m.state==='expired'||m.reportDeleted||(m.expiresAt!==null&&Date.parse(m.expiresAt)<=Date.now());
export default function OfficialReadingDetailScreen() {
  const styles = useMobileThemedStyles(staticStyles);
  const { t, locale } = useMobileUiLocale();
  const params = useLocalSearchParams<{ readingId?: string | string[] }>();
  const readingId = typeof params.readingId === 'string' ? params.readingId : '';
  const [state, setState] = useState<DetailStateV1>({ kind: 'loading' });
  const reportScroll = useRef<ScrollView>(null);
  const chapterNavigation = useMobileReportChapterNavigation(reportScroll);
  const [readerInfoOpen,setReaderInfoOpen]=useState(false);
  const focused = useRef(false);
  const requestEpoch = useRef(0);
  const credentialEpoch=useRef(0),pdfOperation=useRef(false);
  const [pdfNotice,setPdfNotice]=useState(''),[pdfBusy,setPdfBusy]=useState(false);

  const load = useCallback(async () => {
    const epoch = ++requestEpoch.current;
    setState(Object.freeze({ kind: 'loading' as const }));
    try {
      if(isLocalReportPreview(readingId)){if(focused.current&&epoch===requestEpoch.current)setState({kind:'ready',record:readingId===LOCAL_REPORT_PREVIEW_DEEP_ID?LOCAL_REPORT_PREVIEW_DEEP_RECORD:readingId===LOCAL_REPORT_PREVIEW_DOYUN_ID?LOCAL_REPORT_PREVIEW_DOYUN_RECORD:LOCAL_REPORT_PREVIEW_RECORD});return;}
      const record = await mobileRecordsServiceV1.readOfficialReading(readingId);
      let retention:TemporalReadingRetentionV1|undefined;
      if(record.approvedComponent==='year'||record.approvedComponent==='month'){
        try{retention=await mobileRecordsServiceV1.readTemporalRetention?.(readingId)}catch(error){if(!(error instanceof MyeongHaApiClientErrorV1)||error.status!==404)throw error}
      }
      if (focused.current && epoch === requestEpoch.current) {
        setState(retention&&isExpired(retention)?{kind:'expired'}:Object.freeze({ kind: 'ready' as const, record,...(retention?{retention}:{}) }));
      }
    } catch (error) {
      if (focused.current && epoch === requestEpoch.current) {
        if(error instanceof MyeongHaApiClientErrorV1&&error.status===404){
          try{const m=await mobileRecordsServiceV1.readTemporalRetention?.(readingId);if(m&&isExpired(m)){if(focused.current&&epoch===requestEpoch.current)setState({kind:'expired'});return}}catch{}
        }
        if(focused.current&&epoch===requestEpoch.current)setState(errorState(error));
      }
    }
  }, [readingId]);

  const { refreshing, onRefresh } = useMobilePullRefreshV1(load);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    const unsubscribe = subscribeMobileSubjectCredentialChangesV1(() => {
      credentialEpoch.current++;
      setPdfNotice('');
      // A verified credential mutation immediately hides the old archived
      // Reading, including while this route remains focused.
      requestEpoch.current += 1;
      setState(Object.freeze({ kind: 'loading' as const }));
      void load();
    });
    void load();
    return () => {
      unsubscribe();
      focused.current = false;
      requestEpoch.current += 1;
      // Archive content must not remain on a blurred or replaced route.
      setState(Object.freeze({ kind: 'loading' as const }));
    };
  }, [load]));

  useEffect(()=>{credentialEpoch.current++;setPdfNotice('')},[readingId]);
  useEffect(()=>{const sub=AppState.addEventListener('change',s=>{if(s==='active'&&focused.current)void load();else if(s!=='active'){requestEpoch.current++;setState({kind:'loading'})}});return()=>sub.remove()},[load]);
  useEffect(()=>{
    if(state.kind!=='ready'||!state.retention)return;
    const epoch=requestEpoch.current;let stopped=false,busy=false;
    const timer=setInterval(async()=>{if(stopped||busy||!focused.current)return;busy=true;
      try{const next=await mobileRecordsServiceV1.readTemporalRetention?.(readingId);if(!stopped&&epoch===requestEpoch.current){if(!next||isExpired(next)){requestEpoch.current++;setState(next?{kind:'expired'}:{kind:'error',message:'현재 열람 권한을 확인할 수 없습니다.',retryable:true})}}}
      catch{if(!stopped&&epoch===requestEpoch.current){requestEpoch.current++;setState({kind:'error',message:'현재 열람 권한을 확인할 수 없습니다.',retryable:true})}}finally{busy=false}
    },10000);return()=>{stopped=true;clearInterval(timer)}
  },[state,readingId]);
  const download=async(m:TemporalReadingRetentionV1)=>{
    if(pdfOperation.current||!focused.current)return;pdfOperation.current=true;setPdfBusy(true);setPdfNotice('');
    const epoch=requestEpoch.current,credential=credentialEpoch.current;
    try{
      const latest=await mobileRecordsServiceV1.readTemporalRetention?.(readingId);
      if(!latest||isExpired(latest)){if(epoch===requestEpoch.current)setState({kind:'expired'});return}
      const bytes=await mobileRecordsServiceV1.downloadTemporalPdf?.(latest);
      if(!bytes||epoch!==requestEpoch.current||credential!==credentialEpoch.current||!focused.current||AppState.currentState!=='active')return;
      await saveAndOpenReadingPdf(bytes,'myeongha-'+m.component,()=>{if(credential===credentialEpoch.current)setPdfNotice('PDF를 저장했습니다.')});
    }catch{if(credential===credentialEpoch.current)setPdfNotice('PDF를 저장하지 못했습니다.')}
    finally{pdfOperation.current=false;setPdfBusy(false)}
  };
  const downloadPreview=async()=>{if(!isLocalReportPreview(readingId)||pdfOperation.current)return;pdfOperation.current=true;setPdfBusy(true);setPdfNotice('');try{await saveAndOpenReadingPdf(localPreviewPdfBytes(readingId),'myeongha-preview-'+readingId.slice(0,4),()=>setPdfNotice('PDF를 저장했습니다.'))}catch{setPdfNotice('PDF를 저장하지 못했습니다.')}finally{pdfOperation.current=false;setPdfBusy(false)}};
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView ref={reportScroll} onScroll={chapterNavigation.onScroll} scrollEventThrottle={32} contentContainerStyle={styles.content}
        refreshControl={(
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={mobileColors.navy}
            colors={[mobileColors.navy]}
          />
        )}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <MobileUiText style={styles.backText}>← 기록으로 돌아가기</MobileUiText>
        </Pressable>

        {state.kind === 'loading' ? (
          <View accessibilityLiveRegion="polite" style={styles.stateCard}>
            <ActivityIndicator color={mobileColors.navy} />
            <MobileUiText style={styles.muted}>저장된 공식 풀이를 불러오는 중입니다…</MobileUiText>
          </View>
        ) : null}

        {state.kind === 'error' ? (
          <View style={styles.stateCard}>
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" testID="official-reading-error" style={styles.error}>{t(state.message)}</Text>
            {state.retryable ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void load()}
                style={styles.retryButton}
              >
                <MobileUiText style={styles.retryText}>다시 시도</MobileUiText>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {pdfNotice?<View style={styles.stateCard}><Text accessibilityLiveRegion="polite">{pdfNotice}</Text></View>:null}
        {state.kind === 'expired' ? <View testID='official-temporal-expired' style={styles.stateCard}><MobileUiText>온라인 보관기간이 만료되었습니다. 이미 내려받은 PDF는 계속 소장할 수 있습니다.</MobileUiText></View>:null}
        {state.kind === 'ready' ? (
          <>
            <MobilePremiumReportContent
              title={readingId===LOCAL_REPORT_PREVIEW_DEEP_ID?t('이직 · 커리어 변화'):readingId===LOCAL_REPORT_PREVIEW_DOYUN_ID?t('인간관계운'):approvedReadingTitleV1(state.record.sajuDomain,state.record.approvedComponent,locale) ?? t(readingTitleV1(state.record.sajuDomain))}
              domain={String(state.record.approvedComponent??state.record.sajuDomain)}
              characterKey={state.record.readerCharacterIds.length===1?state.record.readerCharacterIds[0]:undefined}
              date={formatRecordDateV1(state.record.completedAt,locale)}
              preview={isLocalReportPreview(readingId)}
              testID="official-reading-ready" navigation={chapterNavigation}
              chapters={state.record.display.steps.map((step,index)=>({id:String(index),title:isLocalReportPreview(readingId)?t(step.title):step.title,paragraphs:[step.primary,...step.supporting].map(v=>isLocalReportPreview(readingId)?t(v):v),...(step.structure.length?{basis:step.structure.map(v=>isLocalReportPreview(readingId)?t(v):v).join('\n\n')}:{})}))}
              notices={state.record.display.notices.map(v=>isLocalReportPreview(readingId)?t(v):v)}

            >
              {!isLocalReportPreview(readingId)&&<View style={{paddingHorizontal:14,paddingTop:12}}><Pressable accessibilityRole="button" accessibilityState={{expanded:readerInfoOpen}} onPress={()=>setReaderInfoOpen(v=>!v)} style={styles.retryButton}><MobileUiText style={styles.retryText}>인물 소개</MobileUiText></Pressable>{readerInfoOpen&&<MobileOfficialReadingReaderEntry record={state.record} />}</View>}
            </MobilePremiumReportContent>
          </>
        ) : null}
      </ScrollView>
      {state.kind==='ready' && <MobileReportChapterSidebar navigation={chapterNavigation} identity={<MobileReportSidebarIdentity title={readingId===LOCAL_REPORT_PREVIEW_DEEP_ID?t('이직 · 커리어 변화'):readingId===LOCAL_REPORT_PREVIEW_DOYUN_ID?t('인간관계운'):approvedReadingTitleV1(state.record.sajuDomain,state.record.approvedComponent,locale) ?? t(readingTitleV1(state.record.sajuDomain))} characterKey={state.record.readerCharacterIds.length===1?state.record.readerCharacterIds[0]:undefined} date={formatRecordDateV1(state.record.completedAt,locale)} preview={isLocalReportPreview(readingId)} actions={state.retention?<View style={{gap:7}}><Text style={styles.meta}>{state.retention.expiresAt?t('온라인 열람 기한:')+' '+formatRecordDateV1(state.retention.expiresAt,locale):t('기존 구매 조건 유지')}</Text>{state.retention.notices.length>0?<MobileUiText style={styles.muted}>만료 안내: PDF를 미리 저장해 주세요.</MobileUiText>:null}<Pressable testID="official-temporal-download" accessibilityRole="button" disabled={pdfBusy} onPress={()=>void download(state.retention!)} style={styles.retryButton}><MobileUiText style={styles.retryText}>무료 PDF 다운로드</MobileUiText></Pressable></View>:isLocalReportPreview(readingId)?<Pressable testID="preview-pdf-download" accessibilityRole="button" accessibilityState={{disabled:pdfBusy}} disabled={pdfBusy} onPress={()=>{chapterNavigation.setOpen(false);void downloadPreview()}} style={styles.retryButton}><MobileUiText style={styles.retryText}>PDF 다운로드</MobileUiText></Pressable>:null}/>} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: mobileColors.canvas },
  content: { paddingTop: 14, paddingBottom: 24, gap: 5 },
  backButton: { alignSelf: 'flex-start', marginHorizontal: 14, paddingVertical: 8 },
  backText: { color: mobileColors.navy, fontSize: 14, fontWeight: '800' },
  stateCard: {
    marginHorizontal: 14,
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 18,
    backgroundColor: mobileColors.surface,
    padding: 22,
    gap: 12,
  },
  headerCard: {
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 18,
    backgroundColor: mobileColors.surface,
    padding: 20,
    gap: 9,
  },
  eyebrow: { color: mobileColors.gold, fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  title: { color: mobileColors.ink, fontSize: 27, fontWeight: '800' },
  meta: { color: mobileColors.muted, fontSize: 14, lineHeight: 22 },
  authority: { color: mobileColors.navy, fontSize: 12, lineHeight: 18, fontWeight: '700' },
  muted: { color: mobileColors.muted, fontSize: 14, lineHeight: 21 },
  error: { color: mobileColors.seal, fontSize: 14, lineHeight: 20 },
  retryButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 12,
  },
  retryText: { color: mobileColors.navy, fontSize: 13, fontWeight: '800' },
  readerCard: {
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 16,
    backgroundColor: mobileColors.surface,
    padding: 16,
    gap: 8,
  },
  readerCardTitle: { color: mobileColors.navy, fontSize: 15, fontWeight: '800' },
  readerCardText: { color: mobileColors.muted, fontSize: 15, lineHeight: 23 },
  noticeCard: {
    borderWidth: 1,
    borderColor: mobileColors.gold,
    borderRadius: 16,
    backgroundColor: mobileColors.surface,
    padding: 16,
    gap: 7,
  },
  noticeTitle: { color: mobileColors.navy, fontSize: 14, fontWeight: '800' },
  noticeText: { color: mobileColors.muted, fontSize: 15, lineHeight: 23 },
  readingCard: {
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 18,
    backgroundColor: mobileColors.surface,
    padding: 20,
    gap: 10,
  },
  stepIndex: { color: mobileColors.gold, fontSize: 11, fontWeight: '900', letterSpacing: 0.8 },
  stepTitle: { color: mobileColors.ink, fontSize: 19, fontWeight: '800' },
  primaryText: { color: mobileColors.navy, fontSize: 17, lineHeight: 27, fontWeight: '700' },
  supportBlock: {
    borderTopWidth: 1,
    borderTopColor: mobileColors.border,
    paddingTop: 10,
    gap: 6,
  },
  supportTitle: { color: mobileColors.ink, fontSize: 13, fontWeight: '800' },
  supportText: { color: mobileColors.muted, fontSize: 15, lineHeight: 24 },
});
const staticStyles = styles;
