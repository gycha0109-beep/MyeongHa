# Production read latency — 2026-12-23
Baseline measured with the same existing canary member from the LAX ingress:
- /api/me 3.07–4.01 s; birth 1.88–2.72 s; commerce 2.17–2.96 s.
- readings 1.68–1.77 s; memories 1.75–2.10 s.
- PostgreSQL aggregate average: profile 6.17 ms; birth locator 5.87 ms; birth detail 2.25 ms; commerce history 33.17 ms.
Root cause: per-request remote Supabase Auth + Hyperdrive principal check + subject transaction and serial statement round trips; old My page repeated this for independent reads. Supabase region ap-southeast-1. Existing issuance backend also uses asia-southeast1.
- Explicit Workers placement near Singapore using existing Worker, not a new resource. Reference: https://developers.cloudflare.com/workers/configuration/placement/
- /api/me/dashboard uses one trusted identity, existing subject role transaction, same profile/birth authorities and commerce RPC. No database grant/schema change or shared/private response caching. My page keeps an in-memory snapshot only until navigation; old read routes remain compatible fallback.
- Record profile and reading list are independent and loaded concurrently, retaining existing session generation checks.
- Compare authenticated endpoint timings and cf-placement response header with baseline; verify My page has exactly one dashboard request and no per-panel requests after the snapshot. Check no unauthenticated data or replaced session responses.
