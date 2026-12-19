# 0 KRW checkout for ordinary members

This changes the existing product checkout, not an invitation flow.
Customers see the original product, existing copy and list price. A separate
checkout amount is 0 KRW when the exact product has a live quote. A stale
zero-price quote fails closed and never falls back to a card charge.
Existing paid orders, catalog prices, test accounts and stored reports remain
unchanged.

## What is ready in this branch

- Ordinary member session and current self birth are required at checkout.
- No invite code, test-account allowlist, fake PG receipt, or payment call.
- Offer availability belongs to the server, not the browser. The reviewed
  SQL records the per-order model allowance and a single queue row
  atomically and preserves the order on repeats and after closing.
- The existing issuer job uses the order-specific claim in the updated runtime.
  The runner verifies both signed proofs, reserves an exact
  provider ceiling, and produces the owner-bound PDF and web artifact.
- The Worker and checkout are closed by default; the SQL file is not an
  automatically applied migration and adds no execution grants or enrollment.

Reviewed locally: 47 focused tests, isolated database admission checks, and a web build.
These tests use fixture credentials/content and are not a live launch.

## Gates before making this live

1. Update the existing `myeongha-family-pilot-issuer` and its existing source,
   native and release Cloud Run services in place with the ordinary-order entry
   points. Reuse the current workload and database identities; create no new
   accounts. Authorize generation by the verified order, not a fixed QA user. The issuer must enforce
   the reservation and retain the same report contents, signed evidence and
   validation; do not repurpose the isolated provider or fake a charge.
2. Connect the private Cloudflare issuer-control binding. Its body-free wake
   calls may run only the existing issuer job. Its offer quote reads the
   live allowlist with short expiry. The job access principal must not hold
   reader encryption keys or additional service/project-level privileges.
3. Deploy ordinary-member archived reading/PDF and test with ownership and
   other-account rejection. The checkout links to the standard reading-detail page, and the account library still needs the live order projection. No product is advertised until its genuine source, complete
   issuance and archive have passed this gate.
4. No campaign expiry, named-account gate or aggregate order/spend quota is
   set by this change. Keep the operator switch and issuer readiness guard.
   Use the existing control identity and the reviewed routine grants, then confirm an
   ordinary member can get a 0 KRW receipt, signed report and PDF without
   payment-provider traffic. Turn off *new admission* if necessary; owner
   access to previously issued reports must remain.

The available quote is expressly limited to products with an approved live
issuer, not the entire research catalog. This branch does not authorize
a new paid subscription or an unconditional launch.

## Deployment split

The image under `ops/member-zero-issuer` runs the ordinary-member job only:
one claim, no platform retries, Cloud Run workload identity token for the
private Saju source, existing issuer SQL login with TLS verification, release proof
and receipt fencing, Korean PDF, and GLM 5.3 Flash with no model fallback.
[OpenRouter model parameters](https://openrouter.ai/z-ai/glm-5.3-flash)

- The issuer SQL role gets the exact member claim, birth, finish and hold
  functions only. The existing source/native/release principals may
  query member authority according to their reviewed mode. No regular HTTP
  role may run those operations.
- Give the authenticated application executor only the owner-context
  checkout, reading and library routines. Give control only the aggregate
  offers and queue-wake routines. Verify default denials by role before
  publishing. Do not grant either private schema or generic QA procedures to
  the ordinary Cloud Run issuer.
- The ready heartbeat is a technical health check, not a promotion timer.
  Verify production service and key health before refreshing it. No set
  program end or aggregate campaign budget is stored.
- The reviewed deployment does not promise unsupported research products.
  It must use an official live source for each product exposed to customers.

## Direct official reading without a checkout screen

`POST /api/saju/narrative/access` accepts only the normal product ID from a
verified member. The server independently selects the 0 KRW access path and
never selects the existing paid checkout handler, including on errors. The
catalog shows its existing “Read report” action only where the live signed
issuer can deliver that product. The action opens the same owner-bound
reading and PDF; it does not open a free preview. Existing titles,
descriptions, list prices and report text remain unchanged.

The direct path is intentionally unavailable without the production issuer
and a checked ordinary-member report. Do not advertise the supported source
subset as support for all production catalog products.
