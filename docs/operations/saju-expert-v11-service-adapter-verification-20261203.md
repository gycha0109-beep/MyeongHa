# Saju Expert V1.1 서비스 Adapter 통합 검증 — 2026-12-03

## 판정

격리 합성 검증 범위에서 실제 엔진과 명하의 구매권·분할 전달 검증·원본 암호화 보관·기존 해설 생성/Reader를 연결하였다. 운영 발급 및 판매는 HOLD 유지. 전체 완료 기준은 아직 미충족이다.

- 의미 지원: 엔진 최종 registry 34/34, 기존 19, 신규 15(제한 8 포함).
- 기술 검증: 명하 Adapter에서 단일/양자 명식 각각 34/34, 분야×기본 목차 63/63. 실제 PG 구매권을 이용한 원본 발급·저장·재생과 대표 심화 해설 1건의 합성 생성/독립 Reader 성공.
- 운영 승인: 0/34. 신규 공식 운영 proof, 신뢰 키, 의미 승인, 공식 발급/판매 활성화 없음.

## 1. 작업 공간 및 인수

- 서비스: MyeongHa, branch codex/myeongha-narrative-contract-20261201, HEAD 66cb4af9cda11a2554660e0e897febdd537c676e.
- 엔진: https://github.com/gycha0109-beep/Saju, PR #2828 OPEN/Draft/미병합, 원격 브랜치 및 PR head SHA f60bc9b43cef4bae609bce3f5f0d4dc25c06d800 확인. 별도 detached checkout Saju-Expert-V11-Service-Pinned-20261203, tree cb71a8839059d680f39614603d3048ec5d4242c3. 기존 엔진 작업 공간 수정 없음.
- Node v24.20.0. npm ci --ignore-scripts --no-audit --no-fund, engine build/typecheck 성공. 공개 package self-reference 사용. 엔진 전체 13,567/1,720 결과는 인계 기준선이며 이번 실행 결과에 합산하지 않음. 검증된 소스 커밋 85ef538d1356459dabe6085039ad8c2e76dbcb1e와 최종 SHA 사이 src/scripts/package.json/package-lock.json 차이 없음.
- 인계 문서의 최종 v2와 실제 소스 계약을 사용. 기존 서비스 인계 문서 및 검증 증빙 확인. saju-narrative-user-e2e-finalization-20261202.md는 작업 공간에서 부재; 실제 증빙 및 구현 기준 검토.
- 재현: 서비스 루트에서 node scripts/local/prepare-saju-expert-v11-pinned.mjs [격리 엔진 경로] --build. 명시된 remote/branch/SHA/lockfile을 사용하고 clean checkout 및 생성 registry 대조. 기존 경로를 리셋하거나 덮어쓰지 않음. 환경변수 MYEONGHA_EXPERT_V11_ROOT로 다른 개발/CI checkout 경로 사용 가능. 운영 배포용 패키지/CI workflow 활성화는 별도.
- 기존 서비스 변경 및 미추적 파일 보존. 커밋, 푸시, 병합, 운영 DB, 결제, 유료 AI, 운영 키 작업 없음.

## 2. 구현

