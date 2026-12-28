import {MobileCommerceHistory} from '@/features/my/MobileCommerceHistory';
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import {
  MyBirthCard,
  MyBirthEmptyCard,
  MyMemberAuthCard,
  MySettings,
  MySectionError,
} from '@/features/my/MyComponents';
import { nativeMobileRuntimeV1 } from '@/core/runtime/native-mobile-runtime';
import { subscribeMobileSubjectCredentialChangesV1 } from '@/core/session/mobile-subject-credential-changes';
import { useMobileMemberAuthV1 } from '@/features/my/use-mobile-member-auth';
import { useMobileMyV1 } from '@/features/my/use-mobile-my';
import {
  createMobileMyBirthViewV1,
} from '@/features/my/my-view-model';
import { MobileScreen } from '@/ui/MobileScreen';
import { MobileWithdrawalClaimPanel } from '@/features/my/MobileWithdrawalClaimPanel';
import { MOBILE_WITHDRAWAL_CLAIM_UI_ENABLED_V1 } from
  '@/features/my/native-mobile-withdrawal-claim-service';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { MobileUiText } from '@/ui/MobileUiText';
import { mobileColors } from '@/ui/mobile-colors';
import { useMobileThemedStyles } from '@/ui/use-mobile-themed-styles';
import { useMobileTheme } from '@/ui/mobile-theme';
import { syncedMobileCopy } from '@/ui/mobile-synced-copy';
import { useMobilePullRefreshV1 } from '@/ui/use-mobile-pull-refresh';

