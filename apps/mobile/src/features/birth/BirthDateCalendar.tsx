import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {BirthPickerSheet} from './BirthPickerSheet';
import type { BirthCalendarTypeV1 } from '@myeongha/api-client';
import { mobileColors } from '@/ui/mobile-colors';
import { mobileBirthCalendarLocaleLabelsV1 } from './mobile-birth-calendar-locale';
import { MobileUiText } from '@/ui/MobileUiText';
import { useMobileThemedStyles } from '@/ui/use-mobile-themed-styles';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';

type PickerStep = 'year' | 'month' | 'day';
export type BirthDateParts = Readonly<{ year: string; month: string; day: string }>;

const MIN_YEAR = 1800;
const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

function validYear(value: string): number | null {
  const year = Number(value);
  return /^\d{4}$/u.test(value) && year >= MIN_YEAR && year <= new Date().getFullYear()
    ? year
    : null;
}

function daysInMonth(calendarType: BirthCalendarTypeV1, year: number, month: number): number {
  // Lunar months may contain 29 or 30 days; the server validates the actual
  // lunar date and leap month. Never use the Gregorian month length for lunar.
  return calendarType === 'lunar' ? 30 : new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function BirthDateCalendar({
  visible,
  calendarType: initialCalendarType,
  isLeapMonth: initialLeapMonth,
  value,
  onClose,
  onSelect,
}: {
  visible: boolean;
  calendarType: BirthCalendarTypeV1;
  isLeapMonth: boolean;
  value: BirthDateParts;
  onClose: () => void;
  onSelect: (value: BirthDateParts & {calendarType: BirthCalendarTypeV1; isLeapMonth: boolean}) => void;
}) {
  const styles = useMobileThemedStyles(staticStyles);
  const { locale, t } = useMobileUiLocale();
  const { yearUnit, monthUnit, dayUnit, weekdays: weekdayLabels } =
    mobileBirthCalendarLocaleLabelsV1(locale);
  const dayStepLabel = locale === 'en-US' ? t('출생 일') : dayUnit;
  const selectedYear = validYear(value.year);
  const [calendarType, setCalendarType] = useState(initialCalendarType);
  const [isLeapMonth, setIsLeapMonth] = useState(initialLeapMonth);
  const [step, setStep] = useState<PickerStep>('year');
  const [year, setYear] = useState(2000);
  const [month, setMonth] = useState(1);
  const [day, setDay] = useState(1);
  const [decade, setDecade] = useState(1990);

  useEffect(() => {
    if (!visible) return;
    setCalendarType(initialCalendarType);
    setIsLeapMonth(initialCalendarType === 'lunar' && initialLeapMonth);
    const initialYear = selectedYear ?? 2000;
    setYear(initialYear);
    const initialMonth=Number(value.month)>=1&&Number(value.month)<=12?Number(value.month):1;
    setMonth(initialMonth); setDay(Math.min(daysInMonth(initialCalendarType,initialYear,initialMonth),Math.max(1,Number(value.day)||1)));
    setDecade(Math.floor(initialYear / 10) * 10);
    setStep(selectedYear !== null && value.month !== '' ? 'day' : 'year');
  }, [visible, value.year, value.month, value.day, selectedYear, initialCalendarType, initialLeapMonth]);

  const todayYear = new Date().getFullYear();
  const yearChoices = useMemo(
    () => Array.from({ length: 10 }, (_, index) => decade + index),
    [decade],
  );
  const dayCount = daysInMonth(calendarType, year, month);
  const selectedDay=Math.min(day,dayCount);
  const leading = calendarType === 'solar'
    ? new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
    : 0;
  const dayChoices = Array.from({ length: dayCount }, (_, index) => index + 1);
  const dateLabel = t(calendarType === 'solar' ? '양력' : '음력');

  function finish(day: number) {
    onSelect({
      calendarType,
      isLeapMonth: calendarType === 'lunar' && isLeapMonth,
      year: String(year),
      month: String(month).padStart(2, '0'),
      day: String(day).padStart(2, '0'),
    });
    onClose();
  }

  return (
    <BirthPickerSheet visible={visible} onClose={onClose} title={t("생년월일 선택")} closeAccessibilityLabel={t('달력 닫기')}>
          <View style={styles.calendarSegment}>
            {(['solar','lunar'] as const).map(type=><Pressable key={type} accessibilityRole="radio" accessibilityState={{selected:calendarType===type}} onPress={()=>{setCalendarType(type);if(type==='solar')setIsLeapMonth(false);setDay(prev=>Math.min(prev,daysInMonth(type,year,month)));}} style={[styles.calendarChoice,calendarType===type&&styles.calendarChoiceActive]}>
              <Text style={[styles.calendarChoiceText,calendarType===type&&styles.calendarChoiceTextActive]}>{t(type==='solar'?'양력':'음력')}</Text>
            </Pressable>)}
          </View>
          <View style={styles.breadcrumb}>
            <Pressable accessibilityRole="button" accessibilityState={{selected:step==='year'}} onPress={()=>{setDecade(Math.floor(year/10)*10);setStep('year')}} style={[styles.crumb,step==='year'&&styles.crumbActive]}>
              <Text style={styles.crumbLabel}>{t('출생 연도')}</Text><Text style={[styles.crumbText,step==='year'&&styles.crumbTextActive]}>{year}{yearUnit}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityState={{selected:step==='month'}} onPress={()=>setStep('month')} style={[styles.crumb,step==='month'&&styles.crumbActive]}>
              <Text style={styles.crumbLabel}>{t('출생 월')}</Text><Text style={[styles.crumbText,step==='month'&&styles.crumbTextActive]}>{month}{monthUnit}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityState={{selected:step==='day'}} onPress={()=>setStep('day')} style={[styles.crumb,step==='day'&&styles.crumbActive]}>
              <Text style={styles.crumbLabel}>{t('출생 일')}</Text><Text style={[styles.crumbText,step==='day'&&styles.crumbTextActive]}>{selectedDay}{dayUnit}</Text>
            </Pressable>
          </View>

          <ScrollView style={styles.pickerScroll} contentContainerStyle={styles.pickerBody}>
            {step === 'year' ? (
              <>
                <View style={styles.navRow}>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('10년 전')} disabled={decade <= MIN_YEAR}
                    onPress={() => setDecade((prev) => prev - 10)} style={styles.navButton}>
                    <Text style={styles.navText}>‹</Text>
                  </Pressable>
                  <Text style={styles.navTitle}>{decade}–{decade + 9}{yearUnit}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('10년 후')} disabled={decade + 10 > todayYear}
                    onPress={() => setDecade((prev) => prev + 10)} style={styles.navButton}>
                    <Text style={styles.navText}>›</Text>
                  </Pressable>
                </View>
                <View style={styles.choiceGrid}>
                  {yearChoices.map((choice) => {
                    const disabled = choice < MIN_YEAR || choice > todayYear;
                    return (
                      <Pressable key={choice} accessibilityRole="button" accessibilityLabel={locale === 'en-US' ? `${t('출생 연도')} ${choice}` : choice + yearUnit}
                        disabled={disabled} onPress={() => { setYear(choice); setDay(Math.min(day,daysInMonth(calendarType,choice,month))); setStep('month'); }}
                        style={[styles.choice,styles.yearChoice, choice === year && styles.selected, disabled && styles.disabled]}>
                        <Text style={[styles.choiceText, choice === year && styles.selectedText]}>{choice}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <MobileUiText style={styles.hint}>화살표로 10년 단위 이동 후 출생 연도를 선택하세요.</MobileUiText>
              </>
            ) : step === 'month' ? (
              <>
                <Text style={styles.sectionTitle}>{year}{yearUnit} · {t('출생 월')}</Text>
                <View style={styles.choiceGrid}>
                  {MONTHS.map((choice) => (
                    <Pressable key={choice} accessibilityRole="button" accessibilityLabel={locale === 'en-US' ? `${t('출생 월')} ${choice}` : choice + monthUnit}
                      onPress={() => { setMonth(choice); setDay(Math.min(day,daysInMonth(calendarType,year,choice))); setStep('day'); }}
                      style={[styles.choice,styles.monthChoice, choice === month && styles.selected]}>
                      <Text style={[styles.choiceText, choice === month && styles.selectedText]}>{choice}{monthUnit}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : (
              <>
                <View style={styles.navRow}>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('이전 달')}
                    onPress={() => {
                      if (month === 1) { setYear((prev) => Math.max(MIN_YEAR, prev - 1)); setMonth(12); }
                      else setMonth((prev) => prev - 1);
                    }}
                    style={styles.navButton}>
                    <Text style={styles.navText}>‹</Text>
                  </Pressable>
                  <Text style={styles.navTitle}>{year}{yearUnit} {month}{monthUnit} · {dateLabel}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('다음 달')}
                    disabled={year >= todayYear && month === 12}
                    onPress={() => {
                      if (month === 12) { setYear((prev) => prev + 1); setMonth(1); }
                      else setMonth((prev) => prev + 1);
                    }}
                    style={styles.navButton}>
                    <Text style={styles.navText}>›</Text>
                  </Pressable>
                </View>
                {calendarType === 'solar' ? (
                  <View style={styles.daysGrid}>
                    {weekdayLabels.map((name) => (
                      <View key={name} style={styles.weekdayCell}>
                        <Text style={styles.weekdayText}>{name}</Text>
                      </View>
                    ))}
                    {Array.from({ length: leading }, (_, index) => (
                      <View key={'space-' + index} style={styles.daySpace} />
                    ))}
                    {dayChoices.map((choice) => {
                      const active = selectedDay===choice;
                      return (
                        <Pressable key={choice} accessibilityRole="button"
                          accessibilityLabel={locale === 'en-US' ? `${year}-${String(month).padStart(2, '0')}-${String(choice).padStart(2, '0')}` : year + yearUnit + ' ' + month + monthUnit + ' ' + choice + dayUnit}
                          accessibilityState={{ selected: active }}
                          onPress={() => setDay(choice)}
                          style={[styles.dayCell, active && styles.selected]}>
                          <Text style={[styles.dayText, active && styles.selectedText]}>{choice}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <>
                    <MobileUiText style={styles.hint}>음력은 양력의 요일 배열과 다릅니다. 해당 월의 날짜를 선택해 주세요.</MobileUiText>
                    <View style={styles.daysGrid}>
                      {dayChoices.map((choice) => {
                        const active = selectedDay === choice;
                        return (
                          <Pressable key={choice} accessibilityRole="button"
                            accessibilityLabel={locale === 'en-US' ? `${dateLabel} ${year}-${String(month).padStart(2, '0')}-${String(choice).padStart(2, '0')}` : dateLabel + ' ' + year + yearUnit + ' ' + month + monthUnit + ' ' + choice + dayUnit}
                            accessibilityState={{ selected: active }}
                            onPress={() => setDay(choice)}
                            style={[styles.dayCell, active && styles.selected]}>
                            <Text style={[styles.dayText, active && styles.selectedText]}>{choice}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <MobileUiText style={styles.hint}>음력 29일·30일 및 윤달의 실제 존재 여부는 저장 시 서버에서 확인합니다.</MobileUiText>
                  </>
                )}
              </>
            )}
          </ScrollView>
          {calendarType==='lunar'&&<Pressable accessibilityRole="checkbox" accessibilityLabel={t('윤달')} accessibilityState={{checked:isLeapMonth}} onPress={()=>setIsLeapMonth(prev=>!prev)} hitSlop={8} style={styles.leapOption}>
            <Text style={styles.leapLabel}>{t('윤달')}</Text>
            <View style={[styles.leapCheckbox,isLeapMonth&&styles.leapCheckboxActive]}>{isLeapMonth&&<Text style={styles.leapCheckmark}>✓</Text>}</View>
          </Pressable>}
          <View style={styles.footer}><Pressable accessibilityRole="button" accessibilityLabel={t("확인")} onPress={()=>finish(selectedDay)} style={styles.confirm}><Text style={styles.confirmText}>{t("확인")}</Text></Pressable></View>
    </BirthPickerSheet>
  );
}

const styles = StyleSheet.create({
  calendarSegment:{flexDirection:'row',gap:4,padding:4,borderWidth:StyleSheet.hairlineWidth,borderColor:mobileColors.border,borderRadius:11,backgroundColor:mobileColors.surface},
  calendarChoice:{flex:1,minHeight:42,borderRadius:8,alignItems:'center',justifyContent:'center'},
  calendarChoiceActive:{backgroundColor:mobileColors.navy},
  calendarChoiceText:{color:mobileColors.muted,fontSize:15,fontWeight:'600'},
  calendarChoiceTextActive:{color:mobileColors.surface,fontWeight:'800'},
  leapOption:{alignSelf:'flex-end',flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:7,minHeight:28,paddingHorizontal:4},
  leapLabel:{color:mobileColors.muted,fontSize:12,fontWeight:'600'},
  leapCheckbox:{width:18,height:18,borderRadius:4,borderWidth:1,borderColor:mobileColors.gold,alignItems:'center',justifyContent:'center'},
  leapCheckboxActive:{backgroundColor:mobileColors.navy,borderColor:mobileColors.navy},
  leapCheckmark:{color:mobileColors.surface,fontSize:13,fontWeight:'800'},
  breadcrumb: { flexDirection: 'row', alignItems: 'stretch', borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:mobileColors.border },
  crumb: { flex:1,alignItems:'center',justifyContent:'center',minHeight:60,borderBottomWidth:2,borderBottomColor:'transparent',gap:4,paddingBottom:6 },
  crumbActive: { borderBottomColor:mobileColors.gold },
  crumbLabel:{color:mobileColors.muted,fontSize:12,fontWeight:'500'}, crumbText: { color: mobileColors.ink, fontSize: 19, fontWeight: '700' },
  crumbTextActive: { color:mobileColors.navy },
  crumbArrow: { color: mobileColors.muted, fontSize: 18, fontWeight: '900' },
  currentStep: { color: mobileColors.muted, fontSize: 13, fontWeight: '700' },
  pickerScroll: { flexGrow: 0 },
  pickerBody: { gap: 12, paddingBottom: 5 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  navButton: { width: 44, height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  navText: { color: mobileColors.navy, fontSize: 25, fontWeight: '700' },
  navTitle: { color: mobileColors.ink, fontSize: 17, fontWeight: '700' },
  sectionTitle: { color: mobileColors.ink, fontSize: 17, fontWeight: '800' },
  choiceGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent:'space-between',rowGap:6 },
  choice: { minHeight: 46, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },yearChoice:{width:'19%'},monthChoice:{width:'24%'},
  choiceText: { color: mobileColors.ink, fontSize: 15, fontWeight: '600' },
  selected: { borderColor: mobileColors.navy, backgroundColor: mobileColors.navy },
  selectedText: { color: mobileColors.surface },
  disabled: { opacity: 0.32 },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekdayCell: { width: '14.2857%', minHeight: 36, alignItems: 'center', justifyContent: 'center' },
  weekdayText: { color: mobileColors.muted, fontSize: 12, fontWeight: '800' },
  daySpace: { width: '14.2857%', height: 46 },
  dayCell: { width: '14.2857%', minHeight: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dayText: { color: mobileColors.ink, fontSize: 14, fontWeight: '800' },
  hint: { color: mobileColors.muted, fontSize: 12, lineHeight: 20 }, footer:{paddingTop:9,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:mobileColors.border},confirm:{height:49,borderRadius:7,alignItems:'center',justifyContent:'center',backgroundColor:mobileColors.navy},confirmText:{color:mobileColors.surface,fontSize:15,fontWeight:'700'},
});
const staticStyles = styles;
