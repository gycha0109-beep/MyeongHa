import { MyeongHaApiClientErrorV1, type BirthCalendarTypeV1, type BirthSexV1 } from '@myeongha/api-client';
import { mobileSajuReuseV1 } from '@/features/saju/native-mobile-saju-reuse';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import {
  MobileBirthInputValidationErrorV1,
  buildMobileBirthProfileCreateRequestV1,
} from '@/features/birth/birth-input';
import { nativeMobileRuntimeV1 as runtime } from '@/core/runtime/native-mobile-runtime';
import { mobileBirthServiceV1 } from '@/features/birth/native-mobile-birth-service';
import { subscribeMobileSubjectCredentialChangesV1 } from '@/core/session/mobile-subject-credential-changes';
import { mobileBirthAuthoredErrorCopyV1 } from '@/features/birth/mobile-birth-error-copy';
import { BirthDateCalendar } from '@/features/birth/BirthDateCalendar';
import { BirthTime12HourField } from '@/features/birth/BirthTime12HourField';
import {
  formatMobileBirthClock24HourV1,
  type MobileBirthMeridiemV1,
} from '@/features/birth/birth-clock-12hour';
import { mobileHomeControllerV1 } from '@/features/home/native-mobile-home-controller';
import { mobileColors } from '@/ui/mobile-colors';
import { MobileUiText } from '@/ui/MobileUiText';
import { MobileBrandTitle } from '@/ui/MobileBrandType';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { useMobileThemedStyles } from '@/ui/use-mobile-themed-styles';
import { useMobileTheme } from '@/ui/mobile-theme';
import { useMobilePullRefreshV1 } from '@/ui/use-mobile-pull-refresh';

const birthFlowCopy = {
 'ko-KR':['사주 확인용 출생정보','회원가입과는 별개입니다.','사주 계산을 위해 생년월일, 출생시각, 달력 기준, 성별을 이용합니다.','개인정보처리방침 보기','회원가입 / 로그인','사주 계산을 위한 개인정보 수집·이용에 동의합니다. (필수)'],
 'en-US':['Birth details for your Saju','This is separate from account creation.','Your birth date, time, calendar and sex are used to calculate your Saju.','View Privacy Policy','Sign up / sign in','I agree to the collection and use of personal information for Saju calculation. (Required)'],
 'ja-JP':['命式確認用の出生情報','会員登録とは別の手続きです。','命式の計算に生年月日、出生時刻、暦、性別を利用します。','プライバシーポリシーを見る','会員登録／ログイン','命式計算のための個人情報の収集・利用に同意します。（必須）'],
 'zh-CN':['查看八字的出生信息','这与注册会员是分开的。','出生日期、时间、历法和性别用于计算八字。','查看隐私政策','注册／登录','我同意为八字计算收集和使用个人信息。（必选）'],
 'zh-TW':['查看八字的出生資訊','這與註冊會員是分開的。','出生日期、時間、曆法和性別用於計算八字。','查看隱私政策','註冊／登入','我同意為八字計算收集及使用個人資訊。（必選）'],
} as const;

const sexOptions = [
  { value: 'male', label: '남성' },
  { value: 'female', label: '여성' },
] as const satisfies ReadonlyArray<{ value: Exclude<BirthSexV1, null>; label: string }>;

