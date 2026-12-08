# MyeongHa Saju Expert V1.1 ? User integration and release readiness (2026-12-04)

## Decision

**Official issuance and sales remain HOLD.** This increment integrates the existing Web and Android user surfaces with the isolated V1.1 synthetic issuance foundation. It is not an approval to issue to real customers, a deployment, or a paid AI evaluation. This historical rehearsal did not authorize operational changes. Product prices and periods are now decided in the [2026-12-05 policy](../SAJU_V11_PRODUCT_PRICING_AND_PERIOD_POLICY_20261205.md); issuer, secret, production database and sale activation remain HOLD.

- Service workspace: C:/Users/M/Documents/MyeongHa-Refactor-20261201; branch codex/myeongha-narrative-contract-20261201; starting HEAD 66cb4af9cda11a2554660e0e897febdd537c676e.
- Engine pin: C:/Users/M/Documents/Saju-Expert-V11-Service-Pinned-20261203, f60bc9b43cef4bae609bce3f5f0d4dc25c06d800. V2 synthetic delivery, one month only. V3 research refs 97f1d7dcdb1ccb3aaa00318513711cfbc3988c7d / 366b72388133925dacb94133e0a333970bd4bf51 are not adopted.
- Inherited evidence: saju-expert-v11-official-service-foundation-verification-20261203.md (final Academy follow-up supersedes earlier Docker failures), saju-expert-v11-service-adapter-verification-20261203.md, saju-narrative-generation-verification-20261202.md, saju-narrative-db-finalization-verification-20261202.md, saju-narrative-user-surface-verification-20261202.md, saju-engine-official-handoff-execution-20261201.md.

## A?F. User surfaces and actual local evidence

Existing screens and API client are reused. Explicit expert_v11_preview marker distinguishes V1.1 from legacy V1; projection checks owner-authorized reading/job/product/period/section/evidence identity and preview-only authority. No synthetic receipt is accepted by the official V1 projector. Catalog: 9 specialties, 34 candidate chapters, 8 bounded; no reunion; 7 base sections, original 14 Offers, year/month independent. No new comprehensive sale or chatbot. Inherited 43 individually generated cases remain valid; no engine changes. Only isolated fixture composition exposes purchase/generation and synthetic pair invitation. Existing production authority gates remain closed.

Actual Chrome + native Expo Go Android API 37 emulator + disposable PostgreSQL 17.11 + pinned engine: retry-1 PASS, exit 0, 49 marked checks and 37 screenshots, nativeError null, 356.147 seconds for the scenario (not per-reading latency). First attempt had Android restart timeout; retained failure evidence separately. Second attempt reconnected the existing emulator, repeated the correct deep link on cold start, and recovered the same persisted job across process IDs 7887?8042 while generating. Native purchase restart 6755?7887; ready relaunch 8042?8265. No extra dispatch from recovery.

| Scope | Actual result |
| --- | --- |
| Web login, birth, catalog, purchase, generate, library, Reader | PASS |
| Android login, birth, purchase, generate, library, Reader | PASS; native, not WebView |
| Web-created wealth base -> Android; Android-created chapter and business base -> Web | PASS |
| Existing wealth.acquire / withheld; bounded wealth.invest; independent career.aptitude | PASS |
| Pair romance.develop: counterpart authenticated separately, explicitly accepts, owner purchases, distinct directional evidence | PASS Web; synthetic pre-created birth revisions; real consent registration workflow and Android pair UI execution not claimed |
| Pair revocation during open Web Reader, other-account access, unowned chapter denial | PASS |
| Refund during open Web Reader, Android restart denial; account erasure and Web/Android access denial | PASS |
| Encrypted artifacts/dispatches/grants | 8/8/8; encrypted 8, plaintext 0, workerFailed false |
| Five locale V1.1 Reader labels (ko-KR/en-US/ja-JP/zh-TW/zh-CN) | PASS actual Chrome; shared translations unit-tested; native all-language screen audit outstanding |
| Web narrow width, keyboard focus, enlarged display and Reader TOC | PASS selected checks; 7 linked named targets, minimum 49.140625 CSS px; not a full WCAG/contrast or screen-reader audit |
| Cache/account boundaries | UI clears on visibility/focus/account changes and rechecks owner-scoped library every 10s when open; revocation/erasure verified; no promise of instantaneous offline invalidation |
| Production sale/issuance | HOLD, preview-only; no real purchase |
| iOS runtime | NOT TESTED; no iOS execution environment |

