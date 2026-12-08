# MyeongHa V1.1 user integration final closure ? 2026-12-04

> Current product authority (2026-12-05): [approved pricing and period](../SAJU_V11_PRODUCT_PRICING_AND_PERIOD_POLICY_20261205.md). Prices and periods are decided; the historical test below did not authorize them or operational activation.

## Scope and release disposition

Production issuance and sales remain HOLD. Service HEAD 66cb4af9cda11a2554660e0e897febdd537c676e, branch codex/myeongha-narrative-contract-20261201. Engine pin f60bc9b43cef4bae609bce3f5f0d4dc25c06d800 remains unchanged. No v3 substitution, engine research, production database, customer issuance, paid AI call, price or period approval, deployment, commit, push or merge. All UI and PG tests use isolated synthetic records.

Inherited documents read: saju-expert-v11-user-integration-release-readiness-20261204.md and saju-expert-v11-official-service-foundation-verification-20261203.md. Earlier 49 user-flow checkpoints remain historical evidence, not a new run. Prior Web 14 offers/33 components and prior Android 0/14 are retained as the baseline.

## A. Root cause and narrow compatibility fix

Actual Android failure reproduced in the isolated PG17 legacy fixture: API returned HTTP 200 and completedAt = 2026-12-03 18:23:11.565896+00; the native shared Records client threw API_RECORDS_RESPONSE_INVALID / Records Official Reading completedAt is invalid. The same actual API snapshot rendered in Chrome. This confirms the runtime-specific timestamp parse failure, not a failed grant or source proof. Before-fix diagnostic log: local TEMP myeongha-v11-closure-diagnostic-retry.log. Diagnostic screenshots/XML retained in evidence/saju-expert-v11-user-integration-final-closure-20261204/legacy-diagnostic-retry/.

The shared Records parser now recognizes explicit PostgreSQL and ISO date/time/offset formats by calendar fields, validates real Gregorian day and explicit offset and 1?6 fractional digits, rejects malformed or timezone-less values, and returns the original byte-identical timestamp string. Mobile timeline sorting uses validated timestamp order rather than permissive implementation-dependent Date.parse. Server-issued microseconds and timezone are not rewritten; database cursor order is unchanged. Official product response version, snapshot identity, owner/grant checks, hash, source/proof, and error rejection are unchanged. The new approvedComponent projection validates exact component/domain membership; yearly and monthly archived records use their actual approved temporal labels, with fallback for historical records without a component. No stored readings transformed.

Native Reader error/live-region semantics and labels, locale metadata presentation and narrative accessibility names/TOC identifiers were improved without reconstructing bodies. Existing source remains Korean; stored content is not translated. A directly relevant baseline Web cached-owner source assertion failed only because the checked-out source had CRLF. The assertion's exact expected control flow is present after read-only LF conversion; the test's text loader now normalizes line endings without changing expected behavior. No authorization guard removed.

Focused Records/timestamp/locale/service tests: 31/31; focused Web Records cache/official Reader proof/grant/mobile owner isolation: 32/32. These are not actual device run counts. First post-fix Android compatibility record and basic package actual UI confirmed; full component counts are recorded in subsequent verification section.

## G. Baseline failure impact

Prior baseline 9892 passed, 57 failed assertions, 5 suite load/setup errors, 245 skipped. The exact 62 failures were classified in evidence/baseline-failure-impact.json under this closure's evidence directory. P0: payment attempt/receipt and operator permit/session/record owner boundaries, cannot be waived for release. P1: immutable migration/publication pins, missing governance/mobile CI workflows, HTTPS staging and operational guards, journal/unknown-cost proof, user-facing static presentation. P2: research/host-only cases that need supported Linux/CI replay. Actual Windows missing tools, invalid double-drive URL paths and filesystem permissions are distinguished from missing CI files and potentially portable contract failures.

Read-only LF hash verification: all 21 pinned R2 migrations match the expected Git blob digest after CRLF->LF conversion (0 match raw checked-out bytes), the character publication artifact and four KCP migration SHA256/byte-size expectations match LF exactly. This proves the observed byte drift is checkout line ending drift for those files, not changed SQL content; do not modify or repin the protected migrations. The other test contracts still require independent verification; do not auto-exempt merely because they were baseline failures. Evidence r2-lf-pin-check.json, read-only-lf-hash-check.json and baseline-failure-impact.json.

## Remaining release gates

V3 final signed engine contract, approved actual-model quality and cost evaluation, actual operating KMS/backup and payments, iOS runtime, and any remaining actual user-surface gaps listed below. AI evaluation 44-case manifest and individual file digests were verified 44/44; no provider call performed. No authorization required for remaining local tests. Release HOLD remains.

