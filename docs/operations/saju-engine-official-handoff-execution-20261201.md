# 명하 — 공식 사주 엔진 인계 및 추가 구현 실행 명세 (2026-12-01)

## 0. 범위 및 기준
- 서비스: MyeongHa-Refactor-20261201 / codex/myeongha-narrative-contract-20261201 / 66cb4af9cda11a2554660e0e897febdd537c676e, 미커밋 변경 보존.
- 엔진: Saju-Expert-V1 / codex/saju-expert-v1 / 659c2d0517a12bea53c6c2edbd7d5c09662c1c26 + 미커밋 연구 구현. 읽기 전용 확인. 현재 공식 host/production/contracts/handoff 추적 파일의 변경 없음; 최근 연구 및 시간 흐름 구현은 공식 권한을 변경하지 않는다.
- 연구 결과의 구현 여부, 공식 아카이브 소비 가능 여부, 신규 공식 발급 가능 여부, 완성 기본 상품 생성 가능 여부는 서로 다른 기준이다. 엔진 규칙 자체의 진실성이나 과학적 정확성을 보증하지 않는다.
- 서비스에서 관찰된 최신 기존 dist 실행: 합성 명식 9개 분야/35개 챕터, 926개 claims, researchOnly=true/productReleaseAuthorized=false/maySell=false. dist가 최신 미커밋 소스 전체와 동일하다고 주장하지 않는다.
- 신규 생성, 실제 결제/발급/판매, 외부 모델, 운영 DB/배포는 HOLD 유지. 아래는 엔진에 대한 후속 구현 명세이지 지금 적용한 변경이 아니다.

## 1. 공식 근거 지원 매트릭스
| 캐릭터 | 상품 / Expert 도메인 | 공식 Saju 도메인 / capability | 상태 | 구현 요구사항 |
|---|---|---|---|---|
| 백헌 | wealth | wealth / wealth:natal | 기존 아카이브 SUPPORTED | 신규 서명 발급의 승인된 의미 등록 및 전문 분야별 전체 목차 근거 |
| 태겸 | business | business / business:natal | 기존 아카이브 SUPPORTED | 동일, 사업 실적·성사 추론 금지 |
| 여울 | career | career / career:natal | 기존 아카이브 SUPPORTED | 동일, 취업·승진·이직 확정 추론 금지 |
| 세연 | romance | relationship / relationship:natal:general | 기존 아카이브 SUPPORTED; 제한된 issuer | 연애 일반과 배우자/타인/궁합 경계, 대운·기간·제약 근거 |
| 라현 | marriage | relationship / relationship:natal:spouse | PARTIAL | 배우자 위치 및 궁위 제한 의미의 실제 delivery와 official canonical handoff/서명 아카이브를 결속. 결혼 성립이나 배우자 개인 속성은 별도 미지원으로 보존 |
| 윤호 | academic | 정식 도메인/키 미확정 | UNSUPPORTED (공식) | 학습·시험 구조의 승인 규칙과 판정 단위, 평가/표현/준비 제약, 조건 및 기간 의미, 공식 실행·서명 |
| 도윤 | interpersonal | relationship 계열, 정식 독립 capability 미확정 | UNSUPPORTED (공식) | 교류·지원·협력·경쟁의 승인된 개인 구조와 한계. 연애 일반 아카이브의 재라벨링 금지 |
| 서린 | family | family:natal:parents, family:natal:children | UNSUPPORTED (공식) | family producer 및 형제자매/가족관계의 별도 승인 범위, 관측 불가한 가족 타인 속성 차단 |
| 미라 | health | 정식 도메인/키 미확정 | UNSUPPORTED (공식) | 전통 명리학적 균형/구조의 승인된 문화적 해설만. 의학적 진단, 위험 예측, 치료, 수명 판정은 금지 |

네 분야의 기존 아카이브는 공식 소스가 실제로 존재하고 검증될 때 소비할 수 있다는 의미다. 모든 회원의 발급물 또는 최신 신규 발급 가능 상태를 확인한 것이 아니다. 현재 공식 handoff는 7개 목차의 완전성을 나타내는 권한 근거를 제공하지 않으므로 전체 신규 유료 해설 적격성은 보류한다.

