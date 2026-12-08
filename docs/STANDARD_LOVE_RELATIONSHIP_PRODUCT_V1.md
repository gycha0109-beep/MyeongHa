# MyeongHa Standard Reading Product V1 — 연애·관계 × Reader

> **LEGACY CONTRACT / NOT CURRENT NEW-SALE POLICY.** [2026-12-05 V1.1 approved pricing and period](SAJU_V11_PRODUCT_PRICING_AND_PERIOD_POLICY_20261205.md) supersedes this document for new sales. The historical amounts, product identities, immutable purchase and migration contracts below are retained only as legacy evidence; do not reuse them for new V1.1 offers.

> Repository: `gycha0109-beep/MyeongHa`  
> Tracking: #1068  
> Status: **LEGACY PRODUCT AUTHORITY / HISTORICAL LIST PRICE / NOT CURRENT NEW-SALE POLICY / HOLD**
> Product key: `standard.love_relationship`  
> Topic: **연애·관계**  
> Reader: **구매 시 선택한 Character; 공식 Reading identity와 분리**  
> Supersedes as current Product direction: `saju.general_natal.deep.v1` / KRW 9,900 historical inactive candidate

## 2026-11-13 — 내부 상용 해석 기준 적용과 기존 상품 계약의 분리

> [현행 명하 Saju 인계 기준](SAJU_INTERNAL_COMMERCIAL_INTERPRETATION_HANDOFF_20261113.md). 아래 `SAJU HOLD` 기록은 외부 논문·전문가 승인 대기를 뜻하지 않는다. **내부 채택 규칙의 실제 해석 구현·품질과 운영 발급·권한 검증**이 미완료된 부분만 차단한다.

