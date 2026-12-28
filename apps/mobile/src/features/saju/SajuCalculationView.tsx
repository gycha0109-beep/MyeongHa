import { StyleSheet, Text, View } from 'react-native';

import type { MobileSajuViewModelV1 } from './saju-view-model';
import type { SajuElementV1 } from '@myeongha/api-client';
import { elementInk, SajuElementOrbit } from './SajuElementOrbit';
import { mobileSajuDayNameV1, mobileSajuDayQualifiersV1 } from './mobile-saju-day-labels';
import { MOBILE_SAJU_BIRTH_FIELDS_V1, mobileSajuBirthLabelV1, projectMobileSajuBirthFactsV1 } from './mobile-saju-birth-display';
import { useMobileTheme } from '@/ui/mobile-theme';
import { MobileBrandTitle, MobileSajuGlyph } from '@/ui/MobileBrandType';
import { mobileColors } from '@/ui/mobile-colors';
import { MobileUiText } from '@/ui/MobileUiText';
import { useMobileThemedStyles } from '@/ui/use-mobile-themed-styles';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';

export function BirthSummaryCard({ birthInput }: Pick<MobileSajuViewModelV1, 'birthInput'>) {
  const styles = useMobileThemedStyles(staticStyles);
  const { locale } = useMobileUiLocale();
  const facts = projectMobileSajuBirthFactsV1(birthInput, locale);
  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>{mobileSajuBirthLabelV1('heading', locale)}</Text>
      {MOBILE_SAJU_BIRTH_FIELDS_V1.map((key) => (
        <View key={key} style={styles.birthDetailRow}>
          <Text style={styles.birthDetailLabel}>{mobileSajuBirthLabelV1(key, locale)}</Text>
          <Text style={styles.birthDetailValue}>{facts[key]}</Text>
        </View>
      ))}
    </View>
  );
}

