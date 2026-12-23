# Current Saju chart cache
Only the authenticated current self Birth revision may read/write its chart. Cache entries are AES-GCM encrypted in the Worker, with subject, birth revision and engine release bound as authenticated data. The private database table has one row per subject and is removed on birth revision deletion. No public or anonymous table access; failures fall back to the existing authoritative calculation. The cache is calculation-only and never used as paid report/issuance evidence.

The deployed calculation engine release is declared by `MYEONGHA_SAJU_CALCULATION_CACHE_RELEASE` in wrangler.jsonc. When switching the production Saju calculation service to another Cloud Run engine revision, update this marker in the same release coordination; the old entry is a miss and replaced after the next successful calculation. This is not tied to unrelated web changes. Unset the marker to disable caching.

