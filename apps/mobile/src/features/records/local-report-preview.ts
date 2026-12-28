import type { OfficialReadingRecordV1, ReadingHistoryItemV1 } from '@myeongha/api-client';

export const LOCAL_REPORT_PREVIEW_ENABLED: boolean = process.env.EXPO_PUBLIC_MYEONGHA_FAMILY_PREVIEW === '1';
export const LOCAL_REPORT_PREVIEW_ID = '11111111-1111-4111-8111-111111111111';
const reportDate='2026-12-27T00:00:00+09:00';
export const LOCAL_REPORT_PREVIEW_RECORD:OfficialReadingRecordV1={
 readingId:LOCAL_REPORT_PREVIEW_ID,
 readingSessionId:'22222222-2222-4222-8222-222222222222',
 sajuDomain:'career',
 readingContractVersion:'local-ui-preview-only',
 productResponseState:'delivered',
 readerCharacterIds:['yeoul'],
 completedAt:reportDate,
 display:{
  kind:'delivered',
  responseVersion:'myeonghwa-product-reading-response-v2',
  responseState:'delivered',
  readingId:LOCAL_REPORT_PREVIEW_ID,
  notices:['로컬 UI 검토용 가상 해설서입니다. 실제 명식 계산, 결제 또는 발급 기록이 아닙니다.'],
  steps:[
   {title:'나의 직업적 방향',primary:'지금까지 쌓아온 경험을 바탕으로 일의 방향을 정리할 때입니다. 익숙한 방식이 안정감을 주지만, 새로운 업무를 배우는 과정도 성장의 계기가 될 수 있습니다.',structure:['검수용 예시 문단입니다. 실제 계산 근거는 포함하지 않았습니다.'],supporting:['기존 역할과 새로운 기회를 비교해 보세요.','우선순위를 정하고 장기적으로 이어갈 수 있는 일을 살펴보세요.']},
   {title:'변화의 시기와 선택',primary:'새로운 선택을 앞두고 있다면 구체적인 조건을 살피고, 지금까지의 경험이 다음 단계와 이어지는지를 확인하는 것이 좋겠습니다.',structure:[],supporting:['업무 환경과 역할을 함께 살펴보세요.']},
   {title:'앞으로의 흐름',primary:'한 번에 모든 것을 바꾸기보다는 준비된 부분부터 정리하는 흐름이 자연스럽습니다. 선택의 기준을 정리하면서 자신의 속도에 맞춰 진행해 보세요.',structure:[],supporting:[]},
  ],
 },
};
export const LOCAL_REPORT_PREVIEW_ROW:ReadingHistoryItemV1={
 readingId:LOCAL_REPORT_PREVIEW_ID,readingSessionId:LOCAL_REPORT_PREVIEW_RECORD.readingSessionId,
 sajuDomain:LOCAL_REPORT_PREVIEW_RECORD.sajuDomain,readingContractVersion:'local-ui-preview-only',
 productResponseState:'delivered',readerCharacterIds:['yeoul'],createdAt:reportDate,completedAt:reportDate,
};
export const LOCAL_REPORT_PREVIEW_DEEP_ID='33333333-3333-4333-8333-333333333333';
export const LOCAL_REPORT_PREVIEW_DEEP_RECORD:OfficialReadingRecordV1={...LOCAL_REPORT_PREVIEW_RECORD,readingId:LOCAL_REPORT_PREVIEW_DEEP_ID,display:{...LOCAL_REPORT_PREVIEW_RECORD.display,readingId:LOCAL_REPORT_PREVIEW_DEEP_ID,steps:[{title:'새로운 일과 역할의 선택',primary:'검수용 예시: 새로운 기회가 생겼을 때 맡게 될 역할과 성장의 가능성을 비교해 보는 해설입니다.',structure:['검수용 가상 심화 해설입니다. 실제 명식 계산 또는 구매 기록이 아닙니다.'],supporting:['다음 선택의 기준을 정리해 보세요.']},{title:'준비할 것과 지켜야 할 것',primary:'검수용 예시 문단입니다. 현재 역할을 정리해 다음에 필요한 준비를 살펴보는 화면입니다.',structure:[],supporting:[]}]}};
export const LOCAL_REPORT_PREVIEW_DOYUN_ID='44444444-4444-4444-8444-444444444444';
export const LOCAL_REPORT_PREVIEW_DOYUN_RECORD:OfficialReadingRecordV1={
 ...LOCAL_REPORT_PREVIEW_RECORD,readingId:LOCAL_REPORT_PREVIEW_DOYUN_ID,readingSessionId:'55555555-5555-4555-8555-555555555555',sajuDomain:'interpersonal',readerCharacterIds:['doyun'],
 display:{...LOCAL_REPORT_PREVIEW_RECORD.display,readingId:LOCAL_REPORT_PREVIEW_DOYUN_ID,steps:[
 {title:'사람과 인연의 결',primary:'모든 사람에게 좋은 인상을 남기려 애쓸 필요는 없습니다. 편안하게 이야기를 나눌 수 있는 사람을 중심으로 관계의 폭을 넓혀보세요. 이 내용은 화면 검수를 위한 예시입니다.',structure:['검수용 가상 해설입니다. 실제 명식을 분석한 결과가 아닙니다.'],supporting:[]},
 {title:'새로운 관계의 시작',primary:'낯선 환경이라면 가까운 한 사람부터 대화를 이어가 보세요. 작은 약속을 지키는 일이 관계의 첫걸음이 됩니다.',structure:[],supporting:[]},
 ]},
};
export const isLocalReportPreview=(id:string)=>LOCAL_REPORT_PREVIEW_ENABLED&&(id===LOCAL_REPORT_PREVIEW_ID||id===LOCAL_REPORT_PREVIEW_DEEP_ID||id===LOCAL_REPORT_PREVIEW_DOYUN_ID);