## 2. 실제 코드 기준 및 선행 작업
엔진 소스:
- src/reading/expert-reading-registry.ts: EXPERT_DOMAIN_REGISTRY, EXPERT_CHAPTER_REGISTRY, prepareExpertReading, runExpertReading; 연구 전용 플래그 유지.
- src/reading/expert-domain-context.ts, expert-seven-chapters.ts, expert-chapter-meaning.ts, expert-academic-final.ts, expert-health-domain.ts: 연구 Claim/Evidence 생산 및 결속. src/research/expert-chapter-meaning-sources.ts: 독립 챕터 의미 검토와 잔여 제약.
- src/interpretation/saju-engine-capability-frontier.ts 및 saju-engine-authority-intake.ts: 공식 capability와 승격 경계. preview/research를 공식 실행으로 우회하지 않는다.
- src/production/production-relationship-official-reading-issuer.ts: 기존 제한적 연애 일반 발급 경로; production-spouse-official-reading-host.ts: 배우자 제한 delivery. src/host/t10-production-pair-issue-proof.ts: 서명 후보 source_owned_candidate_unissued, 발급·판매 권한 없음.
- src/reading/official-reading-semantic-source-handoff.ts: OfficialReadingSemanticSourceHandoff / OfficialReadingSemanticSourceUnitHandoff. snapshotId, interpretationRunId, registrySnapshotId, semanticHash, sourceEvidenceHash, officialPlanId/hash, officialReportId/hash 및 sections/units, methodology, 원본 claim/fact/source/upstream refs, qualifiers, prohibitedExtensions. 현재 claimRelations·35챕터 공식 권한·명하 7개 목차 결속을 제공하지 않는다.
- src/reading/character-grounding-v2.ts: canonical unit ↔ grounding unit 및 disclosures/ambiguities.

서비스:
- apps/api/src/saju-production-reading-issue-source-v1.ts: verifyArchivedSajuProductionIssueProofV1, bindCanonicalSource, authenticateIssueProof (Ed25519).
- apps/api/src/saju-canonical-reader-source-v1.ts: admitSajuCanonicalReaderSourceV1 및 기존 Reader projection. 원본 full native response hash, stable grounding hash, DB reading ID가 서로 다름.
- apps/api/src/postgres-approved-saju-reading-access-v1.ts: 기존 회원/구매 기록의 서명 검증과 archiveReadingId/canonicalSourceHash 결속.
- apps/api/src/saju-narrative-source-adapter-v1.ts, packages/contracts/src/saju-narrative-consumption-draft.ts: 실제 공식 source → 공통 V1 근거; 지원되지 않는 section/chapter는 보류.
- packages/domain/src/saju-narrative-engine-support-matrix-v1.ts: 9개 분야 및 35개 챕터 공식/연구 상태; apps/api/src/saju-narrative-official-generation-v1.ts: 공식 생성 전 적격성 gate 및 HOLD.