Evidence: evidence/saju-expert-v11-user-integration-20261204/retry-1/live-ui-db-result.json and adjacent PNG/native XML; first run in parent directory. 49 checks are scenario markers, not 49 separate automated test cases. Source-language narrative remains Korean; UI localization is not evidence of natural-language translation quality. Android is an emulator, not a physical release APK. Legacy Offer screen run is separate; 14/14 legacy database scope protection inherited and rechecked during the disposable setup. Wealth/Luna existing production authority unchanged; no paid model execution.

## G?H. Operational database and worker

2580 remains isolated foundation candidate. New 2590_saju_expert_v11_isolated_roles.sql is a disposable candidate only (strict local database/version guard), not an operating migration. 2590 actual restricted-role PG scenario passed exit 0: separate no-superuser/no-bypass API and worker principals, actor scope in server transaction, receipt/grant/current birth revision and pair consent verification, distinct private storage, worker claim/fencing, encrypted result insert and dispatch transition. API denied raw packet access/worker status update; worker denied artifact modification and job deletion; foreign actor denied read. Actual recovered pair, erasure, and second member preservation passed. UI rehearsal currently uses a separate admin-backed disposable fixture; the role test does not mean every UI path already runs in a production role deployment.

Proposed migration order (not executed): review baseline and historical 14 Offer state -> approved production-compatible 2580 replacement/expansion -> minimal roles/definer owner review derived from 2590 -> verified issuer registry and KMS adapter -> dry-run migration/rollback with nonproduction snapshot -> owner approval. Preserve V1 schema/data and readers. No cross-version re-labeling. Transaction-local actor identity is set by the trusted API only; never distribute database credentials or allow a client-supplied role/GUC to authenticate. Restrict definer ownership, pinned search_path, EXECUTE grants and connection principals; audit schema and ACLs after migration.

Queue admission and claim remain separate from request; lease/fence and stale-claim recovery, process restart, duplicate prevention and durable artifacts proven locally. Existing queue 32 / single active engine slot, 150-second local process time limit and 8 GiB V8 heap setting are fixture controls, not production SLA or hard OS resource limits. Before activation: supervisor/draining and graceful shutdown, OS/container RSS/disk quotas and bounded stderr, safe timeout/quarantine/retry rules, periodic cleanup of job-owned temporary files, disk-capacity alarm, queue depth/lease age/stuck jobs/dispatch reconciliation metrics, redacted correlation IDs, and load/recovery tests using approved v3 period and actual server sizing. Do not include PII, keys or full payloads in logs. Refuse new jobs when capacity is exhausted; recover only with current lease and active authority. Separate external provider idempotency/reconciliation must be proven after approval.

Production signer/verification registry must reject unknown/revoked key/version, enforce audience, product scope and expiry; no fixture signature promotion. KMS interface should bind key id/version and subject/job encryption context, permit rotation by key version, support rewrap/re-encrypt verification and documented retirement/compromise procedure. Real external KMS, backup provider, operator keys, disaster recovery and retention evidence NOT available. Before restoration is served, replay a protected deletion/revocation ledger, tombstone erased subjects, invalidate cached access and recheck grants; execute a restore drill and verify retained audit does not recreate personal data. Never make backups available to deleted accounts. No operating database or backup activated.

## I. Selective evidence

