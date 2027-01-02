# Cloudflare Free report issuance research (paused 2027-01-02)

**Decision: keep the existing Google Cloud service.** This is an archival research note, not a release, migration, production source or deployment instruction. All experiments used one generated synthetic person and an internally authored synthetic report; no external model API call or real member data was used. The final private evidence package includes the exact fixtures and original PDFs, which are intentionally not published.

## What was verified

A locally running workerd/SQLite Durable Object pipeline with an enforced 128 MiB isolate cap produced the full native report from scratch across 35 durable alarm stages. A separate memory canary terminated at 134,217,728 bytes. The initial owner request returned 202 with a stable id; the runtime was shut down after 20 s and restarted; the client left and made no status request until the allotted 220 s wait. The final canonical manuscript and encrypted PDF were available to the owner (200); another user was denied (404) and an unauthenticated user denied (401). One fixture provider call, zero external model API calls. Local stage wall-time sum 116.56 s; the longest stage 11.612 s. The 220 s observation is an upper bound, not the actual completion time. Cloudflare-deployed CPU accounting and performance were not proven.

The 12 raw monthly graphs, shared anchors and roots matched the exact native baseline. Native root: 364,648 nodes, 99,105,282 bytes, SHA-256 `f9218d7313518ded16c142338d4d172e1bdad96d62ee3cc8d7074ba3a7e8755f`. Physical packets 464, logical 450. Directory SHA-256 `1d48fb6bc623a264853e975f3b8b19bf73a431e7df03631251e6181d28554ebc`; fresh index `d19b658b219538ab3c5b49b0d30abd89c4f9768c9eade07b0e8898957af14b75`. Current app adapter: 164,544 bytes, SHA-256 `89d77ac385daaeaec4440030138806b8c051527aebd3c1e8e28fdd856341294d`. App source pin for this comparison was `317fcdb187e6e21c134215c01ab31d1070b71794`. The resulting 26-page PDF matched the original text, page geometry, text positions to 0.001 pt and every raster pixel rendered at 1.5x. PDF container metadata differs; byte equality is not claimed. Fresh independent synthetic signing and negative tests were separately verified. The single-click harness uses an exact synthetic prepared-source fixture and is not a production authorization implementation.

Separate retention test: no deletion while issuance is pending; only after an independently decryptable canonical manuscript and PDF match, and an immutable completion receipt commits outside the work object, can the work object be cleared. Five concurrent retries and a runtime restart preserved one issuance and owner-only archive. Row DELETE reduced used bytes from 263,471,104 to 36,864 while leaving the SQLite file size unchanged. Independent receipt + storage.deleteAll physically reduced the local work DB from 263,475,200 to 4,096 bytes. Issuer cleanup separately removed transient prepared input, raw manuscript and fixture assets after encrypted final artifacts persisted. Existing Google system remained unchanged.

## Capacity and optimization decision

| Measure | Result |
|---|---:|
| Native engine actual local SQL cursor read/write | 162,303 / 4,623 |
| Separate issuer local SQL cursor read/write | 85 / 85 |
| Explicit temporary-row DELETE local cursor writes | 2,787 |
| Conservative estimated total per issue | 163k reads / 7,700–8,000 writes |
| Free-tier write-limited theoretical volume | 12–13 synthetic issues/day, no other load |
| Initial capacity recommendation if migration were revived | 8/day, subject to deployed quota and concurrent tests |

The actual billing count for deleteAll is not known; the conservative estimate reserves explicit deletion, alarms, checkpoint and coordination overhead. Query calls are not themselves billed read rows. The free-plan estimate cannot be used to promise customer availability. Free storage limit is 5 GB per account, 1 GB per SQLite object; Free requests 100k/day, DO duration 13,000 GB-s/day, SQLite rows read 5m/day, writes 100k/day. DO CPU defaults to 30 s per invocation; ordinary HTTP Workers Free CPU is 10 ms. 128 MiB is shared across isolate objects. Production quotas and account plan need independent validation.

The 90 KB baseline was validated end-to-end. A 180 KB + WITHOUT ROWID candidate reduced initial writes but regressed a heavy stage from 11.697 to 28.095 s wall time, so it was rejected. A 90 KB integer-primary-key approach showed partial write savings with normal wall time but was stopped before full validation. A 64-page gzip sample round-tripped exactly and reduced stored byte size by 87–89%; it does not itself reduce billed rows, so was not adopted. No candidate is part of the production application.

## Files and reproduction

`reference/*.txt` are inert, selected source snapshots and review harnesses. The .txt suffix intentionally prevents execution, workspace dependency collection and test discovery. These are synthetic, isolated-only review examples; do not run against a live service. Placeholder paths and the Miniflare loader have been sanitized for portability; the actual executed files and their exact fixtures live in private owner archives. All credential values must remain ephemeral and locally generated; hardcoded fixture identities and auth labels in these snippets are not real identities or acceptable production authentication.

A permitted future reproduction starts from the exact app pin above in a separate scratch environment; restore the owner's private archive identified by filename and checksum below, including the exact native/adapter snapshots, generated fixture, and licensed static assets; install the pinned local dependencies in that scratch environment. Use workerd/Miniflare with `WORKERD_ISOLATE_MEMORY_MB=128`, then the original `native-pipeline-workerd-fullcap128.mjs` (the archive's unmodified version). The synthetic provider fixture is required, not an external model. Compare the 12 monthly SHA-256 values and native/packet/adapter commitments; compare the 26 PDF pages; verify restart, closed-client completion, duplicate request and ownership checks. The independent retention gate and cursor metrics are separate tests. No private signing key, actual reading source, generated report PDF, source database, production account data, or bundled third-party code is included here. Do not deploy or switch traffic as part of reproducing this review.

### Owner-held private recovery files (not included here)

| Filename | Bytes | SHA-256 |
|---|---:|---|
| MyeongHa-Cloudflare-Review-STOPPED-20270102.zip | 6,990,392 | `f4bba4af09e072cd97cca4e053953a49af5ee7b625d3c7576aa8ef7e1de4fde0` |
| MyeongHa-FullPipeline-Retention-Verified-20270102.zip | 3,403,966 | `4b2139895efa227a16b1b78963dde5f24328f34ba2de55617b52f79e61b51930` |
| MyeongHa-Workerd128-Verified-20270102.zip | 14,039,316 | `40dadf0a7de46ccf83f8c5f179e175b343fdde3877530338c322efd22755aa49` |
| MyeongHa-Fresh-Root-Adapter-20270102.zip | 34,458,828 | `27b2173f78a124f21431c85583ffedbd792631ab7709d43c67e043f570e9d793` |

The owner can recover these from their private Library using the filenames and checksums. No private file locator or presigned access URL is published. `SHA256SUMS.txt` identifies the curated reference files in this repository using canonical LF line endings; they are not the original execution bundle.

## If a future migration is explicitly reopened

Integrate the independent immutable receipt and cleanup gate into the native pipeline, replace synthetic guards with real revision-aware owner authorization and purchase idempotency, ensure failure/retry/cancellation and TTL rules cannot delete a pending or unreceived report, use shared static fonts/assets, and prove exact integrity with independent actual Free-runtime metrics. Measure deployment startup (≤1 s), CPU per DO stage, full issue time, concurrency and per-day account usage. Only after successful isolated testing and separately approved rollout should Google traffic or retention change. This research is stopped; existing app and service files are not altered.

Official limits: [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/), [SQLite storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/), [Worker limits](https://developers.cloudflare.com/workers/platform/limits/).