- 기존 **연애·관계 단독 본인 T8 상품**과 **두 사람 관계 비교 T10**은 별개의 구매 의미다. T8 문단을 T10 궁합 해석으로 전용하지 않으며, 신규 T10 구현은 Saju [#2763](https://github.com/gycha0109-beep/Saju/pull/2763)의 두 명식 전용 경로에서 검증한다.
- 이 문서의 이전 `PRODUCTION INTERPRETATION AUTHORITY = BLOCKED`는 당시 검사/실행 상태다. 명하가 채택한 서비스 규칙의 한국어 풀이·정확한 명식/기간·모순 방지와 정식 서명·Grant/Reader·개인정보/결제·철회 검증이 **현재 완료 조건**이며 외부 독립 학술 승인 자체는 조건이 아니다.
- [MyeongHa #3174](https://github.com/gycha0109-beep/MyeongHa/pull/3174)의 실제 보호 발급과 운영 결제 검증 완료 전에는 Offer/판매가 여전히 HOLD다. 기존 가격·상품 단위·과거 감사·권한/서명 계약은 변경하지 않는다.

## 2026-10-28 current product scope clarification

**The twelve Saju topics are peer products in one Standard Reading layer.** This document defines the historical, already-specified relationship Product contract only; it is **not** authority to prioritize, launch, or architect relationship ahead of the other eleven Saju products. The earlier "first Standard Reading Product" wording and CURRENT_FIRST_STANDARD_PRODUCT marker below record the historical sequencing decision, not today's product hierarchy. The separate Saju eight-menu research roadmap is not a catalog reduction.

The earlier list price below is retained solely as historical legacy product provenance. The current approved V1.1 commercial policy is linked above; no new offer or charge terms may use the legacy price decision.

Official interpretation and Reader presentation must explain what the engine actually derived in direct, detailed language, without repeating generic "insufficient evidence / cannot conclude" disclaimers. Any limitation that changes the conclusion is presented concretely at the relevant location. Do not invent conclusions outside the engine.

## 1. Decision

This document specifies the historical relationship Standard Reading Product:

```text
Product = standard.love_relationship
Reader  = selected Character
```

Reader identity is not encoded into Product or Offer identity.

Forbidden catalog shapes:

```text
love.baekheon
love.rahyeon
love.taegyeom
standard.love_relationship.baekheon
...
```

The Product answers **what is read**. Reader answers **who reads it and through which governed lens/presentation**.

## 2. Semantic scope

The Product is a natal/general relationship Reading about the subject's own patterns.

Included Product questions may cover:

- who the subject tends to be attracted to
- how the subject enters relationships
- how affection/emotion is expressed
- expectations toward a partner
- patterns that appear as intimacy increases
- conflict response
- vulnerable/hurt points
- recurring relationship problems
- long-term relationship behavior
- characteristics of relationships that fit the subject

Explicitly excluded:

- whether a specific person likes the subject
- two-person compatibility
- reunion probability
- relationship timing / specific future event prediction
- Character Special products

The relational Saju mapping is:

```text
topic_key       = love_relationship
saju_domain     = relationship
reading_period  = natal
reading_variant = general
```

This mapping is Product request authority only. It does not create Saju claims.

## 3. Product / Official Reading / Reader separation

The relational Product request authority remains stored in:

```text
standard_reading_product_specs
```

The historical v1 Product spec still pins:

```text
product_id            = 11300000-0000-0000-0000-000000000001
product_key           = standard.love_relationship
spec_version          = v1
reader_selection_mode = required
purchase_unit_mode    = topic_reader_reading
```

That immutable field is preserved as historical provenance. It is **not** the current target Reading identity model.

Migration `1210_official_standard_reading_reader_interpretation_authority.sql` overlays the current delivery policy:

```text
reading_identity_mode       = official_subject_product_scope_birth_authority
reader_interpretation_mode  = per_reader_purchase_grant
```

The target runtime is:

```text
one Topic Product
+
one exact reusable official Reading
├─ Reader A Interpretation / Access
├─ Reader B Interpretation / Access
└─ Reader C Interpretation / Access
```

The official Reading is Reader-independent. Its reusable identity is pinned to:

```text
subject
Product / topic
Reading scope (domain / period / variant)
immutable source Birth revision
Product spec version
domain capability version
```

Reader identity remains sparse purchase provenance in `purchase_intent_reader_selections`; it does not become part of the official Reading Source Truth.

Historical `standard_reading_unit_bindings` and `cmd_bind_standard_reading_unit_v1` from #1090 remain immutable legacy lineage. New runtime work must use the v2 official-Reading authority rather than create another Reader-bound Reading.

## 4. Reader selection provenance

A Reader selection preserves:

```text
purchase_intent_id
product_id
reader_character_id
reader_content_bundle_id
selection_contract_version
selection_snapshot_jsonb
selection_hash
created_at
```

The selection is append-only. Subject ownership is not duplicated on this row; canonical ownership is derived from the referenced Purchase Intent.

It must match:

- the Product actually referenced by the Purchase Intent's Offer
- the exact Capability Set pinned by the Purchase Intent
- a catalog-eligible Character/content-bundle pair
- the exact server-owned selection snapshot

The ordinary API executor has no direct insert/update/delete authority on this table.

User-specific unlock/access checks for globally `unlockable` Characters are resolved at runtime only from the already-stored current Character Unlock projection. The application resolver checks that projection before purchase, and migration 1150 adds a DB constraint trigger so future v4 command activation cannot bypass the same stored-unlock requirement. Neither layer evaluates or mutates unlock conditions, and the persistence table does not infer them from client input.

## 5. Capability meaning

The current Product Capability Set remains the existing inactive pre-sale authority:

```text
Capability Set:
  id: 11301000-0000-0000-0000-000000000001
  definition_version: v1

Capability Item:
  item_key: love-relationship-reader-reading-unit
  entitlement_key: reading.standard.love_relationship.unit.v1
  scope_mode: global
  validity_mode: unbounded
```

The existing Capability identity is not silently redefined into Saju semantic authority.

For the v2 target model, an **exact purchase-backed Entitlement Grant** is consumed as Reader-access provenance:

```text
first eligible purchase
→ create one official Reading if no exact reusable official Reading exists
→ grant selected Reader Interpretation / Access

additional eligible Reader purchase
→ reuse committed official Reading
→ create only selected Reader Interpretation / Access
→ official Reading count does not increase
```

Important:

> Aggregate entitlement alone is never sufficient for Reader Knowledge.

Current access requires:

```text
exact official Reading
+
exact selected Reader
+
exact purchase-backed active Grant
```

Refund/revoke/expiry of Reader A's exact Grant closes Reader A access only. It does not delete the official Reading and does not revoke Reader B.

## 6. Price / Offer state

Product Owner decision on 2026-09-19 fixes the Standard Reading list price:

```text
Standard Reading list price = KRW 8,900
currency                    = KRW
```

This is **Product price authority**, not yet sale/charge authority. It does not by itself create an Offer, immutable Charge Terms, checkout eligibility, or payment authority.

Therefore migration 1130 remains unchanged and intentionally creates:

```text
Product          = yes, disabled
Capability Set   = yes
Capability Item  = yes
Product Offer    = no
Charge Terms     = no
Purchase Intent  = no
Payment          = no
Entitlement      = no
```

Do not materialize a new V1.1 Offer from the historical list price. New sales must implement the approved 2026-12-05 pricing and period contract with new immutable Offer/Charge Terms and separate activation approval. Migration 1130 remains unchanged.

## 7. Historical candidate supersession

Historical migration:

```text
1120_paid_general_natal_product_candidate.sql
```

is not rewritten.

Migration:

```text
1130_standard_love_relationship_reader_authority.sql
```

forward-retires:

```text
saju.general_natal.deep.v1
myeongha-saju-general-natal-deep-v1
KRW 9,900 charge terms
its Capability Set
```

The rows remain historical provenance.

## 8. Saju authority HOLD

Fresh Saju main at #1068 start:

```text
47d493535a2e251ac136bcc56fad54c2fe59f6f3
```

Fresh audit still reports:

```text
PRODUCTION INTERPRETATION AUTHORITY = BLOCKED
PUBLIC PRODUCTION READING RUNTIME   = BLOCKED
```

Relationship-specific research also remains non-Production.

Therefore this Product must remain:

```text
products.enabled = false
saleable Offer   = none
checkout         = blocked
Reading execution= blocked
```

No synthetic fixture, prompt-only inference, research claim, or Character LLM may fill the missing Saju authority.

## 9. Required next activation slices

Before sale activation:

1. Saju production-authorized `relationship + natal/general` interpretation authority.
2. Public Product Reading execution/finalization/grounding path.
3. Purchase runtime and Reader eligibility remain fail-closed as implemented in #1075; public purchase activation remains HOLD.
4. Verified Payment → purchase-backed Grant fulfillment for the exact authorized Capability.
5. **Official Reading + Reader Interpretation binding.** Migration 1210 and the v2 application/DB adapter implement the PR candidate: the first purchase may create one Reader-independent pending Reading; later Reader purchases reuse only a committed exact official Source Truth.
6. **Reader-scoped artifact source.** #1099 v1 remains legacy internal provenance. New `internal_qry_standard_reading_artifact_source_v2` requires exact Reader access and exact active purchase Grant. Raw ProductReadingResponse remains unavailable to ordinary runtime roles.
7. **Character Reader Knowledge.** `internal_qry_character_standard_reading_access_v1` returns only metadata for official Readings opened to that exact Character; it does not expose raw ProductReadingResponse.
8. Additional Reader Interpretation UX/Commerce materialization after Product/Offer authority explicitly distinguishes initial Reading purchase from lower-priced additional Reader access. No price/Offer is activated by this document.
9. Offer/charge-term materialization for the separately decided first-Reading list price only when Commerce activation authority permits it.
10. PortOne Sandbox E2E and independent refund/revoke tests.

## 10. Hard invariants

```text
Browser/SDK result != payment truth
Verified Payment != Entitlement
Entitlement aggregate != Reader Knowledge
Entitlement != Saju semantic authority
Product layer != Saju claim generator
Product != Reader
Official Reading = Saju Source Truth artifact
Reader Interpretation = presentation / explanation artifact
Reader personality != Source Truth
Additional Reader purchase != new official Reading generation
Reader A access != Reader B access
Reader refund/revoke != official Reading deletion
Character Chat may read only official Readings opened to that exact Character
Raw ProductReadingResponse != ordinary runtime payload
Historical #1090/#1099 provenance != permission to revive Reader-bound Reading identity
Character private memory != official Reading authority
```

## 11. Current verdict

```text
CURRENT_FIRST_STANDARD_PRODUCT       = standard.love_relationship
PRODUCT_READER_SEPARATION            = DEFINED
SPARSE_READER_SELECTION_SCHEMA       = DEFINED
OFFICIAL_READING_IDENTITY            = PR_CANDIDATE_FAIL_CLOSED
READER_INTERPRETATION_IDENTITY       = PR_CANDIDATE_FAIL_CLOSED
READER_ACCESS_GRANT_AUTHORITY        = PR_CANDIDATE_FAIL_CLOSED
CHARACTER_READER_KNOWLEDGE_SOURCE    = INTERNAL_PR_CANDIDATE_FAIL_CLOSED
LEGACY_READER_BOUND_BINDING_1090     = PRESERVED_IMMUTABLE
LEGACY_ARTIFACT_SOURCE_1099          = PRESERVED_INTERNAL
HISTORICAL_LIST_PRICE_KRW            = 8900
PRICE_AUTHORITY                      = LEGACY_ONLY
ADDITIONAL_READER_PRICE_AUTHORITY    = NOT_MATERIALIZED
SALEABLE_OFFER                       = NO
SAJU_RELATIONSHIP_AUTHORITY          = BLOCKED
PUBLIC_ARTIFACT_REREAD               = NO
PUBLIC_PURCHASE_ROUTE                = NO
PRODUCTION_ACTIVATION                = HOLD
```


## Initial vs Additional Reader Offer authority

- `standard_reading_offer_roles` is the server-owned authority that classifies an exact Product Offer as `initial_reading` or `additional_reader_interpretation`.
- `initial_reading` may create the exact reusable Official Reading only when that identity does not already exist.
- `additional_reader_interpretation` may never create an Official Reading. It requires an already committed reusable Official Reading and adds only the exact Reader interpretation/access provenance.
- The role is not inferred from client input, Reader identity, aggregate entitlement, or whether a Reading happens to exist. The Offer-role row is immutable provenance.
- This authority does not activate any real Offer, KRW price, payment rail, or Production Saju transport; those remain HOLD/out of scope.
