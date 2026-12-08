# Customer Reading Source V1 — 2026-12-08

## Purpose
Connect the approved customer-facing product chapters to existing Saju V1.1 interpretation outputs without replacing the approved catalog, changing engine judgments, or enabling production issuance.

## Implemented
- Added a unified customer reading-source projection for specialist, independent pair/temporal, and seasonal routes.
- Uses the approved catalog as the only outline: 45 products and 253 chapters (40 specialist, 1 seasonal, 2 pair, 2 temporal).
- Enforces exact chapter ID, title, order, and mode equality with the approved catalog.
- Specialist chapters expose engine topics, source groups, evidence references, and per-topic missing source groups. Coverage is classified as linked, partial, or missing; no missing evidence is filled with invented judgments.
- Independent products reuse the existing relationship, compatibility, annual, and monthly source projections.
- Seasonal health reuses the existing native seasonal health records.
- All projections remain isolated previews. Official issue, release, and sale flags remain false.
- Added twelve-month eligibility for the existing general temporal product path; shorter unsupported periods remain rejected.

## Real specialist engine verification — PASS
A fresh, signed, isolated archive was generated from the pinned V1.1 engine and used to project every specialist product.

| Check | Result |
|---|---:|
| Specialist products | 40/40 |
| Unique engine chapters | 34/34 |
| Specialist editorial sections | 226/226 |
| Bound source fields | 716 |
| Native text records | 77 |
| Source-available sections | 103 |
| Partial-source sections | 102 |
| Sections needing source | 21 |
| Linked topic/group pairs | 584/774 |
| Engine archive packets | 1,793 |
| Largest packet | 131,024 bytes (limit 131,072) |
| Engine generation | 6.35 seconds |
| Archive verification | 2.65 seconds |
| End-to-end batch | 24.56 seconds |
| Peak engine RSS | 438,752 KiB |

- Pinned engine commit: `1645af4aa896337d53aab88da3ff325182b4a9e0`.
- All 40 projections matched the approved section IDs, titles, and engine chapter assignments.
- Every projection retained `authority: isolated_test_only` and `maySell: false`.
- The run used one synthetic birth profile and one month of data. It did not issue a customer reading or activate sales.
- The batch test is retained as a manual local-only test: `apps/api/src/saju-expert-v11-editorial-real-batch.local.test.ts`. It runs only when `MYEONGHA_EXPERT_V11_EDITORIAL_BATCH_REAL=explicit-local-only`.

## Remaining source gaps
The 40-product mapping is verified, but the evidence is not complete for every editorial section:
- 102 sections have only partial source coverage.
- 21 sections have no linked source for at least one required evidence group.

The 21 sections currently marked `needs_source` are:
- `business.partner.01`, `business.partner.04`
- `business.expand.01`
- `career.promotion.01`
- `academic.learning.04`, `academic.exam.03`, `academic.major.04`
- `romance.new.01`, `romance.new.02`, `romance.new.03`
- `romance.develop.01`, `romance.develop.04`
- `marriage.timing.01`, `marriage.timing.04`
- `marriage.conjugal.01` through `marriage.conjugal.05`
- `interpersonal.benefactor.01`, `interpersonal.support.01`

These gaps must be resolved by finding valid native engine evidence or by preserving the section as unsupported. Do not generate replacement judgments or promote partial evidence to complete coverage.

## Verification
- Targeted strict TypeScript check, including the local batch test: PASS (exit 0).
- Static regression: 3 test files passed; 5 passed and 8 real-engine-only tests skipped in static mode.
- Real specialist batch: 1 test passed, covering all 40 products and 34 engine chapters.
- Customer-source real tests: 6 passed for relationship, compatibility, annual, monthly, and six seasonal health chapters.
- Git whitespace check: PASS.

## Evidence
- `docs/operations/evidence/saju-v11-specialist-40-product-real-engine-20261208.json`
- `docs/operations/evidence/saju-v11-specialist-40-product-real-engine-20261208.log`

## Safety and scope
- No production catalog activation, deployment, sales, or official customer issuance.
- No existing purchase, issue, archive, or Reader records changed.
- Existing worktree changes were preserved; no commit or merge was made.

## Scoped evidence repair — 2026-12-08, second pass

- Fixed the service-side projection only; pinned engine SHA unchanged, working tree clean. No new engine judgment, official issuance, paid generation, deployment or sales.
- Deep products admit chapter-bound fields plus only direct upstream references verified from their selected original panel. Domain-level withholding without a bound field is not treated as chapter coverage. Explicit native empty/withheld observations remain distinguished from missing sources; ordinary empty values do not count as connected evidence.
- Connected original chapter integration verdicts, exact independent dayun observations, and verified independent review rows using the original frame ID, period, record references and claim IDs. Annual/monthly and mixed scopes are excluded from dayun. Per-product period reads are cached. Customer source data preserves section-level evidence provenance and limits.
- Strict targeted typecheck PASS; static tests 12 PASS (8 real-only skipped). Fresh signed real-engine 1-month run 40/40 products, 34/34 engine chapters, 226/226 headings: 155 source-available, 65 partial, 6 needs-source; 688/774 source-linked group pairs (638 meaningful, not a positive-verdict count). Remaining 86 pairs have no verified bound field; do not infer or manufacture a judgment. 26.541 s end-to-end. Evidence: `docs/operations/evidence/saju-v11-specialist-40-product-scoped-1m-20261208.json` and `.log`.
- The superseded 12-month run started with old code and did not produce a result after more than 30 minutes; stopped its own test process to reclaim memory. No claim of current 12-month verification. The permanent local batch now defaults to 12 months, accepts a 1-month smoke-test override and emits product-by-product diagnostics; previous evidence is retained.
- Next required: fresh 12-month 40-product batch and actual paired inputs, review remaining missing sources against the native contract (leave unsupported when not evidenced), consolidate parallel implementations, and integrate the approved separate products and character reading pipeline. No commit or push because unrelated changes coexist in the worktree. Production HOLD remains.

