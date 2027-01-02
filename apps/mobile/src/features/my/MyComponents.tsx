import {MobileFadeModal} from '@/ui/MobileFadeModal';
import type { SocialAuthProviderV1 } from '@myeongha/api-client';
import { mobileLastLoginLabel, type MobileLastLoginMethod } from '@/core/auth/mobile-last-login-method';
import { router, type Href } from 'expo-router';
import { Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MOBILE_PRODUCTION_API_ORIGIN_V1 } from '@/core/config/mobile-runtime-config';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MobileBrandTitle } from '@/ui/MobileBrandType';
import { useFonts } from 'expo-font';
import { useEffect, useState } from 'react';

import type {
  MobileMyBirthViewV1,
  MobileMyProfileViewV1,
} from '@/features/my/my-view-model';
import { mobileMySectionStaticErrorV1 } from './mobile-my-section-error-copy';
import { localizeMobileMemberAuthCopyV1 } from './mobile-member-auth-copy';
import { mobileColors } from '@/ui/mobile-colors';
import { MobileUiText } from '@/ui/MobileUiText';
import { useMobileTheme } from '@/ui/mobile-theme';
import { useMobileThemedStyles } from '@/ui/use-mobile-themed-styles';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { syncedMobileCopy } from '@/ui/mobile-synced-copy';

export function MyProfileCard({
  profile,
}: {
  profile: MobileMyProfileViewV1;
}) {
  const themedStyles = useMobileThemedStyles(styles);
  const { t } = useMobileUiLocale();
  return (
    <View style={themedStyles.profileCard}>
      <View style={themedStyles.profileMark}>
        <Text style={themedStyles.profileMarkText}>之</Text>
      </View>
      <View style={themedStyles.profileCopy}>
        <Text style={themedStyles.profileName}>{profile.displayNameIsFallback ? t(profile.displayName) : profile.displayName}</Text>
        <Text style={themedStyles.profileMeta}>{t(profile.subjectLabel)}</Text>
        <Text style={themedStyles.profileStatus}>{t(profile.statusLabel)}</Text>
      </View>
    </View>
  );
}

const loginBrands={
  google:{background:'#FFFFFF',border:'#747775',ink:'#1F1F1F',icon:require('../../../assets/brand/login-google.png')},
  kakao:{background:'#FEE500',border:'#FEE500',ink:'#191919',icon:require('../../../assets/brand/login-kakao.png')},
  naver:{background:'#03A94D',border:'#03A94D',ink:'#FFFFFF',icon:require('../../../assets/brand/login-naver.png')},
} as const;

