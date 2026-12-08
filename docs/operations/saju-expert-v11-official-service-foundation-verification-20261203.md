# MyeongHa Saju Expert V1.1 service foundation

## Disposition

**Production issuance and sales remain HOLD.** Service HEAD is `66cb4af9cda11a2554660e0e897febdd537c676e`. The clean pinned engine checkout reports `f60bc9b43cef4bae609bce3f5f0d4dc25c06d800`. The starting service worktree contains tracked and untracked work. A local file-hash inventory was taken before edits.

## Source and authority

- Existing service evidence: [V1.1 adapter](saju-expert-v11-service-adapter-verification-20261203.md), [official V1 engine boundary](saju-engine-official-handoff-execution-20261201.md), [narrative generation](saju-narrative-generation-verification-20261202.md), [DB finalization](saju-narrative-db-finalization-verification-20261202.md), and [user surface](saju-narrative-user-surface-verification-20261202.md).
- Pinned engine: [execution handoff](https://github.com/gycha0109-beep/Saju/blob/f60bc9b43cef4bae609bce3f5f0d4dc25c06d800/docs/research/expert-v1-1-official-service-execution-handoff-2026-12-03.md) and [product handoff](https://github.com/gycha0109-beep/Saju/blob/f60bc9b43cef4bae609bce3f5f0d4dc25c06d800/docs/research/expert-v1-1-product-service-handoff-2026-12-03.md). Both were read from the local pin.
- Delivery v2 calls the synthetic handoff, which requires `mode=synthetic_validation` and `monthCount=1`. The engine's separate 120-month run is inherited research evidence. V1 annual and monthly purchases use the separately signed two-window temporal calendar and their historical offers. There is no approved V1.1 production delivery period.
- Starting service baseline reported by the adapter: 9,886 passed, 57 failed, five separate suite load errors, 243 skipped, PG 24/24 and adapter selection 15/15. These are inherited counts until fresh runs are recorded.
- The local executable reports PostgreSQL 17.11. Docker is absent from the current command path. No hosted database or provider connection is used.

## Tested milestone 1 — engine source, consumption, and synthetic Reader

The opt-in Vitest matrix passed 2/2 using the pinned checkout, with an exact-path, process-local Git trust override for the sandbox account. The first engine-backed run exposed structured rule references in the native catalog. The contract now preserves those typed objects and the rerun passed.

One actual single-person delivery covered all 34 chapter selections. MyeongHa independently selected, rendered, validated, encrypted and reopened 9 base artifacts (63 sections) and 34 deep artifacts. The eight bounded approvals preserved their registry limits. Selected outputs included established, limited, conditional-or-conflicted, withheld and not-established results. Missing/tampered packets and invented output were rejected. This matrix used one batch engine execution, with 43 separate service selections and generations.

| Measure | Observed |
|---|---:|
| Engine generation including prepare | 15.95 s |
| Full raw/packet verification | 4.01 s |
| Raw archive | 128,026,752 bytes |
| Packet count / largest packet | 3,310 / 130,881 bytes |
| Peak process RSS | 1,853,264 KiB |
| Base selection bytes | 71,814–123,352 |
| Base selection through decrypt | 31.7–77.4 ms |
| Deep selection bytes | 14,190–1,255,519 |
| Deep selection through decrypt | 7.9–3,903.1 ms |

These timings use in-memory packet lookup, including an unusually large `health.time` selection with 2,131 packets. The largest encrypted artifact JSON was 109,134 bytes. This measurement includes synthetic templates, with no external provider, DB storage or production approval. The raw log is in local TEMP as `myeongha-v11-foundation-matrix.log`. Actual PG 17.11 remains unverified at this point. The native installation lacks `share/postgres.bki`, its initializer also reported a restricted-token error, and WSL access was denied.

## Tested milestone 2 — selected pair, signed issuance and encrypted archive

An actual one-month `romance.develop` engine run passed the selected pair test. The service produced both ordered directional sections and checked their role-scoped catalog references. It rejected a changed signed user and a changed grant. The old archive reopened with a rotated keyring, and missing, wrong and tampered keys or ciphertext failed closed. A scoped encrypted store fixture backed these checks. The PostgreSQL candidate was not applied during this test.

The pair produced 355 packets (maximum 6,312 bytes) and 96,477,256 raw bytes. Split storage held 507,679 bytes of encrypted packet JSON and 10,895,312 bytes of encrypted raw parts for a 6,127,525-byte gzip stream. The selected narrative loaded 169 packets and no raw chunks. The full legacy-style gzip bundle was 6,187,909 bytes. The test separately restored a selected exact source field through the raw archive. A first timing run overlapped the full test suite, and its 67.14 s replay measurement includes decryption, a raw restore and native graph decoding. Its 635 ms whole-bundle measurement includes only decompression and byte comparison, so they are not a latency comparison. Local TEMP evidence: `myeongha-v11-foundation-pair.log`.

## Implemented service and database boundaries

- The V1.1 consumption version preserves native states, scope, the seven base sections, panel and claim references, exact value hashes and paths, source conditions and chart identity. The Korean synthetic writer renders selected units and native limits. Its deterministic validator replays the exact render, including citations and wording. The Reader authenticates the signed artifact scope and reads the encrypted body independently of the engine job.
- The signed V1.1 issuance and archive manifest bind the pinned engine and delivery, verified raw hash and engine receipt, configured issuer and engine trust, exact Commerce record, receipt, grant, user, reading, product, immutable revisions, consent, period, attempt, plan, render, grounding, artifact and edition. Isolated test trust is pinned at composition. The production trust registry is empty.
- Candidate 2580 adds a private queue, encrypted manifest, individually encrypted hash-addressed packets, separate compressed raw archive, independent artifact, and synthetic dispatch journal. Packet lookup begins from a verified selection and loads only referenced packets. Exact value inspection and full audited replay open the raw archive explicitly. One transaction publishes complete archives, and immutable content rows reject updates. Addressability is scoped to the job with authenticated encryption bound to the manifest scope. The existing 2570 archive and V1 formats keep their existing Reader paths.
- The isolated HTTP edge authenticates and queues a bounded request, returning job state. The independent worker renews authority at storage and dispatch boundaries. PostgreSQL admission caps the queue at 32 and a database lock gives one active engine slot. A leased job can recover a completed archive. An ambiguous synthetic dispatch stays held, and a committed artifact can settle and complete without another dispatch. This path has no paid provider adapter. The V1 unknown-cost ledger remains separate.
- Pair admission requires an eligible chapter and declared context, an immutable target copy matching an independent counterpart's own revision, a distinct active member, and current consent. Reader access rechecks current purchase and consent. The erasure linkage removes the affected reports and both archive representations while detaching observed and unknown synthetic dispatch audit rows.

## Database execution status

`node scripts/local/run-narrative-postgres-integration-v1.mjs --expert-v11-foundation` selects the representative actual purchase → HTTP queue → spawned engine worker → split archive → signed issuance → encrypted Reader scenario. It compiles the subprocess entry point and selects candidate 2580 only for the disposable PG 17.11 fixture. The scenario includes successful single and pair flow, lease expiry, duplicate POST, actual child termination at archive and dispatch boundaries, database restart, key rotation, purchase and consent revocation, and account erasure. The legacy runner with no flags and the earlier `--expert-v11` route remain separate.

Fresh runs of all three PostgreSQL entry paths stopped at `spawnSync docker ENOENT`. The native PostgreSQL alternative also could not start a disposable cluster. Candidate 2580, actual purchase/Reader flow, real process-kill/DB restart, revocation, DB erasure, and the 24/24 PG and 14 historical Offer checks remain unverified in this execution. The inherited PG baseline remains historical evidence. The documented local fixture and recovery code must be exercised on a host with the cached Docker PostgreSQL 17.11 image.

## Additional checks

- Existing pinned adapter/canonical service selection passed 15/15. A separate read-only pinned engine benchmark on the one-month nine-domain fixture measured 4.42 s preparation and 13.53 s product execution, with 34 chapters, 947 claims and peak RSS of 381,716 KiB. That benchmark excludes delivery packaging and archive verification and ran under concurrent test load.
- Root TypeScript and builds, Web production build, Android/iOS export, and the 19 focused Wealth/Luna and production Reader tests ran locally. The related source/crypto/Reader selection passed 39 cases with two engine opt-in skips. No deployed app, provider, or device runtime was exercised by these checks.

## Regression against the adapter baseline

| Run | Passed | Failed assertions | Suite load/setup errors | Skipped |
|---|---:|---:|---:|---:|
| Adapter baseline | 9,886 | 57 | 5 | 243 |
| Initial concurrent run | 9,881 | 63 | 5 | 244 |
| Full follow-up, four workers and a 30 s runner timeout | 9,888 | 57 | 5 | 245 |

The follow-up compared exact normalized file and full test names. All 62 inherited failure identities matched, with zero added and zero removed. The initial run overlapped builds, exposed six extra failing identities, and focused reruns reproduced five-second timeouts on file-walking or Git fixture tests. The full follow-up restored the baseline failure set without a test expectation change. This remains a nonzero full-suite result. Suite errors are counted from the suite error message, including three OpenSSL failures whose skipped cases are already discovered. Raw results and identity sets are in local TEMP as `myeongha-v11-foundation-regression-final.json` and `myeongha-v11-foundation-failure-comparison-final.json`.

The final focused foundation sweep passed 4/4, including immediate production HTTP HOLD, the signed pair/keyring test, and the full batch of synthetic narratives. The final pair capture used 169 packet lookups at 435 ms, 16.85 s for raw restore plus exact field decode, and 188 ms for whole-bundle decompression alone. These operations have different work and were run while other local checks were in progress.

## Tested milestone 3 — independent engine selection per product

With `MYEONGHA_EXPERT_V11_VALIDATION=explicit-local-only` and `MYEONGHA_EXPERT_V11_SELECTED_MATRIX=explicit-local-only`, the matrix passed all 43 separate one-month engine requests. Each of the nine base requests selected only that domain's chapters, and each of the 34 deep requests selected exactly one chapter. Each result was verified, generated, encrypted and reopened. The deep set covers 19 existing and 15 new chapters, including all eight bounded ones. Established, limited, conditional-or-conflicted, withheld, and not-established artifacts were produced. The matrix took 503.47 s, including its batch comparison setup. Peak process RSS was 2,509,000 KiB.

| Base selection | Generate, s | Verify, s | Raw bytes | Packets | Selected bytes | Encrypted artifact bytes | End to end, s |
|---|---:|---:|---:|---:|---:|---:|---:|
| Wealth | 8.05 | 4.19 | 90,291,782 | 171 | 71,814 | 6,154 | 12.28 |
| Career | 8.09 | 2.43 | 96,772,801 | 245 | 100,313 | 8,558 | 10.58 |
| Business | 7.75 | 2.47 | 91,365,835 | 214 | 90,058 | 7,902 | 10.29 |
| Romance | 6.48 | 2.06 | 87,094,117 | 131 | 86,636 | 6,686 | 8.57 |
| Interpersonal | 6.74 | 2.53 | 91,242,723 | 200 | 103,962 | 7,026 | 9.33 |
| Marriage | 7.64 | 2.77 | 87,236,465 | 138 | 82,756 | 6,330 | 10.51 |
| Family | 6.65 | 2.26 | 86,883,203 | 217 | 123,351 | 8,262 | 9.01 |
| Health | 7.84 | 3.10 | 91,868,165 | 2,361 | 96,891 | 6,998 | 10.97 |
| Academic | 10.11 | 2.46 | 95,937,009 | 214 | 103,461 | 6,470 | 12.64 |

Deep ranges were 5.56–11.65 s generation, 1.89–4.83 s verification, 86,255,915–91,717,024 raw bytes, 102–2,226 total packets, 27–2,131 selected packets, 10,267–1,254,865 selected bytes, 1,034–109,134 encrypted artifact bytes, and 7.49–15.83 s end to end. The 43 tests use direct in-memory packet lookup and concurrent local test load. Storage and worker latency against PostgreSQL remain unmeasured. Local TEMP evidence: `myeongha-v11-foundation-selected.log`.

The final worktree check retained HEAD and the empty index. The pre-edit hash inventory found no changes to 229 of 232 existing dirty paths. The three intentional in-place extensions were the pinned adapter types, the existing PostgreSQL fixture, and its local runner. The pinned engine checkout remained clean. Git diff and new-file whitespace checks passed.

The final targeted assertion reruns passed. The selected pair fixture wrote its manifest, every packet, every raw part and its Reader artifact under the rotated active key, while the same keyring still reopened the original key's ciphertext. The old and new writes were tested in memory. The final pair run measured 7.75 s generation, 2.50 s verification, 79 ms for 169 packet lookups, 1.45 s for raw restore plus exact field decode, 127 ms for whole-bundle decompression, 13.85 s total and peak RSS of 1,511,876 KiB. Local TEMP evidence: `myeongha-v11-foundation-final-assertions.log` and `myeongha-v11-foundation-rotation-final.log`.

## Reproduction

`MYEONGHA_EXPERT_V11_ROOT` may point to another clean checkout of the same pinned SHA. The opt-in suite uses the existing build of that checkout.

```powershell
$env:MYEONGHA_EXPERT_V11_VALIDATION = 'explicit-local-only'
$env:MYEONGHA_EXPERT_V11_SELECTED_MATRIX = 'explicit-local-only'
$env:NODE_OPTIONS = '--max-old-space-size=8192 --expose-gc'
node node_modules/vitest/vitest.mjs run saju-expert-v11-foundation --maxWorkers=1
node scripts/local/run-narrative-postgres-integration-v1.mjs --expert-v11-foundation
node scripts/local/run-narrative-postgres-integration-v1.mjs
```

## 2026-12-04 Academy host PostgreSQL follow-up

Supersedes the earlier isolated-sandbox Docker availability limitation. The Academy Desktop Commander host has a working local Docker Desktop context and cached PostgreSQL 17.11 image. All runs use a uniquely named disposable fixture, loopback-only publication, and synthetic purchase evidence and keys. No operating database was accessed.

First foundation PG attempt: purchase, lease/worker exclusion, partial archive rollback and committed archive were reached; restart failed with EXPERT_V11_RESTART_UNAVAILABLE. The fixture runner now explicitly selects a free loopback port and binds it for the container lifetime; restart waits for in-container readiness and checks the same port. This changes fixture infrastructure, not engine or production authority.

Second actual foundation PG run: exit 0, 1 representative integration scenario passed, 26 nonselected tests skipped; test 67.559 s, overall Vitest 69.44 s. Logged EXPERT_V11_FOUNDATION_PG_PAIR_AND_RECOVERY_PASS, EXPERT_V11_FOUNDATION_PG_ERASURE_PASS, PG_INTEGRATION_EXIT=0. Actual signed pair romance.develop and single wealth base issuance, encrypted independent Reader, duplicate request, partial archive transaction rollback, completed archive reuse after DB restart, process termination before/during dispatch and after artifact/cost settlement, unknown-dispatch hold, old/new key behavior, consent and purchase revocation, account deletion and detached synthetic dispatch records were checked. Romance base deliberately remained held after unknown dispatch; it was not counted as a successful issuance. The 14 legacy offers were reopened during fixture initialization. The prior full PG regression is separately exercised.

### Per-product scope (contract vs PG issuance)

All 43 independent selections used the real pinned one-month engine, synthetic writer, validator, encryption and independent Reader. A PG pass below means a representative actual PG-backed synthetic issue and read, not production approval. The pair source linkage for all 34 chapters is inherited from the adapter; pair narrative generation here is representative, not a 34-pair product claim.

| Product | Selected source | Synthetic generated / validated / encrypted / read | PG issuance | Production | E2E seconds |
|---|---|---|---|---|---:|
| wealth base | PASS | PASS | PASS (single) | HOLD | 12.28 |
| career base | PASS | PASS | not exercised | HOLD | 10.58 |
| business base | PASS | PASS | not exercised | HOLD | 10.29 |
| romance base | PASS | PASS | held (dispatch) | HOLD | 8.57 |
| interpersonal base | PASS | PASS | not exercised | HOLD | 9.33 |
| marriage base | PASS | PASS | not exercised | HOLD | 10.51 |
| family base | PASS | PASS | not exercised | HOLD | 9.01 |
| health base | PASS | PASS | not exercised | HOLD | 10.97 |
| academic base | PASS | PASS | PASS (single, second member) | HOLD | 12.64 |
| wealth.acquire | PASS | PASS | prior archive only; V1 bridge held | HOLD | 10.02 |
| wealth.accumulate | PASS | PASS | not exercised | HOLD | 8.85 |
| wealth.manage | PASS | PASS | not exercised | HOLD | 8.55 |
| wealth.invest | PASS (bounded) | PASS | not exercised | HOLD | 13.14 |
| career.aptitude | PASS | PASS | not exercised | HOLD | 13.89 |
| career.employment | PASS | PASS | not exercised | HOLD | 14.24 |
| career.change | PASS (bounded) | PASS | not exercised | HOLD | 14.68 |
| career.promotion | PASS (bounded) | PASS | not exercised | HOLD | 15.83 |
| career.honor | PASS | PASS | not exercised | HOLD | 13.59 |
| business.aptitude | PASS | PASS | not exercised | HOLD | 14.87 |
| business.start | PASS | PASS | not exercised | HOLD | 15.03 |
| business.manage | PASS | PASS | not exercised | HOLD | 15.33 |
| business.partner | PASS | PASS | not exercised | HOLD | 11.73 |
| business.expand | PASS (bounded) | PASS | not exercised | HOLD | 13.72 |
| romance.new | PASS | PASS | not exercised | HOLD | 13.71 |
| romance.develop | PASS (bounded) | PASS | PASS (pair) | HOLD | 13.47 |
| interpersonal.benefactor | PASS (bounded) | PASS | not exercised | HOLD | 12.67 |
| interpersonal.support | PASS (bounded) | PASS | not exercised | HOLD | 11.88 |
| interpersonal.cooperate | PASS | PASS | not exercised | HOLD | 11.23 |
| interpersonal.compete | PASS | PASS | not exercised | HOLD | 11.08 |
| marriage.spouse | PASS | PASS | not exercised | HOLD | 10.49 |
| marriage.timing | PASS | PASS | not exercised | HOLD | 10.43 |
| marriage.conjugal | PASS (bounded) | PASS | not exercised | HOLD | 7.54 |
| family.parents | PASS | PASS | PASS (prior compatibility bridge only) | HOLD | 7.62 |
| family.siblings | PASS | PASS | not exercised | HOLD | 7.49 |
| family.children | PASS | PASS | not exercised | HOLD | 7.68 |
| family.relations | PASS | PASS | not exercised | HOLD | 7.63 |
| health.historical | PASS | PASS | not exercised | HOLD | 7.57 |
| health.balance | PASS | PASS | not exercised | HOLD | 7.55 |
| health.time | PASS | PASS | not exercised | HOLD | 12.17 |
| academic.learning | PASS | PASS | not exercised | HOLD | 7.68 |
| academic.exam | PASS | PASS | not exercised | HOLD | 7.75 |
| academic.admission | PASS | PASS | not exercised | HOLD | 8.96 |
| academic.major | PASS | PASS | not exercised | HOLD | 8.12 |

## Final Academy PostgreSQL evidence

The enhanced foundation run completed with exit 0, 1 representative integration test passed, 26 nonselected tests skipped, 64.579 s test and 66.37 s Vitest total. Local TEMP log: myeongha-v11-foundation-pg-academy-final.log.

- Actual PG synthetic issuance and independent Reader: romance.develop (pair), wealth base (single), academic base (second member, single). Romance base intentionally remained held after a killed synthetic dispatch; exactly one unknown dispatch was preserved, not repeated.
- Duplicate POST converged to one job. Actual child termination at claimed, archive-partial, archive-committed, before-dispatch, during-dispatch, artifact-committed and cost-settled boundaries exercised. Partial archive rolled back; committed archive reused after actual container restart; exactly one completed dispatch for recovered pair. Worker slot prevents concurrent execution. Old-key ciphertext was read through rotated keyring including exact evidence replay; new-key write and read succeeded. Missing and wrong keys rejected. Actual SQL overwrite of manifest, packet, raw part and artifact rejected.
- Pair consent revocation denied Reader; independent single purchase cancellation denied Reader and raw archive replay. Erasing first member removed every associated job, archive, packet, raw part, artifact and consent; 2 settled and 1 unknown dispatch were detached and preserved. Second member's purchased academic narrative and encrypted rows remained readable and counts unchanged.
- Prior PG regression: 24/24 executed tests passed (1 opt-out child), Vitest 28.96 s, exit 0. Prior V1.1 compatibility archive: representative test passed (25 nonselected skipped), 45.18 s, exit 0; prior bridge retained withheld blocking, family.parents positive synthetic preview and historical record/Reader protection. All 14 historical offers reopened. New V1.1 withheld handling is separate from prior bridge.
- Candidate 2580 is not an operating migration; production trust registry remains empty. No changes to deployed systems, payments or actual provider calls.

### Actual PG one-month performance

| Metric | Wealth base (single) | Academic base (second member) |
|---|---:|---:|
| Engine prepare + run | 6.702 s | 1.493 s |
| Delivery verification | 2.289 s | 0.249 s |
| Raw bytes | 90,291,848 | 8,934,946 |
| Packets / max bytes | 171 / 5,279 | 176 / 5,494 |
| Encrypted packets, serialized bytes | 250,447 | 212,092 |
| Compressed raw bytes | 5,253,195 | 983,657 |
| Encrypted raw, serialized bytes | 9,340,791 | 1,749,042 |
| Selected packets / bytes | 97 / 71,814 | 111 / 80,247 |
| Selected PG packet consumption | 122.86 ms | 150.50 ms |
| Archive-ready latency | 9.934 s | 1.921 s |
| Worker end-to-end | 10.115 s | 2.131 s |
| Peak RSS | 1,178,700 KiB | 416,680 KiB |

Pair (romance.develop): 355 packets; 512,638 bytes encrypted packet JSON text and 10,896,360 bytes encrypted raw-part JSON text in PostgreSQL. Independent Reader 24.43 ms; selected exact field inspection including raw archive reconstruction 1,731.85 ms; full audited archive replay 3,170.28 ms. These operations do different work. Ordinary manifest/packet consumption and Reader do not reconstruct the large archive. Exact native-field inspection currently reconstructs the separate raw archive lazily; this is not a direct field-only page-store implementation. The old compressed restore and new selective lookup have different semantics; do not interpret the above as a controlled speedup ratio. The 43-selection matrix documents broader one-month contract performance. Actual provider quality/throughput and longer periods have not been measured.

### Remaining scope

- The fixed engine delivery v2 accepts synthetic validation only and one month. A separately approved service delivery contract and pinned engine revision are required for non-synthetic delivery and extended product periods. Do not change historical product periods, override the validator or promote synthetic signatures.
- Isolated service foundation, not deployed production checkout, worker or Reader. Operating signer/registry approval, production database migration/least-privilege runtime roles, KMS/backup erasure verification, final user-facing Web/mobile integration and real-model quality/cost remain release gates. The current worker records a synthetic dispatch outcome, not external monetary settlement.
- Exact native-field inspection is lazy but may restore the full separate raw archive; separately signed field-page index/cache is a future optimization if required at operating scale. No cross-user packet deduplication.
- Production sales/issuance HOLD remains in force. No user approval requested for these local development checks.

## Final host regression and worktree protection

Fresh full Vitest after the final PG and measurement changes: 9,888 passed, 57 failed assertions, 5 suite-load/setup errors and 245 skipped. Compared with the 9,886/57/5/243 adapter baseline: all 62 failure identities retained, zero newly failing or removed identities. Exit 1 is attributable to the pre-existing failures; do not report the entire suite as green. Local TEMP: myeongha-v11-foundation-academy-regression.json and myeongha-v11-foundation-academy-failure-comparison.json. The real-engine opt-ins and the separate PG runs are recorded above, not counted as ordinary full-suite passes.

HEAD and branch unchanged; index empty. Rechecked original 232 dirty paths: 229 byte-for-byte unchanged, 0 missing, exactly 3 intentional extensions (service adapter, existing PG test file, local PG runner). The engine checkout is clean at the specified pin. Git diff check exited 0; all disposable narrative fixture containers were removed. No commit, push, merge or production action.

Final host build sequence: npm run typecheck, npm run build, npm run build:web, and npm run export:ci -w @myeongha/mobile all exited 0. Android/iOS exports are build checks, not actual device runtime validation. Logs: local TEMP myeongha-v11-academy-final-*.log.