export function SajuPillarGrid({ pillars, birthInput, selectedElement = null }: Pick<MobileSajuViewModelV1, 'pillars'|'birthInput'> & { selectedElement?: SajuElementV1 | null }) {
  const styles = useMobileThemedStyles(staticStyles);
  const { t, locale } = useMobileUiLocale();
  const {theme,colors}=useMobileTheme();
  const facts=projectMobileSajuBirthFactsV1(birthInput,locale);
  const calendar=({ 'ko-KR':['양력','음력','윤달'], 'en-US':['Solar','Lunar','Leap month'], 'ja-JP':['新暦','旧暦','閏月'], 'zh-CN':['公历','农历','闰月'], 'zh-TW':['國曆','農曆','閏月'] }[locale]);
  const calendarLabel=calendar[birthInput.calendarType==='lunar'?1:0]+(birthInput.calendarType==='lunar'&&birthInput.isLeapMonth?' · '+calendar[2]:'');
  const elementColor=(element:SajuElementV1|null)=>element?elementInk(theme,element):undefined;
  const selectedStyle=(element:SajuElementV1|null,day:boolean)=>selectedElement===null?{color:day?(theme==='dark'?'#EAC0C9':'#A34A54'):colors.ink}:element===selectedElement?{color:elementColor(element),backgroundColor:colors.canvas,opacity:1}:{color:colors.muted,opacity:.57};
  const japaneseBranches: Readonly<Record<string, string>> = { 子: 'ね', 丑: 'うし', 寅: 'とら', 卯: 'う', 辰: 'たつ', 巳: 'み', 午: 'うま', 未: 'ひつじ', 申: 'さる', 酉: 'とり', 戌: 'いぬ', 亥: 'い' };
  return (
    <View style={styles.section}>
      <MobileBrandTitle style={[styles.sectionTitle,{fontSize:22}]}>{t("나의 명식")}</MobileBrandTitle>
      <View style={styles.inlineBirth}>
        <MobileBrandTitle style={[styles.inlineBirthDate,{color:colors.ink}]}>{facts.date}</MobileBrandTitle>
        <Text style={[styles.inlineBirthMeta,{color:colors.muted}]}>{calendarLabel} · {facts.time}</Text>
      </View>
      <View style={styles.pillarRow}>
        {pillars.map((pillar,index) => (
          <View
            key={pillar.key}
            style={[styles.pillarCard,index>0&&{borderLeftWidth:StyleSheet.hairlineWidth,borderLeftColor:colors.border},pillar.emphasis&&{backgroundColor:theme==='dark'?'#251F29':'#F8EBE6'}]}
          >
            <Text style={styles.pillarLabel}>{t(pillar.label)}</Text>
            <MobileSajuGlyph style={[styles.hanja,selectedStyle(pillar.stemElement,pillar.emphasis)]}>{pillar.stemHanja}</MobileSajuGlyph>
            <MobileSajuGlyph style={[styles.hanja,selectedStyle(pillar.branchElement,pillar.emphasis)]}>{pillar.branchHanja}</MobileSajuGlyph>
            <Text style={styles.pillarHangul}>
              {pillar.status === 'resolved'
                ? locale === 'ko-KR'
                  ? `${pillar.stemHangul}${pillar.branchHangul}`
                  : locale === 'ja-JP'
                    ? `${t(pillar.stemHangul)}${japaneseBranches[pillar.branchHanja] ?? pillar.branchHanja}`
                    : `${pillar.stemHanja}${pillar.branchHanja}`
                : pillar.status === 'ambiguous'
                  ? t('모호')
                  : t('미확정')}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function DayMasterCard({ dayMaster }: Pick<MobileSajuViewModelV1, 'dayMaster'>) {
  const styles = useMobileThemedStyles(staticStyles);
  const { t, locale } = useMobileUiLocale();
  return (
    <View style={styles.card}>
      <MobileUiText style={styles.sectionTitle}>나의 일간</MobileUiText>
      <Text style={styles.dayMasterHanja}>{dayMaster.hanja}</Text>
      <Text style={styles.dayMasterHangul}>{mobileSajuDayNameV1(dayMaster, locale)}</Text>
      {dayMaster.status === 'resolved' ? (
        <Text style={styles.muted}>{mobileSajuDayQualifiersV1(dayMaster, locale)}</Text>
      ) : (
        <MobileUiText style={styles.muted}>일주가 확정되면 일간을 표시합니다.</MobileUiText>
      )}
    </View>
  );
}

export function ElementBalance({ pillars, selectedElement, onSelect }: Pick<MobileSajuViewModelV1, 'pillars'> & { selectedElement: SajuElementV1 | null; onSelect: (element:SajuElementV1)=>void }) {
  return <SajuElementOrbit pillars={pillars} selected={selectedElement} onSelect={onSelect} />;
}

export function CalculationCompleteness({
  completeness,
}: Pick<MobileSajuViewModelV1, 'completeness'>) {
  const styles = useMobileThemedStyles(staticStyles);
  const { t } = useMobileUiLocale();
  return (
    <View style={styles.card}>
      <MobileUiText style={styles.sectionTitle}>계산 상태</MobileUiText>
      <Text style={styles.completenessHeadline}>{completeness.fullyResolved ? t(completeness.headline) : t('{count}/4 기둥 확정').replace('{count}', String(completeness.resolvedPillarCount))}</Text>
      <Text style={styles.muted}>{t(completeness.detail)}</Text>
      <MobileUiText style={styles.caption}>이 화면은 계산 사실만 표시하며 해석을 생성하지 않습니다.</MobileUiText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  card: {
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 18,
    backgroundColor: mobileColors.surface,
    padding: 20,
    gap: 10,
  },
  eyebrow: { color: mobileColors.gold, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 },
  summary: { color: mobileColors.navy, fontSize: 17, fontWeight: '700' },
  birthDetailRow: {
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12,
    paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: mobileColors.border,
  },
  birthDetailLabel: { flex: 1, color: mobileColors.muted, fontSize: 13, lineHeight: 20 },
  birthDetailValue: { flex: 2, textAlign: 'right', color: mobileColors.navy, fontSize: 13, lineHeight: 20, fontWeight: '700' },
  sectionTitle: { color: mobileColors.ink, fontSize: 19, fontWeight: '800' },
  inlineBirth:{gap:3,paddingBottom:3},
  inlineBirthDate:{fontSize:17,letterSpacing:-.35},
  inlineBirthMeta:{fontSize:12,lineHeight:17,fontWeight:'500'},
  pillarRow: { flexDirection: 'row', gap: 0, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: mobileColors.border },
  pillarCard: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    gap: 2,
  },
  pillarCardEmphasis: { backgroundColor: mobileColors.canvas, borderRadius: 8 },
  pillarLabel: { color: mobileColors.muted, fontSize: 12, fontWeight: '600',marginBottom:4 },
  hanja: { color: mobileColors.ink, fontSize: 31, lineHeight:43, fontWeight: '600',textAlign:'center',borderRadius:5,paddingHorizontal:5 },
  hanjaEmphasis: { color: mobileColors.navy },
  pillarHangul: { color: mobileColors.muted, fontSize: 11, fontWeight: '700' },
  dayMasterHanja: { color: mobileColors.navy, fontSize: 54, fontWeight: '700', textAlign: 'center' },
  dayMasterHangul: { color: mobileColors.ink, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  muted: { color: mobileColors.muted, fontSize: 14, lineHeight: 21 },
  caption: { color: mobileColors.muted, fontSize: 12, lineHeight: 18 },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  elementLabel: { width: 22, color: mobileColors.ink, fontSize: 14, fontWeight: '800' },
  track: {
    flex: 1,
    height: 8,
    flexDirection: 'row',
    overflow: 'hidden',
    borderRadius: 999,
    backgroundColor: mobileColors.canvas,
  },
  fill: { backgroundColor: mobileColors.gold },
  count: { width: 18, textAlign: 'right', color: mobileColors.navy, fontSize: 14, fontWeight: '800' },
  completenessHeadline: { color: mobileColors.navy, fontSize: 18, fontWeight: '800' },
});
const staticStyles = styles;
