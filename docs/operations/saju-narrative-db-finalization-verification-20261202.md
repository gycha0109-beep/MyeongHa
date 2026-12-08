# Saju narrative DB finalization verification — 2026-12-02

## Decision

LOCAL DB INTEGRATION VERIFIED / PRODUCTION HOLD. See the final continuation section below for current evidence. Earlier sections retain the historical verification baseline, including the formerly missing checkout. This report is not a production release authorization.

Academy worktree: C:/Users/M/Documents/MyeongHa-Refactor-20261201; branch codex/myeongha-narrative-contract-20261201; baseline HEAD 66cb4af9cda11a2554660e0e897febdd537c676e. Existing dirty work retained. No commit, push, merge, deployment, live DB migration, live payment, provider call, customer data or production key access; no independent engine change.

## Reproduction and isolation

Run node scripts/local/run-narrative-postgres-integration-v1.mjs from the worktree root. Local cached postgres:17.11, temporary randomized container, local-only label and loopback port, synthetic subject and credentials, separate DB principals, filtered inherited environment, read-only repository mount. Existing staged 14-Offer installer and legacy fixture reused. Apply 2490 artifact storage and held candidates 2500/2510/2520/2530/2540 plus local Admin schema in runner order. This is actual PostgreSQL with service migrations, not a hosted Supabase or production payment rehearsal. Installer exceptions remain documented in prior DB integration report.

Final scope-adjusted fresh runner: exit 0, 23 passed / 0 failed / 1 child-only test skipped in parent. See TEMP/myeongha-final-pg-scope-20261202.log. The child-only test is executed by the ten separate crash subprocesses and intentionally killed; it is not a missing parent scenario. Prior run with expanded legacy fixture and parallel full regression exceeded a default 5-second DB restart test timeout. The timeout was increased to 120 seconds without weakening assertions; sequential fresh rerun passed. A PowerShell stderr/Stop wrapper also interrupted one run; final rerun used Continue and exited 0.

## Grants and product compatibility

- Four mapped base specialties reuse existing approved-component purchase grants. Five other specialist base scopes and one purchased chapter were minted from synthetic fixed-scope Offers, pinned capability snapshots and verified receipt rows by the existing internal_apply_entitlement_effect_v1 authority. Every fixture issuance replays with the same Grant ID. New base SQL 2540 verifies subject, Reading, specialty, purchase-origin Grant, and current projection validity. It also now restricts legacy component mapping to wealth/business/career/romance (relationship). Real DB assertions cover wrong specialty on both paths and wrong subject.
- These synthetic Offers are NOT a production catalog. The test uses a nominal 1 KRW and testpay in the disposable DB only; production environment enum is required by existing entitlement primitive and does not mean a real receipt. New public checkout / immutable per-purchase dynamic scope binding / verified provider completion / refund dispatch are still unimplemented for new specialist products. Existing 2330 authority supports fixed and legacy record scopes; do not substitute a shared unscoped or per-reading fake Offer in production. Historical fixture only; current product pricing and period are defined in the [2026-12-05 policy](../SAJU_V11_PRODUCT_PRICING_AND_PERIOD_POLICY_20261205.md).
- Legacy SQL fixture extended without removing old assertions: all 14 Offer keys reopened, including every component in the four basic packages and career-economy. Observed explicit LEGACY_OFFER_REOPENED markers for career, business, wealth, relationship, year, month, first-counterpart, additional-counterpart, relationship-plus-first, career-economy, basic, basic-year, basic-month, basic-year-month. Existing helper checks exact source Reading binding, authorized archive, wrong Reader and cross-subject denial. Existing legacy refund/replay tests in exercised fixture remain intact. Synthetic legacy source responses, not live historical customer payloads or every visual rendering; this is DB access compatibility, not proof of hosted/provider compatibility.
- Existing purchase rights remain intact. No production product retired or activated, no real entitlement issued. Reader requires current entitlement and ready artifact/job; synthetic preview cannot be promoted to official generation.

## Actual recovery

23 parent integration tests include 10 required kill boundaries plus an additional pre-dispatch separate-worker kill, actual PostgreSQL container restart, and fresh member/worker connections. Subprocesses execute real worker logic against same disposable DB using synthetic transport. Parent checks PID marker then SIGKILL; restart reconciliation checks exact job, artifact, attempt and budget state. The uncommitted insert case interrupts a real open DB transaction.

| Boundary | Verified outcome |
|---|---|
| job registered | queued job retries |
| execution claimed | expired uncharged attempt recovers |
| before provider dispatch | reservation released, retry permitted |
| provider in flight | unknown cost held, no duplicate dispatch |
| provider response received | observed usage settled, no blind retry |
| validation completed | observed usage reconciled, absent artifact not served |
| artifact insert uncommitted | DB rollback, no partial artifact |
| artifact saved | existing artifact recovered without new provider dispatch |
| cost settled | settled ledger preserved |
| job ready | ready artifact reopened without dispatch |
| additional separate worker killed before dispatch | lease recovery verified |
| actual DB restart | stored encrypted reports and ledger reopened |

Concurrent duplicate request, concurrent budget cap competition, expired lease and unknown-cost timeout tested. Fixture price snapshot calculates 842 micro-USD for synthetic observed usage; no invoice assertion. Initial nine base + one chapter total 8,420 micro-USD.

## Erasure, encryption and Admin

2530 held candidate hooks actual account finalization: deletion-pending blocks Reader; deletion removes narrative artifact bodies, key references, metadata and jobs. Cost evidence retained with detached job FK and hashed reference; unknown reservations remain reserved; other subject unaffected. Real account deletion worker invoked using local auth deletion stub; fixture outbox rows explicitly marked processed beforehand to isolate lifecycle. Real hosted auth, normal outbox draining, deletion worker crash/replay and restoration from historical DB backups were not independently proven. Hash references are pseudonymous, not a formal anonymization guarantee. Shared versioned encryption keys do not prove user-specific irreversible deletion from historical backups; independent deletion tombstone / backup restore reconciliation and/or per-artifact key destruction remains necessary before production approval.

Environment key ring supports active and historical key IDs, backwards-compatible legacy single-key env, injected external secret store interface. Actual DB encryption with rotated key, old ciphertext reopen, missing/wrong key fail closed, tampered authentication tag rejected. Injected store and backup simulation use virtual test store; no real permanent KMS, external key backup or restore infrastructure provisioned. Admin owner-only actual ledger read and ordinary role denial passed; production Admin UI composition not enabled.

## Wealth/Luna

Prior failing test was the signed-owned Taegyeom Wealth separate narration fixture: its supplied sourceAnchor was not a valid actual source anchor. Corrected fixture to derive sections path from real chapter excerpts and preserve validation; no validator weakening. Exact readingId POST now routes to Luna independent of optional provider port presence; authenticated requests without ports return explicit WEALTH_LUNA_UNAVAILABLE, rather than an incorrect generic method/creation path. Production runtime injects the existing optional Luna ports when configured. Relevant HTTP and runtime tests pass. Actual paid provider, deployed signed Wealth/Luna HTTP and operating record were not exercised. Old 503 regression resolved in local test, not evidence all production 503s are resolved.

## Regression

Full Vitest baseline 9871 pass / 58 fail / 224 skip; current full run 9877 pass / 57 fail / 239 skip. Exact relative path + full test name comparison: 62 retained identities (57 assertions + 5 suite-load errors), 1 resolved Wealth/Luna identity, 0 added. Failed suites count 66. Full run exited 1 because preexisting failures remain. No unrelated test suppression. Final full run preceded the last narrow legacy specialty check; final actual PG run covers that change. Related focused run 132 passed / 0 failed (24 isolated opt-in tests skipped) before final scope check; final focused/type/build results appended below. Earlier full TypeScript, root build and Web production build all exit 0. Separate character optimization/runtime-lab baseline 209/216 from prior verification, not represented as a fresh run in this report unless appended.

Raw evidence: Windows TEMP/myeongha-narrative-finalization-regression-20261202.json, myeongha-finalization-compare-20261202.cjs, myeongha-final-pg-scope-20261202.log, myeongha-finalization-pg-matrix.log. Exact failure identities appended below.