- apps/api/src/saju-expert-v11-service-adapter.ts: 고정 소스 로드, 실출생 Revision→engine request 변환, exact grant·subject·reading·target·period 결속, 별도 Ed25519 테스트 발급 서명, verifyDeliveryReceipt/openVerifiedDelivery/selected chapter/metadata, field delivery 검증. 신규 전달 버전 myeongha-expert-v11-service-delivery-v2, 테스트 발급 버전 myeongha-expert-v11-isolated-issue-v1. 기존 공식 V1 proof 수정/승격 없음.
- packages/domain/src/saju-expert-v11-product-registry.generated.ts: 실제 공개 registry에서 생성한 34행. 구 연구 35개와 기존 서술 범위는 보존. 공용 카탈로그에 의미 지원/제한/공식 승인/판매를 구분하여 표시; 운영 판매 및 발급 false.
- 신규 상품 재회(romance.reunion) 카탈로그 제외, 신규 generation route 차단, 격리 발급 Adapter 차단, 미적용 commerce candidate 2550의 신규 구매 admission/receipt fulfillment 차단. 기존 Reader route 및 기록 데이터 삭제/차단하지 않음. 기존 재회 실제 역사 발급물의 전용 회귀 fixture는 별도.
- apps/api/src/saju-expert-v11-isolated-archive.ts 및 2570_saju_expert_v11_isolated_archive.sql: 격리 전용 PostgreSQL 17 schema, 구매권+구매 Record의 정확한 출생 Revision 확인, 중복 발급 reservation, 압축 원본/서명/packet map을 512KiB 단위로 분할한 기존 AES-256-GCM 암호화, AAD에 subject/reading/grant/target/attempt/part/source 결속. ready 자료 덮어쓰기 경로 없음. 복호화 후 서명/목록/원본 재검증. 비인가 DB role 공개 접근 없음. 기존 개인정보 삭제 finalizer에 원본/부분 삭제 연동.
- apps/api/src/saju-expert-v11-isolated-narrative-bridge.ts: 기존 V1 지원 챕터 중 단일 명식, bounded 원본 판정, 하위/양자 패널 없는 경우에만 허용. 원문 paragraph와 검증된 claim/token 참조, registry 제한을 테스트 전용 evidence로 연결. 구 V1 공식 승인/공식 plan/render/grounding 조작 없음. 실제 비용·validator·artifact crypto·Reader를 재사용하는 대표 사례 검증. 사용자에게는 preview_only; 운영 공식 Reader에서 거부.
- 유보/상충/미검증 영역은 지원 실패로 바꾸지 않으며 V1에 억지로 긍정 해설로 변환하지 않는다. 전수 원본 연결과 모든 상품의 자연어 생성 가능성은 동일하지 않다.

## 3. 전수 계약 및 성능

합성 1개월(엔진 실제 계약 허용 범위), 단일/양자 각 34개 챕터 선택 복원 및 분야별 7개 목차 원본 참조 검증. 원본에서 유보된 state 그대로 보존. practical-guidance는 원본 제한과 해당 claim 참조를 포함하여 연결 판정. 8개 bounded limit는 registry와 실제 전달의 정확한 값 일치 검사. 상세 결과는 evidence의 contract-summary.json.

| Scope | Generate incl. prepare | Verify | Archive bytes | Packets | Max packet bytes | Peak RSS |
|---|---:|---:|---:|---:|---:|---:|
| wealth.invest selected | 6.40s | 2.34s | 88888030 | 110 | 5279 | 1.01GiB |
| all single 34 | 13.94s | 3.52s | 128026826 | 3310 | 130881 | 1.90GiB |
| all pair 34 | 15.21s | 3.98s | 138239965 | 3562 | 130881 | 1.90GiB |

Selected delivery packet bytes: 121233; selected field packet max: 5487 bytes. Packet limit 131072 bytes.

## 4. 34개 실제 원본 연결

아래는 기술적 원본 연결의 결과이며 운영 발급 승인이나 개별 명식의 긍정 판정이 아님. meaningState null은 기존 패널의 별도 meaningState 부재이며 미지원으로 집계하지 않음.