export default function BirthInputScreen() {
  const styles = useMobileThemedStyles(staticStyles);
  const { t, locale } = useMobileUiLocale();
  const {theme,colors} = useMobileTheme();
  const [flowTitle,flowNote,privacyNote,privacyLink,accountAction,consentLabel]=birthFlowCopy[locale]??birthFlowCopy['ko-KR'];
  const [guest,setGuest]=useState(false);
  const [consent,setConsent]=useState(false);
  const editing=useLocalSearchParams<{edit?:string}>().edit==='1';
  const [revision,setRevision]=useState<string|null>(null);
  const [calendarType, setCalendarType] = useState<BirthCalendarTypeV1>('solar');
  const [year, setYear] = useState('');
  const [month, setMonth] = useState('');
  const [day, setDay] = useState('');
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [meridiem, setMeridiem] = useState<MobileBirthMeridiemV1>('am');
  const [hour12, setHour12] = useState('');
  const [minute, setMinute] = useState('00');
  const [timeKnown, setTimeKnown] = useState(true);
  const [isLeapMonth, setIsLeapMonth] = useState(false);
  const [sex, setSex] = useState<BirthSexV1>('unspecified');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [ownerChanged, setOwnerChanged] = useState(false);
  const focused = useRef(false);
  const ownerChangedRef = useRef(false);
  const ownerEpoch = useRef(0);

  // A Birth draft is private to the Subject who began entering it. A verified
  // credential mutation must never expose that unsaved data to the next user.
  useEffect(() => subscribeMobileSubjectCredentialChangesV1(() => {
    ownerEpoch.current += 1;
    ownerChangedRef.current = true;
    setOwnerChanged(true);
    setConsent(false);
    setRevision(null);
    setCalendarType('solar');
    setYear('');
    setMonth('');
    setDay('');
    setDatePickerVisible(false);
    setMeridiem('am');
    setHour12('');
    setMinute('00');
    setTimeKnown(true);
    setIsLeapMonth(false);
    setSex('unspecified');
    setError('');
    setSubmitting(false);
    if (focused.current) router.replace('/reading');
  }), []);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    const epoch=ownerEpoch.current;
    void runtime.memberSession.read().then(member=>{if(focused.current&&epoch===ownerEpoch.current)setGuest(member===null)}).catch(()=>setGuest(false));
    if (ownerChangedRef.current) router.replace('/reading');
    return () => {
      focused.current = false;
      ownerEpoch.current += 1;
    };
  }, []));

  useFocusEffect(useCallback(()=>{
    if(!editing)return;
    const epoch=ownerEpoch.current;let active=true;
    void (async()=>{try{
      const member=await runtime.memberSession.read();if(!member?.user.id)throw Error('MEMBER_REQUIRED');
      const profile=await mobileBirthServiceV1.readCurrent();const after=await runtime.memberSession.read();
      if(!active||epoch!==ownerEpoch.current||after?.user.id!==member.user.id)return;
      if(!profile)throw Error('BIRTH_REQUIRED');
      const input=profile.currentRevision.input;
      const [y,m,d]=input.birthDate.split('-');setYear(y??'');setMonth(m??'');setDay(d??'');
      setCalendarType(input.calendarType);setTimeKnown(input.timeKnown);setSex(input.sex??'unspecified');setIsLeapMonth(input.isLeapMonth===true);
      if(input.timeKnown&&input.birthTime){const [h,min]=input.birthTime.split(':');const hour=Number(h);setMeridiem(hour>=12?'pm':'am');setHour12(String(hour%12||12).padStart(2,"0"));setMinute(min??'00')}else{setHour12('');setMinute('00')}
      setRevision(profile.currentRevision.revisionId);setError('');
    }catch{if(active&&epoch===ownerEpoch.current)setError('현재 출생 정보를 확인할 수 없습니다.')}})();
    return()=>{active=false;setRevision(null)};
  },[editing]));
  const refreshBirthStatus = useCallback(async () => {
    if (submitting || !focused.current || ownerChangedRef.current) return;
    const epoch = ownerEpoch.current;
    // Inspect current authority without overwriting the unsaved form fields.
    try {
      const current = await mobileBirthServiceV1.readCurrent();
      if (!focused.current || ownerChangedRef.current || epoch !== ownerEpoch.current) return;
      setError(current === null
        ? ''
        : '이미 등록된 출생정보가 있습니다. 현재 내용은 사주 탭에서 확인해 주세요.');
    } catch {
      if (!focused.current || ownerChangedRef.current || epoch !== ownerEpoch.current) return;
      setError('현재 출생정보를 다시 확인하지 못했습니다. 입력 내용은 그대로 유지됩니다.');
    }
  }, [submitting]);
  const { refreshing, onRefresh } = useMobilePullRefreshV1(refreshBirthStatus);

  const submit = async () => {
    if (!focused.current || ownerChangedRef.current || submitting || !consent || (editing&&!revision)) return;
    const epoch = ownerEpoch.current;
    setError('');
    if(sex!=='male'&&sex!=='female'){setError('성별을 선택해 주세요.');return;}
    let request;
    try {
      const birthTime = timeKnown
        ? formatMobileBirthClock24HourV1({ meridiem, hour12, minute })
        : '';
      request = buildMobileBirthProfileCreateRequestV1({
        calendarType,
        year,
        month,
        day,
        birthTime,
        timeKnown,
        isLeapMonth,
        sex,
      });
    } catch (cause) {
      if (cause instanceof MobileBirthInputValidationErrorV1) {
        setError(cause.message);
        return;
      }
      setError('출생정보를 확인해 주세요.');
      return;
    }

    setSubmitting(true);
    try {
      if(editing){
        if(!revision)throw Error('BIRTH_REVISION_REQUIRED');
        await runtime.memberSession.withMemberBearer(bearer=>runtime.apiClient.requestData({method:'POST',path:'/api/me/birth-profile/edit',bearer,body:{expectedRevisionId:revision,input:request.input}}));
      }else await mobileBirthServiceV1.create(request);
      if (!focused.current || ownerChangedRef.current || epoch !== ownerEpoch.current) return;
      mobileSajuReuseV1.invalidate();
      mobileHomeControllerV1.invalidate();
      router.replace('/reading');
    } catch (cause) {
      if (!focused.current || ownerChangedRef.current || epoch !== ownerEpoch.current) return;
      if(editing){setError(cause instanceof MyeongHaApiClientErrorV1&&cause.status===409?'다른 화면에서 출생 정보가 수정되었습니다. 다시 열어 주세요.':'출생 정보를 수정하지 못했습니다. 다시 시도해 주세요.');return;}
      if (
        cause instanceof MyeongHaApiClientErrorV1 &&
        cause.kind === 'http' &&
        cause.code === 'INVALID_REQUEST'
      ) {
        try {
          const existing = await mobileBirthServiceV1.readCurrent();
          if (!focused.current || ownerChangedRef.current || epoch !== ownerEpoch.current) return;
          if (existing !== null) {
            mobileSajuReuseV1.invalidate();
      mobileHomeControllerV1.invalidate();
            router.replace('/reading');
            return;
          }
        } catch {
          // Preserve the original bounded create failure below.
        }
        setError('입력값을 처리하지 못했습니다. 생년월일과 출생시간을 확인해 주세요.');
        return;
      }

      if (
        cause instanceof MyeongHaApiClientErrorV1 &&
        cause.kind === 'network'
      ) {
        setError('서버에 연결하지 못했습니다. 네트워크를 확인하고 다시 시도해 주세요.');
        return;
      }
      setError('출생정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      if (!ownerChangedRef.current) setSubmitting(false);
    }
  };

  // The account-switch listener also clears every sensitive field. Render
  // no previous-Subject form while the native router replaces this route.
  if (ownerChanged) {
    return <SafeAreaView style={styles.safeArea}><ActivityIndicator color={mobileColors.navy} /></SafeAreaView>;
  }

  if(editing&&!revision&&!error)return <SafeAreaView style={styles.safeArea}><ActivityIndicator color={mobileColors.navy}/></SafeAreaView>;
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        refreshControl={(
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            enabled={!submitting}
            tintColor={mobileColors.navy}
            colors={[mobileColors.navy]}
          />
        )}
      >
        <Pressable accessibilityRole="button" onPress={() => router.back()}>
          <MobileUiText style={styles.back}>‹ 사주로 돌아가기</MobileUiText>
        </Pressable>

        <View style={[styles.hero,{backgroundColor:colors.canvas}]}>
          <Image source={theme==='dark'?require('../../../assets/brand/saju-dark.webp'):require('../../../assets/brand/saju-light.webp')} resizeMode="cover" accessible={false} style={[styles.heroImage,{opacity:theme==='dark'?.9:.78}]}/>
          <Image source={theme==='dark'?require('../../../assets/brand/hero-fade-dark.png'):require('../../../assets/brand/hero-fade-light.png')} resizeMode="stretch" accessible={false} style={[styles.heroFade,{tintColor:colors.canvas}]}/>
          <MobileBrandTitle style={styles.title}>{editing?t('출생 정보 수정'):flowTitle}</MobileBrandTitle>
          {!editing&&<Text style={[styles.description,{color:colors.ink,textAlign:'center'}]}>{flowNote}</Text>}
        </View>
        <View style={[styles.form,{borderColor:colors.gold,backgroundColor:colors.surface}]}>
          <View style={styles.formInner}>

            <Pressable accessibilityRole="button" accessibilityLabel={t('출생 생년월일 달력 열기')} onPress={()=>setDatePickerVisible(true)} style={({pressed})=>[styles.dateButton,{borderColor:colors.gold,backgroundColor:colors.canvas},pressed&&styles.pressed]}>
              <View style={styles.dateIcon} accessible={false}>
                <View style={styles.calendarGlyph}>
                  <View style={styles.calendarGlyphTop}/>
                  <View style={styles.calendarGlyphDots}>{[0,1,2,3,4,5].map(i=><View key={i} style={styles.calendarGlyphDot}/>)}</View>
                </View>
              </View>
              <View style={styles.dateCopy}>
                {year&&month&&day&&<Text style={styles.dateHint}>{t(calendarType==='solar'?'양력':'음력')}{isLeapMonth?' · '+t('윤달'):''}</Text>}
                <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.dateValue,{color:colors.navy}]}>
                  {year&&month&&day?(locale==='en-US'?`${year}-${month.padStart(2,'0')}-${day.padStart(2,'0')}`:locale==='ko-KR'?`${year}년 ${Number(month)}월 ${Number(day)}일`:`${year}年${Number(month)}月${Number(day)}日`):t('달력에서 날짜 선택')}
                </Text>
              </View>
              <Text style={styles.dateChevron}>›</Text>
            </Pressable>
            <BirthDateCalendar visible={datePickerVisible} calendarType={calendarType} isLeapMonth={isLeapMonth} value={{year,month,day}} onClose={()=>setDatePickerVisible(false)} onSelect={value=>{setCalendarType(value.calendarType);setIsLeapMonth(value.isLeapMonth);setYear(value.year);setMonth(value.month);setDay(value.day);setError('')}}/>
            <MobileUiText style={[styles.groupTitle,styles.groupGap]}>출생시간</MobileUiText>
            <View style={styles.formRow}>
              <MobileUiText style={styles.rowLabel}>시간</MobileUiText>
              <BirthTime12HourField meridiem={meridiem} hour12={hour12} minute={minute} disabled={!timeKnown} onMeridiemChange={setMeridiem} onHourChange={setHour12} onMinuteChange={setMinute}/>
            </View>
            <View style={styles.formRow}>
              <MobileUiText style={styles.rowLabel}>시간 모름</MobileUiText>
              <Switch value={!timeKnown} onValueChange={unknown=>{setTimeKnown(!unknown);if(unknown){setHour12('');setMinute('00');setMeridiem('am')}}}/>
            </View>
            <View style={styles.genderRow}><MobileUiText style={styles.genderTitle}>성별</MobileUiText>
            <View style={[styles.radioRow,styles.sexRow]}>
              {sexOptions.map(option=><Pressable key={option.value} accessibilityRole="radio" accessibilityState={{selected:sex===option.value}} onPress={()=>setSex(option.value)} style={styles.radioChoice}>
                <View style={[styles.radio,{borderColor:sex===option.value?colors.gold:colors.border}]}>{sex===option.value&&<View style={[styles.radioDot,{backgroundColor:colors.gold}]}/>}</View>
                <Text style={styles.radioLabel}>{t(option.label)}</Text>
              </Pressable>)}
            </View></View>
          </View>
        </View>

        <View style={[styles.privacyNotice,{borderColor:colors.border}]}>
          <Text style={{fontSize:13,lineHeight:19,color:colors.muted}}>{privacyNote}</Text>
          <Pressable testID="birth-privacy-consent" accessibilityRole="checkbox" accessibilityState={{checked:consent,disabled:submitting}} disabled={submitting} onPress={()=>setConsent(v=>!v)} style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:44}}><View style={{width:21,height:21,alignItems:'center',justifyContent:'center',borderRadius:4,borderWidth:1,borderColor:consent?colors.navy:colors.border,backgroundColor:consent?colors.navy:colors.surface}}>{consent&&<Text style={{color:colors.canvas,fontWeight:'800',fontSize:15}}>✓</Text>}</View><Text style={{color:colors.ink,fontSize:14,lineHeight:20,fontWeight:'600',flex:1}}>{consentLabel}</Text></Pressable>
          <Pressable accessibilityRole="link" onPress={()=>void Linking.openURL('https://myeongha.gycha0109.workers.dev/privacy.html').catch(()=>setError(t('개인정보처리방침을 열지 못했습니다.')))}>
            <Text style={{fontSize:13,color:colors.navy,textDecorationLine:'underline',fontWeight:'600'}}>{privacyLink} ↗</Text>
          </Pressable>
        </View>

        {error ? <Text style={styles.error}>{mobileBirthAuthoredErrorCopyV1(error, locale)}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={submitting||!consent}
          accessibilityState={{disabled:submitting||!consent}}
          onPress={() => void submit()}
          style={[styles.primaryButton, (submitting||!consent) && styles.primaryButtonDisabled]}
        >
          {submitting ? (
            <ActivityIndicator color={mobileColors.surface} />
          ) : (
            <MobileUiText style={styles.primaryButtonText}>내 사주 보기</MobileUiText>
          )}
        </Pressable>
        {guest&&!editing&&<Pressable accessibilityRole="button" onPress={()=>router.push('/my')} style={{minHeight:44,alignItems:'center',justifyContent:'center'}}>
          <Text style={{color:colors.navy,fontSize:14,fontWeight:'700'}}>{accountAction} →</Text>
        </Pressable>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  privacyNotice:{borderTopWidth:StyleSheet.hairlineWidth,paddingTop:12,gap:7},
  safeArea: { flex: 1, backgroundColor: mobileColors.canvas },
  content: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 30, gap: 13 },
  hero:{height:145,marginHorizontal:-16,position:'relative',alignItems:'center',justifyContent:'center',gap:5,overflow:'hidden'},heroImage:{position:'absolute',left:0,right:0,top:0,bottom:0,width:'100%',height:'100%'},heroFade:{position:'absolute',bottom:0,left:0,right:0,width:'100%',height:'72%'},form:{borderWidth:1,borderRadius:11,padding:6,marginTop:-15},formInner:{borderWidth:StyleSheet.hairlineWidth,borderColor:mobileColors.border,borderRadius:8,padding:13},groupTitle:{fontSize:18,fontWeight:'700',color:mobileColors.ink,paddingBottom:9},groupGap:{paddingTop:13},formRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,minHeight:47,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:mobileColors.border},rowLabel:{fontSize:14,color:mobileColors.muted},radioRow:{flexDirection:'row',alignItems:'center',gap:16},radioChoice:{minHeight:44,minWidth:54,flexDirection:'row',alignItems:'center',gap:7},radio:{width:15,height:15,borderRadius:8,borderWidth:1,alignItems:'center',justifyContent:'center'},radioDot:{width:7,height:7,borderRadius:4},radioLabel:{fontSize:14,color:mobileColors.ink},sexRow:{gap:12},genderRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",minHeight:47,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:mobileColors.border},genderTitle:{fontSize:16,fontWeight:"700",color:mobileColors.ink},
  back: { color: mobileColors.navy, fontSize: 15, fontWeight: '700' },
  header: { gap: 8 },
  eyebrow: { color: mobileColors.gold, fontSize: 12, fontWeight: '700', letterSpacing: 1.2 },
  title: { color: mobileColors.ink, fontSize: 32, fontWeight: '700' },
  description: { color: mobileColors.muted, fontSize: 15, lineHeight: 22 },
  section: { gap: 9 },
  label: { color: mobileColors.ink, fontSize: 15, fontWeight: '600' },
  helper: { marginTop: 4, color: mobileColors.muted, fontSize: 13 },
  segmentRow: { flexDirection: 'row', gap: 2, borderWidth:StyleSheet.hairlineWidth,borderColor:mobileColors.border,borderRadius:7,padding:2,backgroundColor:mobileColors.surface },
  segment: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 5,
    backgroundColor: 'transparent',
  },
  segmentSelected: { backgroundColor: mobileColors.border },
  segmentText: { color: mobileColors.muted, fontSize: 14, fontWeight: '500' },
  segmentTextSelected: { color: mobileColors.ink,fontWeight:'700' },
  dateButton: {
    minHeight: 64,
    borderWidth: 1,
    borderColor: mobileColors.gold,
    borderRadius: 12,
    backgroundColor: mobileColors.canvas,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dateIcon: {
    width: 42,height: 42,borderRadius: 10,
    backgroundColor: mobileColors.surface,
    alignItems: 'center',justifyContent: 'center',
    borderWidth:StyleSheet.hairlineWidth,borderColor:mobileColors.border,
  },
  calendarGlyph:{width:22,height:23,borderRadius:4,borderWidth:1.6,borderColor:mobileColors.gold,overflow:'hidden'},
  calendarGlyphTop:{height:6,backgroundColor:mobileColors.gold},
  calendarGlyphDots:{flexDirection:'row',flexWrap:'wrap',gap:3,paddingHorizontal:3,paddingVertical:3},
  calendarGlyphDot:{width:3,height:3,borderRadius:1,backgroundColor:mobileColors.gold},
  dateCopy: { flex: 1,gap:3 },
  dateHint: { color: mobileColors.gold, fontSize: 11, fontWeight: '700' },
  dateValue: { color: mobileColors.ink, fontSize: 16, fontWeight: '700' },
  dateChevron: { color: mobileColors.gold, fontSize: 24, fontWeight: '600',paddingHorizontal:3 },
  pressed: { opacity: 0.76 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  inlineSwitch: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switchLabel: { color: mobileColors.muted, fontSize: 13 },
  error: { color: mobileColors.seal, fontSize: 14, lineHeight: 20 },
  primaryButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: mobileColors.navy,
  },
  primaryButtonDisabled: { opacity: 0.65 },
  primaryButtonText: { color: mobileColors.surface, fontSize: 16, fontWeight: '600' },
});
const staticStyles = styles;
