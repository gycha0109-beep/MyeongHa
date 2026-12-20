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

## Bounded local export and controlled model trial

- For a resource-constrained local rehearsal, run the same verified engine
  fixture once for each domain (business, career, romance, wealth), setting
  `MYEONGHA_EXPERT_V11_EDITORIAL_BATCH_DOMAIN` to that domain and
  `MYEONGHA_V3_BOUNDED_RESOURCE_TRIAL=explicit-local-only`. Name each manifest
  `<domain>.base.json` in the same private folder. The comparator accepts the
  folder instead of a manifest. All four runs must have the same synthetic
  birth, reference time and period. Each before/after pair uses the exact
  same verified source for that domain. The production resource policy is
  not changed.
- First run `node scripts/local/run-editorial-paired-model.mjs ARTIFACT BASELINE_ROOT CANDIDATE_ROOT NEW_PRIVATE_RESULTS_DIR`
  without an execution flag. This validates the artifacts and cost ceiling
  without credentials or network calls.
- Only after separate test-spend approval, use a dedicated $0.50-capped
  OpenRouter test key in `MYEONGHA_EDITORIAL_AB_TEST_KEY` and append
  `--execute-confirmed-usd-0.50`. Do not use a deployment key, change the
  model/provider, allow fallbacks or retry an uncertain charge. The eight
  wide-context requests use the same model, serving endpoint, decoding
  settings and response schema. Private results keep the blind review text
  separate from the variant mapping. Passing the existing output gate does
  not replace reading the prose and checking its interpretation against the
  same source; do not claim a quality improvement from a single pair alone.