| Chapter | Approval | Single | Pair | Limit |
|---|---|---|---|---|
| wealth.acquire | existing | linked, legacy | linked, legacy | 수입·거래 성사 및 획득 규모는 예측하지 않습니다. |
| wealth.accumulate | existing | linked, legacy | linked, legacy | 자산 규모나 실제 저축률은 판정하지 않습니다. |
| wealth.manage | existing | linked, legacy | linked, legacy | 구체적인 자산 배분이나 재무 조언은 제공하지 않습니다. |
| wealth.invest | bounded | linked, established | linked, established | 재성 제어·자원 유지·강화·회복·제약에 한정합니다. 유효 보완 작용과 근 자체 손상의 미확보 양성 범위는 유보합니다. 투자 성과·수익률·매매 결정은 판단하지 않습니다. |
| career.aptitude | supported | linked, established | linked, established | 전통 직업 기능의 실제 작용과 제약을 탐색합니다. 객관적 직업 능력이나 직업 배정을 확정하지 않습니다. |
| career.employment | existing | linked, legacy | linked, legacy | 채용·취업일은 제외합니다. 관인·살인의 전체 성립은 원본 판정의 유보를 보존합니다. |
| career.change | bounded | linked, established | linked, established | 기존 역할 유지·제약 심화·신규 대안 형성에 한정합니다. 실제 기존 역할 기능의 완전한 소멸은 미검증이며 출처 종료를 역할 소멸로 해석하지 않습니다. |
| career.promotion | bounded | linked, established | linked, established | 확인된 국소 책임·지원·제약 및 근 작용에 한정합니다. 시간별 근 지원을 전문 기능 강화·형성이나 전체 복합 연쇄의 감당 및 성립으로 확대하지 않습니다. |
| career.honor | existing | linked, legacy | linked, legacy | 역사적 관직·공적 책임의 구조만 해석합니다. 현대 평판·수상·대중의 인정 및 지위 획득 사건은 명리학적 판정 범위가 아닙니다. |
| business.aptitude | supported | linked, established | linked, established | 주도·산출·자원화의 개별 실제 기능에 한정하며 사업 성공이나 전체 감당을 확정하지 않습니다. |
| business.start | existing | linked, legacy | linked, legacy | 사업 등록·창업 성사·매출은 제외합니다. 국소 기능이 실제 창업 활동을 뜻하지 않습니다. |
| business.manage | existing | linked, legacy | linked, legacy | 실제 회사 경영 능력·성과나 재무 상태는 판단하지 않습니다. |
| business.partner | supported | linked, established | linked, established | 개별 역할 및 선언된 공동·별도 자원과 국소 양자 비교에 한정합니다. 실제 자원 이전·상대 행동·의존·성공을 확정하지 않습니다. |
| business.expand | bounded | linked, not_established | linked, not_established | 확인된 국소 생산·자원·책임 기능과 근 작용에 한정합니다. 시간별 근 지원과 전체 전문 기능 강화·형성·복합 감당의 미검증 범위는 유보합니다. |
| romance.new | supported | linked, not_established | linked, not_established | 원국 대비 정확한 국소 기능 형성·노출만 관찰합니다. 실제 사람의 출현·만남 및 사건 시점을 확정하지 않습니다. |
| romance.develop | bounded | linked, established | linked, established | 확인된 동일 성궁 경로의 유지·강화·제약에 한정합니다. 동일 경로의 실제 회복 양성 미확인 범위는 유보합니다. |
| interpersonal.benefactor | bounded | linked, established | linked, established | 인성 실제 지원과 제약, 전통 귀인 표지를 구별합니다. 관인상생·구응 단독 성립 및 미확인 시간별 독립 지원 양성은 유보합니다. |
| interpersonal.support | bounded | linked, established | linked, established | 인성·비겁의 국소 지원·제약과 공존에 한정합니다. 관인상생·구응 단독 성립 및 미확인 시간별 독립 지원 양성은 유보합니다. |
| interpersonal.cooperate | existing | linked, legacy | linked, legacy | 실제 타인의 협력 여부를 확정하지 않습니다. |
| interpersonal.compete | existing | linked, legacy | linked, legacy | 승패·갈등·타인의 행동을 예측하지 않습니다. |
| marriage.spouse | existing | linked, legacy | linked, legacy | 배우자의 성격·외모·존재·성적 지향을 추정하지 않습니다. |
| marriage.timing | supported | linked, established | linked, established | 성궁 직접 연결과 독립 장기 기능의 조건·동기간 공존을 구별합니다. 결혼 사건·날짜를 확정하지 않습니다. |
| marriage.conjugal | bounded | linked, withheld | linked, withheld | 혼인 특화 성궁 구조 및 검증된 방향별 제약에 한정합니다. 두 명식 간 방향별 확정 보완 양성 미확인 범위는 유보합니다. |
| family.parents | existing | linked, legacy | linked, legacy | 부모의 실제 건강·재산·생사·행동을 추정하지 않습니다. |
| family.siblings | existing | linked, legacy | linked, legacy | 형제자매 수·관계 만족도나 실제 행동을 판단하지 않습니다. |
| family.children | existing | linked, legacy | linked, legacy | 출산 여부·자녀 수·건강·미래를 단정하지 않습니다. |
| family.relations | existing | linked, legacy | linked, legacy | 가족 전체 화목·불화나 구성원의 행동을 단정하지 않습니다. |
| health.historical | existing | linked, legacy | linked, legacy | 전통적 구조만 해석하며 의학적 체질·진단·질병 예측을 산출하지 않습니다. |
| health.balance | existing | linked, legacy | linked, legacy | 전통적 구조만 해석하며 의학적 체질·진단·질병 예측을 산출하지 않습니다. |
| health.time | existing | linked, legacy | linked, legacy | 전통적 구조만 해석하며 의학적 체질·진단·질병 예측을 산출하지 않습니다. |
| academic.learning | existing | linked, legacy | linked, legacy | 현대 학습 방식의 탐색 관점에 한정하며 성향의 객관 측정·지능은 제외합니다. |
| academic.exam | existing | linked, legacy | linked, legacy | 성적·합격은 제외하며 관인·살인 전체 성립 및 문창·학당의 추가 조건 유보를 보존합니다. |
| academic.admission | supported | linked, established | linked, established | 기존 학습 기반과 새 교육 단계의 요구 및 확인된 국소 장기 작용을 구별합니다. 진학·합격 사건은 확정하지 않습니다. |
| academic.major | supported | linked, established | linked, established | 독립 학문 활동별 전통 기능을 현대 탐색에 제한적으로 적용합니다. 객관적 능력 등급이나 전공 추천 순위를 확정하지 않습니다. |