export function MyMemberAuthCard({
  subjectKind,
  accountEmail,
  email,
  password,
  pending,
  errorMessage,
  verificationRequired,
  socialPendingProvider,
  lastLoginMethod,
  onEmailChange,
  onPasswordChange,
  onSignIn,
  onSignUp,
  onCompleteSignUp,
  onCancelSignUp,
  onSignOut,
  onSocialSignIn,
  onCancelSocialSignIn,
}: {
  subjectKind: 'checking' | 'guest' | 'member';
  accountEmail?: string | null;
  email: string;
  password: string;
  pending: boolean;
  errorMessage: string | null;
  verificationRequired: Readonly<{
    email: string;
    message: string;
  }> | null;
  socialPendingProvider: SocialAuthProviderV1 | null;
  lastLoginMethod: MobileLastLoginMethod | null;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSignIn: () => void;
  onSignUp: (email:string,password:string) => void;
  onCompleteSignUp: (password:string) => void;
  onCancelSignUp: () => void;
  onSignOut: () => void;
  onSocialSignIn: (provider: SocialAuthProviderV1) => void;
  onCancelSocialSignIn: () => void;
}) {
  const themedStyles = useMobileThemedStyles(styles);
  const { t, locale } = useMobileUiLocale();
  const [googleFontReady] = useFonts({ GoogleSans: require('../../../assets/brand/GoogleSans-Variable.ttf') });
  const signupStyles = useMobileThemedStyles(signupScreenStyles);
  const [signupOpen, setSignupOpen] = useState(false);
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirm, setSignupConfirm] = useState('');
  const [verificationPassword, setVerificationPassword] = useState('');
  const [signupError,setSignupError] = useState<string|null>(null);
  const [signupSubmitted,setSignupSubmitted] = useState(false);
  const signupCopy=(key:string)=>syncedMobileCopy(key,locale);
  const openRecovery=()=>{
    const href=MOBILE_PRODUCTION_API_ORIGIN_V1+'/recover.html?mode=password&lang='+encodeURIComponent(locale);
    void Linking.openURL(href).catch(()=>Alert.alert(signupCopy('계정 복구 화면을 열지 못했습니다.')));
  };
  useEffect(()=>{
    if(subjectKind==='member'){setSignupOpen(false);setSignupPassword('');setSignupConfirm('');setVerificationPassword('');}
  },[subjectKind]);
  useEffect(()=>{
    if(verificationRequired!==null){setSignupPassword('');setSignupConfirm('');setSignupError(null);}
  },[verificationRequired?.email]);
  const openSignup=()=>{setSignupEmail('');setSignupPassword('');setSignupConfirm('');setVerificationPassword('');setSignupError(null);setSignupSubmitted(false);setSignupOpen(true);};
  const closeSignup=()=>{if(pending)return;if(verificationRequired!==null)onCancelSignUp();setSignupOpen(false);setSignupPassword('');setSignupConfirm('');setVerificationPassword('');setSignupError(null);setSignupSubmitted(false);};
  const submitSignup=()=>{
    if(pending)return;
    setSignupSubmitted(false);
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signupEmail.trim())){setSignupError('이메일 주소를 확인해 주세요.');return;}
    if(!signupPassword){setSignupError('비밀번호를 입력해 주세요.');return;}
    if(signupPassword!==signupConfirm){setSignupError('비밀번호가 일치하지 않습니다.');return;}
    setSignupError(null);setSignupSubmitted(true);onSignUp(signupEmail.trim(),signupPassword);
  };
  if (subjectKind === 'checking') {
    return (
      <View style={themedStyles.card}>
        <Text style={themedStyles.body}>{t('회원 상태를 확인하는 중입니다…')}</Text>
      </View>
    );
  }
  if (subjectKind === 'member') {
    return (
      <View style={themedStyles.accountSummary}>
        <View style={themedStyles.accountIdentity}>
          <MobileUiText style={themedStyles.settingTitle}>계정 정보</MobileUiText>
          {accountEmail ? <Text selectable numberOfLines={2} style={themedStyles.accountEmail}>{accountEmail}</Text> : null}
        </View>
        <Pressable accessibilityRole="button" disabled={pending} testID="member-sign-out" onPress={onSignOut} style={themedStyles.accountLogout}>
          <Text style={themedStyles.pendingText}>{t(pending ? '처리 중…' : '로그아웃')}</Text>
        </Pressable>
        {errorMessage !== null ? <Text style={themedStyles.error}>{localizeMobileMemberAuthCopyV1(errorMessage, locale)}</Text> : null}
      </View>
    );
  }

  return (
    <>
    <View style={themedStyles.card}>
      <Text style={themedStyles.kicker}>ACCOUNT</Text>
      <MobileUiText style={themedStyles.sectionTitle}>계정으로 이어가기</MobileUiText>
      <MobileUiText style={themedStyles.body}>
        기존 계정으로 로그인하거나, 현재 게스트 기록을 그대로 이어받는 새 계정을 만들 수 있습니다.
      </MobileUiText>

      <>

          <View style={themedStyles.socialActions}>
            {([
              ['google', 'Google로 계속'],
              ['kakao', '카카오로 계속'],
              ['naver', '네이버로 계속'],
            ] as const).map(([provider, label]) => {
              const brand=loginBrands[provider];
              const recent=lastLoginMethod===provider;
              return <Pressable
                key={provider}
                testID={`member-social-${provider}`}
                accessibilityRole="button"
                accessibilityLabel={recent ? t(label)+' · '+mobileLastLoginLabel(locale) : t(label)}
                disabled={pending}
                onPress={() => onSocialSignIn(provider)}
                style={[themedStyles.socialAction, {backgroundColor:brand.background,borderColor:brand.border}, recent && themedStyles.recentLoginOutline, pending && themedStyles.disabledAction]}
              >
                <Image source={brand.icon} accessible={false} resizeMode="contain" style={[themedStyles.socialIcon,provider==='naver'&&themedStyles.naverIcon]}/>
                <Text numberOfLines={1} style={[themedStyles.socialActionText,{color:brand.ink},provider==='google'&&googleFontReady?{fontFamily:'GoogleSans',fontWeight:'500'}:null]}>
                  {t(socialPendingProvider === provider ? '확인 중…' : label)}
                </Text>
                {recent ? <View pointerEvents="none" style={themedStyles.recentLoginBadge}><Text numberOfLines={1} style={themedStyles.recentLoginBadgeText}>{mobileLastLoginLabel(locale)}</Text></View> : null}
              </Pressable>;
            })}
          </View>
          {socialPendingProvider !== null ? (
            <>
              <MobileUiText style={themedStyles.caption}>
                외부 로그인 화면에서 확인을 마치면 자동으로 돌아옵니다.
              </MobileUiText>
              <Pressable
                accessibilityRole="button"
                onPress={onCancelSocialSignIn}
                style={themedStyles.pendingAction}
              >
                <MobileUiText style={themedStyles.pendingText}>소셜 로그인 취소</MobileUiText>
              </Pressable>
            </>
          ) : null}
          <View style={themedStyles.authDivider}>
            <View style={themedStyles.authDividerLine} />
            <MobileUiText style={themedStyles.authDividerText}>또는 이메일로 계속</MobileUiText>
            <View style={themedStyles.authDividerLine} />
          </View>
          <TextInput
            testID="member-email"
            accessibilityLabel={t('이메일')}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!pending}
            keyboardType="email-address"
            onChangeText={onEmailChange}
            placeholder={t('이메일')}
            placeholderTextColor={mobileColors.muted}
            style={themedStyles.authInput}
            value={email}
          />
          <TextInput
            testID="member-password"
            accessibilityLabel={t('비밀번호')}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!pending}
            onChangeText={onPasswordChange}
            onSubmitEditing={onSignIn}
            placeholder={t('비밀번호')}
            placeholderTextColor={mobileColors.muted}
            secureTextEntry
            style={themedStyles.authInput}
            value={password}
          />
          {errorMessage !== null ? <Text style={themedStyles.error}>{localizeMobileMemberAuthCopyV1(errorMessage, locale)}</Text> : null}
          <Pressable
            accessibilityRole="button"
            disabled={pending || email.trim().length === 0 || password.length === 0}
            testID="member-sign-in"
            accessibilityState={{disabled: pending || email.trim().length === 0 || password.length === 0}}
            onPress={onSignIn}
            style={[
              themedStyles.primaryAction,
              lastLoginMethod==='email' && themedStyles.recentLoginOutline,
              (pending || email.trim().length === 0 || password.length === 0) &&
                themedStyles.disabledAction,
            ]}
          >
            <Text style={themedStyles.primaryActionText}>
              {t(pending ? '처리 중…' : '기존 계정으로 로그인')}
            </Text>
            {lastLoginMethod==='email' ? <View pointerEvents="none" style={themedStyles.recentLoginBadge}><Text numberOfLines={1} style={themedStyles.recentLoginBadgeText}>{mobileLastLoginLabel(locale)}</Text></View> : null}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            testID="member-sign-up"
            accessibilityState={{disabled: pending}}
            disabled={pending}
            onPress={openSignup}
            style={[themedStyles.secondaryAction, pending && themedStyles.disabledAction]}
          >
            <MobileUiText style={themedStyles.secondaryActionText}>새 계정 만들기</MobileUiText>
          </Pressable>
          <View style={signupStyles.recoveryRow}>
            <Pressable testID="member-find-password" accessibilityRole="button" disabled={pending} onPress={openRecovery} style={signupStyles.recoveryAction}>
              <Text style={signupStyles.recoveryText}>{signupCopy('비밀번호 찾기')}</Text>
            </Pressable>
          </View>
      </>
    </View>
        <MobileFadeModal nativeFadeOnly visible={signupOpen || verificationRequired !== null} animationType="slide" presentationStyle="fullScreen" onRequestClose={closeSignup}>
          <SafeAreaView style={signupStyles.screen}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={signupStyles.content}>
              <Pressable accessibilityRole="button" testID="signup-back" disabled={pending} onPress={closeSignup} style={signupStyles.back}>
                <Text style={signupStyles.backText}>‹  {signupCopy('로그인 화면으로')}</Text>
              </Pressable>
              <MobileBrandTitle accessibilityRole="header" style={signupStyles.title}>{signupCopy(verificationRequired ? '이메일 인증' : '회원가입')}</MobileBrandTitle>
              {verificationRequired === null ? (
                <>
                  <Text style={themedStyles.body}>{signupCopy('가입할 이메일과 비밀번호를 입력해 주세요.')}</Text>
                  <View style={signupStyles.field}>
                    <Text style={signupStyles.label}>{t('이메일')}</Text>
                    <TextInput testID="signup-email" accessibilityLabel={t('이메일')} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" editable={!pending} value={signupEmail} onChangeText={setSignupEmail} placeholder={t('이메일')} placeholderTextColor={mobileColors.muted} style={themedStyles.authInput}/>
                  </View>
                  <View style={signupStyles.field}>
                    <Text style={signupStyles.label}>{t('비밀번호')}</Text>
                    <TextInput testID="signup-password" accessibilityLabel={t('비밀번호')} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" secureTextEntry editable={!pending} value={signupPassword} onChangeText={setSignupPassword} placeholder={t('비밀번호')} placeholderTextColor={mobileColors.muted} style={themedStyles.authInput}/>
                  </View>
                  <View style={signupStyles.field}>
                    <Text style={signupStyles.label}>{signupCopy('비밀번호 확인')}</Text>
                    <TextInput testID="signup-confirm-password" accessibilityLabel={signupCopy('비밀번호 확인')} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" secureTextEntry editable={!pending} value={signupConfirm} onChangeText={setSignupConfirm} onSubmitEditing={submitSignup} placeholder={signupCopy('비밀번호 확인')} placeholderTextColor={mobileColors.muted} style={themedStyles.authInput}/>
                  </View>
                  <Text style={themedStyles.caption}>{signupCopy('입력한 이메일로 인증 메일을 보냅니다.')}</Text>
                  {signupError ? <Text accessibilityRole="alert" style={themedStyles.error}>{signupCopy(signupError)}</Text> : null}
                  {signupSubmitted && errorMessage !== null ? <Text accessibilityRole="alert" style={themedStyles.error}>{localizeMobileMemberAuthCopyV1(errorMessage, locale)}</Text> : null}
                  <Pressable accessibilityRole="button" testID="signup-submit" disabled={pending} accessibilityState={{disabled: pending}} onPress={submitSignup} style={[themedStyles.primaryAction,pending&&themedStyles.disabledAction]}>
                    <Text style={themedStyles.primaryActionText}>{pending ? t('처리 중…') : signupCopy('가입하기')}</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Text style={themedStyles.body}>{localizeMobileMemberAuthCopyV1(verificationRequired.message, locale)}</Text>
                  <Text style={themedStyles.verificationEmail}>{verificationRequired.email}</Text>
                  <MobileUiText style={themedStyles.caption}>확인 링크는 현재 Web 확인 화면으로 열립니다. 이메일 확인을 마친 뒤 앱으로 돌아와 비밀번호를 다시 입력해 주세요.</MobileUiText>
                  <TextInput testID="signup-verification-password" accessibilityLabel={t('비밀번호')} autoCapitalize="none" autoCorrect={false} editable={!pending} onChangeText={setVerificationPassword} onSubmitEditing={()=>onCompleteSignUp(verificationPassword)} placeholder={t('비밀번호 다시 입력')} placeholderTextColor={mobileColors.muted} secureTextEntry style={themedStyles.authInput} value={verificationPassword}/>
                  {errorMessage !== null ? <Text style={themedStyles.error}>{localizeMobileMemberAuthCopyV1(errorMessage, locale)}</Text> : null}
                  <Pressable accessibilityRole="button" testID="signup-complete" disabled={pending || verificationPassword.length===0} onPress={()=>onCompleteSignUp(verificationPassword)} style={[themedStyles.primaryAction,(pending||verificationPassword.length===0)&&themedStyles.disabledAction]}>
                    <Text style={themedStyles.primaryActionText}>{t(pending ? '처리 중…' : '가입 완료 후 이어가기')}</Text>
                  </Pressable>
                </>
              )}
            </ScrollView>
          </SafeAreaView>
        </MobileFadeModal>
    </>
  );
}