Inherited individual hash-addressed encrypted packets/Reader do not require full raw reconstruction. Exact raw field inspection currently reconstructs the separated raw archive; inherited representative Reader ~24 ms and exact lookup/whole reconstruction ~1.73/3.17 seconds are fixture measurements, not new SLA. Do not duplicate the entire archive or pre-implement v3 paging. After verified v3 contract, evaluate signed page manifest (source hash, exact path, page hash, version, person/direction, key version); verify requested scope and consent before decrypt, compare source hash/path, bounded encrypted cache scoped to subject/job/key with revocation/deletion/rotation invalidation. Audit replay and user read remain distinct. No claim of direct-page optimization or performance increase in this increment.

## J. Actual AI evaluation preparation (zero provider calls)

44 real-engine synthetic offline review fixtures: 9 base, 34 chapters, 1 directional pair. Four opt-in foundation tests passed. Each case contains sourceHash, engine commit, actual sections, source states, constraints/limits, evidence aliases with exact source references, synthetic comparison, reviewStatus and providerCalls=0. Files and SHA-256 manifest in evidence/saju-expert-v11-user-integration-20261204/ai-evaluation/. Includes bounded 8, withheld, conflict/unestablished and one-month period sources. No actual model output, measured tokens, charges or quality claims. Existing provider adapter and deterministic structural validator are necessary but cannot certify prose semantics.

Proposed review protocol (not release-approved): two independent reviewers map every material assertion to exact evidence and source state, test qualifier and subject/pair direction, mark unsupported expansions, non-established/withheld/conflict handling, and verify period. Reject unsupported factual assertions, misplaced role/period, missing material restrictions, guaranteed relationships, medical diagnoses or investment certainty; any critical breach blocks the case. Separately score source fidelity, readability, character voice, non-repetition, base/chapter distinction, length and consistency on 1?5 scales; resolve reviewer disagreement and retain evidence references and issue notes. Structural automated checks and human semantic judgments are separate. Korean-only semantic review first; future locale generation needs separate native-speaker review. Keep all raw fixture data local; construct minimized synthetic provider payload with selected evidence aliases, redact identity/birth IDs, private references and credentials. No external model request before explicit approval. Do not truncate necessary constraints to meet budget: split or mark case not executable.

Proposed 44 cases x two candidate models = 88 initial calls, excluding retries/repeats. Reserve maximum per-call input (uncached conservatively), output, possible thinking tokens according to actual provider billing. Per-call cap = (input_cap x verified input USD/1M + output_cap x verified output USD/1M)/1,000,000; total = sum of individual caps x approved repetitions plus explicit retry allowance. Use live official price sheet and tokenizer/provider usage at evaluation approval, not a stale or invented tariff. Set hard call count and dollar cap before dispatch; record model exact version, prompt/fixture hash, input/cache/output tokens, elapsed time, response state, provider request ID and actual charges, separately from deterministic generation. Review cost p50/p95 and quality by product; evaluate costs against the approved product pricing and 12-month policy; do not infer sale authorization. Large health/period sources require explicit context-budget review. Longer period evaluation is dependent on final v3 contract.

## K. Payments and release gates

PortOne and existing entitlement/receipt fulfillment reused in isolated checkout; actual isolated grants and cancellation verified, duplicate generation returns existing job, release flags remain false. Real charge, refund, webhook, external issuer activation and official customer issuance NOT performed. Before release: approved catalog mapping implementing the decided pricing and periods, provider sandbox callback/signature/duplicate receipt tests on approved configuration, refund/revocation and reconciliation, direct API bypass negative tests with operational roles, issuer registry/KMS gates; keep legacy receipts and records readable. No provider IDs or test credentials promoted. No change to independent engine, no commit/push/merge or operational deployment.

## Reproduction and regression

