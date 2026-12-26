# Native app feedback refinement — 2026-12-26

Update memo: Blend home/archive artwork, keep character faces and text readable, expand extra readings inline, use official sign-in branding, align My controls, and reconnect the archive to its real production reading list.

Scope: Android and iOS shared mobile app source only. Existing production web, payment gates, customer data and previously built APK files remain unchanged. The catalog does not claim a per-product purchase from a reading-history row without an authoritative product ID; it links to the real library instead. The archive uses the already-approved owner-scoped reading list used by the web.

Provider asset provenance:
- Google standard G from https://developers.google.com/static/identity/images/g-logo.png, per https://developers.google.com/identity/branding-guidelines. White button with #747775 border and #1F1F1F label. Google Sans font from https://github.com/google/fonts/tree/main/ofl/googlesans with accompanying OFL.
- Kakao speech icon uses unchanged official path from https://developers.kakao.com/tool/images/resource/preview/login-simple-ko.svg, rasterized at 64 px. Yellow #FEE500 and black icon/label per https://developers.kakao.com/docs/ko/kakaologin/design-guide.
- Naver green icon from https://developers.naver.com/inc/devcenter/downloads/bi/NAVER_login_KR.zip (official light green icon H56). #03A94D background and white icon/label per https://developers.naver.com/docs/login/bi/bi.md.

Validation: mobile TypeScript check and 483 mobile regression tests (124 test files) passed. Final emulator APK and visual verification recorded separately after installation.