export function MySectionError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  const themedStyles = useMobileThemedStyles(styles);
  // Translate only the two authored My-screen failure messages.
  // Unexpected/server-provided error text remains untouched.
  const knownError = mobileMySectionStaticErrorV1(message);
  return (
    <View style={themedStyles.card}>
      {knownError === null
        ? <Text style={themedStyles.error}>{message}</Text>
        : <MobileUiText style={themedStyles.error}>{knownError}</MobileUiText>}
      <Pressable accessibilityRole="button" onPress={onRetry} style={themedStyles.retry}>
        <MobileUiText style={themedStyles.retryText}>다시 시도</MobileUiText>
      </Pressable>
    </View>
  );
}

export function MyBirthCard({
  birth,canEdit=false,
}: {
  birth: MobileMyBirthViewV1;canEdit?:boolean;
}) {
  const themedStyles = useMobileThemedStyles(styles);
  return (
    <View style={themedStyles.card}>
      <View style={themedStyles.birthGrid}>
        <View style={themedStyles.birthFact}>
          <MobileUiText style={themedStyles.factLabel}>생년월일</MobileUiText>
          <Text style={themedStyles.factValue}>{birth.birthDate}</Text>
        </View>
        <View style={themedStyles.birthFact}>
          <MobileUiText style={themedStyles.factLabel}>태어난 시간</MobileUiText>
          <Text style={themedStyles.factValue}>{birth.birthTime}</Text>
        </View>
        <View style={themedStyles.birthFact}>
          <MobileUiText style={themedStyles.factLabel}>기준</MobileUiText>
          <Text style={themedStyles.factValue}>{birth.basis} · {birth.sex}</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/reading')}
        style={themedStyles.primaryAction}
      >
        <MobileUiText style={themedStyles.primaryActionText}>내 사주 보기 →</MobileUiText>
      </Pressable>
      {canEdit&&<Pressable accessibilityRole="button" style={themedStyles.pendingAction} onPress={()=>router.push({pathname:"/birth",params:{edit:"1"}})}><MobileUiText style={themedStyles.pendingText}>출생 정보 수정</MobileUiText></Pressable>}
    </View>
  );
}

