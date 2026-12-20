# Editorial prompt A/B without a model call

The four-product real-engine source test can export one synthetic, verified plan
bundle. The offline comparer reads those same four plans through both checked-out
versions of the writing path. It does not contact a provider, open production
data, spend credits, or judge prose.

1. Choose a baseline and a candidate, separately and with clean working trees.
   Install locked dependencies and run `npm run build` in each after checkout;
   do not reuse a stale dist directory. Use the same Node version.
2. In the candidate, set these environment variables, then run
   `node node_modules/vitest/vitest.mjs run apps/api/src/saju-expert-v11-editorial-real-batch.local.test.ts --maxWorkers=1`:

   - `MYEONGHA_EXPERT_V11_V3_VALIDATION=explicit-local-only`
   - `MYEONGHA_EXPERT_V11_EDITORIAL_BATCH_REAL=explicit-local-only`
   - `MYEONGHA_EXPERT_V11_V3_ROOT` to the built, clean Saju checkout at
     `1645af4aa896337d53aab88da3ff325182b4a9e0`; omit only if the runner's pinned sibling is present.
   - `MYEONGHA_EDITORIAL_PAIRED_PLAN_OUTPUT` to a new file in private scratch space.
   - Unset `OPENROUTER_API_KEY`, batch domain, pair and 1-month overrides.

3. Run `node scripts/local/compare-editorial-paired-prompts.mjs PLAN BASELINE_ROOT CANDIDATE_ROOT`.
   If needed add `--prompt-artifacts NEW_PRIVATE_JSON` to export the exact pair
   of requests (including their schemas), for blind review in a separately
   authorized no-fallback model run. Do not commit or publicly upload the bundle
   or prompt artifacts.

The comparator fails if product metadata, section order, month outline, or each
section's selected source references differ. Schema changes are reported
separately: a wire-layout difference alone does not prove a customer regression.
It reports request UTF-8 bytes (not tokens) and warmed local prompt preparation
time (not provider latency). Prose quality, cost, inference time, and actual
customer issuance remain unverified by this offline harness.
