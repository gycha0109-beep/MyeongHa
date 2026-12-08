# 명하 V1.1 단일 서비스 통합 검증 — 2026-12-04

> 2026-12-05 현재 상품 정책: [가격·제공 기간 승인 정본](../SAJU_V11_PRODUCT_PRICING_AND_PERIOD_POLICY_20261205.md). 2026-12-05 승인 정본: 기본 9,900원 / 단일 심화 4,900원 / 양자 심화 9,900원 / 올해 5,900원 / 이달 1,900원. 기본·심화 원국·대운 + 향후 12개월, 올해·이달 해당 기간, 신규 발급본 온라인 1년 보관·재열람, 내부 분석 근거 1개월 보관, 무료 PDF 개인 소장(기존 구매권 및 환불·삭제·동의 계약 유지). 신규 판매 및 공식 발급 HOLD. 이전 검증 실행 기록은 당시 증빙이다.

상태: 부분 검증, 공식 발급 0/34 및 판매 HOLD. 본 문서는 최종 합격 선언이 아니라 실제 실행 증빙의 통합 기록이다.

## 인수 범위
- 서비스 HEAD 66cb4af9cda11a2554660e0e897febdd537c676e, codex/myeongha-narrative-contract-20261201. 기존 미커밋·미추적 작업 보존.
- 독립 엔진 v3 고정 HEAD 1645af4aa896337d53aab88da3ff325182b4a9e0, runtime 8325bc1be0d8e5a867b118d24aaa84bef7a8710e. 인수 시 clean 확인. 엔진 연구/수정/배포 없음.
- 선행 인계: adapter/foundation/release-readiness/final-closure/v3-final-service-integration 문서 및 독립 엔진 기술 인계 확인. 상품 9/34, 63 목차, 제한 8개, 엔진 회귀 13,567 중복 제거 합산, 서비스 기존 V1·v2 보호 및 실제 14/33 기록 열람, PG17.11 회귀 24/24, AI 평가 45개/9 캐릭터 계획은 선행 증빙이다.
- 최신 전체 회귀 기준은 9,922 통과, 기존 실패 56, 기존 suite 오류 5, skipped 289, 파일 1,311, exit 1. 신규 실패/오류 0. 별도 캐릭터 회귀 209/216. TypeScript/build/Web/Android·iOS export 선행 exit 0. 다른 시점 수치 합산 금지. 기존 P0/P1 실패는 출시 전 별도 확인 필요.

## 분리 실행 및 이전 시험 재사용
기존 split-ui-1/live-ui-db-progress.json의 실제 저장 5/5, 암호화 5, 평문 0, dispatch 5, versioned 5 및 최초 Android Reader 성공 증빙 확인. 이전 사용자 중단으로 재실행 복원 미검증. 기존 격리 DB 컨테이너와 임시 포인터는 종료 정리되었고 재사용할 실행 DB 없음. 이전 증빙은 그대로 유지.
새 시험은 동일한 5개 실제 자료만 재생성 후 엔진 종료, Web 프로세스 종료, Android 실행 순서를 유지한다. 새 실행마다 증빙 폴더 이름 분리. 홈 화면 복구 1회에 한해 최초 실패와 복구 성공을 별도 기록. 기존 notification classification 3/3 재통과, node syntax check 통과.
최초 재개 시 기존 v2 엔진 경로에 v3 경로를 전달해 EXPERT_V11_PIN_MISMATCH로 차단됨. 생성/발급 없음. 올바른 별도 고정 경로로 재실행. 보안 검증을 완화하지 않음.

## 실제 재개 시험 (18:24 KST 현재)
증빙: docs/operations/evidence/saju-expert-v11-v3-residual-final-20261204/unified-split-run-2.log 및 split-ui-2026-12-04T09-16-47-836Z/live-ui-db-progress.json, native XML/PNG.
- 실제 Web 로그인, 출생 정보, 구매 및 생성: 재물운 기본/심화, 사업운 기본, 연애운 기본/양자 심화. 5 artifacts, 5 encrypted, 0 plaintext, 5 dispatches, 5 grants, 5 versioned, workerFailed=false. 신규 중복 0. 이전 5/5와 합산하지 않음.
- Android 첫 로그인, 보관함, 재물운 기본 Reader, 재물운 심화 및 사업운 Reader 통과.
- 실제 강제 종료/재실행 PID 2577 -> 4246, 최초 홈 화면 체류로 실패, 같은 PID 1회 재시도 후 로그인·보관함·Reader 복원 통과.
- 양자 Web/Android 양방향 표시 및 PID 4246 -> 4939 재실행, 동일한 홈 화면 1회 복구 후 Reader 열람 통과. 양자 실제 계약의 방향별 독립 판정은 미지원 유보 상태 보존. 방향 표시와 실제 독립 판정의 완전한 의미 전달을 구분한다.
- 5개 언어, 권한 회수 등 후속 화면 시험은 아직 최종 결과 미확정. 전체 시나리오 exit 0 미확인.