## 3. 엔진 구현 순서 (실행 명세)
A. 공식 capability 및 의미 승인
1. 기존 승인 등록 및 terminal boundary를 그대로 유지한다. 새로운 product ID를 engine ENUM에 복제하지 말고, 별도 승인된 capability key와 source scope를 정의한다.
2. 각 분야의 현재 연구 registry/producer를 조사하고 실제 허용된 원본 Claim만 공식 registry에 연결한다. 독립 규칙의 의미/근거/적용 조건/금지 추론/출처/버전 테스트를 작성한다. 출생 시간 미상이나 의미 부족은 withheld로 남긴다. 연구 코드의 release flag를 true로 바꾸는 것만으로 완료 처리하지 않는다.
3. 가족·건강·학업·인간관계 등 신규 도메인에 대해 official request admission, 실행, plan/render, semantic projection을 연결한다. 배우자는 기존 bounded scope부터 시작한다. 기존 4개 분야 issuer/아카이브 호환성 회귀 테스트 유지.
B. 서명된 공식 근거 전달 계약
1. 기존 공식 발급 envelope (myeonghwa-production-reading-issue-proof-v1, Ed25519) 및 기존 v2 product response를 임의 변경하지 않는다. 신규 필드가 필요하면 명시적인 버전의 source handoff를 설계하고 verifier와 함께 승인한다.
2. 요청 식별자: 분야 capability, immutable birth revision/snapshot, 기간 참조 및 층, 출생 시간 상태, 궁합일 경우 양쪽 person/role/revision/snapshot/direction을 분리. 실제 출생/고객 데이터 대신 합성 샘플로 테스트.
3. 응답: 실제 원본 판정 ID/claimType, 상태(supported/conditional/conflicted/withheld 또는 명시적 미지원), fact/source/upstream/claim relation IDs, 적용 조건·상충 관계의 양 끝·금지 추론, methodology/rule version, 원본/registry/plan/report hash 및 engine version. 공개된 원본 필드만 전달하며 누락은 null/unknown/withheld.
4. 원국과 시기별 판정 연결: timeLayer(natal/dayun/annual/monthly), 원본 적용 범위 및 해당 층의 계산·판정 ID, 시간 구간과 경계, 출생 시간 미상/대운 미확정, 상충하는 조건과 유보를 제공한다. 단순 timing axis나 월운 레코드 존재만으로 대운 해석을 승인하지 않는다.
5. 7개 기본 목차(domain-judgment, natal-structure, strengths-constraints, interactions, dayun-changes, period-flows, practical-guidance)에 대한 실제 의미 unit IDs 및 지원/유보 상태를 engine-authorized section handoff에 연결한다. section IDs는 서비스 presentation taxonomy로 정의하고 엔진의 판정 도메인·chapter ID와 구분한다. 판정 생성 없는 현실적 대응 범위만 포함한다.
6. 35개 엔진 챕터별로 chapterId, 공식 support, 관련 분야/capability, 필요한 입력, 검증된 claim/unit refs, 조건·제약 및 별도 생성 범위를 versioned handoff에 명시. 연구 registry의 implemented는 공식 supported의 증거가 아니다. 별도 상품 승인/가격/구매권은 서비스 외부의 제품 정책.
7. 위 handoff 전체를 서명된 readerSourceHash에 결속. issuer/audience/keyId/authorityHash, 요청/응답 hash, 원본 native ID/DB archive ID, 실행 ID, releaseRef 등을 기존 방식으로 확인한다. HMAC preview proof, pair candidate proof, 미서명 JSON을 공식 근거로 수용하지 않는다.
C. 궁합 및 재회
1. 기존 pair candidate 서명은 그대로 보존하고 실제 발급 권한과 분리한다. 두 사람의 서로 다른 immutable 명식 및 동의/권한 경계, 대상 방향과 관계 맥락, 각 원본 근거와 상대 비교 근거를 검증하는 공식 pair issue/reader handoff가 필요하다.
2. 재회는 현재 unsupported 유지. 두 명식과 실제 이력/양측 의사가 있더라도 재회 가능성의 객관적 확정 또는 타인의 의사 추정은 불가하다. 의미 규칙 및 출시 근거 승인 없이는 유료 상품으로 등록하지 않는다.
D. 독립 기간 상품
1. year/month 기존 승인 component, Offer 및 가격 보존. 기존 signed temporal calendar/two-window binding은 별도 유지. 각 기간 경계·원본 참조·dayunOverlap unavailable/resolved 처리 검증.
2. 전문 분야 기본 해설의 시간층 근거와 올해/이달 별도 상품의 기간 권한을 혼동하지 않는다.

