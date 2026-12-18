# 명하 0원 초대 해설 연결

## 공개 범위

- 기존 사주 화면에서 48시간 이내의 초대 코드로, 미리 지정한 회원 한 명에게 기본 해설서 하나만 발급한다. 본인 명식만 쓴다. 결제사나 영수증 발행 경로에 닿지 않는다.
- 기존 가격과 상품 설명, 캐릭터 문구, 유료 결제·공식 발급 스위치, 보관함은 바꾸지 않는다. 폐기된 독립 전문 해설 페이지를 되살리지 않는다.
- 32바이트 랜덤 코드는 본인에게만 전달하고, DB에는 SHA-256만 저장한다. 발급 권한이 없거나 작업자가 준비되지 않으면 0원 신청 버튼을 노출하지 않는다. 기존 회원 인증, 계정 소유권, 명식 고정, 기발급 열람과 취소는 별도 검증한다.

## 구현과 남은 연결

- 기존 회원 인증·현재 명식 로케이터를 사용하는 전용 런타임, Postgres 트랜잭션, 구매 없는 권한/작업의 원자적 생성, 중복·타인 접근 차단, 작업 출판 시도 펜스, 단일 리더와 암호화 연결을 추가했다.
- 운영 마이그레이션은 자동 적용하지 않는다. SQL 제안서는 실제 운영 복사본과 격리 DB에서 역할 및 현재 버전을 대조한 뒤에만 적용한다. 전용 실행자만 claim/finish/hold 권한을 가져야 하며 웹·일반 로그인·Data API에 양도하지 않는다.
- 서명 원국→기존 페르소나→본문 검증은 같은 집필기를 재사용한다. 현재 검증된 실제 집필 조합은 격리 실행 전용이다. 운영 생성 서비스를 올린 후에만 기존 Cloudflare 회원 인증 라우터에 pilot 런타임을 연결하고, 실제 작업자 준비를 별도로 확인한다. 웹 프로세스가 설정값만 보고 준비됐다고 응답해선 안 된다.
- 최종 점검은 운영 구성과 동등한 시험에서 로그인→본인 명식→0원(실청구 없음)→실제 모델→동일 회원 재열람/타계정 차단이다. 일시 실패는 무성의한 텍스트나 모의 발급으로 대체하지 않는다. 별도 사주 서버 후보가 회귀에 실패한 동안에는 계산 서버 트래픽을 변경하지 않는다.

## 운영 제어

- 대상 계정의 확인된 내부 subject로만 초대 행을 만든다. 생성 요청 한 건을 발급한 뒤 같은 코드는 같은 권리/작업을 되돌린다.
- 누락되거나 애매한 모델 응답은 보류 처리하고 재발송하지 않는다. 미완료 초대의 수동 만료/철회가 가능하며, 기존 유료 발급 기록이나 DB 데이터를 지우지 않는다.

## 1회 시험용 실행자의 권한과 중단 조건

- 0원은 회원에게 청구하지 않는다는 뜻이다. 발행 모델과 실행 환경의 내부 비용 한도는 따로 승인한다. 기존 결제 금액, 결제사 테스트·실결제, 계산 서버의 트래픽을 변경하지 않는다.
- 권장: 승인받은 Google Cloud 프로젝트에 사주 계산 서버와 분리된 비공개 1회 Cloud Run Job. 작업 수 1 및 재시도 0, 실행 시간·호출·예상 비용 상한을 둔다. 실행할 사용자에게는 해당 Job의 실행 권한만 준다. 운영 계정 없이 사전 점검을 통과하더라도 그것을 운영 발행 확인으로 보고하지 않는다.
- 실행자 DB 역할은 pilot 작업 claim/finish/hold와 현재 작업의 고정된 본인 출생정보 조회만 갖는다. 아티팩트 읽기와 암호화 키는 pilot 범위로 한정한다. 기존 채팅용 모델 키나 광역 DB 권한, 운영 데이터나 비밀을 저장소·워크플로우 산출물에 전달하지 않는다.
- 준비됐다는 응답은 브라우저·웹 필드의 설정값이 아니라 실제 실행자 접근과 기한 있는 준비 상태를 서버에서 확인한 뒤 반환한다. 초대 종료 시에는 새 신청을 차단하되 기존 발행본을 읽는 소유자 확인 경로까지 제거하지 않는다.
- 준비 중인 화면은 본인 로그인과 탭 표시 상태를 유지할 때 한정하여 갱신한다. 5분이 지나면 기존의 수동 확인으로 전환된다. 탈퇴·철회·타계정 열람, 세션 교체를 확인하고 받아올 공개 본문에는 내부 근거 ID와 검수 정보가 없어야 한다.

## Activation wiring

The member route is now composed on the main Worker behind `MYEONGHA_CLOUDFLARE_FAMILY_PILOT_MODE=approved-family-pilot-v1`. Before enabling it, configure the approved Postgres path, `MYEONGHA_FAMILY_PILOT_ARTIFACT_KEYRING` (a pilot-only active key plus retained older keys) and dedicated private `MYEONGHA_FAMILY_PILOT_ISSUER_CONTROL` binding. No public fallback, price change or card authorization is performed. The control binding only receives `GET /ready` and `POST /wake`, with no browser credential, personal record or invite code; it must report a short authenticated readiness window, and dispatch the configured private single-claim job without forwarding user data.

Use `assembleProductionFamilyPilotJobV1` in the private job entrypoint. Its connections are: dedicated DB callable permissions → one scoped pending grant → same-account lease-specific birth read → authenticated request to the pinned Saju producer → engine and independent zero-KRW release signatures → one dedicated model request (up to USD 0.25) → encrypt → finish guarded by attempt ownership. Keep the independent source/release signing keys off of the app and the model provider. A signer or issuer that cannot verify the authority must not claim readiness. The route can be switched to `read-only-family-pilot-v1` to stop redeeming while preserving previously issued reports.

Deployment prerequisites not present in this review: an approved live Saju source signer for these three full report products, independent single-member release approval, proof-generating private producer URI and job identity, a pilot-only provider key and artifact encryption key, the queue executor grants and enabled private readiness/dispatch binding. Do not set test environment flags or report a live invite before the full signup → 0 KRW grant → real signed generation → same-owner reopen check passes.