## 120개월 및 강제 종료 시험
- 기존 실제 짧은 양자 PG 시험과 서명 필드 복원/역할 분리 및 동의 회수 결과 유지. 실제 독립 판정 계약 결손 미해결.
- 기존 강제 종료 시험 도구를 인수, 실제 v3 프로세스/DB 경계 검증 결과는 미확정.
- 120개월 단일·양자를 각 1개 엔진 실행으로 분리하는 격리 PG 시험 모드 추가. MYEONGHA_V3_LONG_SCOPE=single 또는 pair. 원본 서명 검증, 암호화 저장, 선택 조회 시간, DB에서 디스크 복원한 뒤 독립 child replay, Reader, cleanup 및 측정 로그. 기존 자원 보호 기준 유지. 시험 코드 구문 검증 완료, 실제 120개월 결과는 아직 없음.

## 출시 전 과제
실제 AI 품질/원가 승인 및 평가, 운영 서버·결제·발급 서명·운영 키·백업/복구·운영 DB·iOS 실기기·배포 승인, 기존 회귀 실패 영향 검토. 유료 AI·실제 결제·운영 DB·고객 발급·커밋·푸시·병합·배포 없음. HOLD 유지.

## 18:32 KST 후속 실제 결과
- Android 분리 시험 전체 결과 exit 1 (일본어 카탈로그 확인 문자열 오류). 45개 단계 기록은 개별 checkpoint이며 독립 시험 45건으로 합산하지 않는다. 이전 및 이번 증빙 보존. 이번 5/5 실제 생성, 암호화 5, 평문 0, 중복 0 유지.
- 실제 Android 최초 실행/로그인/보관함/해설 열람, 재실행 복원, 재물운 심화·사업운·양자 열람, 한국어·영어·중국어 번체/간체의 카탈로그·상세·보관함·기본/심화 화면 4/5 확인. 일본어 설정은 성공했으나 기존 검증 문자열 財運은 번체 중국어이고 계약상 일본어는 金運이다. 검증 문구만 수정, 일본어 화면 재검증은 미완료. 양자 방향 표시는 독립 판정 성립과 다르며 유보 유지.
- 재실행 최초 홈 체류와 한 번 재시도 성공을 구분. 기본 및 양자 Reader 복원, 심화 구매권 회수 후 재실행 차단, 타 계정 차단, 양자 동의 회수, 개인정보 삭제 후 재실행 차단을 실제 확인. 최초 무재시도 정상 진입을 확정하지 않음. 생성 중인 작업 복원, 접근성 확대/읽기 순서/터치/목차 조작은 부분 증빙 또는 미검증. XML은 표시·스크롤 가능 컨테이너·접근성 이름의 증빙이며 실사용 확대/스크린리더/목차 이동 완료 증빙이 아니다.
- 실제 강제 종료 시험 unified-crash-run.log: exit 0, 독립 작업을 직렬 실행. 생성 중 실제 engine/worker 종료 → 미완성 열람 차단, attempt 1, 자료 0 및 held, 임시 자료 삭제. 양자 분할 저장 32/495개 파일 완료 시 worker 종료, 격리 PG 재시작 후 부분 상태 보존, 회수 후 부분 자료 삭제·held·재생성 0. 저장 완료 246/246 직후 worker 종료 → Reader 차단, 해설 저장 직후 worker 종료 → 동일 manifest/attempt 1/artifact 1/settled/ready, Reader 재열람과 타 계정 차단·임시 자료 정리. 개인정보 삭제 시험과 기존 발급 보호 fixture도 통과. DB 재시작은 부분 배치 커밋 및 worker 종료 뒤 수행한 것이며 쓰기 트랜잭션 도중 별도 DB 장애는 검증하지 않았다. 미완성 재시도는 안전 유보이며 자동 재생성 성공이 아니다.
- AI 평가 자료 45/45 SHA256·파일 크기·providerCalls 0 재검증: unified-ai-integrity.json. 외부 모델 호출 없음.
- 120개월 단일 시험 시작; 양자는 단일 종료 후 별도 진행. 현재 결과 미확정.