## 4. 완료 검증 기준
- 모든 신규 공식 capability에 대해 승인 registry → 실행 → 원본 plan/render → semantic handoff → Ed25519 receipt → archive replay를 합성 환경에서 연결.
- 정상 서명, 잘못된 키/issuer/audience, signature/hash/payload/readerSource 변조, 다른 birth/revision/reading/period/target 및 재사용 방지, unsupported/withheld/condition/conflict, dangling fact/claim refs, 두 인물 뒤바뀜을 검증. 실제 source 근거 누락 시 정상 완성 상품으로 반환하지 않는다.
- 공식 응답 fixture는 실제 엔진에서 생성한 합성 명식 결과와 검증 키로 재생 가능하게 보존한다. 서비스 내부 fixture를 공식 발급 결과로 포장하지 않는다.
- 9개 분야와 35개 챕터의 상태를 소스 및 실제 producer 실행 증거에 따라 갱신한다. 공식 지원하지 않는 주제는 구현/승격 대신 명확한 제한으로 남길 수 있다.
- 기존 엔진/서비스 모든 관련 회귀, 타입 검사, 빌드. 승인 없는 운영 연결/실발급/유료 모델은 계속 HOLD.
- 서비스의 후속 작업은 검증된 공식 handoff 버전 소비 및 각 section의 근거 적격성 적용. DB·화면 작업은 이번 단계 범위 밖이다.

## 5. 35개 챕터별 실행 요구 (실제 registry에서 추출한 제한)
공통 누락: 모든 챕터에 해당 chapterId에 결속된 공식 capability admission·검증 가능한 Claim/Evidence·서명된 section/챕터 지원 상태·출처 및 원본 해시가 필요하다. 아래 19개 implemented도 이 권한 경로가 없으며, 15개 partial은 기재한 의미 결함부터 해소하거나 범위를 제한해야 한다. 1개 unsupported(재회)는 유지한다. 각 행의 검증: 해당 제한을 위반한 결과 거부, 근거 부재/조건/유보 유지, 공식 서명 및 구매권 이후에만 해당 chapter ID로 생성.

