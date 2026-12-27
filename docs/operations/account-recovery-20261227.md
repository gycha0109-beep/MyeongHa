# Account recovery preview (not released)

This branch contains a web/mobile-compatible recovery implementation. Do not merge or release until the live email provider and redirect allowlist are verified, including a real test with a disposable authorized account. The current production Supabase default SMTP does not allow editing email templates in the dashboard; changing the SMTP provider is outside the scope of this branch until approved.

## Required provider configuration

1. Enable an approved SMTP sender with the verified sending domain; do not put credentials in source control.
2. Add the exact URL `https://myeongha.gycha0109.workers.dev/recover.html` to the Supabase redirect allowlist.
3. Use the following recovery template link, not the default implicit-flow confirmation URL: `{{ .RedirectTo }}#token_hash={{ .TokenHash }}`. The fragment is removed in the page before user input; it is not sent in the HTTP URL or referrer.
4. Verify actual delivery to a permitted isolated test account, expiry, double use, abuse throttling, password change, original session revocation, and login using the new password. No real customer's account should be altered during QA.

## Web and app integration

- `/recover.html?mode=id&lang=ko-KR` and `/recover.html?mode=password&lang=ko-KR` are the browser routes. English, Japanese, simplified/traditional Chinese are also supported (`en-US`, `ja-JP`, `zh-CN`, `zh-TW`).
- `POST /api/auth/recover-password` with `{ email }` accepts a valid email and gives generic acknowledgement even if unknown or throttled; it never reports account existence.
- `POST /api/auth/reset-password` with `{ tokenHash, password }` accepts only provider-verified recovery tokens, not general logins or caller-claimed account identity. Provider verification, compromised-password check, and password update occur server-side. Global refresh-session revocation is attempted; the recovery tokens are never returned to the browser.
- For ID help, existing signup email is the account ID. No separate verified phone/identity channel was found, so there is no unsupported lookup. Existing social accounts should sign in through the original provider to view the account email after authentication. No provider password is changed by this flow.

## Verification

The recovery API and existing auth/runtime/admission/router suites passed 75 tests; isolated localized UI tests passed 7 tests; web TypeScript check passed. These are local mock/fixture tests only, not proof of real email delivery. The independent visual branding PR is not dependent on recovery.