export default function MyScreen() {
  const styles = useMobileThemedStyles(staticStyles);
  const { t, locale } = useMobileUiLocale();
  const { colors } = useMobileTheme();
  const {
    state,
    retryProfile,
    retryBirth,
  } = useMobileMyV1();
  const memberAuth = useMobileMemberAuthV1();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [memberSessionPresent, setMemberSessionPresent] = useState<boolean | null>(null);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    let epoch = 0;
    const refreshSessionForCurrentSubject = () => {
      const requestEpoch = ++epoch;
      setMemberSessionPresent(null);
      setAccountEmail(null);
      void nativeMobileRuntimeV1.memberSession.read()
        .then((session) => {
          if (active && requestEpoch === epoch) { setMemberSessionPresent(session !== null); setAccountEmail(session?.user.email ?? null); }
        })
        .catch(() => {
          if (active && requestEpoch === epoch) setMemberSessionPresent(null);
        });
    };
    const unsubscribe = subscribeMobileSubjectCredentialChangesV1(refreshSessionForCurrentSubject);
    refreshSessionForCurrentSubject();
    return () => {
      unsubscribe();
      active = false;
      epoch += 1;
      setMemberSessionPresent(null);
      setAccountEmail(null);
    };
  }, []));

  const reloadOwnerProjection = useCallback(async () => {
    await Promise.all([retryProfile(), retryBirth()]);
  }, [retryProfile, retryBirth]);

  const refreshCurrentAccount = useCallback(async () => {
    await reloadOwnerProjection();
    const session = await nativeMobileRuntimeV1.memberSession.read().catch(() => null);
    setMemberSessionPresent(session !== null);
  }, [reloadOwnerProjection]);
  const { refreshing, onRefresh } = useMobilePullRefreshV1(refreshCurrentAccount);

  useEffect(() => {
    if (memberAuth.authRevision === 0) return;
    void Promise.all([retryProfile(), retryBirth()]);
    void nativeMobileRuntimeV1.memberSession.read()
      .then((session) => setMemberSessionPresent(session !== null))
      .catch(() => setMemberSessionPresent(null));
  }, [
    memberAuth.authRevision,
    retryProfile,
    retryBirth,
  ]);

  async function handleSignIn() {
    const signedIn = await memberAuth.signIn(email, password);
    if (!signedIn) return;
    setPassword('');
    setMemberSessionPresent(true);
    await reloadOwnerProjection();
  }

  async function handleSignUp(signupEmail:string,signupPassword:string) {
    const result = await memberAuth.signUp(signupEmail, signupPassword);
    if (result === false) return;
    setPassword('');
    if (result === 'authenticated') {
      setMemberSessionPresent(true);
      await reloadOwnerProjection();
    }
  }

  async function handleCompleteSignUp(verificationPassword:string) {
    if (memberAuth.state.kind !== 'verification_required') return;
    const completed = await memberAuth.completeSignUp(
      memberAuth.state.email,
      verificationPassword,
    );
    if (!completed) return;
    setPassword('');
    setMemberSessionPresent(true);
    await reloadOwnerProjection();
  }

  async function handleCancelSignUp() {
    await memberAuth.cancelSignUp();
    setPassword('');
  }

  async function handleSignOut() {
    const signedOut = await memberAuth.signOut();
    if (!signedOut) return;
    setPassword('');
    setMemberSessionPresent(false);
    setAccountEmail(null);
    await reloadOwnerProjection();
  }

  const currentAccount = state.profile.kind === 'ready'
    ? state.profile.profile.subjectKind
    : memberSessionPresent === true
      ? 'member'
      : memberSessionPresent === false ? 'guest' : 'checking';

  return (
    <MobileScreen
      title={syncedMobileCopy('마이페이지',locale)}
      refreshing={refreshing}
      onRefresh={() => void onRefresh()}
    >
      <MyMemberAuthCard
          subjectKind={currentAccount}
          accountEmail={currentAccount === 'member' ? accountEmail : null}
          email={email}
          password={password}
          lastLoginMethod={memberAuth.lastLoginMethod}
          pending={
            memberAuth.state.kind === 'submitting' ||
            memberAuth.state.kind === 'social_pending'
          }
          socialPendingProvider={
            memberAuth.state.kind === 'social_pending'
              ? memberAuth.state.provider
              : null
          }
          errorMessage={
            memberAuth.state.kind === 'error'
              ? memberAuth.state.message
              : memberAuth.state.kind === 'verification_required'
                ? memberAuth.state.errorMessage
                : null
          }
          verificationRequired={
            memberAuth.state.kind === 'verification_required'
              ? {
                  email: memberAuth.state.email,
                  message: memberAuth.state.message,
                }
              : null
          }
          onEmailChange={setEmail}
          onPasswordChange={setPassword}
          onSignIn={() => void handleSignIn()}
          onSignUp={(signupEmail,signupPassword) => void handleSignUp(signupEmail,signupPassword)}
          onCompleteSignUp={(verificationPassword) => void handleCompleteSignUp(verificationPassword)}
          onCancelSignUp={() => void handleCancelSignUp()}
          onSignOut={() => void handleSignOut()}
          onSocialSignIn={(provider) => void memberAuth.signInWithSocial(provider)}
          onCancelSocialSignIn={() => void memberAuth.cancelSocialSignIn()}
        />


      {state.profile.kind === 'error' && <MySectionError message="현재 내 정보를 불러올 수 없습니다." onRetry={() => void retryProfile()} />}
      <Text style={{color:colors.ink,fontWeight:'700',fontSize:18}}>{syncedMobileCopy('출생 정보',locale)}</Text>
      {state.birth.kind === 'loading' ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator color={colors.navy} />
          <MobileUiText style={styles.loadingText}>출생정보를 확인하는 중입니다…</MobileUiText>
        </View>
      ) : state.birth.kind === 'error' ? (
        <MySectionError
          message="현재 출생정보를 불러올 수 없습니다."
          onRetry={() => void retryBirth()}
        />
      ) : state.birth.kind === 'empty' ? (
        <MyBirthEmptyCard />
      ) : (
        <MyBirthCard canEdit={currentAccount==='member'} birth={createMobileMyBirthViewV1(state.birth.birth, locale)} />
      )}

      {MOBILE_WITHDRAWAL_CLAIM_UI_ENABLED_V1 && currentAccount === 'member' ? (
        <MobileWithdrawalClaimPanel />
      ) : null}
      <MySettings />
      {currentAccount === 'member' && <MobileCommerceHistory receiptsOnly />}
    </MobileScreen>
  );
}

const styles = StyleSheet.create({
  loadingCard: {
    minHeight: 88,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: mobileColors.border,
    borderRadius: 18,
    backgroundColor: mobileColors.surface,
  },
  loadingText: { color: mobileColors.muted, fontSize: 13 },
});
const staticStyles = styles;