| 엔진 챕터 | 연구 지원 | 생산 모듈 | 필요한 입력 | 실제 엔진 제한 | 공식 상태 |
|---|---|---|---|---|---|
| wealth.acquire | implemented | seven | snapshot, context / 선택: chronology | 수입·거래 성사 및 획득 규모는 예측하지 않습니다. | UNKNOWN (미승격) |
| wealth.accumulate | implemented | seven | snapshot, context / 선택: chronology | 자산 규모나 실제 저축률은 판정하지 않습니다. | UNKNOWN (미승격) |
| wealth.manage | implemented | seven | snapshot, context / 선택: chronology | 구체적인 자산 배분이나 재무 조언은 제공하지 않습니다. | UNKNOWN (미승격) |
| wealth.invest | partial | seven | snapshot, context / 선택: chronology | 현대 투자 활동의 위험 선호나 자산별 운용 의미에 대한 직접 문헌은 부족합니다. | UNKNOWN (미승격) |
| career.aptitude | partial | seven | snapshot, context / 선택: chronology | 직업군별 독립 적성 규칙 및 객관 역량의 직접 근거 부족. | UNKNOWN (미승격) |
| career.employment | implemented | seven | snapshot, context / 선택: chronology | 채용·취업일은 제외합니다. 관인·살인의 전체 성립은 원본 판정의 유보를 보존합니다. | UNKNOWN (미승격) |
| career.change | partial | seven | snapshot, context / 선택: chronology | 실제 직업 변경과 새 직장으로의 전환을 결속하는 독립 의미 부족. | UNKNOWN (미승격) |
| career.promotion | partial | seven | snapshot, context / 선택: chronology | 재성→관성→인성 전체 연쇄의 동일 경로 감당 및 현대 조직 내 승진 특화 의미 미완결. | UNKNOWN (미승격) |
| career.honor | implemented | seven | snapshot, context / 선택: chronology | 역사적 관직·공적 책임의 구조만 해석합니다. 현대 평판·수상·대중의 인정 및 지위 획득 사건은 명리학적 판정 범위가 아닙니다. | UNKNOWN (미승격) |
| business.aptitude | partial | seven | snapshot, context / 선택: chronology | 사업가 적성이나 사업 유형별 의미를 배정하는 독립 문헌 부족. | UNKNOWN (미승격) |
| business.start | implemented | seven | snapshot, context / 선택: chronology | 사업 등록·창업 성사·매출은 제외합니다. 국소 기능이 실제 창업 활동을 뜻하지 않습니다. | UNKNOWN (미승격) |
| business.manage | implemented | seven | snapshot, context / 선택: chronology | 실제 회사 경영 능력·성과나 재무 상태는 판단하지 않습니다. | UNKNOWN (미승격) |
| business.partner | partial | seven | snapshot, context / 선택: chronology | 상대 명식의 사업 전용 상호작용 및 실제 동업 계약·기여의 독립 규칙 없음. | UNKNOWN (미승격) |
| business.expand | partial | seven | snapshot, context / 선택: chronology | 동일 경로의 산출·재성·책임 연쇄 전체 감당 및 규모 변화 의미 부족. | UNKNOWN (미승격) |
| romance.new | partial | seven | snapshot, context / 선택: chronology | 현대 연애의 새로운 인연에 대한 독립 문헌 규칙 부족. 함지는 후보만. | UNKNOWN (미승격) |
| romance.develop | partial | seven | snapshot, context / 선택: chronology | 현대 연애 관계의 실제 발전 의미와 상대 이력 필요. | UNKNOWN (미승격) |
| romance.reunion | unsupported | seven | snapshot, context / 선택: chronology | 한 명식에서 상대의 감정·의도·재회 여부를 판단할 문헌 근거가 없습니다. 두 명식과 실제 관계 이력이 필요한 궁합 통합 요청입니다. | UNSUPPORTED |
| interpersonal.benefactor | partial | seven | snapshot, context / 선택: chronology | 천을귀인은 양귀·음귀 및 동지·하지·주야 등 계산설이 병존해 단일 등록 규칙을 확정하지 않았습니다. 인성 지원은 특정 외부 인물의 출현을 뜻하지 않습니다. | UNKNOWN (미승격) |
| interpersonal.support | partial | seven | snapshot, context / 선택: chronology | 실제 인복·타인 호의의 직접 독립 의미 없음. | UNKNOWN (미승격) |
| interpersonal.cooperate | implemented | seven | snapshot, context / 선택: chronology | 실제 타인의 협력 여부를 확정하지 않습니다. | UNKNOWN (미승격) |
| interpersonal.compete | implemented | seven | snapshot, context / 선택: chronology | 승패·갈등·타인의 행동을 예측하지 않습니다. | UNKNOWN (미승격) |
| marriage.spouse | implemented | seven | snapshot, context / 선택: chronology | 배우자의 성격·외모·존재·성적 지향을 추정하지 않습니다. | UNKNOWN (미승격) |
| marriage.timing | partial | seven | snapshot, context / 선택: chronology | 혼인에 특화된 성립 조건과 두 경로의 직접 관계 결속이 부족합니다. | UNKNOWN (미승격) |
| marriage.conjugal | partial | seven | snapshot, context / 선택: chronology | 개인 원국과 두 명식의 기능이 실제 부부관계 효력으로 연결되는 조건 부족. | UNKNOWN (미승격) |
| family.parents | implemented | seven | snapshot, context / 선택: chronology | 부모의 실제 건강·재산·생사·행동을 추정하지 않습니다. | UNKNOWN (미승격) |
| family.siblings | implemented | seven | snapshot, context / 선택: chronology | 형제자매 수·관계 만족도나 실제 행동을 판단하지 않습니다. | UNKNOWN (미승격) |
| family.children | implemented | seven | snapshot, context / 선택: chronology | 출산 여부·자녀 수·건강·미래를 단정하지 않습니다. | UNKNOWN (미승격) |
| family.relations | implemented | seven | snapshot, context / 선택: chronology | 가족 전체 화목·불화나 구성원의 행동을 단정하지 않습니다. | UNKNOWN (미승격) |
| health.historical | implemented | health | snapshot, assessment | 전통적 구조만 해석하며 의학적 체질·진단·질병 예측을 산출하지 않습니다. | UNKNOWN (미승격) |
| health.balance | implemented | health | snapshot, assessment | 전통적 구조만 해석하며 의학적 체질·진단·질병 예측을 산출하지 않습니다. | UNKNOWN (미승격) |
| health.time | implemented | health | snapshot, assessment / 선택: chronology | 전통적 구조만 해석하며 의학적 체질·진단·질병 예측을 산출하지 않습니다. | UNKNOWN (미승격) |
| academic.learning | implemented | academic | snapshot, assessment, context / 선택: chronology, period | 현대 학습 방식의 탐색 관점에 한정하며 성향의 객관 측정·지능은 제외합니다. | UNKNOWN (미승격) |
| academic.exam | implemented | academic | snapshot, assessment, context / 선택: chronology, period | 성적·합격은 제외하며 관인·살인 전체 성립 및 문창·학당의 추가 조건 유보를 보존합니다. | UNKNOWN (미승격) |
| academic.admission | partial | academic | snapshot, assessment, context / 선택: chronology, period | 학당·관성의 전통 학업 맥락을 적용하되 현대의 특정 교육 단계·학교 입학 규칙은 직접 근거가 부족합니다. 실제 진학 여부는 제외합니다. | UNKNOWN (미승격) |
| academic.major | partial | academic | snapshot, assessment, context / 선택: chronology, period | 전공별 독립 의미와 학과 추천 근거 부족. | UNKNOWN (미승격) |