## Chapter-native mapping and isolated period/pair validation — 2026-12-08

- Service-side projection now binds original chapter-meaning review axes (natal paths, strength/constraints, existing edges and temporal records) and restricts dayun to independent original records; explicit chapter identity is required, with the existing health-specific short-ID exception. Pair scope uses the existing product relationship-context admission function. Pinned engine and approved catalog unchanged.
- Permanent manual batch supports domain selection and product-specific two-person runs; defaults to 12 months and reports archive generation, verification, and per-product results. This avoids the previous monolithic 12-month run. No resource-check bypass.
- Targeted strict TypeScript PASS; static tests 14 PASS, 8 real-only skipped. Final fresh 1-month signed batch: 40 products, 34 engine chapters, 226 headings; 156 source-available, 65 partial, 5 no group fields; 691/774 bound group pairs (641 meaningful), 25.343 s. This measures connection, not customer prose quality or empirical predictive accuracy. 83 unbound group pairs remain; do not infer unavailable findings.
- Fresh 12-month wealth shard (before the additional chapter-meaning path change): 5 products, 4 engine chapters, 28 headings, 25 source-available and 3 partial, 98/101 bound pairs; 150.210 s. Other eight domains have not passed a fresh 12-month run with the revised projection.
- Fresh two-person 1-month signed projection runs: business.partner (colleague), romance.develop (romantic_partner), marriage.conjugal (married_couple), all three test executions passed; 15 headings total, 5 fully linked, 9 partial, 1 unlinked (business.partner.04). Pair input and projection validated; not a claim of full pair interpretation coverage. Existing engine compatibility contract explicitly distinguishes colleague calculations from verified business partnership and does not establish commercial outcome. Do not broaden that existing scope or invent a finding.
- Evidence preserved in docs/operations/evidence/saju-v11-specialist-{wealth-12m-scoped,all-1m-chapter-review,business.partner-pair-1m-scoped,romance.develop-pair-1m-scoped,marriage.conjugal-pair-1m-scoped} results and logs.
- Remaining: other eight domains at 12 months, exact chapter source/withholding classification, parallel preview consolidation, character reading output and existing Reader/purchase integration. No paid calls, sale, official issuance, deployment, commit or merge. Existing worktree and historical purchases preserved.

## Business partnership — 2026-12-09
- Existing Dec 3 research already supports declared two-person business role comparisons. The signed service path only passed colleague context and omitted the business role/resource inputs. No new interpretation research or engine modification.
- Existing independent two-person preparation and exact time-frame intersection now reused with native business partnership research; explicit roles for both people and shared/separate resources required. Individual and directional findings retain source references and actual subject/target bindings. A colleague-only signed request is not accepted as a two-person business product by the customer source router.
- Existing five approved headings retained. Real targeted shared/separate fixture: shared 2 findings vs separate 1; confirmed production-to-capital comparison present only under shared resources. First three headings linked, last two partial; same-period individual business themes aligned, no native joint business timing verdict. No fabricated partner outcome.
- Strict TypeScript passed. Full customer source suite 9/9 passed, 0 skipped, including business tests, relationship/compatibility/year/month/seasonal existing paths (81.37 s). New business test used one month; twelve-month joint business interpretation not verified. Existing engine unchanged; isolated preview only, signed delivery and customer form/Reader output not yet connected. No paid call, commit, push, deployment or sales. Continue only within approved scope.

## Business partnership twelve-month and input preview — 2026-12-09
- Actual two-person business source verified over 2026-12 through 2027-11: 24 contiguous intervals, both people have individual business themes in every interval; 3/5 headings linked, 2/5 partial. No joint outcome verdict, no new engine research. Test used the existing positive synthetic pair.
- Shared business role/resource selection parsing and trusted-person binding added. Existing ReadingPage can display a private, explicitly enabled business partnership input form (no purchase or public release). Selected counterpart must match the authorized server record; roles and resource arrangement required. The internal preview helper calls the real source router. Public/old purchase screens unchanged in behavior; actual runtime authorization/port wiring and final character prose/Reader delivery remain incomplete.
- Strict targeted type check passed; targeted business source and private screen tests 5/5 passed (10 unrelated tests filtered). Separate 12-month test passed in 44.86 s, evidence copied below. No paid calls, production release, engine change, commit, or push.
- Next: connect approved character authoring and authorized signed delivery for actual reading output; remaining joint timing meaning cannot be promoted from individual co-observations. Other eight specialist domains still require the approved 12-month validation.