export function MyBirthEmptyCard() {
  const themedStyles = useMobileThemedStyles(styles);
  return (
    <View style={themedStyles.card}>
      <MobileUiText style={themedStyles.body}>저장된 본인 출생정보가 없습니다.</MobileUiText>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/birth')}
        style={themedStyles.primaryAction}
      >
        <MobileUiText style={themedStyles.primaryActionText}>출생정보 입력하기 →</MobileUiText>
      </Pressable>
    </View>
  );
}

const flowItems = Object.freeze([
  { route: '/reading', symbol: '命', kicker: 'SAJU', title: '내 사주', body: '현재 명식 계산을 확인합니다.' },
  { route: '/records', symbol: '▤', kicker: 'RECORDS', title: '기록', body: '현세록, 지난 읽기와 기억을 확인합니다.' },
] as const);

export function MyFlowCards() {
  const themedStyles = useMobileThemedStyles(styles);
  const { t } = useMobileUiLocale();
  return (
    <View style={themedStyles.section}>
      <View style={themedStyles.sectionIntro}>
        <Text style={themedStyles.kicker}>MY FLOW</Text>
        <MobileUiText style={themedStyles.sectionTitle}>내 흐름</MobileUiText>
      </View>
      {flowItems.map((item) => (
        <Pressable
          key={item.route}
          accessibilityRole="button"
          onPress={() => router.push(item.route)}
          style={themedStyles.flowCard}
        >
          <Text style={themedStyles.flowSymbol}>{item.symbol}</Text>
          <View style={themedStyles.flowCopy}>
            <Text style={themedStyles.flowKicker}>{item.kicker}</Text>
            <Text style={themedStyles.flowTitle}>{t(item.title)}</Text>
            <Text style={themedStyles.body}>{t(item.body)}</Text>
          </View>
          <Text style={themedStyles.flowArrow}>→</Text>
        </Pressable>
      ))}
    </View>
  );
}