## 5. 격리 PostgreSQL 실제 엔진 흐름

실제 PostgreSQL 17.11, 기존 disposable runner와 member/commerce 권한 사용, 합성 회원 인증과 실제 birth profile HTTP read, 새 합성 Revision/구매 Record 추가(기존 Revision 및 V1 기록 보존), 합성 verified Commerce receipt/grant 발급. wealth 기본/wealth.acquire 챕터 구매 후 실제 엔진 분할 전달 저장/재생. 해당 명식 wealth.acquire의 원본 withheld를 확인하고 해설 공급자 호출 없이 차단. family 기본/parents 구매 후 family.parents 실제 엔진 bounded 원문 및 원본 참조→기존 synthetic writer→validator→암호화 artifact→독립 Reader preview_only 성공. 동일 요청 재생성 안 함(호출 1회), 공식 Reader 거부, 다른 회원 접근 거부, 챕터 환불 후 해당 원본/Reader 접근 차단, 다른 기본 원본은 유지, 개인정보 삭제 worker 실행 후 신규 archive header 및 chunk 0건, 재접근 거부.

| Scope | Generate incl. prepare | Verify | Archive bytes | Packets | Max packet bytes | Peak RSS |
|---|---:|---:|---:|---:|---:|---:|
| BASE | 6.69s | 2.50s | 90291848 | 171 | 5279 | 1.07GiB |
| CHAPTER | 5.61s | 2.28s | 86255948 | 102 | 5279 | 1.45GiB |
| POSITIVE | 5.64s | 2.30s | 86423021 | 169 | 5279 | 1.61GiB |

BASE: compressed 5281660 bytes, 11 encrypted parts.
CHAPTER: compressed 5058072 bytes, 10 encrypted parts.
POSITIVE: compressed 5080591 bytes, 10 encrypted parts.

원본 아카이브 저장/재생은 통과했으나, 현재 테스트 구현은 압축 묶음을 복원한 후 내부 hash map 검증하는 방식이다. 운영용 hash별 직접 조회/지연 로딩, 분할 저장 수명주기, key rotation 및 backup erasure는 미검증. 운영 키는 만들지 않았다. 테스트 키는 일회성 메모리 키; 원본/키/개인정보를 문서·Git에 기록하지 않음.

## 6. 회귀 및 보호

Baseline: {"passed":9884,"failed":57,"pending":240,"suiteLoadErrors":5}