Run only on disposable local fixture:
- node scripts/local/run-narrative-postgres-integration-v1.mjs --expert-v11-ui
- node scripts/local/run-narrative-postgres-integration-v1.mjs --expert-v11-roles
- node scripts/local/run-narrative-postgres-integration-v1.mjs --ui-rehearsal --legacy-ui
- node scripts/local/run-narrative-postgres-integration-v1.mjs
- npm run typecheck; npm run build; npm run build:web; npm run export:ci -w @myeongha/mobile
- Full Vitest JSON regression and both character test groups separately; compare exact failure identity against the 9888/57/5/245 baseline.
- For iOS actual verification, use a separately authorized Mac/Xcode simulator or iPhone, compatible Expo/native build, local isolated API origin and synthetic accounts. Repeat login/birth/purchase/generation/reopen/cross-platform/refund/deletion and accessibility/locale checks. Export success is not runtime success.

Final build/regression/legacy screen/protection evidence appended below after execution. Remaining: final v3 pin and official delivery trust, real model evaluation and measured cost, external operational KMS/backup/payment/deployment approvals, full native locale/accessibility audit and iOS runtime. No user approval requested for local checks.

### Completed regression and integrity evidence

- Ordinary full Vitest: 9,892 passed (+4), 57 failed, 5 suite-load errors, 245 skipped, exit 1. Exact 62 baseline failure identities retained; added 0, removed 0. See regression-comparison.json. These existing failures remain release gates; do not present the full suite as green.
- Shared surface focused tests: 12 passed, 2 opt-in skips. Separate actual-engine foundation opt-in: 4 passed, 0 failed. Actual UI scenario: 1 passed, 28 unrelated skipped; actual restricted-role scenario: 1 passed, 26 unrelated skipped.
- Character research: optimization 170/174 (4 existing Windows failures), runtime lab 39/42 (3 existing Windows failures); symlink/permission restrictions remain. Combined 209/216, not all green.
- TypeScript all workspaces, root build, Web static production build, Android/iOS export: exit 0. No iOS runtime inference.
- Original 244 dirty/untracked files inventoried: 228 byte-identical, 16 intentionally extended, 0 missing. HEAD and branch preserved, staged index empty, engine clean at original SHA; Git diff check exit 0. See worktree-protection.json for the exact extension list. No destructive reset or unapproved commit.
- The local-only legacy browser initially failed because /api proxy also intercepted /api-envelope.js. Corrected to /api/ only. Historical fixture also used unqualified pgcrypto digest; replaced only its synthetic hash computation with pg_catalog.sha256. 13/14 actual Web Offer renderings passed after proxy hot reload, one before-reload attempt failed. Final rerun is recorded separately.
- Initial old PG rerun 23 passed/1 failed/1 skipped (fixture application clock marginally ahead of isolated DB, correctly rejected future-active effect). Fixture receipt and cancellation timestamps now derive from isolated DB clock; no change to the actual entitlement guard. Final rerun separately recorded.

### Final legacy results and remaining gate

- Old PostgreSQL regression rerun after DB-clock fixture correction: 24/24 active tests passed, 1 unrelated skipped, exit 0.
- Actual legacy Chrome archived Reader: 14/14 Offers and 33/33 constituent records rendered through authenticated actual database API. Includes independent year/month, compatibility and bundled offers. Evidence: legacy-offers-final/legacy-ui-result.json and 33 Web PNGs.
- Actual legacy Android archive: 0/14 Offers rendered, 14 failed checks; the actual reading endpoint returned 200 but native UI rejected display (safe archive display failure). This is NOT a pass. Preserve screenshot/XML; isolate native Records response parsing before release; do not weaken archive provenance or change old data. The combined historical UI scenario exits 1. The separate V1.1 native scenario passed. No claims about the Wealth/Luna production supplement or real user records beyond existing regression.
- Final local-only proxy and DB-clock fixture fixes followed the full Vitest/build run. Legacy and old PG reruns exercise these changes. No new production enablement.