## Remaining and owner decisions

1. Finish held, server-owned checkout admission and payment/refund fulfillment for new specialist/chapter scopes, including immutable subject/Reading/Edition binding. No actual live payment testing. Implement the approved catalog pricing/period; obtain separate Owner release authorization.
2. Complete durable external key provisioning, independently verifiable backup erasure/recovery and deletion worker interruption tests. No real secret required for local design; production key infrastructure needs Owner approval.
3. Production official generation for unmapped specialties, signed-source mapping, actual background orchestration, deployed Reader/Admin integration and signed Wealth/Luna provider route remain held. Web/Mobile can develop against held contracts, but must not offer live purchase, generation or issue while authority is unresolved.

## Exact regression comparison

~~~json
{
  "old": {
    "passed": 9871,
    "failed": 58,
    "skipped": 224,
    "suites": 68
  },
  "current": {
    "passed": 9877,
    "failed": 57,
    "skipped": 239,
    "suites": 66
  },
  "retained": 62,
  "resolved": [
    "apps/api/src/official-reading-record-http.test.ts :: Official Reading separate Wealth Luna route returns a validated extra narration only from a signed, owned Taegyeom Wealth report"
  ],
  "added": [],
  "retainedFailures": [
    {
      "id": "tests/commerce-payment-attempt-authority.test.ts :: commerce payment-attempt authority migration serializes attempt allocation and rechecks idempotency after the parent lock",
      "error": "AssertionError: expected undefined to be 2 // Object.is equality | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/tests/commerce-payment-attempt-authority.test.ts:54:35 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "tests/commerce-payment-attempt-handoff-context-authority.test.ts :: Payment Attempt handoff context authority uses provider_request_id as the handoff identity and excludes transaction identity",
      "error": "AssertionError: expected '' to contain 'provider_request_id text' | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/tests/commerce-payment-attempt-handoff-context-authority.test.ts:84:26 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "tests/governance-gate.test.ts :: [suite]",
      "error": "ENOENT: no such file or directory, open 'C:\\Users\\M\\Documents\\MyeongHa-Refactor-20261201\\.github\\workflows\\governance.yml'"
    },
    {
      "id": "tests/production-character-roster-read-audit-contract.test.ts :: Production character roster read audit contract uses the governed Production database credentials without mutation permissions",
      "error": "AssertionError: expected 'name: Production Character Roster Rea?? to contain 'permissions:\\n  contents: read' | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/tests/production-character-roster-read-audit-contract.test.ts:45:22 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "tests/seyeon-r2-h-1670.test.mjs :: R2-H 1670 real forward replay CI-only barrier pins the original source, transaction controls and 1630 role prerequisite",
      "error": "AssertionError: expected '622c77b73d32cb863366a8d9cd69c64acf294?? to be '90bae4dd44811c07d81be8028c40da0cbb211?? // Object.is equality | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/tests/seyeon-r2-h-1670.test.mjs:16:42 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "tests/seyeon-r2-h-1680.test.mjs :: R2-H 1680 isolated guest expiry guard proof retains immutable source, internally committed SQL and held prerequisites",
      "error": "AssertionError: expected 'b8a30daad22239d3eafa74689417343ac8be2?? to be 'd1b63f472b620b3250153d59dfeab079c6585?? // Object.is equality | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/tests/seyeon-r2-h-1680.test.mjs:17:47 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "tests/seyeon-r2-h-1690.test.mjs :: R2-H 1690 exact COMMIT only in disposable PG17 pins immutable 1690 and the mandatory 1630 role dependency, Owner HOLD",
      "error": "AssertionError: expected '3b1375b037ec36ae9c3cbdd18cfc3cc56999a?? to be '79026a10855fbafaf2e4465e0a382e37ce1a1?? // Object.is equality | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/tests/seyeon-r2-h-1690.test.mjs:16:47 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "tests/seyeon-r2-h-1700.test.mjs :: R2-H 1700 original Governor receipt pin isolation retains exact source and required Governor table dependency as Owner HOLD",
      "error": "AssertionError: expected '267ee4bdc9de1b02ce8728139f749d6d9b221?? to be 'fb8803f8cdb3b6cfb76dd8e1faa2cc8dcdcf0?? // Object.is equality | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/tests/seyeon-r2-h-1700.test.mjs:16:42 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "tests/seyeon-r2-h-1710.test.mjs :: 1710 original queue and Worker boundary (Owner HOLD) pins original source, exact role and receipt dependencies",
      "error": "AssertionError: expected '5ba5fe665d1de93f9bfc93820fea857640bbb?? to be '1d0e773a8e8b27474a0fde182d75433077d8a?? // Object.is equality | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/tests/seyeon-r2-h-1710.test.mjs:14:40 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "tests/seyeon-r2-h-1720.test.mjs :: R2-H 1720 D-01 original scope bridge (Owner HOLD) pins original source, read-only shape and source-dependency baseline",
      "error": "AssertionError: expected '28da7ad9b0d81baf53a2aa8e22dfe44e41926?? to be '659df0d5a039d6617de20407ea129aab95fe1?? // Object.is equality | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/tests/seyeon-r2-h-1720.test.mjs:14:40 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory pins exactly 21 source files and nine ordered non-executable Owner review units",
      "error": "Error: HOLD_R2_SQL_CONTENT_DRIFT_1520 | at hold (C:/Users/M/Documents/MyeongHa-Refactor-20261201/scripts/operations/verify-seyeon-r2-pending-migrations.mjs:18:31) | at assert (C:/Users/M/Documents/MyeongHa-Refactor-20261201/scripts/operations/verify-seyeon-r2-pending-migrations.mjs:19:54)"
    },
    {
      "id": "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory fails closed on modified migration SQL",
      "error": "AssertionError: expected [Function] to throw error including 'HOLD_R2_SQL_CONTENT_DRIFT_1560' but got 'HOLD_R2_SQL_CONTENT_DRIFT_1520' | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects future dependency, duplicate prerequisite and version swaps",
      "error": "AssertionError: expected [Function] to throw error including 'HOLD_R2_NON_FORWARD_DEPENDENCY' but got 'HOLD_R2_SQL_CONTENT_DRIFT_1520' | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects omitted 1560 runtime dependency of 1570 observability",
      "error": "AssertionError: expected [Function] to throw error including 'HOLD_R2_1570_MISSING_LIFECYCLE_DEPEND?? but got 'HOLD_R2_SQL_CONTENT_DRIFT_1520' | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects omitted 1630 executor dependency of 1670 governed Guest lock",
      "error": "AssertionError: expected [Function] to throw error including 'HOLD_R2_1670_MISSING_GOVERNED_EXECUTO?? but got 'HOLD_R2_SQL_CONTENT_DRIFT_1520' | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects omitted 1630 executor dependency of 1690 detached worker",
      "error": "AssertionError: expected [Function] to throw error including 'HOLD_R2_1690_MISSING_GOVERNED_EXECUTO?? but got 'HOLD_R2_SQL_CONTENT_DRIFT_1520' | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects mutated 1690 role or commit fence even if blob is re-pinned",
      "error": "AssertionError: expected [Function] to throw error including 'HOLD_R2_1690_ROLE_TRANSACTION_BOUNDAR?? but got 'HOLD_R2_SQL_CONTENT_DRIFT_1520' | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects unsafe 1670 transaction-boundary source even if digest is re-pinned",
      "error": "AssertionError: expected [Function] to throw error including 'HOLD_R2_1670_TRANSACTION_BOUNDARY_OR_?? but got 'HOLD_R2_SQL_CONTENT_DRIFT_1520' | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects missing 1580 Governor rate/ledger dependency of 1700",
      "error": "AssertionError: expected [Function] to throw error including 'HOLD_R2_1700_MISSING_GOVERNOR_RATE_DE?? but got 'HOLD_R2_SQL_CONTENT_DRIFT_1520' | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects changed receipt trigger source even when blob is re-pinned",
      "error": "AssertionError: expected [Function] to throw error including 'HOLD_R2_1700_RECEIPT_TRIGGER_SOURCE_D?? but got 'HOLD_R2_SQL_CONTENT_DRIFT_1520' | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects missing 1690 worker and 1700 pinned-receipt dependencies for 1710",
      "error": "AssertionError: expected [Function] to throw error including 'HOLD_R2_1710_MISSING_GOVERNOR_RECEIPT?? but got 'HOLD_R2_SQL_CONTENT_DRIFT_1520' | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects altered 1710 worker ACL source even if blob is re-pinned",
      "error": "AssertionError: expected [Function] to throw error including 'HOLD_R2_1710_RPC_OWNER_ROLE_SOURCE_DR?? but got 'HOLD_R2_SQL_CONTENT_DRIFT_1520' | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects altered 1720 pseudo-PUBLIC assertion even when SQL blob is re-pinned",
      "error": "AssertionError: expected [Function] to throw error including 'HOLD_R2_1720_PUBLIC_ROLE_CHECK_OR_SCO?? but got 'HOLD_R2_SQL_CONTENT_DRIFT_1520' | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects changed review-unit order or count",
      "error": "AssertionError: expected [Function] to throw error including 'HOLD_R2_REVIEW_UNIT_ORDER' but got 'HOLD_R2_SQL_CONTENT_DRIFT_1520' | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "tests/web-auth-guest-bootstrap-cleanup-wrapper.test.ts :: [suite]",
      "error": "ENOENT: no such file or directory, open 'C:\\Users\\M\\Documents\\MyeongHa-Refactor-20261201\\.github\\workflows\\web-browser-auth-regression.yml'"
    },
    {
      "id": "test/ci-integration-prerequisite-registration-wait.test.mjs :: frozen-head CI Integration registration race guard allows normal CI more than 3 minutes to publish its required check",
      "error": "Error: ENOENT: no such file or directory, open 'C:\\Users\\M\\Documents\\MyeongHa-Refactor-20261201\\.github\\workflows\\ci-integration.yml' | at readFileSync (node:fs:484:20) | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/ci-integration-prerequisite-registration-wait.test.mjs:25:18"
    },
    {
      "id": "test/mobile-android-physical-smoke-readiness.test.ts :: Mobile Android physical smoke build readiness reports the current repository as ready for a standalone no-EAS-credential APK build",
      "error": "Error: ENOENT: no such file or directory, open 'C:\\C:\\Users\\M\\Documents\\MyeongHa-Refactor-20261201\\apps\\mobile\\app.json' | at open (node:internal/fs/promises:1345:25) | at readFile (node:internal/fs/promises:1996:14)"
    },
    {
      "id": "test/mobile-dual-platform-export-smoke.test.ts :: mobile M11-A3 dual-platform export smoke runs release preflight before the dual-platform export in Mobile PR CI",
      "error": "Error: ENOENT: no such file or directory, open 'C:\\Users\\M\\Documents\\MyeongHa-Refactor-20261201\\.github\\workflows\\mobile-pr.yml' | at open (node:internal/fs/promises:1345:25) | at readFile (node:internal/fs/promises:1996:14)"
    },
    {
      "id": "test/mobile-push-activation-readiness.test.ts :: Mobile Push activation readiness preflight reports the current repository as structurally valid but externally blocked without operator values",
      "error": "Error: ENOENT: no such file or directory, open 'C:\\C:\\Users\\M\\Documents\\MyeongHa-Refactor-20261201\\apps\\mobile\\app.json' | at open (node:internal/fs/promises:1345:25) | at readFile (node:internal/fs/promises:1996:14)"
    },
    {
      "id": "test/mobile-reader-presentation-parity.test.ts :: mobile Saju and Face Reader presentation parity only changes presentation in the Saju calculation/preview and Face photo-stage screens",
      "error": "AssertionError: expected 'import { useFocusEffect } from \\'expo?? to contain 'disabled\\n        style={styles.prima?? | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/mobile-reader-presentation-parity.test.ts:46:18 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:1903:20"
    },
    {
      "id": "test/saju-single-project-operator-permit-migration-v1.test.ts :: Single-Supabase dormant DB authority SQL proposal denies generic roles and delegates no direct table DML to consumer",
      "error": "AssertionError: expected '-- Saju bridge SINGLE_PROJECT_V1: dor?? to contain 'alter table saju_bridge_private.opera?? | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/saju-single-project-operator-permit-migration-v1.test.ts:46:17 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "test/saju-single-project-operator-permit-migration-v1.test.ts :: Single-Supabase dormant DB authority SQL proposal requires atomic issued->consumed + same-transaction audit, never activates commerce",
      "error": "AssertionError: expected '-- Saju bridge SINGLE_PROJECT_V1: dor?? to contain 'for update;\\n  if not found then' | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/saju-single-project-operator-permit-migration-v1.test.ts:56:17 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "test/seyeon-c08h-windows-crlf-docker-regression-v1.test.ts :: C08-H: Windows CRLF shell checkout supported by networkless Docker runner normalizes a nested CRLF Bash fixture in a scratch copy, leaving the source untouched",
      "error": "Error: Command failed: bash -c find \"$1\" -type f -name \"*.sh\" -exec sed -i \"s/\\r$//\" {} + bash C:\\Users\\M\\AppData\\Local\\Temp\\myeongha-c08h-crlf-QM4sVQ\\copy | <3>WSL (277565 - Relay) ERROR: CreateProcessCommon:881: execvpe(/bin/bash) failed: No such file or directory | at genericNodeError (node:internal/errors:986:15)"
    },
    {
      "id": "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable persistently journals all 6 synthetic mock slots before invocation, no prompts or secrets",
      "error": "Error: C08W_LOCAL_OFFLINE_LEDGER_HOLD | at hold (C:/Users/M/Documents/MyeongHa-Refactor-20261201/scripts/seyeon-cost-c08w-local-fsync-journal-v1.mjs:19:16) | at checkDirectory (C:/Users/M/Documents/MyeongHa-Refactor-20261201/scripts/seyeon-cost-c08w-local-fsync-journal-v1.mjs:60:9)"
    },
    {
      "id": "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable keeps a reservation if a mock crashes, never retries or accepts the same local directory",
      "error": "Error: C08W_LOCAL_OFFLINE_LEDGER_HOLD | at hold (C:/Users/M/Documents/MyeongHa-Refactor-20261201/scripts/seyeon-cost-c08w-local-fsync-journal-v1.mjs:19:16) | at checkDirectory (C:/Users/M/Documents/MyeongHa-Refactor-20261201/scripts/seyeon-cost-c08w-local-fsync-journal-v1.mjs:60:9)"
    },
    {
      "id": "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable makes a lost journal observation fail closed with no second mock",
      "error": "Error: C08W_LOCAL_OFFLINE_LEDGER_HOLD | at hold (C:/Users/M/Documents/MyeongHa-Refactor-20261201/scripts/seyeon-cost-c08w-local-fsync-journal-v1.mjs:19:16) | at checkDirectory (C:/Users/M/Documents/MyeongHa-Refactor-20261201/scripts/seyeon-cost-c08w-local-fsync-journal-v1.mjs:60:9)"
    },
    {
      "id": "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable stops after unknown usage; never writes any later reservation",
      "error": "Error: C08W_LOCAL_OFFLINE_LEDGER_HOLD | at hold (C:/Users/M/Documents/MyeongHa-Refactor-20261201/scripts/seyeon-cost-c08w-local-fsync-journal-v1.mjs:19:16) | at checkDirectory (C:/Users/M/Documents/MyeongHa-Refactor-20261201/scripts/seyeon-cost-c08w-local-fsync-journal-v1.mjs:60:9)"
    },
    {
      "id": "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable rejects pre-existing, symlinked or already-claimed journal roots",
      "error": "Error: EPERM: operation not permitted, symlink 'C:\\Users\\M\\AppData\\Local\\Temp\\seyeon-c08w-4UMvfx' -> 'C:\\Users\\M\\AppData\\Local\\Temp\\seyeon-c08w-4UMvfx\\journal' | at symlink (node:internal/fs/promises:1707:10) | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs:92:3"
    },
    {
      "id": "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable detects unknown files, tampering and missing manifest, never infers billing status",
      "error": "Error: C08W_LOCAL_OFFLINE_LEDGER_HOLD | at hold (C:/Users/M/Documents/MyeongHa-Refactor-20261201/scripts/seyeon-cost-c08w-local-fsync-journal-v1.mjs:19:16) | at checkDirectory (C:/Users/M/Documents/MyeongHa-Refactor-20261201/scripts/seyeon-cost-c08w-local-fsync-journal-v1.mjs:60:9)"
    },
    {
      "id": "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable two simultaneous initializations have exactly one success for one root",
      "error": "AssertionError: expected [] to have a length of 1 but got +0 | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1389:20) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "test/seyeon-direct-https-production-composition-v1.test.ts :: [suite]",
      "error": "spawnSync openssl ENOENT"
    },
    {
      "id": "test/seyeon-direct-https-service-launcher-v1.test.ts :: [suite]",
      "error": "spawnSync openssl ENOENT"
    },
    {
      "id": "test/seyeon-first-zero-direct-https-loopback-host-v1.test.ts :: [suite]",
      "error": "spawnSync openssl ENOENT"
    },
    {
      "id": "test/seyeon-production-publication-v1.test.ts :: Seyeon Production publication v1 pins the approved artifact bytes and presentation compatibility identifiers",
      "error": "AssertionError: expected 'sha256:v1:6a600ca86afdaed0ea0597008b6?? to be 'sha256:v1:ff08ad287054db544ae354b1135?? // Object.is equality | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/seyeon-production-publication-v1.test.ts:9:77 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:1903:20"
    },
    {
      "id": "test/web-birth-session-guard.test.js :: web Birth session guard invalidates only the exact rejected active bearer on authoritative 401, not 403",
      "error": "AssertionError: expected 'import { readApiErrorCode, unwrapApiS?? to contain 'if (response.status === 401) {\\n    i?? | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/web-birth-session-guard.test.js:73:26 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "test/web-chat-composer-enter-keyboard.test.ts :: Web chat composer keyboard handling keeps Shift+Enter and modified keys as native text editing, excluding active IME confirmation",
      "error": "AssertionError: expected 6876 to be less than -1 | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/web-chat-composer-enter-keyboard.test.ts:32:78 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:1903:20"
    },
    {
      "id": "apps/web/records-saju-surface.test.ts :: Records Saju history surface discards cached personal Records when browser owner changes, including on locale repaint",
      "error": "AssertionError: expected 'import { readerProvenanceLocaleLabelV?? to contain 'onRecordsAuthChanged();\\n    if (!dis?? | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/apps/web/records-saju-surface.test.ts:72:18 | at processTicksAndRejections (node:internal/process/task_queues:104:5)"
    },
    {
      "id": "test/ops/official-reader-production-staging-hold.test.ts :: Official Reader staged SQL cannot enter ordinary Production deployment skips Reader-only staging, rejects mixed migrations and retains unrelated deployment routing",
      "error": "AssertionError: expected 1 to be +0 // Object.is equality | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/ops/official-reader-production-staging-hold.test.ts:75:29 | at withSyntheticGit (C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/ops/official-reader-production-staging-hold.test.ts:37:5)"
    },
    {
      "id": "test/ops/official-reader-production-staging-hold.test.ts :: Official Reader staged SQL cannot enter ordinary Production deployment blocks the ordinary runner before reaching any external DB or Supabase CLI",
      "error": "Error: EPERM, Permission denied: \\\\?\\C:\\Users\\M\\AppData\\Local\\Temp\\myeongha-reader-stage-hold-d9QDsI '\\\\?\\C:\\Users\\M\\AppData\\Local\\Temp\\myeongha-reader-stage-hold-d9QDsI' | at rmSync (node:fs:1283:18) | at withSyntheticGit (C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/ops/official-reader-production-staging-hold.test.ts:39:5)"
    },
    {
      "id": "test/ops/owner-kcp-sandbox-migration-terminator-parity.test.mjs :: anchors the four observed remote-only SQL version pairs to exact repository bytes, without promoting DR gates",
      "error": "AssertionError: expected 4892 to be 4776 // Object.is equality | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/ops/owner-kcp-sandbox-migration-terminator-parity.test.mjs:61:26 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "test/ops/seyeon-first-zero-function-only-production.test.ts :: Seyeon first zero-source one-shot Production SQL gate blocks concurrent child inserts through FK-parent UPDATE locks before first-zero absence checks",
      "error": "AssertionError: expected -1 to be greater than 2504 | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/ops/seyeon-first-zero-function-only-production.test.ts:99:26 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "test/ops/seyeon-first-zero-function-only-production.test.ts :: Seyeon first zero-source one-shot Production SQL gate rejects a read-only catalog denial without any DDL or migration repair",
      "error": "AssertionError: expected [] to deeply equal [ 'psql' ] | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/ops/seyeon-first-zero-function-only-production.test.ts:115:30 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "test/ops/seyeon-first-zero-function-only-production.test.ts :: Seyeon first zero-source one-shot Production SQL gate does not repair migration history when post-install ACL proof fails",
      "error": "AssertionError: expected [] to deeply equal [ 'psql', 'psql', 'psql' ] | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/ops/seyeon-first-zero-function-only-production.test.ts:121:30 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "test/ops/seyeon-post-recovery-restore-proof.test.ts :: Se-yeon post-recovery governed backup to real PG17 catalog proof requires exactly six source version/name records without dumping managed SQL history",
      "error": "Error: Command failed: bash -n scripts/operations/export-production-postgres-backup.sh | <3>WSL (277578 - Relay) ERROR: CreateProcessCommon:881: execvpe(/bin/bash) failed: No such file or directory | at genericNodeError (node:internal/errors:986:15)"
    },
    {
      "id": "test/ops/seyeon_managed_owner_comment_order.test.ts :: non-superuser managed function owner COMMENT staging reorders only the closing role revoke, not source SQL or function definition",
      "error": "AssertionError: expected [Function] to not throw an error but 'Error: Command failed: python3 script?? was thrown | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "test/ops/seyeon_pg17_remote_bundle_live_bridge.test.ts :: Se-yeon historical SQL PG17 isolated CI bridge runs only on explicit dispatch or workflow change, without adding a deploy entrypoint",
      "error": "AssertionError: expected '' to contain 'inputs.exact_remote_bundle_pg17 == tr?? | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/ops/seyeon_pg17_remote_bundle_live_bridge.test.ts:11:17 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "test/ops/seyeon_pg17_remote_bundle_live_bridge.test.ts :: Se-yeon historical SQL PG17 isolated CI bridge fetches one exact verified migration statement in READ ONLY mode and never logs its bytes",
      "error": "AssertionError: expected '' to contain 'default_transaction_read_only=on' | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/ops/seyeon_pg17_remote_bundle_live_bridge.test.ts:32:22 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "test/ops/seyeon_pg17_remote_bundle_live_bridge.test.ts :: Se-yeon historical SQL PG17 isolated CI bridge keeps Production credentials out of the local SQL execution step",
      "error": "AssertionError: expected '' to contain 'PGHOST: localhost' | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/ops/seyeon_pg17_remote_bundle_live_bridge.test.ts:46:21 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "test/ops/seyeon_production_scoped_backfill_governed.test.ts :: Se-yeon scoped Production relationship migration restore is Bash-valid and rejects ordinary local/PR execution before any database or GitHub access",
      "error": "AssertionError: expected [Function] to not throw an error but 'Error: Command failed: bash -n script?? was thrown | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    },
    {
      "id": "test/ops/seyeon_production_scoped_backfill_governed.test.ts :: Se-yeon scoped Production relationship migration restore isolates manual backfill from ordinary Production migration deployment",
      "error": "AssertionError: expected 'name: Supabase Production\\r\\n\\r\\non:\\?? to contain 'concurrency:\\n  group: supabase-produ?? | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/ops/seyeon_production_scoped_backfill_governed.test.ts:42:22 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "test/ops/seyeon_production_scoped_one_shot_20261011.test.ts :: one-shot guarded Production Se-yeon relationship backfill retains production environment protection and controlled GitHub action token",
      "error": "AssertionError: expected 'name: Supabase Production\\r\\n\\r\\non:\\?? to contain 'concurrency:\\n  group: supabase-produ?? | at C:/Users/M/Documents/MyeongHa-Refactor-20261201/test/ops/seyeon_production_scoped_one_shot_20261011.test.ts:39:18 | at file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/runner/dist/chunk-artifact.js:302:11"
    },
    {
      "id": "test/ops/seyeon_remote_bundle_pg17_isolated.test.ts :: Se-yeon exact remote historical bundle PostgreSQL 17 rehearsal is syntactically valid Bash and never connected to production deploy",
      "error": "AssertionError: expected [Function] to not throw an error but 'Error: Command failed: bash -n C:\\Use?? was thrown | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1552:16) | at Proxy.<anonymous> (file:///C:/Users/M/Documents/MyeongHa-Refactor-20261201/node_modules/@vitest/expect/dist/index.js:1156:15)"
    }
  ]
}
~~~

## Final scope-adjusted checks

Final focused suite: 132 passed, 0 failed, 24 skipped (isolated opt-in tests); 20 files passed, 1 skipped. Actual PG runner: 23 passed / 1 child-only skip / exit 0, all 14 legacy offers reopened. Final TypeScript and root build exit 0, git diff --check exit 0; Web production build passed before the last narrow SQL/runtime scope patch. Full regression counts and exact comparison above refer to the preceding full run, not a rerun after the final scope patch. Separate character research tests were not rerun. The final 13 tracked modifications and 55 untracked files include inherited work and this report. No tracked changes committed.


## Final continuation ? 2026-12-02

### New purchase authority implemented and verified

- Held candidate 2550 extends the existing product-capability scope mode with an immutable per-Purchase Intent subject/Record/Reading/specialty/chapter/Edition binding. An empty private Offer release registry is admission authority, not a second entitlement ledger. No catalog, pricing, release or operational role activation is seeded. The generic checkout cannot commit a narrative-scope intent without its exact binding. The member-owned admission command checks active owner, release, immutable product/offer/capability snapshots, exact target, idempotency and current paid base for an additional chapter.
- Existing subject-owned and authenticated-provider payment completion orchestrators now support a private narrative dispatch, guarded before provider verification. It reuses the existing verified payment persistence, verified Receipt capability batch, Entitlement Grant/Event and projection. An unrelated receipt falls through to the original fulfillment path. Existing full-cancellation orchestration dispatches to an exact narrative receipt-lineage revoke command using the existing entitlement effect. No provider refund request is made.
- Production approved_release remains rejected by the existing sales/official-issuance release gate; the rehearsal mode checks disposable DB identity. No public purchase endpoint, production composition flag, production ACL, price, or supported-engine release was enabled. The candidate migration remains in docs/operations/candidates.
- In the local runner, nine synthetic product-level Offers (not per-Reading Offers) and one chapter Offer use fixture-only 1 KRW charge terms. Actual existing payment attempt creation, handoff, verified adapter validation, receipt persistence, and entitlement batch ran against PostgreSQL 17.11. The adapter alone returns synthetic evidence, using the production enum only to exercise the existing authority in the disposable DB. No provider network call. All ten cases verified the exact new Grant, receipt replay and one generation dispatch, storage, preview Reader reopen and different subject denial. Wrong amount rejected; duplicate new purchase admission denied; no-release Offer denied. Chapter cancellation replay revoked only its own Grant, leaving base readable; cancelling the new wealth base left legacy wealth readable. The prior fixed-scope fixture remains only for existing durability tests, not new purchase proof.
- All new base Reading identifiers in this rehearsal are server-assigned and used with the synthetic source adapter. Real signed-engine source issuance for unsupported specialties remains explicitly held. Both subject-owned verification and authenticated provider-ingress replay were exercised end-to-end for all ten purchases in the final local DB test; no live callback, real provider cancellation, or official report issuance is asserted.

| New scope | Verified purchase + storage + Reader |
|---|---|
| wealth | PASS |
| business | PASS |
| career | PASS |
| academic | PASS (synthetic only) |
| romance | PASS |
| marriage | PASS |
| interpersonal | PASS |
| family | PASS |
| health | PASS (synthetic only) |
| wealth.acquire chapter | PASS |

Fresh local PostgreSQL runner: exit 0, 24 parent tests passed, 1 child-only test skipped in parent; all ten required kill boundaries plus additional pre-dispatch kill and database restart passed again. All 14 historical Offer reopen markers observed again: career, business, wealth, relationship, year, month, first-counterpart, additional-counterpart, relationship-plus-first, career-economy, basic, basic-year, basic-month, basic-year-month. Key rotation, tamper rejection, deletion and retained cost ledger tests passed again. TypeScript all workspaces exit 0. Tracked diff check exit 0. Raw evidence: Windows TEMP/myeongha-db-close-new.log and myeongha-db-close-typecheck.log. Full Vitest, character research and builds are recorded separately below when observed.

### Explicit scope limits

This verifies local database integration with synthetic payment evidence and synthetic generation, not live commerce or new official engine support. Actual production signed-source mapping, actual KMS/backup erasure, and operational release authority remain outside the permitted scope. Existing shared-key deletion does not establish irreversible destruction of every historical backup. Product price and release selection are unchanged. The prior account erasure test uses local auth deletion and synthetic outbox preparation, not a hosted auth provider. Existing dirty paths retained; no byte-level pre-edit snapshot was taken in this continuation.


### Final hardening and second DB rerun

The first full regression exposed one newly failing architecture test: tests/commerce-provider-payment-completion-orchestration-authority.test.ts :: authenticated provider payment completion orchestration authority composes context resolution, provider verification, and verified evidence persistence in order. The private release/DB guard was moved into the existing context-read transaction, preserving two existing internal transactions and keeping verification outside them. No test expectation was changed. Focused rerun: 11/11 passed.

The second fresh PostgreSQL run (TEMP/myeongha-db-close-final-pg.log) passed 24/24 parent scenarios, one child-only skip, exit 0. It additionally runs actual authenticated provider completion replay for all nine base Offers and the purchased chapter, asserts exact grant cannot be used for another Reading, checks missing historical key fails closed, modifies encrypted body bytes as well as authentication tag, then restores and reopens, and decrypts old and new key versions in a separate fresh Vitest/Node process. Account-deletion regression asserts new purchase-scope mappings are removed. All 14 legacy Offer reopen markers and all 10 kill boundaries remain successful. No test was removed or weakened.


### Final regression and disposition

All checks below refer to the final corrected source, except the separate character research rerun, whose source was unchanged by the final Commerce guard change. The local integration gate is verified; this is explicitly not approval to sell, issue official reports, migrate the hosted DB, or deploy.

| Check | Final result |
|---|---|
| Nine new base scopes + purchased wealth.acquire chapter | 10/10 verified end-to-end with synthetic evidence |
| Actual kill checkpoints | 10/10, plus pre-dispatch worker kill |
| Actual database restart | PASS |
| Existing 14 Offer reopen checks | 14/14 |
| Key rotation, missing/wrong key, tag and ciphertext tampering, fresh-process decryption | PASS |
| Account deletion / cost retention / new purchase-scope deletion | PASS |
| PostgreSQL 17.11 | 24 passed, 0 failed, 1 child-only skip |
| Related test selection (25 files: narrative, changed Commerce, approved Saju, record and cost) | 185 passed, 0 failed, 25 isolated opt-in skips |
| Full Vitest | 9,877 passed / 57 failed / 240 skipped, five existing suite-load errors; exit 1 |
| Newly failing identities vs initial and preceding baseline | 0 |
| Wealth/Luna original failing test | resolved, passed final full run |
| Character research | 209/216, 7 existing failures in same five test files / seven locations |
| TypeScript (all workspaces) | exit 0 |
| Root build | exit 0 |
| Web production build | exit 0 |
| Git diff --check | exit 0; HEAD 66cb4af9cda11a2554660e0e897febdd537c676e and branch unchanged, 16 modified tracked files / 57 untracked files, no staged changes |

Character research failure locations: gepa-linked-synthetic-final-v1.test.mjs:92, yeoul-private-holdout-preflight-v1.test.mjs:91, yeoul-private-source-intake-v1.test.mjs:96 and :116, yeoul-quality-offline-v1.test.mjs:105, :126 and :145. Windows permission/symlink limitations remain; no research code modified.

Full regression retains exactly the same 62 failure identities as the preceding run (57 assertions plus 5 suite-load errors). Compared with initial 9,871/58/224 baseline, the only resolved failing identity is the Wealth/Luna test. There are zero added failure identities; no tests were deleted or weakened. Full output and exact comparison: Windows TEMP/myeongha-narrative-final-close-verified-20261202.json, myeongha-narrative-final-close-verified-comparison-20261202.json. Final build/typecheck logs: TEMP/myeongha-db-close-final-{typecheck,build,web}.log; character log TEMP/myeongha-db-close-character.log.

Next: parent may transition to Web/Mobile development against held product/Reader contracts. Real signed engine support for each specialty, operational public checkout activation, production role provisioning and permanent key store/backup erasure controls remain held. The hosted production path is not exercised. No live payment, actual customer issuance, live DB or production secret access, paid provider call, engine edit, branch creation, commit, push, merge or deploy was performed.

### Final exact identity comparison

~~~json
{
  "baseline": {
    "passed": 9871,
    "failed": 58,
    "skipped": 224,
    "failedSuites": 68,
    "total": 10153
  },
  "previous": {
    "passed": 9877,
    "failed": 57,
    "skipped": 239,
    "failedSuites": 66,
    "total": 10173
  },
  "final": {
    "passed": 9877,
    "failed": 57,
    "skipped": 240,
    "failedSuites": 66,
    "total": 10174
  },
  "baselineDiff": {
    "retained": [
      "tests/commerce-payment-attempt-authority.test.ts :: commerce payment-attempt authority migration serializes attempt allocation and rechecks idempotency after the parent lock",
      "tests/commerce-payment-attempt-handoff-context-authority.test.ts :: Payment Attempt handoff context authority uses provider_request_id as the handoff identity and excludes transaction identity",
      "tests/governance-gate.test.ts :: [suite]",
      "tests/production-character-roster-read-audit-contract.test.ts :: Production character roster read audit contract uses the governed Production database credentials without mutation permissions",
      "tests/seyeon-r2-h-1670.test.mjs :: R2-H 1670 real forward replay CI-only barrier pins the original source, transaction controls and 1630 role prerequisite",
      "tests/seyeon-r2-h-1680.test.mjs :: R2-H 1680 isolated guest expiry guard proof retains immutable source, internally committed SQL and held prerequisites",
      "tests/seyeon-r2-h-1690.test.mjs :: R2-H 1690 exact COMMIT only in disposable PG17 pins immutable 1690 and the mandatory 1630 role dependency, Owner HOLD",
      "tests/seyeon-r2-h-1700.test.mjs :: R2-H 1700 original Governor receipt pin isolation retains exact source and required Governor table dependency as Owner HOLD",
      "tests/seyeon-r2-h-1710.test.mjs :: 1710 original queue and Worker boundary (Owner HOLD) pins original source, exact role and receipt dependencies",
      "tests/seyeon-r2-h-1720.test.mjs :: R2-H 1720 D-01 original scope bridge (Owner HOLD) pins original source, read-only shape and source-dependency baseline",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory pins exactly 21 source files and nine ordered non-executable Owner review units",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory fails closed on modified migration SQL",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects future dependency, duplicate prerequisite and version swaps",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects omitted 1560 runtime dependency of 1570 observability",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects omitted 1630 executor dependency of 1670 governed Guest lock",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects omitted 1630 executor dependency of 1690 detached worker",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects mutated 1690 role or commit fence even if blob is re-pinned",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects unsafe 1670 transaction-boundary source even if digest is re-pinned",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects missing 1580 Governor rate/ledger dependency of 1700",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects changed receipt trigger source even when blob is re-pinned",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects missing 1690 worker and 1700 pinned-receipt dependencies for 1710",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects altered 1710 worker ACL source even if blob is re-pinned",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects altered 1720 pseudo-PUBLIC assertion even when SQL blob is re-pinned",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects changed review-unit order or count",
      "tests/web-auth-guest-bootstrap-cleanup-wrapper.test.ts :: [suite]",
      "test/ci-integration-prerequisite-registration-wait.test.mjs :: frozen-head CI Integration registration race guard allows normal CI more than 3 minutes to publish its required check",
      "test/mobile-android-physical-smoke-readiness.test.ts :: Mobile Android physical smoke build readiness reports the current repository as ready for a standalone no-EAS-credential APK build",
      "test/mobile-dual-platform-export-smoke.test.ts :: mobile M11-A3 dual-platform export smoke runs release preflight before the dual-platform export in Mobile PR CI",
      "test/mobile-push-activation-readiness.test.ts :: Mobile Push activation readiness preflight reports the current repository as structurally valid but externally blocked without operator values",
      "test/mobile-reader-presentation-parity.test.ts :: mobile Saju and Face Reader presentation parity only changes presentation in the Saju calculation/preview and Face photo-stage screens",
      "test/saju-single-project-operator-permit-migration-v1.test.ts :: Single-Supabase dormant DB authority SQL proposal denies generic roles and delegates no direct table DML to consumer",
      "test/saju-single-project-operator-permit-migration-v1.test.ts :: Single-Supabase dormant DB authority SQL proposal requires atomic issued->consumed + same-transaction audit, never activates commerce",
      "test/seyeon-c08h-windows-crlf-docker-regression-v1.test.ts :: C08-H: Windows CRLF shell checkout supported by networkless Docker runner normalizes a nested CRLF Bash fixture in a scratch copy, leaving the source untouched",
      "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable persistently journals all 6 synthetic mock slots before invocation, no prompts or secrets",
      "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable keeps a reservation if a mock crashes, never retries or accepts the same local directory",
      "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable makes a lost journal observation fail closed with no second mock",
      "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable stops after unknown usage; never writes any later reservation",
      "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable rejects pre-existing, symlinked or already-claimed journal roots",
      "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable detects unknown files, tampering and missing manifest, never infers billing status",
      "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable two simultaneous initializations have exactly one success for one root",
      "test/seyeon-direct-https-production-composition-v1.test.ts :: [suite]",
      "test/seyeon-direct-https-service-launcher-v1.test.ts :: [suite]",
      "test/seyeon-first-zero-direct-https-loopback-host-v1.test.ts :: [suite]",
      "test/seyeon-production-publication-v1.test.ts :: Seyeon Production publication v1 pins the approved artifact bytes and presentation compatibility identifiers",
      "test/web-birth-session-guard.test.js :: web Birth session guard invalidates only the exact rejected active bearer on authoritative 401, not 403",
      "test/web-chat-composer-enter-keyboard.test.ts :: Web chat composer keyboard handling keeps Shift+Enter and modified keys as native text editing, excluding active IME confirmation",
      "apps/web/records-saju-surface.test.ts :: Records Saju history surface discards cached personal Records when browser owner changes, including on locale repaint",
      "test/ops/official-reader-production-staging-hold.test.ts :: Official Reader staged SQL cannot enter ordinary Production deployment skips Reader-only staging, rejects mixed migrations and retains unrelated deployment routing",
      "test/ops/official-reader-production-staging-hold.test.ts :: Official Reader staged SQL cannot enter ordinary Production deployment blocks the ordinary runner before reaching any external DB or Supabase CLI",
      "test/ops/owner-kcp-sandbox-migration-terminator-parity.test.mjs :: anchors the four observed remote-only SQL version pairs to exact repository bytes, without promoting DR gates",
      "test/ops/seyeon-first-zero-function-only-production.test.ts :: Seyeon first zero-source one-shot Production SQL gate blocks concurrent child inserts through FK-parent UPDATE locks before first-zero absence checks",
      "test/ops/seyeon-first-zero-function-only-production.test.ts :: Seyeon first zero-source one-shot Production SQL gate rejects a read-only catalog denial without any DDL or migration repair",
      "test/ops/seyeon-first-zero-function-only-production.test.ts :: Seyeon first zero-source one-shot Production SQL gate does not repair migration history when post-install ACL proof fails",
      "test/ops/seyeon-post-recovery-restore-proof.test.ts :: Se-yeon post-recovery governed backup to real PG17 catalog proof requires exactly six source version/name records without dumping managed SQL history",
      "test/ops/seyeon_managed_owner_comment_order.test.ts :: non-superuser managed function owner COMMENT staging reorders only the closing role revoke, not source SQL or function definition",
      "test/ops/seyeon_pg17_remote_bundle_live_bridge.test.ts :: Se-yeon historical SQL PG17 isolated CI bridge runs only on explicit dispatch or workflow change, without adding a deploy entrypoint",
      "test/ops/seyeon_pg17_remote_bundle_live_bridge.test.ts :: Se-yeon historical SQL PG17 isolated CI bridge fetches one exact verified migration statement in READ ONLY mode and never logs its bytes",
      "test/ops/seyeon_pg17_remote_bundle_live_bridge.test.ts :: Se-yeon historical SQL PG17 isolated CI bridge keeps Production credentials out of the local SQL execution step",
      "test/ops/seyeon_production_scoped_backfill_governed.test.ts :: Se-yeon scoped Production relationship migration restore is Bash-valid and rejects ordinary local/PR execution before any database or GitHub access",
      "test/ops/seyeon_production_scoped_backfill_governed.test.ts :: Se-yeon scoped Production relationship migration restore isolates manual backfill from ordinary Production migration deployment",
      "test/ops/seyeon_production_scoped_one_shot_20261011.test.ts :: one-shot guarded Production Se-yeon relationship backfill retains production environment protection and controlled GitHub action token",
      "test/ops/seyeon_remote_bundle_pg17_isolated.test.ts :: Se-yeon exact remote historical bundle PostgreSQL 17 rehearsal is syntactically valid Bash and never connected to production deploy"
    ],
    "resolved": [
      "apps/api/src/official-reading-record-http.test.ts :: Official Reading separate Wealth Luna route returns a validated extra narration only from a signed, owned Taegyeom Wealth report"
    ],
    "added": []
  },
  "previousDiff": {
    "retained": [
      "tests/commerce-payment-attempt-authority.test.ts :: commerce payment-attempt authority migration serializes attempt allocation and rechecks idempotency after the parent lock",
      "tests/commerce-payment-attempt-handoff-context-authority.test.ts :: Payment Attempt handoff context authority uses provider_request_id as the handoff identity and excludes transaction identity",
      "tests/governance-gate.test.ts :: [suite]",
      "tests/production-character-roster-read-audit-contract.test.ts :: Production character roster read audit contract uses the governed Production database credentials without mutation permissions",
      "tests/seyeon-r2-h-1670.test.mjs :: R2-H 1670 real forward replay CI-only barrier pins the original source, transaction controls and 1630 role prerequisite",
      "tests/seyeon-r2-h-1680.test.mjs :: R2-H 1680 isolated guest expiry guard proof retains immutable source, internally committed SQL and held prerequisites",
      "tests/seyeon-r2-h-1690.test.mjs :: R2-H 1690 exact COMMIT only in disposable PG17 pins immutable 1690 and the mandatory 1630 role dependency, Owner HOLD",
      "tests/seyeon-r2-h-1700.test.mjs :: R2-H 1700 original Governor receipt pin isolation retains exact source and required Governor table dependency as Owner HOLD",
      "tests/seyeon-r2-h-1710.test.mjs :: 1710 original queue and Worker boundary (Owner HOLD) pins original source, exact role and receipt dependencies",
      "tests/seyeon-r2-h-1720.test.mjs :: R2-H 1720 D-01 original scope bridge (Owner HOLD) pins original source, read-only shape and source-dependency baseline",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory pins exactly 21 source files and nine ordered non-executable Owner review units",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory fails closed on modified migration SQL",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects future dependency, duplicate prerequisite and version swaps",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects omitted 1560 runtime dependency of 1570 observability",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects omitted 1630 executor dependency of 1670 governed Guest lock",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects omitted 1630 executor dependency of 1690 detached worker",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects mutated 1690 role or commit fence even if blob is re-pinned",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects unsafe 1670 transaction-boundary source even if digest is re-pinned",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects missing 1580 Governor rate/ledger dependency of 1700",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects changed receipt trigger source even when blob is re-pinned",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects missing 1690 worker and 1700 pinned-receipt dependencies for 1710",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects altered 1710 worker ACL source even if blob is re-pinned",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects altered 1720 pseudo-PUBLIC assertion even when SQL blob is re-pinned",
      "tests/seyeon-r2-pending-migrations.test.mjs :: R2 held 1520..1720 pending migration dependency inventory rejects changed review-unit order or count",
      "tests/web-auth-guest-bootstrap-cleanup-wrapper.test.ts :: [suite]",
      "test/ci-integration-prerequisite-registration-wait.test.mjs :: frozen-head CI Integration registration race guard allows normal CI more than 3 minutes to publish its required check",
      "test/mobile-android-physical-smoke-readiness.test.ts :: Mobile Android physical smoke build readiness reports the current repository as ready for a standalone no-EAS-credential APK build",
      "test/mobile-dual-platform-export-smoke.test.ts :: mobile M11-A3 dual-platform export smoke runs release preflight before the dual-platform export in Mobile PR CI",
      "test/mobile-push-activation-readiness.test.ts :: Mobile Push activation readiness preflight reports the current repository as structurally valid but externally blocked without operator values",
      "test/mobile-reader-presentation-parity.test.ts :: mobile Saju and Face Reader presentation parity only changes presentation in the Saju calculation/preview and Face photo-stage screens",
      "test/saju-single-project-operator-permit-migration-v1.test.ts :: Single-Supabase dormant DB authority SQL proposal denies generic roles and delegates no direct table DML to consumer",
      "test/saju-single-project-operator-permit-migration-v1.test.ts :: Single-Supabase dormant DB authority SQL proposal requires atomic issued->consumed + same-transaction audit, never activates commerce",
      "test/seyeon-c08h-windows-crlf-docker-regression-v1.test.ts :: C08-H: Windows CRLF shell checkout supported by networkless Docker runner normalizes a nested CRLF Bash fixture in a scratch copy, leaving the source untouched",
      "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable persistently journals all 6 synthetic mock slots before invocation, no prompts or secrets",
      "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable keeps a reservation if a mock crashes, never retries or accepts the same local directory",
      "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable makes a lost journal observation fail closed with no second mock",
      "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable stops after unknown usage; never writes any later reservation",
      "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable rejects pre-existing, symlinked or already-claimed journal roots",
      "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable detects unknown files, tampering and missing manifest, never infers billing status",
      "test/seyeon-cost-c08w-local-fsync-journal-v1.test.mjs :: C08-W fsync journal strictly local and non-billable two simultaneous initializations have exactly one success for one root",
      "test/seyeon-direct-https-production-composition-v1.test.ts :: [suite]",
      "test/seyeon-direct-https-service-launcher-v1.test.ts :: [suite]",
      "test/seyeon-first-zero-direct-https-loopback-host-v1.test.ts :: [suite]",
      "test/seyeon-production-publication-v1.test.ts :: Seyeon Production publication v1 pins the approved artifact bytes and presentation compatibility identifiers",
      "test/web-birth-session-guard.test.js :: web Birth session guard invalidates only the exact rejected active bearer on authoritative 401, not 403",
      "test/web-chat-composer-enter-keyboard.test.ts :: Web chat composer keyboard handling keeps Shift+Enter and modified keys as native text editing, excluding active IME confirmation",
      "apps/web/records-saju-surface.test.ts :: Records Saju history surface discards cached personal Records when browser owner changes, including on locale repaint",
      "test/ops/official-reader-production-staging-hold.test.ts :: Official Reader staged SQL cannot enter ordinary Production deployment skips Reader-only staging, rejects mixed migrations and retains unrelated deployment routing",
      "test/ops/official-reader-production-staging-hold.test.ts :: Official Reader staged SQL cannot enter ordinary Production deployment blocks the ordinary runner before reaching any external DB or Supabase CLI",
      "test/ops/owner-kcp-sandbox-migration-terminator-parity.test.mjs :: anchors the four observed remote-only SQL version pairs to exact repository bytes, without promoting DR gates",
      "test/ops/seyeon-first-zero-function-only-production.test.ts :: Seyeon first zero-source one-shot Production SQL gate blocks concurrent child inserts through FK-parent UPDATE locks before first-zero absence checks",
      "test/ops/seyeon-first-zero-function-only-production.test.ts :: Seyeon first zero-source one-shot Production SQL gate rejects a read-only catalog denial without any DDL or migration repair",
      "test/ops/seyeon-first-zero-function-only-production.test.ts :: Seyeon first zero-source one-shot Production SQL gate does not repair migration history when post-install ACL proof fails",
      "test/ops/seyeon-post-recovery-restore-proof.test.ts :: Se-yeon post-recovery governed backup to real PG17 catalog proof requires exactly six source version/name records without dumping managed SQL history",
      "test/ops/seyeon_managed_owner_comment_order.test.ts :: non-superuser managed function owner COMMENT staging reorders only the closing role revoke, not source SQL or function definition",
      "test/ops/seyeon_pg17_remote_bundle_live_bridge.test.ts :: Se-yeon historical SQL PG17 isolated CI bridge runs only on explicit dispatch or workflow change, without adding a deploy entrypoint",
      "test/ops/seyeon_pg17_remote_bundle_live_bridge.test.ts :: Se-yeon historical SQL PG17 isolated CI bridge fetches one exact verified migration statement in READ ONLY mode and never logs its bytes",
      "test/ops/seyeon_pg17_remote_bundle_live_bridge.test.ts :: Se-yeon historical SQL PG17 isolated CI bridge keeps Production credentials out of the local SQL execution step",
      "test/ops/seyeon_production_scoped_backfill_governed.test.ts :: Se-yeon scoped Production relationship migration restore is Bash-valid and rejects ordinary local/PR execution before any database or GitHub access",
      "test/ops/seyeon_production_scoped_backfill_governed.test.ts :: Se-yeon scoped Production relationship migration restore isolates manual backfill from ordinary Production migration deployment",
      "test/ops/seyeon_production_scoped_one_shot_20261011.test.ts :: one-shot guarded Production Se-yeon relationship backfill retains production environment protection and controlled GitHub action token",
      "test/ops/seyeon_remote_bundle_pg17_isolated.test.ts :: Se-yeon exact remote historical bundle PostgreSQL 17 rehearsal is syntactically valid Bash and never connected to production deploy"
    ],
    "resolved": [],
    "added": []
  },
  "related": {
    "passed": 185,
    "failed": 0,
    "skipped": 25,
    "files": 25
  },
  "luna": [
    {
      "file": "apps/api/src/official-reading-record-http.test.ts",
      "status": "passed",
      "test": "Official Reading separate Wealth Luna route returns a validated extra narration only from a signed, owned Taegyeom Wealth report"
    }
  ]
}
~~~

## Handoff closure re-verification ? 2026-12-02 (latest)

This section supersedes earlier pending-work statements for isolated DB integration. The incoming handoff was older than the actual worktree. The existing Commerce issuance, cancellation, durable worker, encryption, deletion and 14-offer compatibility implementation was preserved rather than recreated. Only the existing PostgreSQL integration test was extended in this continuation.

- Extended the real Commerce purchase scenario to prove rejection before a base purchase exists, rejection with a different specialty's base reading, separation of base/chapter grants in both directions, and denial for another unpaid chapter in both grant resolution and Reader.
- The chapter purchase now exercises authenticated provider ingress as the first issuance, followed by subject-owned and provider replays. The nine base purchases retain the subject-owned first-issuance path. A first trial supplied a provider transaction ID before it was bound and correctly failed closed (23 passed, 1 failed). The test now explicitly asserts that rejection and uses the established authenticated request-only contract for first issuance; no payment authority or production code was weakened. Once verified, the request and transaction IDs can both be used for replay.
- Fresh isolated PostgreSQL runner: 24 passed, 0 failed, 1 child-only skip, exit 0; all 10 required actual process-termination checkpoints, additional pre-dispatch kill, database restart, budget/cost reconciliation, key rotation and deletion passed. All 14 legacy reopen markers and 10 new verified purchase markers observed in the final log. No provider network call or live payment.
- Legacy offers (individual DB access checks): career, business, wealth, relationship, year, month, first-counterpart, additional-counterpart, relationship-plus-first, career-economy, basic, basic-year, basic-month, basic-year-month: PASS each. This proves the existing DB archive/Reader authority with synthetic legacy records, not deployed UI or real customer data.
- New purchase issuance: wealth, business, career, academic, romance, marriage, interpersonal, family, health base and wealth.acquire chapter: PASS each. No unsupported product is released; no official engine output is synthesized as official.
- Relevant regression selection from the fresh full JSON: 26 files, 188 passed, 0 failed, 25 isolated opt-in skips; this includes the previous 185-test selection plus the three production records method tests. The separate isolated PG run executes the opt-in scenarios.
- Full Vitest: 9,877 passed, 57 failed, 240 skipped, 5 suite-load errors separately; exit 1 due to existing failures. Exact path/full-name comparison against the previous final run: 62 retained failure identities, 0 added, 0 resolved. Against original DB baseline: 62 retained, 0 added, 1 resolved (the original signed-owned Wealth/Luna 503 case). Both explicit Luna HTTP cases pass; the 14-case official-reading-record HTTP suite passes. The exact retained identities are in the previous comparison above; fresh raw and comparison JSON files are identified below.
- Separate character research: optimization 170/174, runtime lab 39/42, total 209/216. Same seven failure locations as before: gepa-linked-synthetic-final:92, yeoul-private-holdout-preflight:91, yeoul-private-source-intake:96 and :116, yeoul-quality-offline:105, :126 and :145; Windows private-directory permission/symlink constraints. No failure expectation or test suppression changed.
- TypeScript all workspaces, root build, Web production build, git diff --check: exit 0. Branch and HEAD unchanged; 16 tracked modified and 57 untracked paths, no staged changes. Earlier dirty work retained. No production engine, pricing, release or operational changes. No commit, push, merge, deploy, production database or key access.
- Technical documentation checked: PostgreSQL 17 transaction atomicity (https://www.postgresql.org/docs/17/tutorial-transactions.html), Node 24 child-process termination (https://nodejs.org/download/release/latest-v24.x/docs/api/child_process.html) and authenticated encryption (https://nodejs.org/download/release/latest-v24.x/docs/api/crypto.html). Local runtime Node v24.20.0.
- Raw evidence in Windows TEMP: myeongha-db-handoff-reverify-pg.log (initial failed trial), myeongha-db-handoff-final-pg.log, myeongha-db-handoff-final-vitest.json, myeongha-db-handoff-final-comparison.json, myeongha-db-handoff-final-{vitest,character-optimization,character-runtime-lab,typecheck,build}.log. Web build command exited 0; log path has a Windows colon (alternate data stream), so the process exit record is the authoritative fresh evidence.
- Disposition: isolated DB integration verified, ready for parent review and Web/Mobile implementation using held contracts. Existing unrelated regression failures remain disclosed. Production migration/public checkout, real signed engine availability, production key store and backup-erasure controls, actual paid provider evaluation and release remain HOLD; none was authorized here.
