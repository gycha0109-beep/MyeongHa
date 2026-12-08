# MyeongHa specialist narrative user surfaces — 2026-12-02

## Disposition
Implementation exists in the working tree. Release HOLD remains. User-surface acceptance is NOT complete: browser contract fixtures and PostgreSQL purchases/generation were tested separately, not as one UI-to-DB transaction; authenticated native generation/Reader, full locale coverage and iOS device execution are not verified.

## Workspace and survey
Academy PC: C:\Users\M\Documents\MyeongHa-Refactor-20261201
Branch: codex/myeongha-narrative-contract-20261201
HEAD: 66cb4af9cda11a2554660e0e897febdd537c676e
Reviewed the generation, DB integration and finalization handoff documents, including Handoff closure re-verification, and existing dirty changes. No independent engine modification, production migration, real AI/provider call, real payment, real customer grant, deployment, commit, push or merge.
Existing Web Vite React multipage entrypoints, home, legacy Saju catalog/detail, owner-only synthetic checkout, auth and birth services, chat, legacy Reader and Records were inspected. Existing Expo Router home/reading/records/chat, native member session and birth service, themes, safe-area layout, canonical portrait registry, locale infrastructure, and shared API client were reused. Installed React 19.3.0, Vite 8.3.0, Expo 57.0.25, Expo Router 57.0.23, React Native 0.86.3, Vitest 4.1.11. Consulted official React effect, Expo Router focus, Vite build and Expo Go/Android emulator documentation.

## Implementation
- Web: narrative.html, src/narrative/NarrativeSurface.tsx and CSS, shared layout/brand/portraits, home/catalog of nine specialists, product detail, seven-section base outline, chapter status, existing member/birth information, purchase status, generation and failure status, owned library, independent Reader with TOC, exact target and paragraph projection, legacy records and period links. Existing Web chat routes redirect to narrative; previous code remains. Old package/general offerings hidden from normal purchase catalog; 14-offer owner synthetic checkout is retained. Existing paid records and Wealth/Luna are not migrated or reassigned.
- Native: src/app/narrative.tsx and features/narrative/NarrativeScreen.tsx, same shared API and nine specialties. Existing home hero and records link route to the new surface; chat tab is hidden, chat hub redirects, historical thread code retained and new composer held. Existing image assets reused; three existing Web portraits copied into native assets. Native period links route to existing reading scene. Existing native theme, locale, auth and birth routes reused.
- Shared API: packages/api-client/src/saju-narrative-surface.ts provides specialty and section presentation, server-driven release/chapter availability, strict library parsing, exact Reader identity/edition/target/section checks, stable generation request keys. Both clients invalidate private data on account/focus change; active job polling limited to 10 seconds. Base/chapter Reader fetch does not request generation. Five locale specialty/section labels, existing locale system retained; complete translations of every new message, description, server chapter title and accessibility review remain open.
- Server: new held SQL candidate 2560 read-only library projection from existing verified receipt, active subject, grants, entitlement projection and scoped job; no separate purchase system. API service and runtime expose authenticated no-store library, dispatcher normalizes narrative responses for shared client. Synthetic-ready artifacts stay held on official path; no promotion. Existing storage, generation, grant and Reader backend reused. No public checkout activation, invented price or unsupported chapter sale. New purchase button deliberately unavailable under HOLD. Relationship extensions presented under relationship/romance; official unsupported reunion remains blocked. Exact native period purchase path and full relationship extension navigation still need end-to-end validation.
- Native smoke only: opt-in Metro notification stub, requires exact isolated localhost-emulator API origin. This is necessary because Expo Go does not implement the app's notification feature. The default Android/iOS exports use normal resolution, not the stub. Expo CLI generated local tsconfig include and gitignore changes during emulator testing.

