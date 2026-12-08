# MyeongHa

> **현행 상품 정책:** [V1.1 가격·제공 기간 승인 정본](docs/SAJU_V11_PRODUCT_PRICING_AND_PERIOD_POLICY_20261205.md). 2026-12-05 승인 정본: 기본 9,900원 / 단일 심화 4,900원 / 양자 심화 9,900원 / 올해 5,900원 / 이달 1,900원. 기본·심화 원국·대운 + 향후 12개월, 올해·이달 해당 기간, 신규 발급본 온라인 1년 보관·재열람, 내부 분석 근거 1개월 보관, 무료 PDF 개인 소장(기존 구매권 및 환불·삭제·동의 계약 유지). 신규 판매 및 공식 발급 HOLD.

명하는 **9개 전문 분야의 사주 기본 해설서 및 개별 심화 해설서를 제공하는 캐릭터 기반 서비스**입니다. 기존 캐릭터·구매 기록은 보호하며 신규 자유 상담 챗봇은 보류합니다.

## Authority baseline

구현은 `/docs/MASTER_SPEC_INDEX.md`에서 시작합니다.

핵심 경계:

- Saju Engine: 명식 계산과 해석 의미 authority
- Character Runtime: 허용된 의미의 캐릭터 표현
- Relationship / World: 사용자-캐릭터 관계와 세계 상태
- MyeongHa backend: 사용자 데이터, 권한, idempotency, lifecycle authority

현재 `/docs/PACK_VALIDATION_REPORT.md` 기준으로 implementation scaffold는 시작할 수 있지만 final DDL / production baseline은 명시된 Source Gap과 OPEN-P0가 닫히기 전까지 승격하지 않습니다.

## Foundation status

공유 contract/domain foundation은 framework-neutral하게 유지하며, Web UI는 기존 화면과 URL을 보존하는 React/TypeScript/Vite 다중 페이지 구조로 단계 전환 중입니다.

- Node 24 / npm 11
- strict TypeScript
- React 19 / Vite 8 Web UI
- bounded shared contracts
- immutable versioned registry primitives
- fail-closed capability gate
- explicit character-grant snapshot helper
- API boundary skeleton

Mobile framework와 production database migration은 authority gap을 우회해 먼저 확정하지 않습니다.

## Runtime status

실제 production/runtime 실행 상태는 repository-local build 및 deployment-configuration 검사와 분리해 [`docs/RUNTIME_STATUS.md`](docs/RUNTIME_STATUS.md)에서 관리합니다.

특히 green `npm run check` 또는 READY 상태의 static Vercel deployment만으로 executable `/api` runtime이나 현재 production Supabase schema가 검증되었다고 간주하지 않습니다.
