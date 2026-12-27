const locales = {
  "ko-KR": [
    "아이디 찾기",
    "비밀번호 찾기",
    "새 비밀번호 설정",
    "가입할 때 사용한 이메일이 명하 아이디입니다. 기억나지 않으시면 이메일함에서 명하의 가입 인증 메일을 찾아보세요.",
    "가입한 이메일을 입력하면 등록된 계정에 비밀번호 재설정 안내를 보냅니다.",
    "이메일 링크에서 접속하셨습니다. 새 비밀번호를 8자 이상 입력하세요.",
    "이메일",
    "새 비밀번호",
    "비밀번호 확인",
    "인증 메일 보내기",
    "비밀번호 변경",
    "로그인으로 돌아가기",
    "등록된 계정이라면 안내 메일이 발송됩니다. 스팸함도 확인해 주세요.",
    "비밀번호가 변경되었습니다. 새 비밀번호로 다시 로그인해 주세요.",
    "두 비밀번호가 일치하는지 확인해 주세요.",
    "요청을 완료하지 못했습니다. 잠시 후 다시 시도하거나 새 인증 메일을 요청하세요.",
    "처리 중…",
    "사용하기 안전한 다른 비밀번호로 변경해 주세요."
  ],
  "en-US": [
    "Find your account",
    "Reset password",
    "Choose a new password",
    "Your MyeongHa account ID is the email you used to sign up. If you have forgotten it, look for MyeongHa’s signup verification email in your inbox.",
    "Enter your sign-up email. If registered, password reset instructions will be sent.",
    "Enter a new password with at least 8 characters.",
    "Email",
    "New password",
    "Confirm password",
    "Send verification email",
    "Change password",
    "Back to sign-in",
    "If registered, you will receive instructions by email. Check spam too.",
    "Password changed. Sign in again using your new password.",
    "Make sure your passwords match.",
    "Unable to complete the request. Try again later or request another email.",
    "Please wait…",
    "Choose a different, secure password."
  ],
  "ja-JP": [
    "アカウントを探す",
    "パスワードの再設定",
    "新しいパスワード",
    "登録時のメールアドレスが命河のIDです。思い出せない場合は、受信箱で命河の登録認証メールを探してください。",
    "登録メールアドレスを入力してください。登録済みの場合、再設定メールをお送りします。",
    "8文字以上の新しいパスワードを入力してください。",
    "メールアドレス",
    "新しいパスワード",
    "パスワード確認",
    "認証メールを送信",
    "パスワードを変更",
    "ログインに戻る",
    "登録済みの場合、案内メールが届きます。迷惑メールも確認してください。",
    "パスワードを変更しました。再度ログインしてください。",
    "パスワードが一致するか確認してください。",
    "リクエストを完了できません。時間をおいて再試行するか、メールを再送してください。",
    "処理中…",
    "他の安全なパスワードを選んでください。"
  ],
  "zh-CN": [
    "找回账号",
    "重设密码",
    "设置新密码",
    "注册时使用的邮箱就是命河账号。如果忘记了，请在收件箱中查找命河的注册验证邮件。",
    "输入注册邮箱，若已注册将发送重设密码邮件。",
    "请输入至少8位的新密码。",
    "邮箱",
    "新密码",
    "确认密码",
    "发送验证邮件",
    "修改密码",
    "返回登录",
    "若已注册，将收到邮件。也请查看垃圾邮件。",
    "密码已修改，请重新登录。",
    "请确认两次密码一致。",
    "请求未完成，稍后重试或重新发送验证邮件。",
    "处理中…",
    "请选择其他安全密码。"
  ],
  "zh-TW": [
    "找回帳號",
    "重設密碼",
    "設定新密碼",
    "註冊時使用的電子郵件就是命河帳號。如果忘記了，請在收件匣中尋找命河的註冊驗證郵件。",
    "輸入註冊郵件地址，若已註冊將寄送重設密碼郵件。",
    "請輸入至少8碼的新密碼。",
    "電子郵件",
    "新密碼",
    "確認密碼",
    "寄送驗證郵件",
    "修改密碼",
    "返回登入",
    "若已註冊，將收到郵件。也請查看垃圾郵件。",
    "密碼已修改，請重新登入。",
    "請確認兩次密碼相同。",
    "請求未完成，稍後重試或重新寄送驗證郵件。",
    "處理中…",
    "請選擇其他安全密碼。"
  ]
};
const params = new URLSearchParams(location.search);
let requested = params.get('lang');
if (!requested) { try { requested = localStorage.getItem('myeongha.ui.locale.v1'); } catch {} }
const locale = Object.hasOwn(locales, requested) ? requested : 'ko-KR';
const t = locales[locale];
const providerLabels = {
  "ko-KR": [
    "가입한 소셜 계정으로 로그인하여 계정 정보 확인",
    "Google·카카오·네이버로 가입하셨다면 해당 서비스에서 인증한 뒤 같은 계정으로 로그인하세요. 소셜 계정의 비밀번호는 해당 서비스에서 재설정하셔야 합니다."
  ],
  "en-US": [
    "Sign in with your original social account",
    "If you signed up via Google, Kakao or Naver, verify there and sign in with the same account. Reset your social account password with that provider."
  ],
  "ja-JP": [
    "登録時のソーシャルアカウントでログイン",
    "Google・Kakao・Naverで登録した場合は、そのサービスで認証して同じアカウントでログインしてください。パスワードの再設定は各サービスで行ってください。"
  ],
  "zh-CN": [
    "使用原社交账号登录",
    "若通过 Google、Kakao 或 Naver 注册，请在原服务完成验证并用同一账号登录。社交账号密码请在该服务重设。"
  ],
  "zh-TW": [
    "使用原社群帳號登入",
    "若透過 Google、Kakao 或 Naver 註冊，請在原服務完成驗證並用同一帳號登入。社群帳號密碼請在該服務重設。"
  ]
}[locale];
const idProviderLabels = {
  "ko-KR": "소셜 계정으로 로그인",
  "en-US": "Sign in with a social account",
  "ja-JP": "ソーシャルアカウントでログイン",
  "zh-CN": "使用社交账号登录",
  "zh-TW": "使用社群帳號登入"
};
const idProviderNotes = {
  "ko-KR": "Google·카카오·네이버로 가입하셨다면 가입할 때 이용한 계정으로 로그인해 주세요.",
  "en-US": "If you signed up using Google, Kakao or Naver, sign in with the same account you used then.",
  "ja-JP": "Google・Kakao・Naverで登録した場合は、登録時に利用したアカウントでログインしてください。",
  "zh-CN": "如果您通过 Google、Kakao 或 Naver 注册，请使用注册时的账号登录。",
  "zh-TW": "如果您透過 Google、Kakao 或 Naver 註冊，請使用註冊時的帳號登入。"
};
const idSectionHeadings = {
  "ko-KR": ["이메일로 가입한 경우", "소셜 계정으로 가입한 경우"],
  "en-US": ["If you signed up by email", "If you signed up with a social account"],
  "ja-JP": ["メールで登録した場合", "ソーシャルアカウントで登録した場合"],
  "zh-CN": ["使用邮箱注册", "使用社交账号注册"],
  "zh-TW": ["使用電子郵件註冊", "使用社群帳號註冊"]
};
document.documentElement.lang = locale;
const fragment = new URLSearchParams(location.hash.slice(1));
let tokenHash = fragment.get('token_hash');
history.replaceState(null, '', location.pathname + (params.get('mode') === 'id' ? '?mode=id' : '?mode=password') + '&lang=' + encodeURIComponent(locale));
if (tokenHash && !/^[A-Za-z0-9_-]{32,512}$/.test(tokenHash)) tokenHash = null;
const reset = tokenHash !== null, id = !reset && params.get('mode') === 'id';
const el = id => document.getElementById(id);
const text = (id, value) => { el(id).textContent = value; };
el('recovery-card').className = 'auth-card recovery-card' + (id ? ' recovery-id-mode' : '');
el('id-email-heading').hidden = !id;
el('id-social-heading').hidden = !id;
text('id-email-heading', idSectionHeadings[locale][0]);
text('id-social-heading', idSectionHeadings[locale][1]);
text('recovery-title', t[reset ? 2 : id ? 0 : 1]);
text('recovery-note', t[reset ? 5 : id ? 3 : 4]);
text('email-label', t[6]); text('password-label', t[7]); text('confirm-label', t[8]);
text('recovery-submit', t[reset ? 10 : 9]); text('recovery-back', t[11]);
text('recovery-password-link', t[1]);
el('recovery-password-link').href = 'recover.html?mode=password&lang=' + encodeURIComponent(locale);
el('recovery-password-link').hidden = !id;
el('provider-note').hidden = reset;
el('provider-link').hidden = reset;
text('provider-note', id ? idProviderNotes[locale] : providerLabels[1]); text('provider-link', id ? idProviderLabels[locale] : providerLabels[0]);
el('recovery-form').hidden = id;
el('email-field').hidden = reset; el('recovery-email').required = !reset; el('recovery-email').disabled = reset;
el('password-fields').hidden = !reset;
for (const field of ['recovery-password', 'recovery-confirm']) { el(field).required = reset; el(field).disabled = !reset; }
el('recovery-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = el('recovery-submit'); if (button.disabled || (reset && tokenHash === null)) return;
  const password = el('recovery-password').value;
  if (reset && password !== el('recovery-confirm').value) { text('recovery-status', t[14]); return; }
  button.disabled = true; text('recovery-submit', t[16]); text('recovery-status', '');
  try {
    const response = await fetch(reset ? '/api/auth/reset-password' : '/api/auth/recover-password', {
      method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'omit', cache: 'no-store',
      body: JSON.stringify(reset ? { tokenHash, password } : { email: el('recovery-email').value.trim() }),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      text('recovery-status', result.error?.code === 'COMPROMISED_PASSWORD' ? t[17] : t[15]);
      return;
    }
    text('recovery-status', t[reset ? 13 : 12]);
    el('recovery-password').value = ''; el('recovery-confirm').value = '';
    if (reset) { tokenHash = null; el('password-fields').hidden = true; button.hidden = true; }
  } catch { text('recovery-status', t[15]); }
  finally { button.disabled = false; text('recovery-submit', t[reset ? 10 : 9]); }
});