## B. Actual legacy Web and Android compatibility matrix

All 14 offers and 33 constituent official archive records rendered in both Chrome and Android Expo/Hermes from the same isolated PG17 fixture. Each Android record was checked against its unique synthetic body marker in a fresh UIAutomator XML plus PNG.

| Offer | Exact component records | Web | Android |
|---|---|---:|---:|
| additional-counterpart | compatibility | 1/1 | 1/1 |
| basic | business, career, relationship, wealth | 4/4 | 4/4 |
| basic-month | business, career, month, relationship, wealth | 5/5 | 5/5 |
| basic-year | business, career, relationship, wealth, year | 5/5 | 5/5 |
| basic-year-month | business, career, month, relationship, wealth, year | 6/6 | 6/6 |
| business | business | 1/1 | 1/1 |
| career | career | 1/1 | 1/1 |
| career-economy | business, career, wealth | 3/3 | 3/3 |
| first-counterpart | compatibility | 1/1 | 1/1 |
| month | month | 1/1 | 1/1 |
| relationship | relationship | 1/1 | 1/1 |
| relationship-plus-first | compatibility, relationship | 2/2 | 2/2 |
| wealth | wealth | 1/1 | 1/1 |
| year | year | 1/1 | 1/1 |

Evidence: legacy-matrix-verified.json and legacy-matrix/native/*.xml, *.png. The 33-component matrix has no per-record errors. Records list-to-reader, reopen, and process restart were confirmed. Actual refund returned HTTP 200 and subsequent archive read 404. The enclosing 20-minute runner timed out during the post-refund native restart, so the entire scenario is NOT recorded as passed. Native refund/other-account checks require separate confirmation. The five initial locale captures confirm the archive body remains readable but not all requested language switches: English capture still Korean and Chinese captures retained Japanese labels. A stricter locale-selection check is required; those five captures are not counted as five localized UI passes.

## C. Latest database replay

Existing isolated PostgreSQL tests 24 passed, one opt-in skipped; exit 0. V1.1 isolated PG pair issuance/recovery, restricted role checks and erasure representative test passed (one selected, 26 skipped); exit 0. Evidence pg-final.log and roles-final.log.


## Residual service verification update (2026-12-04, 11:06 KST) ? PARTIAL, HOLD

Current workspace HEAD 66cb4af9cda11a2554660e0e897febdd537c676e; branch codex/myeongha-narrative-contract-20261201. Separate engine pin remains clean at 1645af4aa896337d53aab88da3ff325182b4a9e0 (runtime 8325bc1be0d8e5a867b118d24aaa84bef7a8710e). No engine edits or service commit/push/merge/deployment.

Evidence: docs/operations/evidence/saju-expert-v11-v3-residual-final-20261204/residual-summary.json, targeted-final-vitest.json, current-pg-regression.log, ai-integrity.json.

- Android relaunch: compared three actual failure XML captures (two v2, one v3) with successful v3 Reader XML. All three failure captures show Android SystemUI notification shade, not the Expo app. Earlier restart logs show actual PID changes and an Expo headless loader initialization error in one later attempt. The notification overlay proves a test observation issue but does not independently prove app/session recovery. Isolated v3 browser runner now recognizes the app/notification/other windows, collapses only a confirmed notification shade, refuses to scroll other UI, waits without scrolling during initial navigation, captures restart diagnostics, and uses a new evidence directory. Three classification tests on captured data passed. Shared Android/v2 test runner and app/authentication code were not changed while the separate Metro session was active. Full live retest not executed.
- Pair role isolation: v3 projected source now explicitly rejects cross-role evidence, mismatched person/revision/snapshot metadata, duplicate references, missing directional slots, and unsupported independent directional meaning. Identical calculated snapshots are permitted for distinct people/revisions. New tests cover role identities, malicious substitutions, unsupported directional upgrades and historical version routing. Directional slots remain withheld when independent meaning is unsupported by the selected-chapter public contract. No interpretation rules changed. These are synthetic/stubbed contract tests, not actual signed two-person service or Android Reader validation.
- Period and records: tests cover 329 product/relationship/duration combinations; productionAllowed and maySell remain false. New jobs choose v3 and historical v2 is read without regeneration in stubbed routing tests. Actual mixed-record DB and Android rerun remains required.
- Current lightweight Vitest: six files, 19 passed, 0 failed, 49 opt-in skipped, exit 0. Separate Android captured-XML node:test: 3/3 pass. Do not sum into a full regression. Actual isolated PostgreSQL baseline: 24 passed, 0 failed, 1 skipped, exit 0 (41.15 s test duration); includes real generation-child crash and reconciliation cases on the existing service path, not v3 engine or archive partial-commit crash boundaries. Fixture removed. AI SHA256 and byte length 45/45; provider calls 0. Git diff --check exit 0. Earlier full Vitest/typecheck/build/export numbers are historical, not a new final baseline.
- Resource blocker: host free RAM sampled 2,820,256 KiB at 10:50, 1,744,808 KiB at 11:05, and 1,159,508 KiB at 11:06 (31.94 GiB total). Temporary drive free approximately 14.06 GiB. v3 requires at least 8 GiB free RAM and 12 GiB free temp disk to start, and 4 GiB/10 GiB throughout; retain additional headroom for DB storage, WAL and replay. Existing emulator/Metro, MotionBook and Postiz workloads were not stopped. 120-month service run not initiated; both single wealth.invest and married marriage.conjugal remain unverified at 120 months. Engine-only historical benchmarks are not service capacity evidence. Actual v3 generation/partial-save/DB restart/artifact-status crash boundaries not run because engine guard cannot pass. Full latest regression and all-platform builds/exports not executed under contention and low free memory. No resource limit reduced.
- AI: original 44 and added 12-month v3 fixture retained unchanged; existing offline 9-character plan preserved. No paid AI, payment, operational DB, keys, official customer issuance or deployment. Official issuance remains 0/34, sale HOLD.

Final acceptance: incomplete. Pending exclusive Android real restart and remaining screen/security cases, actual paired v3 proof and signed Reader, resource-protected v3 crash-boundary matrix, 120-month service encryption/replay, latest full regression/character tests/typecheck/build/exports. Do not use prior or concurrent pass counts as the final current-space baseline.


## Retry verification update (2026-12-04, 16:39?17:08 KST) ? PARTIAL / HOLD

Current service HEAD and detached engine pin unchanged. No engine edits, commits, pushes, production writes, real payments or paid AI calls. Resource guards unchanged. Temporary storage for this run was redirected only for the local test processes to D:/myeongha-v3-test-temp-20261204; other workloads and their settings were not changed.

- Real v3 PG17.11 short replay: EXIT 0, one selected test (26 opt-in skipped), actual marriage base, married-couple marriage.conjugal and wealth.invest. All one month. Pair: 21 evidence entries, 4 units, 73 selected packets of 443 total, 121990 selected bytes, maximum packet 131024 bytes; raw 35,586,791 bytes, compressed native raw 3,474,879 bytes, encrypted file data 18,115,628 bytes. Generation 7.35 s, full verification 2.79 s, storage 3.78 s. Signed target field restored in separate child, role separation guard exercised in real selected projection and narrative consumption, pair revocation and account erasure passed. Independent directional verdict not exposed by current public chapter contract; withheld slots are not invented judgments. This does not establish native Android pair Reader/restart. Logs retry-pg-v3-short.log and summary in the new evidence folder.
- Android v3 UI rerun: verified and reused existing Metro for the same project if reachable; code changes restricted to the v3-specific test runner. Actual Web login, 9/34/8 catalog and birth profile, purchase passed. Worker refused with EXPERT_V11_V3_RESOURCE_PREFLIGHT before wealth generation; full UI exit 1. This run did not reach Android process restart. Original UI evidence remains separate; no claim of app restart fixed.
- Actual crash-boundary harness implemented in isolated worker/engine launcher and PG fixture runner, including real process kill during generation, partial committed archive + DB restart, archive commit, artifact commit, Reader deny/reuse checks. New stage marker and checkpoint instrumentation compiled and exercised by the full default regression only; no actual crash-mode execution certified. Existing incomplete reserved attempt fails closed (held), not automatic regeneration. The short PG pass occurred before this new crash instrumentation, not an actual test of it.
- Latest full Vitest: 9,922 passed, 56 pre-existing failed, 5 pre-existing suite errors, 289 skipped, 1,311 test files, exit 1. Exact failure identifiers and suite identifiers compared against prior 9,908/56/5/289 result: 0 new failures, 0 new suite errors, 0 resolved. Do not add isolated PG counts to this total. Separate character research 209/216, seven failures, no skipped (exit 1). Full npm workspace typecheck, root TypeScript build, Web build, Android and iOS Expo exports exit 0. No fresh Android runtime result implied by export.
- Resource constraint: initial free RAM ~9.1 GiB, short PG test completed, simultaneous UI/DB/worker fell below existing 8 GiB preflight; final observed free RAM ~6.57 GiB. C drive ~11.90 GiB free, D drive ~134 GiB free. D temp use does not move PG Docker data from C. Do not lower 8/4 GiB RAM or 12/10 GiB temporary disk thresholds. 120-month single and married pair actual service load unrun; additionally need enough headroom for encrypted DB/WAL and full replay. No attempt made under unsafe capacity. No forced stop of unrelated workloads.
- Original AI evaluation files preserved. See retry-summary.json for exact SHA verification and resource snapshot. Operational issuance 0/34, sale HOLD. Pending actual Android restart/screen accessibility/denials, actual independent directional evidence consumption and native Reader, actual v3 process/DB crash matrix, 120-month service load and commercial/operational approvals. Latest full regression/build baseline now recorded; do not equate zero new failures with all-green.

## 2026-12-04 18:32 KST 단일 통합 검증 인수 및 후속 증빙
최신 단일 실행 채팅의 상세 기록: [saju-expert-v11-unified-final-verification-20261204.md](saju-expert-v11-unified-final-verification-20261204.md). 기존 결과와 신규 결과를 합산하지 않는다.
- 기존 5/5 암호화 저장 성공 증빙 유지. 기존 시험 DB 종료 정리로 실제 자료 재사용 불가하여 필요한 동일 5건만 재생성했다. 신규 실제 5/5 암호화 저장, 평문 0, 중복 0. 엔진 종료 뒤 Android 시험 실행.
- Android 재실행 후 로그인·보관함·기본/심화/양자 열람 및 권한 회수/동의 회수/삭제 후 차단 확인. 최초 홈 화면 체류와 한 번 재시도 성공 별도 기록. 실제 4개 언어 확인, 일본어 기대 문자열 오류 때문에 전체 exit 1. 검증 도구 수정 후 일본어 재검증 미완료. 확대/스크린리더/생성 중 복원 등 미검증 항목 존재.
- 양자 실제 Web/Android 양방향 표시·역할별 근거·동의 회수 결과는 확인했으나 현재 v3 선택 계약에서 독립 방향별 판정은 유보한다. 독립 엔진 수정하지 않음.
- 실제 v3 생성 종료, 부분 저장 종료와 PG 재시작, 원본 저장 직후 종료, 해설 저장 직후 종료 4개 경계 복구 및 개인정보 삭제 시험 exit 0. 쓰기 트랜잭션 도중 별도 DB 재시작 미검증. AI 자료 45/45 무결성 재확인.
- 120개월 단일 및 양자 서비스 부하 최종 결과는 아직 미확정. 발급·판매 HOLD, 공식 발급 0/34 유지. 운영 변경/유료 호출/커밋/푸시/배포 없음.

## 2026-12-05 단일 120개월 최종 결과 및 평가 승인
실제 단일 wealth.invest 120개월 격리 PG 통합 시험 exit 0 (unified-long-single.log). 서비스 경로 1,449,341ms, 실제 생성 675,839ms, 원본 검증 171,784ms, 암호화 저장 119,321ms, 선택 조회 1,357ms, DB 디스크 복원 44,497ms, 독립 재검증 407,343ms, Reader 19.3ms. 원본 2,886,312,960 bytes, 분할 전달 636,865,746 bytes, 암호화 JSON 1,134,354,472 bytes, 13,175 파일, 9,097 선택 패킷 중 77개 조회. 엔진 최대 RSS 4,086,564KiB, 재검증 5,796,648KiB, 서비스 368,356KiB. 저장본 복원 후 파일 집합 해시 일치, 임시 자료 정리, 권한 차단·개인정보 삭제 확인. 임시 디스크 사용량은 전달 자료 크기이며 연속 샘플 최대값은 아님. 단일 시험 재실행 금지. 양자 120개월은 독립 실행 시작(unified-long-pair.log), 결과 미확정.
사용자 2026-12-05 시험 목적 유료 AI 호출 승인. 실제 호출은 안정성 검증 이후, 합성 자료 한정, 비용 상한·호출 수·자격 증명 확인 후 수행. 운영 발급/판매 HOLD 및 실제 고객 데이터 외부 전송 금지 유지. 공식 DeepSeek 가격(2026-12-05 조회, https://api-docs.deepseek.com/quick_start/pricing/): Flash peak miss $0.30/hit $0.006/output $1.20, Pro $1.32/$0.044/$3.96 per 1M tokens, 비혼잡 시간 절반. 기존 45개 2모델 90회 계획의 보수적 예약 총 $11.4277194는 미분할 자료 추정치, health.time 분할 및 실제 최소화 payload 확인 후 재산정 필요. 아직 유료 호출 0.
