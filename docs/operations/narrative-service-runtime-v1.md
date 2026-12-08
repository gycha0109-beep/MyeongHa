# Specialist Narrative Service Runtime V1

## API entry points

The existing `/api/me` Vercel handler dispatches the following strict markers to the narrative service:

- Catalog: `GET /api/me?__myeongha_narrative_route=catalog`
- Generation request: `POST /api/me?__myeongha_narrative_route=generate`
- Job status: `GET /api/me?__myeongha_narrative_route=job&__myeongha_narrative_job_id=<job UUID>`
- Independent Reader: `GET /api/me?__myeongha_narrative_route=reader&readingId=<reading UUID>&specialtyId=<specialty>&target=base`
- Chapter Reader: add `chapterId=<chapter ID>` and set `target=chapter`.

The API client wrappers are exported from `@myeongha/api-client` in `saju-narrative.ts`. The Reader requires the specialty as well as the source reading and target; the specialty determines the immutable Edition, so multiple specialist reports for one source reading cannot collide.

## Production Reader prerequisites

The production Reader uses the existing subject-scoped Postgres transaction, current purchase Grant validation, encrypted artifact repository, and the same AES-GCM body contract used by the writer.

Before enabling the production Reader, verify all of the following:

1. The narrative artifact/job storage migration `2490_saju_narrative_artifact_storage_v1.sql` is applied.
2. The approved Saju reading-access candidate is installed, including `commerce_saju_private.approved_component_reading_v1` and `public.qry_approved_saju_component_record_v1(uuid,uuid,text,boolean)`.
3. The candidate migration `2500_saju_narrative_base_grant_reader_v1.sql` is reviewed and applied. It exposes only a narrow current-base-Grant check to `myeongha_api_executor`.
4. The runtime has `MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEY_REF` and `MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEY_BASE64`. The Base64 value must decode to exactly 32 bytes; the key reference must match the reference stored with the artifact.

The candidate migration is intentionally stored under `docs/operations/candidates`, not the active migration directory. No migration was applied by this implementation task.

## Generation release gate

The production generation HTTP endpoint currently returns `503 OFFICIAL_NARRATIVE_RELEASE_HELD`. It does not create jobs, call DeepSeek, reserve cost, or issue an artifact. This preserves the product's existing sale/issuance HOLD until the official signed-source generation port is connected and the release gate is explicitly enabled.

The production Reader and job-status ports are wired to subject-scoped Postgres reads. They return an unavailable response if the required migration, key configuration, or approved-source access function is not installed.

## Synthetic integration verification

`saju-narrative-http-e2e-v1.test.ts` exercises the HTTP service boundary with synthetic identity and purchase Grants. It runs the real preview generator and validator, derives server-side idempotency from subject/reading/target/source/Edition/prompt versions, encrypts and decrypts the saved body, checks job status, and verifies grant revocation and cross-user isolation.

The fixture authority is explicitly `preview_only`; it is not a substitute for an official engine signature, production database integration, or DeepSeek output.

## UI and source-coverage status

The shared API-client wrappers are exported, but the existing Web/Mobile screens have not been connected to this service. No purchase or generation CTA was added while the release remains held and the production Reader prerequisites are unapplied.

The nine-specialty catalog is a product taxonomy, not proof that all nine have an approved production engine source. Existing signed component records currently map to wealth, business, career and relationship/romance. Academic, marriage, interpersonal, family and health do not yet have a corresponding approved component mapping. They remain unavailable for production generation until a signed source contract exists; the independent engine snapshot remains research-only.

The compatibility extension remains a two-person product and requires two independently verified signed source records. The synthetic suite does not promote a research fixture into official authority. The reunion chapter remains unsupported and is rejected before generation.

## Verification status

- Workspace TypeScript checks: passed.
- Narrative integration suite: 63/63 passed, including the HTTP-to-encrypted-Reader synthetic flow, nine specialty Editions, chapter-only Grants, cross-user denial, grant revocation, partial/unsupported chapter rejection and duplicate generation.
- Root TypeScript build: passed.
- Web production build: passed; Vite emitted existing warnings for classic script tags without `type="module"`.
- Full repository test suite: not green in the current Windows environment (9,826 passed, 58 failed, 215 skipped). Failures include tests requiring WSL Bash or Python, as well as unrelated existing repository suites. Narrative-specific tests passed in the full run.
- No database migration, external provider call, payment, entitlement issuance, deployment, commit or push was performed.
