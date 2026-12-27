import { useLayoutEffect, useRef, useState } from 'react';
import { createAuthPageController } from '../../auth-page.js';
import { readRecentLoginMethod } from '../../recent-login-method.js';

type AuthMode = 'sign-in' | 'sign-up';
type StatusKind = '' | 'error' | 'success';
type SocialProvider = 'google' | 'kakao' | 'naver';

const SOCIAL_LOGIN_OPTIONS = Object.freeze([
  { provider: 'google', label: 'Google로 계속' },
  { provider: 'kakao', label: '카카오로 계속' },
  { provider: 'naver', label: '네이버로 계속' },
] as const satisfies readonly { provider: SocialProvider; label: string }[]);
type AuthController = {
  selectMode(mode: AuthMode): void;
  startSocial(provider: SocialProvider): Promise<void>;
  submit(input: { email: string; password: string; confirmation: string }): Promise<void>;
  dispose(): void;
};

export function AuthPage() {
  const controller = useRef<AuthController | null>(null);
  const [mode, setMode] = useState<AuthMode>('sign-in');
  const [recentMethod] = useState(() => readRecentLoginMethod());
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState({ message: '', kind: '' as StatusKind });

  useLayoutEffect(() => {
    controller.current = createAuthPageController({
      setMode: (nextMode: AuthMode) => setMode(nextMode),
      setBusy: (nextBusy: boolean) => setBusy(nextBusy),
      setStatus: (message: string, kind: StatusKind) => setStatus({ message, kind }),
    }) as AuthController;
    return () => controller.current?.dispose();
  }, []);

  function handleSocialSignIn(provider: SocialProvider) {
    void controller.current?.startSocial(provider);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void controller.current?.submit({
      email: String(form.get('email') ?? ''),
      password: String(form.get('password') ?? ''),
      confirmation: String(form.get('passwordConfirm') ?? ''),
    });
  }

  const signingUp = mode === 'sign-up';
  const submitLabel = busy ? signingUp ? '계정을 만드는 중…' : '로그인하는 중…' : signingUp ? '회원가입' : '로그인';

  return (
    <div className="auth-layout">
      <section className="auth-intro" aria-labelledby="auth-title">
        <span className="auth-intro-kicker">YOUR MyeongHa</span>
        <h1 id="auth-title"><span>나의 사주,</span><span>언제든 이어보세요.</span></h1>
        <p>로그인 없이도 사주를 살펴볼 수 있습니다. 계정을 만들면 내 기록을 저장하고 언제든 다시 볼 수 있습니다.</p>
      </section>

      <section className="auth-card" aria-label="계정 인증">
        <div className="auth-tabs" role="tablist" aria-label="인증 방식">
          <button className="auth-tab" id="auth-tab-signin" type="button" role="tab" aria-selected={!signingUp} aria-controls="auth-form" onClick={() => controller.current?.selectMode('sign-in')}>로그인</button>
          <button className="auth-tab" id="auth-tab-signup" type="button" role="tab" aria-selected={signingUp} aria-controls="auth-form" onClick={() => controller.current?.selectMode('sign-up')}>회원가입</button>
        </div>

        <div className="auth-social" aria-label="소셜 로그인">
          <div className="auth-social-actions">
            {SOCIAL_LOGIN_OPTIONS.map(({ provider, label }) => (
              <button
                key={provider}
                className="auth-social-button"
                data-provider={provider}
                data-recent={!signingUp && recentMethod === provider ? "true" : undefined}
                type="button"
                disabled={busy}
                onClick={() => handleSocialSignIn(provider)}
              >
                <img className="auth-social-icon" src={`/assets/auth/login-${provider}.png`} alt="" aria-hidden="true" />
                <span className="auth-social-label">{label}</span>
                {!signingUp && recentMethod === provider && <span className="auth-recent-login">최근 사용</span>}
              </button>
            ))}
          </div>
          <div className="auth-divider" aria-hidden="true">
            <span>또는 이메일로 계속</span>
          </div>
        </div>

        <form className="auth-form" id="auth-form" noValidate onSubmit={handleSubmit}>
          <div className="auth-field"><label className="auth-email-label" htmlFor="auth-email">이메일{!signingUp && recentMethod === "email" && <span className="auth-recent-login">최근 사용</span>}</label><input id="auth-email" name="email" type="email" autoComplete="email" inputMode="email" maxLength={320} required /></div>
          <div className="auth-field"><label htmlFor="auth-password">비밀번호</label><input id="auth-password" name="password" type="password" autoComplete={signingUp ? 'new-password' : 'current-password'} maxLength={1024} required /></div>
          <div className="auth-field" id="auth-confirm-field" hidden={!signingUp}><label htmlFor="auth-password-confirm">비밀번호 확인</label><input id="auth-password-confirm" name="passwordConfirm" type="password" autoComplete="new-password" maxLength={1024} required={signingUp} /></div>
          <button className="auth-submit" id="auth-submit" type="submit" disabled={busy}>{submitLabel}</button>
          <p className={`auth-status${status.kind ? ` is-${status.kind}` : ''}`} id="auth-status" role="status" aria-live="polite">{status.message}</p>
        </form>
        {!signingUp && <nav className="auth-recovery-links" aria-label="계정 복구"><a href="recover.html?mode=password">비밀번호 찾기</a></nav>}
      </section>
    </div>
  );
}