## 2026-12-05 단일 120개월 최종 결과 및 평가 승인
실제 단일 wealth.invest 120개월 격리 PG 통합 시험 exit 0 (unified-long-single.log). 서비스 경로 1,449,341ms, 실제 생성 675,839ms, 원본 검증 171,784ms, 암호화 저장 119,321ms, 선택 조회 1,357ms, DB 디스크 복원 44,497ms, 독립 재검증 407,343ms, Reader 19.3ms. 원본 2,886,312,960 bytes, 분할 전달 636,865,746 bytes, 암호화 JSON 1,134,354,472 bytes, 13,175 파일, 9,097 선택 패킷 중 77개 조회. 엔진 최대 RSS 4,086,564KiB, 재검증 5,796,648KiB, 서비스 368,356KiB. 저장본 복원 후 파일 집합 해시 일치, 임시 자료 정리, 권한 차단·개인정보 삭제 확인. 임시 디스크 사용량은 전달 자료 크기이며 연속 샘플 최대값은 아님. 단일 시험 재실행 금지. 양자 120개월은 독립 실행 시작(unified-long-pair.log), 결과 미확정.
사용자 2026-12-05 시험 목적 유료 AI 호출 승인. 실제 호출은 안정성 검증 이후, 합성 자료 한정, 비용 상한·호출 수·자격 증명 확인 후 수행. 운영 발급/판매 HOLD 및 실제 고객 데이터 외부 전송 금지 유지. 공식 DeepSeek 가격(2026-12-05 조회, https://api-docs.deepseek.com/quick_start/pricing/): Flash peak miss $0.30/hit $0.006/output $1.20, Pro $1.32/$0.044/$3.96 per 1M tokens, 비혼잡 시간 절반. 기존 45개 2모델 90회 계획의 보수적 예약 총 $11.4277194는 미분할 자료 추정치, health.time 분할 및 실제 최소화 payload 확인 후 재산정 필요. 아직 유료 호출 0.

## 2026-12-05 07:03 KST 잔여 시험 실행 기록
- 단일 120개월 exit 0 확정, 재실행 없음. 양자 120개월 실제 시험 PID 7072 진행 중. 결과 로그 unified-long-pair.log. 기존 독립 엔진 및 서비스 본체 수정 없음.
- 검증 전용 코드에 --residual-ui 모드 추가: 필요한 기본/심화 2개 자료만 실제 생성, 엔진 중지 후 Android에서 실제 DB 대기 및 실행권 획득 상태 복원, 일본어, 글자 1.3배, 접근성 이름/터치 범위/순서, 목차 이동 및 스크롤 확인. 에뮬레이터 종료 후 동일 작업 실제 생성 및 중복 방지 확인. 실행 중 상태 시험은 엔진 동시 실행 없이 DB 실행권을 획득한 상태의 복원 시험이며 실제 엔진 동시 실행을 뜻하지 않는다. TalkBack 및 사용자 가독성 판단은 별도 증빙 필요.
- MYEONGHA_V3_DB_WRITE_CRASH=1 독립 시험 추가: 실제 INSERT 트랜잭션 잠금 대기를 PG에서 확인한 뒤 격리 DB 재시작, 롤백/임시 자료 삭제/미완성 열람 차단/중복 생성 방지 확인. 기존 네 장애 경계 반복 없음.
- 두 신규 시험의 구문 검사 및 git diff --check exit 0. 실제 결과 미확정. PC의 직렬 시험 실행 프로세스 PID 30880 시작; 양자 시험 프로세스 종료 및 격리 DB 정리 확인 이후 DB 쓰기 장애, Android 잔여, 관련 회귀, TypeScript 검증을 직렬로 실행하도록 구성. 개별 결과 로그와 unified-residual-serial-20261205.jsonl 기록. 초기 대기 프로세스의 종합 종료 코드 수집 문제를 실행 전 수정; 초기 기록 별도 보존. 이 기록은 실행 시작 증빙이며 완료 증빙 아님.
- 사용자 유료 호출 승인 반영. DeepSeek 직접 API 키 및 OpenRouter 키는 현재 학원 PC process/user/machine 환경에 등록되지 않음. 유료 호출 0. 자격 증명 등록 및 안정성 완료 전 실제 품질·원가 평가 불가. 독립 방향별 판정은 현재 전달 계약에 없으므로 계속 유보; 임의 판정 생성/엔진 변경 금지. 발급 및 판매 HOLD 유지.

## 2026-12-05 14:47 KST 재접속 검증
- 양자 120개월 marriage.conjugal 실제 격리 시험 exit 0. 총 2,365,213ms(39분25초), 원본 4,348,668,227 bytes, 전달 1,085,389,572 bytes, 암호화 JSON 1,934,252,692 bytes, 28,660 파일, 22,750 패킷 중 1,668 조회. 생성 700,156ms, 검증 262,169ms, 저장 304,336ms, 선택 98,002ms, 복원 98,737ms, 독립 재검증 741,577ms, Reader 32.2ms. 엔진 RSS 5,176,040KiB, 재검증 6,650,824KiB, 서비스 401,220KiB. 복원 파일 집합 해시 일치, 권한 철회·삭제 확인. 양자 방향별 독립 판정/서명 특정 필드 검증을 이 장기 시험에서 통과했다고 간주하지 않음. 로그 unified-long-pair.log.
- 오전 직렬 DB 쓰기 시험은 중단되어 격리 DB 하나와 해당 실행에서 생성한 임시 테스트 파일 3개가 남아 있었음. 해당 프로세스가 없고 일회성 라벨과 저장소 읽기전용 마운트를 확인한 후 그 DB만 삭제하고 생성 파일 3개는 증거 폴더에 .interrupted.txt로 보존. 원본 로그 보존. 직접 cmd 리다이렉트로 재시험하여 V3_DB_ACTIVE_INSERT_OBSERVED, V3_DB_WRITE_CRASH_PASS, V3_PG_ERASURE_PASS, V3_ISOLATED_PG_EXIT=0 확인. 실제 INSERT 대기 트랜잭션 중 격리 PG 재시작, 219개 예상 파일 중 미완성 저장 롤백, 재생성 0, held, 열람 불가 및 임시 자료 정리 확인. 로그 unified-active-db-write-crash-retry.log.
- Android 잔여 시험 PID 16940 실제 시작, unified-android-residual-retry.log. 종료 결과 미확정.
- 정정: 기존 OPENROUTER_API_KEY는 gycha0109-beep/MyeongHa GitHub Actions Production 환경에 등록되어 있음(비밀 이름만 조회). 2026-11-20 DeepSeek 워크플로 성공 이력 확인. 학원 PC 로컬 환경에 없다고 등록 자체가 없다는 의미가 아님. 신규 키 발급 불필요. GitHub의 비밀은 기존 승인된 실행 환경 안에서만 사용하며 값 조회/이동/노출 금지. 로컬 미커밋 신규 시험을 해당 환경에서 실행할 승인된 경로는 아직 없음. 기존 main 전용 캐릭터 시험을 무관하게 재실행하지 않음. 커밋·푸시·배포 금지 유지.
- OpenRouter 공개 모델 목록 2026-12-05 재조회: deepseek/deepseek-v4.1-flash-1017, deepseek/deepseek-v4-pro-0813 모두 컨텍스트 1,048,576. 카탈로그 표시 input/output $0.02/$0.20, $0.1307/$4.40 per 1M tokens(최저/카탈로그 표시 요율, 실제 라우팅 가격 아님). 실제 호출에는 provider.max_price, 데이터 수집 제한, ZDR, fallback 금지 및 실제 usage.cost 기록 필요. 기존 직접 DeepSeek 가격을 OpenRouter 청구 원가로 사용하지 않음. 유료 호출 0.

## 2026-12-05 15:20 KST 잔여 검증 결과
- Android 첫 잔여 실행은 합성 로그인 401로 중단(unified-android-residual-retry.log); 로그인 완료 화면 확인을 추가한 뒤 재시험 exit 0(unified-android-residual-authcheck-20261205.log, split-ui-2026-12-05T06-04-58-376Z). 실제 대기 작업 및 DB 실행권 획득 상태에서 앱 재실행 복원, 일본어 카탈로그·상세·보관함·기본/심화 Reader, 글자 1.3배 및 내비게이션 접근성 이름·48dp 터치 범위·순서, 마지막 목차 및 전체 목차 복원 확인. 에뮬레이터 종료 후 동일 작업 완료, 암호화 자료/발급 기록/권한 각 3, 평문 0, 중복 없음. Expo 첫 재실행 실패 2건은 별도 기록 후 동일 프로세스 1회 재시도로 회복. 실제 엔진 동시 실행 상태 및 TalkBack 음성 순서/사람의 가독성 판단은 미검증.
- 관련 회귀 4개 파일 16/16 통과(44개 고비용/선택 시험 skip; unified-residual-v3-regression-20261205.log). Android 분류 3/3 통과, TypeScript noEmit exit 0(unified-final-typecheck-20261205.log). 기존 전체 회귀의 알려진 실패는 별도 유지. 격리 DB 잔류 없음. 단일/양자 120개월 및 5개 장애 경계 완료, 재실행 금지.
- OpenRouter 평가 도구 scripts/local/evaluate-expert-v11-openrouter-pilot.mjs: 합성 평가 자료 45/45 해시·참조 및 결과 구조 검증 통과, 실제 품질 검증 아님. 대표 3개 x 2 모델 6회, 보수적 비용 예약 $1.19102168, 카탈로그 최저 요율로 동일 보수적 입력/출력 한도 계산 $0.2026875268(실제 비용 아님), 로컬 제한 $3. health.time은 전체 근거가 컨텍스트 상한 초과하여 분할 전 차단. 유료 호출 0. 실제 AI 시험은 합성 입력만 사용, 단가 제한 및 ZDR, 무단 재시도 금지, 실청구 기록. 기존 OpenRouter GitHub Production 환경의 접근 허용 브랜치는 main만 확인. 현재 로컬 미커밋 검증 코드용 승인된 실행 경로 없음. 키 조회/노출/이전, main 푸시, 운영 환경 정책 변경 금지. 별도 안전한 로컬 키 주입 또는 명시 승인된 테스트 전용 실행 경로 필요. 양자 방향별 독립 판정은 기존 계약상 유보 유지. 발급·판매 HOLD 및 커밋·푸시·배포 금지 유지.

## 2026-12-05 15:44 KST OpenRouter 평가 실제 main 실행
- 사용자 명시 승인: AI 평가 전용 파일만 main 등록, 기존 키 이용. 공개 저장소이므로 합성 3개 사례의 필요한 판정 문장·상태·역할·근거 별칭·방법론/규칙 요약만 수록하고 원본 추적 ID 및 원본 아카이브 제외. 47,449 bytes, SHA256 fa08a680f829af1d4d76c42161eb640180b7a87c0e457135c110c0af344b7b19. 입력 보수적 상한 12,701/23,262/12,011, 6회 예약 합계 $0.20387468 (실청구 아님). 원본 전체 근거 전달 시험과 동일하지 않으며 축약 전달 평가로 구분.
- main 직접 푸시는 GH013 보호 규칙에 따라 거부. 평가 전용 PR #3406, GitGuardian 검사 통과 후 정상 squash 병합 ced52ae36b97cee851d82f236c4d3a19fa46c9dd. 기존 로컬 브랜치 HEAD 66cb4af9cda11a2554660e0e897febdd537c676e 유지. 변경은 .github/expert-v11-openrouter-pilot-20261205/{cases.json,run.mjs}, .github/workflows/expert-v11-openrouter-pilot-20261205.yml 세 추가 파일뿐. 자동 PR 미리보기 빌드/preview는 실행됨. main Cloudflare 빌드 214f4724-9458-4df9-81e3-49463cec91e7 성공, 실제 배포 명령은 기존 HOLD 메시지 출력만 수행하는 설정. Supabase run 47490291522 변경 감지 통과, 실제 마이그레이션 및 backfill skipped. 운영 서비스 배포, DB 변경, 엔진 변경 없음.
- GitHub Actions 실제 승인 실행 47490294588 (main exact head, lifetime-once, 오프라인 입력 검증 통과). 기존 OpenRouter 키로 첫 요청 wealth-base / deepseek/deepseek-v4.1-flash-1017 발송 후 HTTP 429. 결과 생성 0/6, 시도 1, 남은 5 미호출. 자동 재시도 없음. 응답 본문 및 limit_source를 기록하지 않아 계정/상위 공급자 구분 불가. 성공 응답 usage.cost 없음; 실제 청구 확정 불가. 아티팩트 저장 성공, 로컬 openrouter-main-pilot-47490294588/expert-v11-openrouter-pilot.jsonl 수집. 기존 키 사용 경로는 확인 완료. 429 원인 및 안전한 공급자 경로 확인 후 별도 통제된 평가 재시험 필요; 임의 fallback·기존 1회 실행 재시도 금지. 발급·판매 HOLD 유지.

## 2026-12-05 15:54 KST OpenRouter pilot / 429 재시도
- 사용자 평가 전용 main 반영 승인. PR #3406, main ced52ae36b97cee851d82f236c4d3a19fa46c9dd, 합성 평가 자료·실행기·수동 시험 워크플로 3개 파일만 반영. 공개 저장소에는 원본 추적 식별자와 불필요한 참조를 제외한 3개 합성 사례만 포함. 기존 6회 호출 비용 예약 $0.20387468로 감소. 서비스/엔진/DB 스키마 변경 없음. PR 프리뷰 빌드는 자동 실행되었으며 production main 빌드 명령은 배포 보류 출력만 실행; Supabase deploy-migrations 및 scoped backfill skipped 확인.
- 최초 시험 run 47490294588: 첫 wealth-base Flash 호출 HTTP 429, 이후 5회 미호출. 원본 오류 응답의 상세 metadata와 usage를 기록하지 않아 최초 429 세부 원인 및 실제 청구액 확정 불가. 증거 openrouter-main-pilot-47490294588/expert-v11-openrouter-pilot.jsonl. 최초 오류를 무조건 계정 한도 또는 다회 요청 문제로 해석하지 않음.
- 사용자 원인 확인 및 재시도 승인. OpenRouter 공식 문서의 upstream provider shared pool 429 및 key/credits 402/403 분류 확인. PR #3407 보안 검사/프리뷰 통과, main baadb2dbb223cb89004cc5ae0ad3774d159e202b에 검증 전용 2개 파일만 반영. run 47491324438 접수 후 실제 키 예산 확인·동일 모델 공급자 대체 허용 재시험 단계 진입. GET key/credits는 상태와 충분 여부만 증거화, 잔액·키 값 비공개. ZDR, data_collection deny, 기존 모델·합성 자료·출력 한도·단가 상한 유지. 첫 실패 1회 재시도 후 나머지 미호출 5건만 실행, 추가 재시도 금지. 429 세부 limit_source, provider, retry-after 기록; 응답 본문 원문/비밀 노출 금지. 원인 및 실제 비용은 완료 증거 확인 후 확정. 생산 발급·판매 HOLD 유지.

### 2026-12-05 15:56 KST 재시도 최종 결과
- run 47491324438 success, 자료 openrouter-retry-47491324438/expert-v11-openrouter-retry.jsonl 저장. 키/credits 조회 각각 HTTP 200, 유료 계정, 키 및 계정 예산 충분. 동일 모델 공급자 대체 허용 후 6/6 실제 응답 성공, 응답 사용료 합계 USD 0.0276564858. 최초 429의 세부 원인은 원래 오류 metadata 미기록으로 확정 불가; 이번 예산 정상 및 공급자 대체 후 성공은 일시적 공급자 제한 가설과 일치. 최초 거절 요청 청구 별도 확정 불가.
- Flash 원시 JSON 형식 3/3, Pro 1/3. Pro Relace 2건은 Markdown JSON 코드펜스 포함으로 실패; 기존 원본 응답을 정확한 외곽 코드펜스만 제거하여 오프라인 재검증 시 두 건 모두 구조·근거 참조 일치. 원시 4/6 결과 보존, 정규화 후 6/6 별도 기록. 의미 품질·원본 판정 충실도 사람 검토는 미완료. 추가 유료 호출 없음.
- Flash 3건 USD 0.002441578, Pro 3건 USD 0.0252149078. 사용료는 이번 응답 usage.cost 합계이며 전체 상품 원가 확정 아님. 최신 main Supabase deploy-migrations 및 scoped backfill skipped, Cloudflare main build 71563816-9d5a-4514-bf30-3870172fa91f success, deploy command HOLD 출력만 수행 확인. 운영 발급·판매 보류 유지.
