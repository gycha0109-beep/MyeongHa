# V1.1 v3 user-flow and stability verification — 2026-12-04

Status: PARTIAL / HOLD. Not final closure.

## Version and scope
Service HEAD 66cb4af9cda11a2554660e0e897febdd537c676e; branch codex/myeongha-narrative-contract-20261201. Engine pinned locally at 1645af4aa896337d53aab88da3ff325182b4a9e0 (execution code 8325bc1be0d8e5a867b118d24aaa84bef7a8710e), unchanged. Prior integration report remains authoritative for the previous server-only 43 product contract checks, PG checks and 12-month test. No production writes, actual payment, paid AI, deployment, commit, push, merge or engine modifications.

## Actual UI + PG
Opt-in v3 UI runner selects v3 isolated worker/reader and test-only DB migration; legacy UI path retained. New dedicated browser script keeps evidence separate. Actual Chrome/Android emulator, PostgreSQL and synthetic purchaser used. Successful checkpoints: Web login/catalog 9 specialties/birth selection/wealth base purchase, generation, Reader and reread without duplicate; native login/library, cross-read Web base, chapter purchase/generation/read, cross-read native chapter in Web; native birth confirmation and business purchase; withheld wealth.acquire state. First signed v3 disk archive audit: versioned archive, artifact and dispatch each 1. Native force-stop changed PID 9242 -> 10388 but navigation did not recover. Later wealth.invest generation blocked by resource preflight. Full UI run EXIT 1, not PASS. Evidence: ui/live-ui-db-result.json, PNG screenshots and ui-run.log in evidence/saju-expert-v11-v3-user-closure-20261204. Isolated PG containers removed at end; unrelated MotionBook containers left intact.

## Direction and long run
Native engine selection exposes chapter-local reference contract; service retains actual role-specific references and withheld direction rather than fabricating independent directional verdicts. Independent signed directional verdict/UI proof remains incomplete. 120-month single and pair service load not run: serial resource-protected environment required; UI worker preflight failure observed. No resource thresholds reduced. Prior 120-month engine-only benchmark is not equivalent to a service test.

## Crash recovery
Added scoped spool owner/engine PID metadata and lease-gated orphan cleanup; refuses live owner or engine, invalid markers and symlinks. Two targeted tests passed with real termination of stand-in processes. TypeScript check exit 0; current UI runner compiled service before actual execution. Actual engine/DB crash boundary matrix and retry completion not verified. Completed records not rewritten.

## Regression
Previous v1/v2 14-product/33-record evidence preserved. Earlier Android closure reproduced navigation timeout; current v3 UI similarly fails. No new full service regression or all-platform export run after these changes. Previous 9908 passing, 56 existing failures and 5 existing suite errors are historical baseline only. git diff --check passed; line-ending warnings only.

## Offline AI
Original 44 v2 and one v3 long fixture verified against SHA256 and exact lengths (45/45), unchanged. Offline evaluation plan binds all nine character policies, rubric and draft prompt byte estimates to each case. No provider requests. Proposed conservative budget: Flash USD 2.1718134, Pro USD 9.255906 for each model's 45-case plan; not exact token counts or approved spending. health.time.json exceeds local request guard; lossless partition and final provider validation required. Review plan: offline-ai-evaluation-plan.json and reproducible .mjs in evidence directory.

## Remaining
Fix native restart navigation, finish v3 UI including pair and negative-access cases; verify exact role/direction and signed evidence consumption; run actual engine and DB crash/retry checkpoints; run serial 120-month single/pair PG tests, full regression and final build/export; only then assess closure. Live provider evaluation and deployment remain unauthorized.