Current: {"passed":9886,"failed":57,"pending":243,"suiteLoadErrors":5}

New failures: 0; removed: 0; same failure identities: 62.

- 기존 격리 PG regression 24/24 pass, 기존 14개 Offer DB 재열람 14/14 확인, 표준 Reader/grant revocation 및 비용/장애 복구 포함.
- TypeScript 전체, 루트 build, Web build, Android/iOS export 확인. 기기 실행을 export 성공으로 간주하지 않음. 기존 사용자 흐름 잔여 과제는 보존.
- 계약 테스트는 별도 명시적 환경 설정으로 실행. 기본 전체 회귀에서 추가 3개는 외부 pinned engine opt-in으로 표시됨(별도 실행 통과). 실제 PG V11 opt-in case 별도 실행.
- 개별 기존 실패 ID와 suite load error는 evidence/regression-comparison.json에 보존. 기존 실패를 신규 실패와 구분.

## 7. 남은 계약 결손 / 출시 전 항목

1. 최종 engine v2는 mode synthetic_validation 및 monthCount=1만 허용한다. 정식 서비스 identity/reference, 실제 운영 신뢰 등록/공식 proof, 장기 기간 지원이 없다. 이를 V1 공식 proof로 승격하거나 12/120개월 검증을 우회하지 않았다. 독립 엔진 연구 재개 없이 필요한 최소 기술 계약: 별도 production delivery authority, non-synthetic request binding, 승인된 기간 범위, key/release/claim·plan·render·grounding 서명.
2. 기존 writer는 V1 semanticUnits/official plan/render 중심이며 쌍방 directional evidence와 withheld/conflict 상태의 기본 목차를 표현할 새 계약이 필요하다. 현재 대표 single bounded 기존 챕터만 preview 생성 성공; 신규 15개, 8개 제한의 생성 전수, 양자 및 9개 기본 전체의 공식 발급/자연어 생성은 미완료. 63/63은 원본 참조 확인이다. 기존 source authority/registry/validator 조건을 우회하지 않음.
3. 운영 DB용 schema/worker 권한/서명 저장, immutable archive 직접 packet lookup, 운영용 durable queue/recovery 및 lease, 정확한 구매/Revision/동의 결속, 운영 키/폐기, 저장·비용·장기 메모리 부하, 공식 archive replay 및 모든 부정 경로의 실제 운영 권한 검증 미완료. 현재 isolated repository는 admin 권한의 disposable PG fixture에 한정되며 운영 runtime에 연결되지 않음. pending attempt는 중복 방지하며 재실행을 자동 허용하지 않음.
4. 120개월 엔진 선행 측정 19분30초/6.29GiB는 엔진 인계 수치이며 이번 통합 측정이 아님. 1개월 실측에서도 원본 크기가 크므로 비동기 처리 필수. 제공 기간 확정 이후 대표 단일/양자/기본·심화 및 동시 부하 측정; HTTP 요청 중 실행하지 않는 durable worker 필요.
5. 실제 DeepSeek 및 모델 품질, 의미 정확성 평가, 가격 및 판매 승인은 별도. 기존 Wealth/Luna 및 기존 V1 운영 발급 경로를 수정하지 않았으며 전용 UI 실제 회귀는 후속. Android 생성 중 재실행/권한 회수/개인정보 삭제, 기존 14개 상품 화면, 다국어·접근성, 최종 실제 UI 회귀, iOS 실기 필요.

## 8. 재현

- node scripts/local/prepare-saju-expert-v11-pinned.mjs [격리 checkout] --build
- MYEONGHA_EXPERT_V11_VALIDATION=explicit-local-only, Node 24 --max-old-space-size=8192; vitest run saju-expert-v11-service-adapter saju-narrative-catalog-http-v1 saju-narrative-service-http-v1
- node scripts/local/run-narrative-postgres-integration-v1.mjs --expert-v11
- node scripts/local/run-narrative-postgres-integration-v1.mjs
- npm run typecheck; npm run build; npm run build:web; npm run export:ci -w @myeongha/mobile; vitest run; git diff --check

공식 운영 판매/발급 HOLD 유지.