const localeChoices = [
  { value: 'ko-KR', label: '한국어' },
  { value: 'ja-JP', label: '日本語' },
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'en-US', label: 'English' },
  { value: 'zh-CN', label: '简体中文' },
] as const;

function MyLocaleSelector() {
  const st = useMobileThemedStyles(styles);
  const { locale, setLocale, t } = useMobileUiLocale();
  const { colors } = useMobileTheme();
  const [open,setOpen]=useState(false);
  const label=localeChoices.find(choice=>choice.value===locale)?.label??'한국어';
  return <View>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setOpen(!open)} style={st.compactRow}>
      <Text style={st.settingTitle}>{t('언어 선택')}</Text>
      <View style={st.inlineChoice}><Text style={st.compactValue}>{label}</Text><Text style={{color:colors.gold,fontSize:16}}>{open?'⌃':'⌄'}</Text></View>
    </Pressable>
    {open&&<View style={st.choiceList}>{localeChoices.map(choice=><Pressable key={choice.value} testID={`ui-locale-${choice.value}`} accessibilityRole="radio" accessibilityState={{selected:locale===choice.value}} accessibilityLabel={choice.label} onPress={()=>{setLocale(choice.value);setOpen(false)}} style={st.optionRow}>
      <Text style={st.compactValue}>{choice.label}</Text><Text style={{color:colors.gold,fontSize:16}}>{locale===choice.value?'✓':''}</Text>
    </Pressable>)}</View>}
  </View>;
}