연구 registry counts: {"implemented":19,"partial":15,"unsupported":1}. 공식 판매 가능 0/35.

## 2026-12-01 서비스 마감 검증 기록

- 서비스 기준 HEAD: `66cb4af9cda11a2554660e0e897febdd537c676e`; 엔진 HEAD: `659c2d0517a12bea53c6c2edbd7d5c09662c1c26`. 엔진 공식 host/production/contracts/handoff 변경 없음. 기존 미커밋 작업 보존.
- 실제 기존 엔진 빌드의 합성 입력: 9개 분야, 35개 챕터, 926개 claim. 서비스 연구 어댑터 직접 실행 결과 research_only, releaseEligible=false, 926개 unit, authority 변경 입력 held. 현재 미커밋 엔진 소스 전체와 기존 빌드의 일치성은 별도 검증하지 않았음.
- 네 분야의 실제 공식 응답 계약 기반 합성 Ed25519 검증 및 payload 변조 차단 통과. 운영 발급물을 사용하지 않았음. full native response hash와 stable grounding response hash를 분리하고 archive reading ID와 canonical source hash 결속을 검증함.
- 공식 지원 현황: 기존 아카이브 연결 가능 4, 제한적 결혼 지원 1, 연구 전용 4. 챕터 연구 구현 19/부분 15/미지원 1; 공식 확인 불가 34/미지원 1, 신규 판매 가능 0. 공식 서명에 의한 7개 목차 및 챕터 적격성 증명이 없으므로 신규 완성본 생성은 HOLD.
- 최종 관련 검증: 19개 파일 117개 통과, 실패 0. TypeScript 전체 검사, 루트 빌드, Web production build, git diff --check 모두 exit 0. Web 비모듈 script 경고와 Git 줄바꿈 경고는 존재.
- 전체 회귀 중간 실행: 9840 통과, 63 실패, 215 skip. 수정 중 발생한 신규 5개 실패는 최종 관련 검증에서 모두 통과. 나머지 58개 실패는 기존 실패 수와 동일하며 SQL 줄바꿈/해시, 누락 workflow, Windows 실행 도구 및 파일시스템 제약, 기존 Wealth/Luna 503 등으로 분류. 기존 58개와 개별 목록 대조 및 최신 변경 전체 재실행은 미완료이므로 전체 무회귀를 확정하지 않음. 원본 전체 실행 보고서: `%TEMP%/myeongha-service-engine-closure-regression-20261201.json`.
- 서비스 어댑터와 공식 근거 검증 경로는 격리 검증 완료. 운영 생성 호출 연결 및 실제 엔진의 신규 공식 signed handoff 검증은 후속 범위이며 운영 발급/판매는 HOLD 유지.
- 운영 DB 변경, 유료 API 호출, 발급, 결제, 배포, 커밋, 푸시, 병합 및 독립 엔진 소스 수정 없음.