## Verified flows
PostgreSQL 17.11 disposable integration: 24 passed / 1 existing skip, 9 base purchases and 1 chapter, old 14 offers, restart, ten crash checkpoints, cost/erasure checks. Extended real DB assertions verify library purchased status, synthetic artifact held for public official access, wrong subject denied, revoked purchase removed. No actual production DB touched.
Web actual headless Chrome on loopback with explicit UI CONTRACT FIXTURE banner: 9 portraits loaded, seven-section product outline, purchase and generating status, owned library, base and chapter Reader layout, unowned chapter blocked, owner switch clears previous content, revocation blocked, responsive Web home/Reader. Fixture payload shape emulates official Reader response for layout only and is not an issued report. Zero payment or generation POSTs in browser run. The browser runner does not invoke the real PG purchase flow.
Android actual emulator (Expo Go SDK57 with local notification stub and catalog API): specialist catalog, Baekheon wealth detail, all seven section labels, scroll, chapter availability, purchase HOLD, login-required library, navigation. No native authenticated purchase or Reader execution; no release APK, physical device or iOS runtime verification. Android and iOS export bundles succeeded using isolated API origin, normal notification module.
Legacy DB and regression suites preserve Wealth/Luna and 14-offer authority; not every historical Reader manually opened in both apps.

## Evidence
Relative to repository: docs/operations/evidence/narrative-user-surface-20261202/
- web/01-home-nine-specialists.png
- web/02-product-detail-and-chapters.png
- web/03-purchase-status.png
- web/04-generation-status.png
- web/05-owned-library.png
- web/06-base-reader.png
- web/07-chapter-reader.png
- web/08-unowned-chapter-blocked.png
- web/09-responsive-web-home.png
- web/10-responsive-web-reader.png
- web/browser-result.json
- native/04-android-specialists.png
- native/05-android-product-detail.png
- native/06-android-detail-scroll.png
- native/07-android-library-login.png
- native/01-android-expo-go.png and 02-android-launch.png are developer-menu setup evidence, not app UI; 03-android-screen.png is initial app UI. XML hierarchy accompanies native screenshots.
- regression-comparison.json
Browser runner: scripts/local/verify-narrative-user-surface-browser.mjs.

## Regression and builds
Baseline Vitest 9,877 passed, 57 failed, 240 skipped, 5 separate suite-load errors. Final Vitest 9,883 passed, 57 failed, 240 skipped, 5 suite-load errors. Exact file/test identity comparison: no new failure identities, no removed failure identities. Overall exit remains nonzero due to existing failures. New shared surface tests 6/6. Existing character research 209/216 (7 failures), rerun. Real PG 24/24 executed with one existing skipped test. Typecheck, root build, Web production build and native Android/iOS exports passed after resolving typed Expo route inference. Git diff --check passed after removal of introduced whitespace.
Policy-change test assertions intentionally changed in seven existing files: mobile-home-featured-readers-parity, mobile-premium-ui-home-chat-20261019, web-chat-hub-structure, web-product-home-structure, web-records-v2-mobile-audit, web-saju-character-reading-v1, saju-approved-checkout-ui. Prior chat entry expectations now require specialist navigation; private verified owner catalog continues to require all 14 offers; public legacy catalog requires only period offers. No tests deleted or skipped to hide failures. Initial full run had 13 additional failures; corrected UI/test policy conflicts, then one further old mobile-home navigation expectation corrected and targeted rerun passed. Final comparison verifies unchanged preexisting failure identities.
Raw Vitest baseline/final JSON and character log in local TEMP: myeongha-db-handoff-final-vitest.json, myeongha-user-surface-final2-vitest.json, myeongha-user-surface-character.log.

## Remaining acceptance and release items
1. Real UI-to-DB synthetic checkout, generation, persistence, library and independent Reader sequence including chapter purchase, refund and deletion in one isolated harness on both Web and Mobile. Public purchase bridge remains held; do not equate contract-fixture screenshots with real grant issuance.
2. Authenticated native Reader, app-relaunch job recovery, iOS runtime, full native/desktop accessibility, all locale messages and period/relationship flows; preserve old record access. No release claim from exports alone.
3. Official engine/source connection and real narrative quality, implementation of the approved pricing/period policy, operational checkout/provider confirmation/refund, production key store, backups and erasure, migrations, real payment/model activation, deployment are later release prerequisites. No approval or release performed.