function MyThemeSelector() {
  const st = useMobileThemedStyles(styles);
  const { t } = useMobileUiLocale();
  const { theme, setTheme, colors } = useMobileTheme();
  return <View style={st.compactRow}>
    <MobileUiText style={st.settingTitle}>화면 테마</MobileUiText>
    <View style={st.segment}>{(['light','dark'] as const).map(option=><Pressable key={option} accessibilityRole="radio" accessibilityState={{selected:theme===option}} accessibilityLabel={t(option==='light'?'라이트 모드':'다크 모드')} onPress={()=>setTheme(option)} style={[st.segmentOption,theme===option&&{backgroundColor:colors.border}]}>
      <Text style={{color:colors.ink,fontSize:12,fontWeight:theme===option?'700':'400'}}>{t(option==='light'?'라이트 모드':'다크 모드')}</Text>
    </Pressable>)}</View>
  </View>;
}

export function MySettings() {
  const themedStyles = useMobileThemedStyles(styles);
  const { colors } = useMobileTheme();
  const { locale } = useMobileUiLocale();
  const tr=(copy:string)=>syncedMobileCopy(copy,locale);
  const [displayOpen,setDisplayOpen]=useState(false);
  const contact=()=>router.push('/contact' as Href);
  return (
    <View style={themedStyles.section}>
      <View style={themedStyles.sectionIntro}>
        <Text style={themedStyles.sectionTitle}>{tr('설정')}</Text>
      </View>
      <View style={[themedStyles.settingsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Pressable accessibilityRole="button" accessibilityState={{expanded:displayOpen}} onPress={()=>setDisplayOpen(!displayOpen)} style={themedStyles.settingRow}>
          <Text style={themedStyles.settingTitle}>{tr('화면 및 언어')}</Text>
          <Text style={{color:colors.gold,fontSize:20}}>{displayOpen?'−':'+'}</Text>
        </Pressable>
        {displayOpen&&<><MyThemeSelector /><MyLocaleSelector /></>}
        <Pressable accessibilityRole="button" onPress={contact} style={themedStyles.settingRow}>
          <Text style={themedStyles.settingTitle}>{tr('문의')}</Text>
          <Text style={{color:colors.gold,fontSize:20}}>›</Text>
        </Pressable>
      </View>
    </View>
  );
}

const signupScreenStyles = StyleSheet.create({
 screen:{flex:1,backgroundColor:mobileColors.canvas},
 content:{paddingHorizontal:24,paddingTop:18,paddingBottom:40,gap:18},
 back:{alignSelf:'flex-start',paddingVertical:9,paddingRight:16},
 backText:{fontSize:15,fontWeight:'700',color:mobileColors.navy},
 title:{fontSize:31,lineHeight:42,color:mobileColors.ink,fontWeight:'700',marginTop:9},
 field:{gap:7},
 recoveryRow:{flexDirection:'row',justifyContent:'center',gap:18,flexWrap:'wrap'},
 recoveryAction:{minHeight:40,justifyContent:'center',paddingHorizontal:6},
 recoveryText:{fontSize:13,fontWeight:'700',color:mobileColors.muted},
 label:{fontSize:14,fontWeight:'700',color:mobileColors.ink},
});

const styles = StyleSheet.create({
  section: { gap: 10 },
  accountSummary:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:12,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:mobileColors.border,paddingVertical:15},
  accountIdentity:{flex:1,gap:5},accountEmail:{color:mobileColors.ink,fontSize:16,fontWeight:'600'},accountLogout:{minHeight:44,paddingHorizontal:6,justifyContent:'center'},
  compactRow:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,paddingHorizontal:15,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:mobileColors.border},inlineChoice:{flexDirection:'row',alignItems:'center',gap:8},compactValue:{color:mobileColors.muted,fontSize:14},choiceList:{paddingHorizontal:15},optionRow:{minHeight:44,flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:mobileColors.border},segment:{flexDirection:'row',borderWidth:StyleSheet.hairlineWidth,borderColor:mobileColors.border,borderRadius:6,padding:2,gap:2},segmentOption:{minHeight:32,paddingHorizontal:8,justifyContent:'center',borderRadius:4},
  sectionIntro: { gap: 6 },
  card: {
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 20,
    backgroundColor: mobileColors.surface,
    padding: 22,
    gap: 14,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 21,
    backgroundColor: mobileColors.surface,
    padding: 22,
  },
  profileMark: {
    width: 67,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: mobileColors.gold,
  },
  profileMarkText: { color: mobileColors.navy, fontSize: 26, fontWeight: '800' },
  profileCopy: { flex: 1, gap: 4 },
  profileName: { color: mobileColors.ink, fontSize: 23, fontWeight: '900', letterSpacing: -0.4 },
  profileMeta: { color: mobileColors.muted, fontSize: 14 },
  profileStatus: { color: mobileColors.navy, fontSize: 12, fontWeight: '700' },
  kicker: { color: mobileColors.gold, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 },
  sectionTitle: { color: mobileColors.ink, fontSize: 22, fontWeight: '900' },
  birthGrid: { gap: 12, paddingVertical: 6 },
  birthFact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 14, minHeight: 32 },
  factLabel: { color: mobileColors.muted, fontSize: 13 },
  factValue: { color: mobileColors.ink, fontSize: 14, fontWeight: '800', flexShrink: 1, textAlign: 'right' },
  body: { color: mobileColors.muted, fontSize: 14, lineHeight: 20 },
  primaryAction: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: mobileColors.navy,
  },
  primaryActionText: { color: mobileColors.surface, fontSize: 14, fontWeight: '800' },
  secondaryAction: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: mobileColors.navy,
    borderRadius: 12,
  },
  secondaryActionText: { color: mobileColors.navy, fontSize: 14, fontWeight: '800' },
  socialActions: { gap: 8 },
  recentLoginOutline: {borderColor:'#C69B63',borderWidth:2},
  recentLoginBadge: {position:'absolute',right:8,top:-8,borderRadius:6,backgroundColor:'#F6E5C4',borderWidth:1,borderColor:'#C69B63',paddingHorizontal:7,paddingVertical:1,maxWidth:'45%',zIndex:1},
  recentLoginBadgeText: {fontSize:10,fontWeight:'700',lineHeight:14,color:'#563A22'},
  socialAction: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 12,
    backgroundColor: mobileColors.canvas,
  },
  socialActionText: { color: mobileColors.ink, fontSize: 14, fontWeight: '600',maxWidth:'72%',textAlign:'center' },
  socialIcon:{position:'absolute',left:12,width:20,height:20},
  naverIcon:{left:0,width:48,height:48},
  authDivider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  authDividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: mobileColors.border,
  },
  authDividerText: { color: mobileColors.muted, fontSize: 11, fontWeight: '700' },
  disabledAction: { opacity: 0.5 },
  authInput: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 12,
    backgroundColor: mobileColors.canvas,
    color: mobileColors.ink,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  pendingAction: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 12,
  },
  pendingText: { color: mobileColors.muted, fontSize: 13, fontWeight: '700' },
  caption: { color: mobileColors.muted, fontSize: 11, lineHeight: 17 },
  verificationEmail: { color: mobileColors.ink, fontSize: 14, fontWeight: '800' },
  flowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 18,
    backgroundColor: mobileColors.surface,
    padding: 18,
    minHeight: 96,
  },
  flowSymbol: { width: 30, color: mobileColors.gold, fontSize: 22, fontWeight: '800' },
  flowCopy: { flex: 1, gap: 2 },
  flowKicker: { color: mobileColors.gold, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  flowTitle: { color: mobileColors.ink, fontSize: 17, fontWeight: '900' },
  flowArrow: { color: mobileColors.navy, fontSize: 18, fontWeight: '800' },
  themeSection: { paddingHorizontal: 17, paddingTop: 18, paddingBottom: 12, gap: 12 },
  themeChoices: { flexDirection: 'row', gap: 10 },
  localeSection: { paddingHorizontal: 17, paddingTop: 12, paddingBottom: 18, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: mobileColors.border },
  localeChoices: { flexDirection: 'row', flexWrap:'wrap',gap: 8 },
  localeChoice: { flexGrow:1, flexBasis:'30%',minWidth:84, minHeight: 49, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  settingsCard: {
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 9,
    backgroundColor: mobileColors.surface,
    overflow: 'hidden',
  },
  settingRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: mobileColors.border,
  },
  settingTitle: { color: mobileColors.ink, fontSize: 14, fontWeight: '700' },
  pendingBadge: { color: mobileColors.muted, fontSize: 12, fontWeight: '700' },
  error: { color: mobileColors.seal, fontSize: 14, lineHeight: 20 },
  retry: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 4 },
  retryText: { color: mobileColors.navy, fontSize: 13, fontWeight: '800' },
});
