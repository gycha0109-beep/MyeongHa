import { executeSecurityObservedRequestV1 } from '../apps/api/src/security-observability.js';
import { tryDispatchHeldOfficialReaderV1 } from '../apps/api/src/official-reader-held-vercel-dispatch-v1.js';
import { handleDigitalReadingWithdrawalClaimHttpV1 } from '../apps/api/src/commerce-digital-reading-withdrawal-claim-http-v1.js';
import { handleContactInquiryRequestV1 } from '../apps/api/src/contact-inquiry-http.js';
import { canonicalizeRequestUiLocaleHeadersV1 } from '../apps/api/src/request-ui-locale-v1.js';
import { createNodePostgresSubjectPoolV1 } from '../apps/api/src/node-postgres-subject-pool.js';
import { createProductionChatReadRuntimeV1 } from '../apps/api/src/production-chat-read-runtime.js';
import { createProductionChatCreditWalletRuntimeV1 } from '../apps/api/src/production-chat-credit-wallet-runtime-v1.js';
import { createProductionSeyeonTurnSendRuntimeV1 } from '../apps/api/src/production-seyeon-turn-send-runtime-v1.js';
import { createProductionSeyeonMemoryGrantRevokeRuntimeV1 } from '../apps/api/src/production-seyeon-memory-grant-revoke-runtime-v1.js';
import { createProductionRequestIdentityVerifierV1 } from '../apps/api/src/production-request-identity-verifier.js';
import { handleSeyeonMemberMemoryGrantStatusRequestV1 } from '../apps/api/src/seyeon-member-memory-grant-status-http-v1.js';
import { enforceSeyeonVercelFetchRevealFenceV1 } from '../apps/api/src/seyeon-vercel-fetch-reveal-fence-v1.js';
import { createProductionCurrentSubjectProfileRuntimeV1 } from '../apps/api/src/production-current-subject-profile-runtime.js';
import { createProductionCurrentSubjectSajuPreviewReadingRuntimeV1 } from '../apps/api/src/production-current-subject-saju-preview-reading-runtime.js';
import { isSajuAbuseAdmissionEnabledV1 } from '../apps/api/src/saju-abuse-admission-activation.js';
import { createProductionDeviceInstallationRuntimeV1 } from '../apps/api/src/production-device-installation-runtime.js';
import { createProductionTargetPersonCreateRuntimeV1 } from '../apps/api/src/production-target-person-create-runtime.js';
import { createProductionTargetPersonReadRuntimeV1 } from '../apps/api/src/production-target-person-read-runtime.js';
import {
  createProductionLifeRecordReadRuntimeV1,
  createProductionMemoryItemsReadRuntimeV1,
  createProductionReadingHistoryReadRuntimeV1,
} from '../apps/api/src/production-records-read-runtime.js';
import { parseProductionUserDataRuntimeConfigV1 } from '../apps/api/src/production-user-data-runtime-config.js';
import { createProductionSajuNarrativeApiRuntimeV1 } from '../apps/api/src/production-saju-narrative-api-runtime-v1.js';
import { handleSajuNarrativeCatalogHttpV1 } from '../apps/api/src/saju-narrative-catalog-http-v1.js';

export const config = Object.freeze({ maxDuration: 60 });

const PROFILE_ROUTE = '/api/me' as const;
const CONTACT_INQUIRY_ROUTE = '/api/contact' as const;
const CONTACT_INQUIRY_PARAM = '__myeongha_contact_inquiry' as const;
const CREDIT_WALLET_ROUTE = '/api/me/credits' as const;
const CREDIT_WALLET_PARAM = '__myeongha_chat_credit_wallet' as const;
const LIFE_RECORD_ROUTE = '/api/life-record' as const;
const READINGS_ROUTE = '/api/readings' as const;
const MEMORIES_ROUTE = '/api/memories' as const;
const SEYEON_GRANT_STATUS_PARAM = '__myeongha_seyeon_memory_grant_status_id' as const;
const SEYEON_GRANT_REVOKE_PARAM = '__myeongha_seyeon_memory_grant_revoke_id' as const;
const CHAT_OPEN_ROUTE = '/api/chat' as const;
const CHAT_ROUTE_PREFIX = '/api/chat/' as const;
const CHAT_TURN_SEND_SUFFIX = '/turns' as const;
const TARGET_PERSONS_ROUTE = '/api/target-persons' as const;
const DEVICE_INSTALLATION_REGISTER_ROUTE = '/api/device-installations/register' as const;
const DEVICE_INSTALLATION_REVOKE_PREFIX = '/api/device-installations/' as const;
const DEVICE_INSTALLATION_REVOKE_SUFFIX = '/revoke' as const;
const TARGET_PERSON_ROUTE_PREFIX = '/api/target-persons/' as const;
const SAJU_PREVIEW_READING_ROUTE = '/api/me/saju/preview-reading' as const;
const RECORDS_ROUTE_PARAM = '__myeongha_records_read' as const;
const READING_RECORD_ID_PARAM = 'readingId' as const;
const CHAT_OPEN_PARAM = '__myeongha_chat_open' as const;
const CHAT_THREAD_PARAM = '__myeongha_chat_thread_id' as const;
const CHAT_TURN_SEND_PARAM = '__myeongha_chat_turn_send' as const;
const VERCEL_DYNAMIC_CHAT_THREAD_PARAM = 'threadId' as const;
const CHAT_CURSOR_PARAM = 'afterSequenceNo' as const;
const CHAT_PAGE_SIZE_PARAM = 'pageSize' as const;
const TARGET_PERSON_READ_PARAM = '__myeongha_target_person_read' as const;
const TARGET_PERSON_ID_PARAM = '__myeongha_target_person_id' as const;
const DEVICE_INSTALLATION_ACTION_PARAM = '__myeongha_device_installation_action' as const;
const DEVICE_INSTALLATION_ID_PARAM = '__myeongha_device_installation_id' as const;
const SAJU_PREVIEW_READING_PARAM = '__myeongha_saju_preview_reading' as const;
const NARRATIVE_ROUTE_PARAM = '__myeongha_narrative_route' as const;
const NARRATIVE_JOB_ID_PARAM = '__myeongha_narrative_job_id' as const;
const NARRATIVE_TARGET_PARAM = 'target' as const;
const NARRATIVE_SPECIALTY_PARAM = 'specialtyId' as const;
const NARRATIVE_CHAPTER_ID_PARAM = 'chapterId' as const;
const VERCEL_DYNAMIC_TARGET_PERSON_PARAM = 'id' as const;
const VERCEL_SHARE_PARAM = '_vercel_share' as const;
const NO_STORE_CACHE_CONTROL = 'no-store' as const;

let sharedPostgresPool: ReturnType<typeof createNodePostgresSubjectPoolV1> | undefined;
let profileRuntime:
  | ReturnType<typeof createProductionCurrentSubjectProfileRuntimeV1>
  | undefined;
let creditWalletRuntime:
  | ReturnType<typeof createProductionChatCreditWalletRuntimeV1>
  | undefined;
let lifeRecordRuntime:
  | ReturnType<typeof createProductionLifeRecordReadRuntimeV1>
  | undefined;
let readingsRuntime:
  | ReturnType<typeof createProductionReadingHistoryReadRuntimeV1>
  | undefined;
let memoriesRuntime:
  | ReturnType<typeof createProductionMemoryItemsReadRuntimeV1>
  | undefined;
let chatRuntime:
  | ReturnType<typeof createProductionChatReadRuntimeV1>
  | undefined;
let seyeonTurnSendRuntime:
  | ReturnType<typeof createProductionSeyeonTurnSendRuntimeV1>
  | undefined;
let seyeonMemoryGrantVerifier:
  | ReturnType<typeof createProductionRequestIdentityVerifierV1>
  | undefined;
let seyeonGrantRevokeRuntime:
  | ReturnType<typeof createProductionSeyeonMemoryGrantRevokeRuntimeV1>
  | undefined;
let targetPersonRuntime:
  | ReturnType<typeof createProductionTargetPersonReadRuntimeV1>
  | undefined;
let targetPersonCreateRuntime:
  | ReturnType<typeof createProductionTargetPersonCreateRuntimeV1>
  | undefined;
let deviceInstallationRuntime:
  | ReturnType<typeof createProductionDeviceInstallationRuntimeV1>
  | undefined;
let sajuPreviewReadingRuntime:
  | ReturnType<typeof createProductionCurrentSubjectSajuPreviewReadingRuntimeV1>
  | undefined;
let sajuNarrativeRuntime:
  | ReturnType<typeof createProductionSajuNarrativeApiRuntimeV1>
  | undefined;

function getSharedPostgresPool(): ReturnType<typeof createNodePostgresSubjectPoolV1> {
  sharedPostgresPool ??= createNodePostgresSubjectPoolV1(
    parseProductionUserDataRuntimeConfigV1(process.env),
  );
  return sharedPostgresPool;
}

function getProfileRuntime(): ReturnType<typeof createProductionCurrentSubjectProfileRuntimeV1> {
  profileRuntime ??= createProductionCurrentSubjectProfileRuntimeV1({
    env: process.env,
    pool: getSharedPostgresPool(),
  });
  return profileRuntime;
}

function getCreditWalletRuntime(): ReturnType<typeof createProductionChatCreditWalletRuntimeV1> {
  creditWalletRuntime ??= createProductionChatCreditWalletRuntimeV1({
    env: process.env,
    pool: getSharedPostgresPool(),
  });
  return creditWalletRuntime;
}

function getLifeRecordRuntime(): ReturnType<typeof createProductionLifeRecordReadRuntimeV1> {
  lifeRecordRuntime ??= createProductionLifeRecordReadRuntimeV1({
    env: process.env,
    pool: getSharedPostgresPool(),
  });
  return lifeRecordRuntime;
}

function getReadingsRuntime(): ReturnType<typeof createProductionReadingHistoryReadRuntimeV1> {
  readingsRuntime ??= createProductionReadingHistoryReadRuntimeV1({
    env: process.env,
    pool: getSharedPostgresPool(),
  });
  return readingsRuntime;
}

function getMemoriesRuntime(): ReturnType<typeof createProductionMemoryItemsReadRuntimeV1> {
  memoriesRuntime ??= createProductionMemoryItemsReadRuntimeV1({
    env: process.env,
    pool: getSharedPostgresPool(),
  });
  return memoriesRuntime;
}

function getChatRuntime(): ReturnType<typeof createProductionChatReadRuntimeV1> {
  chatRuntime ??= createProductionChatReadRuntimeV1({
    env: process.env,
    pool: getSharedPostgresPool(),
  });
  return chatRuntime;
}

function getSeyeonGrantRevokeRuntime() {
  seyeonGrantRevokeRuntime ??= createProductionSeyeonMemoryGrantRevokeRuntimeV1({
    env: process.env,
    pool: getSharedPostgresPool(),
  });
  return seyeonGrantRevokeRuntime;
}

function getSeyeonMemoryGrantStatusRuntime() {
  seyeonMemoryGrantVerifier ??= createProductionRequestIdentityVerifierV1({
    config: parseProductionUserDataRuntimeConfigV1(process.env),
  });
  const identityEvidenceVerifier = seyeonMemoryGrantVerifier;
  return Object.freeze({
    handleRequest(input: { readonly request: Request; readonly requestId: string; readonly serverTime: string }) {
      return handleSeyeonMemberMemoryGrantStatusRequestV1({
        ...input,
        identityEvidenceVerifier,
        pool: getSharedPostgresPool(),
      });
    },
  });
}

function getSeyeonTurnSendRuntime(): ReturnType<typeof createProductionSeyeonTurnSendRuntimeV1> {
  seyeonTurnSendRuntime ??= createProductionSeyeonTurnSendRuntimeV1({
    env: process.env,
    pool: getSharedPostgresPool(),
  });
  return seyeonTurnSendRuntime;
}

function getTargetPersonRuntime(): ReturnType<typeof createProductionTargetPersonReadRuntimeV1> {
  targetPersonRuntime ??= createProductionTargetPersonReadRuntimeV1({
    env: process.env,
    pool: getSharedPostgresPool(),
  });
  return targetPersonRuntime;
}

function getTargetPersonCreateRuntime(): ReturnType<typeof createProductionTargetPersonCreateRuntimeV1> {
  targetPersonCreateRuntime ??= createProductionTargetPersonCreateRuntimeV1({
    env: process.env,
    pool: getSharedPostgresPool(),
  });
  return targetPersonCreateRuntime;
}

function getDeviceInstallationRuntime(): ReturnType<typeof createProductionDeviceInstallationRuntimeV1> {
  deviceInstallationRuntime ??= createProductionDeviceInstallationRuntimeV1({
    env: process.env,
    pool: getSharedPostgresPool(),
  });
  return deviceInstallationRuntime;
}

function getSajuPreviewReadingRuntime(): ReturnType<typeof createProductionCurrentSubjectSajuPreviewReadingRuntimeV1> {
  sajuPreviewReadingRuntime ??= createProductionCurrentSubjectSajuPreviewReadingRuntimeV1({
    env: process.env,
    sajuAbuseAdmissionEnabled: isSajuAbuseAdmissionEnabledV1(process.env),
    pool: getSharedPostgresPool(),
  });
  return sajuPreviewReadingRuntime;
}

function getSajuNarrativeRuntime(): ReturnType<typeof createProductionSajuNarrativeApiRuntimeV1> | {
  handleRequest(request: Request): Promise<Response>;
} {
  if (sajuNarrativeRuntime !== undefined) return sajuNarrativeRuntime;
  try {
    sajuNarrativeRuntime = createProductionSajuNarrativeApiRuntimeV1({
      env: process.env,
      pool: () => getSharedPostgresPool(),
    });
    return sajuNarrativeRuntime;
  } catch {
    return {
      async handleRequest() {
        return Response.json({ error: 'NARRATIVE_SERVICE_UNAVAILABLE' }, {
          status: 503,
          headers: { 'Cache-Control': 'no-store' },
        });
      },
    };
  }
}

type DispatchTarget =
  | { readonly kind: 'profile'; readonly route: typeof PROFILE_ROUTE }
  | { readonly kind: 'contact-inquiry'; readonly route: typeof CONTACT_INQUIRY_ROUTE }
  | { readonly kind: 'credit-wallet'; readonly route: typeof CREDIT_WALLET_ROUTE }
  | { readonly kind: 'saju-preview-reading'; readonly route: typeof SAJU_PREVIEW_READING_ROUTE }
  | { readonly kind: 'narrative'; readonly route: string }
  | {
      readonly kind: 'records';
      readonly route: typeof LIFE_RECORD_ROUTE | typeof READINGS_ROUTE | typeof MEMORIES_ROUTE;
      readonly readingId?: string;
    }
  | { readonly kind: 'seyeon-memory-grant-status'; readonly route: string }
  | { readonly kind: 'seyeon-memory-grant-revoke'; readonly route: string }
  | { readonly kind: 'chat-open'; readonly route: typeof CHAT_OPEN_ROUTE }
  | { readonly kind: 'chat-read'; readonly route: string; readonly afterSequenceNo?: string; readonly pageSize?: string }
  | { readonly kind: 'chat-turn-send'; readonly route: string; readonly threadId: string }
  | {
      readonly kind: 'target-person-list';
      readonly route: typeof TARGET_PERSONS_ROUTE;
    }
  | {
      readonly kind: 'target-person-create';
      readonly route: typeof TARGET_PERSONS_ROUTE;
    }
  | {
      readonly kind: 'target-person-detail';
      readonly route: string;
      readonly targetPersonId: string;
    }
  | {
      readonly kind: 'device-installation-register';
      readonly route: typeof DEVICE_INSTALLATION_REGISTER_ROUTE;
    }
  | {
      readonly kind: 'device-installation-revoke';
      readonly route: string;
      readonly installationId: string;
    };

type RecordsDispatchValue = 'life-record' | 'readings' | 'memories';

function getSingleNonEmptyParam(
  searchParams: URLSearchParams,
  key: string,
): string | null | undefined {
  const values = searchParams.getAll(key);
  if (values.length === 0) return undefined;
  if (values.length !== 1 || values[0] === undefined || values[0].length === 0) return null;
  return values[0];
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(value);
}

function getRecordsDispatchValueForSourcePath(pathname: string): RecordsDispatchValue | undefined {
  if (pathname === LIFE_RECORD_ROUTE) return 'life-record';
  if (pathname === READINGS_ROUTE) return 'readings';
  if (pathname === MEMORIES_ROUTE) return 'memories';
  return undefined;
}

function getChatTurnPathThreadId(pathname: string): string | null | undefined {
  if (!pathname.startsWith(CHAT_ROUTE_PREFIX) || !pathname.endsWith(CHAT_TURN_SEND_SUFFIX)) {
    return undefined;
  }

  const rawSegment = pathname.slice(
    CHAT_ROUTE_PREFIX.length,
    -CHAT_TURN_SEND_SUFFIX.length,
  );
  if (rawSegment.length === 0 || rawSegment.includes('/')) return null;

  try {
    const threadId = decodeURIComponent(rawSegment);
    return isUuid(threadId) ? threadId : null;
  } catch {
    return null;
  }
}

function getChatPathThreadId(pathname: string): string | null | undefined {
  if (getChatTurnPathThreadId(pathname) !== undefined) return undefined;
  if (
    pathname === PROFILE_ROUTE ||
    pathname === CREDIT_WALLET_ROUTE ||
    pathname === CHAT_OPEN_ROUTE ||
    pathname === LIFE_RECORD_ROUTE ||
    pathname === READINGS_ROUTE ||
    pathname === MEMORIES_ROUTE ||
    pathname === TARGET_PERSONS_ROUTE ||
    pathname === SAJU_PREVIEW_READING_ROUTE ||
    pathname.startsWith(TARGET_PERSON_ROUTE_PREFIX) ||
    pathname.startsWith(DEVICE_INSTALLATION_REVOKE_PREFIX)
  ) {
    return undefined;
  }
  if (!pathname.startsWith(CHAT_ROUTE_PREFIX)) return null;

  const rawSegment = pathname.slice(CHAT_ROUTE_PREFIX.length);
  if (rawSegment.length === 0 || rawSegment.includes('/')) return null;

  try {
    const threadId = decodeURIComponent(rawSegment);
    return isUuid(threadId) ? threadId : null;
  } catch {
    return null;
  }
}

function getTargetPersonPathValue(pathname: string): 'list' | string | null | undefined {
  if (pathname === TARGET_PERSONS_ROUTE) return 'list';
  if (!pathname.startsWith(TARGET_PERSON_ROUTE_PREFIX)) return undefined;

  const rawSegment = pathname.slice(TARGET_PERSON_ROUTE_PREFIX.length);
  if (rawSegment.length === 0 || rawSegment.includes('/')) return null;

  try {
    const targetPersonId = decodeURIComponent(rawSegment);
    return isUuid(targetPersonId) ? targetPersonId : null;
  } catch {
    return null;
  }
}

function getDeviceInstallationPathValue(
  pathname: string,
): 'register' | string | null | undefined {
  if (pathname === DEVICE_INSTALLATION_REGISTER_ROUTE) return 'register';
  if (!pathname.startsWith(DEVICE_INSTALLATION_REVOKE_PREFIX)) return undefined;
  if (!pathname.endsWith(DEVICE_INSTALLATION_REVOKE_SUFFIX)) return null;

  const rawSegment = pathname.slice(
    DEVICE_INSTALLATION_REVOKE_PREFIX.length,
    -DEVICE_INSTALLATION_REVOKE_SUFFIX.length,
  );
  if (rawSegment.length === 0 || rawSegment.includes('/')) return null;

  try {
    const installationId = decodeURIComponent(rawSegment);
    return isUuid(installationId) ? installationId : null;
  } catch {
    return null;
  }
}

function resolveDispatchTarget(request: Request): DispatchTarget | null {
  const url = new URL(request.url);
  if (url.hash !== '') return null;

  const turnPathThreadId = getChatTurnPathThreadId(url.pathname);
  if (turnPathThreadId === null) return null;
  const pathThreadId = getChatPathThreadId(url.pathname);
  if (pathThreadId === null) return null;
  const targetPersonPathValue = getTargetPersonPathValue(url.pathname);
  if (targetPersonPathValue === null) return null;
  const deviceInstallationPathValue =
    getDeviceInstallationPathValue(url.pathname);
  if (deviceInstallationPathValue === null) return null;

  const keys = [...new Set(url.searchParams.keys())];
  const knownKeys = new Set<string>([
    RECORDS_ROUTE_PARAM,
    CONTACT_INQUIRY_PARAM,
    CREDIT_WALLET_PARAM,
    SEYEON_GRANT_STATUS_PARAM,
    SEYEON_GRANT_REVOKE_PARAM,
    READING_RECORD_ID_PARAM,
    CHAT_OPEN_PARAM,
    CHAT_THREAD_PARAM,
    CHAT_TURN_SEND_PARAM,
    VERCEL_DYNAMIC_CHAT_THREAD_PARAM,
    CHAT_CURSOR_PARAM,
    CHAT_PAGE_SIZE_PARAM,
    TARGET_PERSON_READ_PARAM,
    TARGET_PERSON_ID_PARAM,
    DEVICE_INSTALLATION_ACTION_PARAM,
    DEVICE_INSTALLATION_ID_PARAM,
    SAJU_PREVIEW_READING_PARAM,
    NARRATIVE_ROUTE_PARAM,
    NARRATIVE_JOB_ID_PARAM,
    NARRATIVE_TARGET_PARAM,
    NARRATIVE_SPECIALTY_PARAM,
    NARRATIVE_CHAPTER_ID_PARAM,
    VERCEL_DYNAMIC_TARGET_PERSON_PARAM,
    VERCEL_SHARE_PARAM,
  ]);
  if (keys.some((key) => !knownKeys.has(key))) return null;

  const shareValue = getSingleNonEmptyParam(url.searchParams, VERCEL_SHARE_PARAM);
  if (shareValue === null) return null;

  const contactInquiryValue = getSingleNonEmptyParam(url.searchParams, CONTACT_INQUIRY_PARAM);
  if (contactInquiryValue === null) return null;
  if (contactInquiryValue !== undefined || url.pathname === CONTACT_INQUIRY_ROUTE) {
    if (contactInquiryValue !== '1' ||
        (url.pathname !== PROFILE_ROUTE && url.pathname !== CONTACT_INQUIRY_ROUTE) ||
        keys.some(key => key !== CONTACT_INQUIRY_PARAM && key !== VERCEL_SHARE_PARAM)) return null;
    return { kind: 'contact-inquiry', route: CONTACT_INQUIRY_ROUTE };
  }

  // Credits are routed through the existing Member /api/me Function to stay
  // under the hard 12-Function Vercel plan limit. No Subject IDs or unrelated
  // query keys may cross this private rewrite boundary.
  const creditWalletValue = getSingleNonEmptyParam(url.searchParams, CREDIT_WALLET_PARAM);
  if (creditWalletValue === null) return null;
  if (creditWalletValue !== undefined || url.pathname === CREDIT_WALLET_ROUTE) {
    if (
      creditWalletValue !== '1' ||
      (url.pathname !== PROFILE_ROUTE && url.pathname !== CREDIT_WALLET_ROUTE) ||
      keys.some(key => key !== CREDIT_WALLET_PARAM && key !== VERCEL_SHARE_PARAM)
    ) return null;
    return { kind: 'credit-wallet', route: CREDIT_WALLET_ROUTE };
  }

  const narrativeRoute = getSingleNonEmptyParam(url.searchParams, NARRATIVE_ROUTE_PARAM);
  const narrativeJobId = getSingleNonEmptyParam(url.searchParams, NARRATIVE_JOB_ID_PARAM);
  if (narrativeRoute === null || narrativeJobId === null) return null;
  if (narrativeRoute !== undefined || narrativeJobId !== undefined) {
    if (url.pathname !== PROFILE_ROUTE) return null;
    const allowedNarrativeKeys = new Set<string>([NARRATIVE_ROUTE_PARAM, VERCEL_SHARE_PARAM]);
    if (narrativeRoute === 'job') allowedNarrativeKeys.add(NARRATIVE_JOB_ID_PARAM);
    if (narrativeRoute === 'reader') {
      allowedNarrativeKeys.add(READING_RECORD_ID_PARAM);
      allowedNarrativeKeys.add(NARRATIVE_SPECIALTY_PARAM);
      allowedNarrativeKeys.add(NARRATIVE_TARGET_PARAM);
      allowedNarrativeKeys.add(NARRATIVE_CHAPTER_ID_PARAM);
    }
    if (keys.some((key) => !allowedNarrativeKeys.has(key))) return null;
    let route: string;
    if (narrativeRoute === 'catalog' && narrativeJobId === undefined && request.method === 'GET') {
      route = '/api/saju/narrative/catalog';
    } else if (narrativeRoute === 'library' && narrativeJobId === undefined && request.method === 'GET') {
      route = '/api/saju/narrative/library';
    } else if (narrativeRoute === 'checkout' && narrativeJobId === undefined && request.method === 'POST') {
      route = '/api/saju/narrative/checkout';
    } else if (narrativeRoute === 'generate' && narrativeJobId === undefined && request.method === 'POST') {
      route = '/api/saju/narrative/generate';
    } else if (narrativeRoute === 'reader' && narrativeJobId === undefined && request.method === 'GET') {
      route = '/api/records/narrative';
    } else if (narrativeRoute === 'job' && narrativeJobId !== undefined &&
      isUuid(narrativeJobId) && request.method === 'GET') {
      route = `/api/saju/narrative/jobs/${narrativeJobId}`;
    } else {
      return null;
    }
    return { kind: 'narrative', route };
  }

  const grantRevokeId = getSingleNonEmptyParam(url.searchParams, SEYEON_GRANT_REVOKE_PARAM);
  if (grantRevokeId === null) return null;
  if (grantRevokeId !== undefined) {
    if (url.pathname !== PROFILE_ROUTE || !isUuid(grantRevokeId) ||
        keys.some(key => key !== SEYEON_GRANT_REVOKE_PARAM && key !== VERCEL_SHARE_PARAM)) return null;
    return {
      kind: 'seyeon-memory-grant-revoke',
      route: `${MEMORIES_ROUTE}/${grantRevokeId}/grants/seyeon/revoke`,
    };
  }

  const grantStatusId = getSingleNonEmptyParam(url.searchParams, SEYEON_GRANT_STATUS_PARAM);
  if (grantStatusId === null) return null;
  if (grantStatusId !== undefined) {
    if (url.pathname !== PROFILE_ROUTE || !isUuid(grantStatusId) ||
        keys.some(key => key !== SEYEON_GRANT_STATUS_PARAM && key !== VERCEL_SHARE_PARAM)) return null;
    return { kind: 'seyeon-memory-grant-status',
      route: `${MEMORIES_ROUTE}/${grantStatusId}/grants/seyeon` };
  }

  const recordsRoute = getSingleNonEmptyParam(url.searchParams, RECORDS_ROUTE_PARAM);
  if (recordsRoute === null) return null;
  const readingRecordId = getSingleNonEmptyParam(url.searchParams, READING_RECORD_ID_PARAM);
  if (readingRecordId === null) return null;
  if (readingRecordId !== undefined && !isUuid(readingRecordId)) return null;
  const recordsSourceRoute = getRecordsDispatchValueForSourcePath(url.pathname);
  if (recordsSourceRoute !== undefined && recordsRoute !== recordsSourceRoute) return null;
  if (
    recordsRoute !== undefined &&
    url.pathname !== PROFILE_ROUTE &&
    recordsSourceRoute === undefined
  ) {
    return null;
  }

  const chatOpen = getSingleNonEmptyParam(url.searchParams, CHAT_OPEN_PARAM);
  if (chatOpen === null) return null;
  const chatThreadId = getSingleNonEmptyParam(url.searchParams, CHAT_THREAD_PARAM);
  if (chatThreadId === null) return null;
  const chatTurnSend = getSingleNonEmptyParam(url.searchParams, CHAT_TURN_SEND_PARAM);
  if (chatTurnSend === null || (chatTurnSend !== undefined && chatTurnSend !== '1')) {
    return null;
  }
  const vercelDynamicThreadId = getSingleNonEmptyParam(
    url.searchParams,
    VERCEL_DYNAMIC_CHAT_THREAD_PARAM,
  );
  if (vercelDynamicThreadId === null) return null;
  const afterSequenceNo = getSingleNonEmptyParam(url.searchParams, CHAT_CURSOR_PARAM);
  if (afterSequenceNo === null) return null;
  const pageSize = getSingleNonEmptyParam(url.searchParams, CHAT_PAGE_SIZE_PARAM);
  if (pageSize === null) return null;
  // Page size belongs only to an authenticated owner-scoped Chat read.
  // Reject unknown/mixed pagination instead of silently stripping it.
  if (pageSize !== undefined && (
    request.method !== 'GET' ||
    chatThreadId === undefined ||
    chatTurnSend !== undefined ||
    !/^[1-9][0-9]*$/u.test(pageSize) ||
    !Number.isSafeInteger(Number(pageSize)) ||
    Number(pageSize) > 50
  )) return null;

  const sajuPreviewReading = getSingleNonEmptyParam(
    url.searchParams,
    SAJU_PREVIEW_READING_PARAM,
  );
  if (sajuPreviewReading === null || (sajuPreviewReading !== undefined && sajuPreviewReading !== '1')) {
    return null;
  }

  const targetPersonRead = getSingleNonEmptyParam(
    url.searchParams,
    TARGET_PERSON_READ_PARAM,
  );
  if (targetPersonRead === null) return null;
  const targetPersonId = getSingleNonEmptyParam(url.searchParams, TARGET_PERSON_ID_PARAM);
  if (targetPersonId === null) return null;
  const vercelDynamicTargetPersonId = getSingleNonEmptyParam(
    url.searchParams,
    VERCEL_DYNAMIC_TARGET_PERSON_PARAM,
  );
  if (vercelDynamicTargetPersonId === null) return null;
  if (
    targetPersonRead !== undefined &&
    targetPersonRead !== 'list' &&
    targetPersonRead !== 'detail'
  ) {
    return null;
  }

  const deviceInstallationAction = getSingleNonEmptyParam(
    url.searchParams,
    DEVICE_INSTALLATION_ACTION_PARAM,
  );
  if (
    deviceInstallationAction === null ||
    (deviceInstallationAction !== undefined &&
      deviceInstallationAction !== 'register' &&
      deviceInstallationAction !== 'revoke')
  ) {
    return null;
  }
  const deviceInstallationId = getSingleNonEmptyParam(
    url.searchParams,
    DEVICE_INSTALLATION_ID_PARAM,
  );
  if (deviceInstallationId === null) return null;

  if (chatTurnSend === '1' || turnPathThreadId !== undefined) {
    if (chatTurnSend !== '1') return null;
    if (
      recordsRoute !== undefined ||
      readingRecordId !== undefined ||
      chatOpen !== undefined ||
      afterSequenceNo !== undefined ||
      sajuPreviewReading !== undefined ||
      targetPersonRead !== undefined ||
      targetPersonId !== undefined ||
      vercelDynamicTargetPersonId !== undefined ||
      targetPersonPathValue !== undefined ||
      deviceInstallationAction !== undefined ||
      deviceInstallationId !== undefined ||
      deviceInstallationPathValue !== undefined
    ) {
      return null;
    }
    if (chatThreadId === undefined || !isUuid(chatThreadId)) return null;
    if (
      turnPathThreadId !== undefined &&
      turnPathThreadId !== chatThreadId
    ) {
      return null;
    }
    if (
      vercelDynamicThreadId !== undefined &&
      vercelDynamicThreadId !== chatThreadId
    ) {
      return null;
    }
    return {
      kind: 'chat-turn-send',
      route: `${CHAT_ROUTE_PREFIX}${chatThreadId}${CHAT_TURN_SEND_SUFFIX}`,
      threadId: chatThreadId,
    };
  }

  if (chatOpen !== undefined && chatOpen !== '1') return null;

  const isSajuPreviewSourcePath = url.pathname === SAJU_PREVIEW_READING_ROUTE;
  if (isSajuPreviewSourcePath && sajuPreviewReading !== '1') return null;
  if (
    sajuPreviewReading === '1' &&
    url.pathname !== PROFILE_ROUTE &&
    !isSajuPreviewSourcePath
  ) {
    return null;
  }

  const hasChatOpen = chatOpen === '1';
  const isChatOpenSourcePath = url.pathname === CHAT_OPEN_ROUTE;

  if (deviceInstallationAction !== undefined) {
    if (
      recordsRoute !== undefined ||
      hasChatOpen ||
      chatThreadId !== undefined ||
      vercelDynamicThreadId !== undefined ||
      pathThreadId !== undefined ||
      afterSequenceNo !== undefined ||
      sajuPreviewReading !== undefined ||
      targetPersonRead !== undefined ||
      targetPersonId !== undefined ||
      targetPersonPathValue !== undefined
    ) {
      return null;
    }

    if (deviceInstallationAction === 'register') {
      if (
        deviceInstallationId !== undefined ||
        vercelDynamicTargetPersonId !== undefined ||
        (url.pathname !== PROFILE_ROUTE &&
          deviceInstallationPathValue !== 'register')
      ) {
        return null;
      }
      return {
        kind: 'device-installation-register',
        route: DEVICE_INSTALLATION_REGISTER_ROUTE,
      };
    }

    if (
      deviceInstallationId === undefined ||
      !isUuid(deviceInstallationId) ||
      (vercelDynamicTargetPersonId !== undefined &&
        vercelDynamicTargetPersonId !== deviceInstallationId) ||
      (deviceInstallationPathValue !== undefined &&
        deviceInstallationPathValue !== deviceInstallationId) ||
      (url.pathname !== PROFILE_ROUTE &&
        deviceInstallationPathValue !== deviceInstallationId)
    ) {
      return null;
    }
    return {
      kind: 'device-installation-revoke',
      route: `${DEVICE_INSTALLATION_REVOKE_PREFIX}${deviceInstallationId}${DEVICE_INSTALLATION_REVOKE_SUFFIX}`,
      installationId: deviceInstallationId,
    };
  }
  if (
    deviceInstallationId !== undefined ||
    deviceInstallationPathValue !== undefined
  ) {
    return null;
  }
  if (isChatOpenSourcePath && !hasChatOpen) return null;
  if (hasChatOpen && recordsRoute !== undefined) return null;
  if (hasChatOpen && chatThreadId !== undefined) return null;
  if (hasChatOpen && vercelDynamicThreadId !== undefined) return null;
  if (hasChatOpen && pathThreadId !== undefined) return null;
  if (hasChatOpen && afterSequenceNo !== undefined) return null;

  if (sajuPreviewReading === '1') {
    if (
      recordsRoute !== undefined ||
      hasChatOpen ||
      chatThreadId !== undefined ||
      vercelDynamicThreadId !== undefined ||
      pathThreadId !== undefined ||
      afterSequenceNo !== undefined ||
      targetPersonRead !== undefined ||
      targetPersonId !== undefined ||
      vercelDynamicTargetPersonId !== undefined ||
      targetPersonPathValue !== undefined
    ) {
      return null;
    }
    return { kind: 'saju-preview-reading', route: SAJU_PREVIEW_READING_ROUTE };
  }
  if (isSajuPreviewSourcePath) return null;

  if (targetPersonRead !== undefined) {
    if (
      recordsRoute !== undefined ||
      hasChatOpen ||
      chatThreadId !== undefined ||
      vercelDynamicThreadId !== undefined ||
      pathThreadId !== undefined ||
      afterSequenceNo !== undefined
    ) {
      return null;
    }

    if (targetPersonRead === 'list') {
      if (targetPersonId !== undefined || vercelDynamicTargetPersonId !== undefined) return null;
      if (
        targetPersonPathValue !== undefined &&
        targetPersonPathValue !== 'list'
      ) {
        return null;
      }
      if (
        url.pathname !== PROFILE_ROUTE &&
        targetPersonPathValue !== 'list'
      ) {
        return null;
      }
      return {
        kind: request.method === 'POST'
          ? 'target-person-create'
          : 'target-person-list',
        route: TARGET_PERSONS_ROUTE,
      };
    }

    if (targetPersonId === undefined || !isUuid(targetPersonId)) return null;
    if (
      vercelDynamicTargetPersonId !== undefined &&
      vercelDynamicTargetPersonId !== targetPersonId
    ) {
      return null;
    }
    if (
      targetPersonPathValue !== undefined &&
      targetPersonPathValue !== targetPersonId
    ) {
      return null;
    }
    if (
      url.pathname !== PROFILE_ROUTE &&
      targetPersonPathValue !== targetPersonId
    ) {
      return null;
    }
    return {
      kind: 'target-person-detail',
      route: `${TARGET_PERSON_ROUTE_PREFIX}${targetPersonId}`,
      targetPersonId,
    };
  }

  if (targetPersonId !== undefined || vercelDynamicTargetPersonId !== undefined) return null;
  if (targetPersonPathValue !== undefined) return null;

  if (recordsRoute !== undefined && chatThreadId !== undefined) return null;
  if (recordsRoute !== undefined && vercelDynamicThreadId !== undefined) return null;
  if (recordsRoute !== undefined && pathThreadId !== undefined) return null;
  if (recordsRoute !== undefined && afterSequenceNo !== undefined) return null;
  if (chatThreadId === undefined && vercelDynamicThreadId !== undefined) return null;
  if (chatThreadId === undefined && pathThreadId !== undefined) return null;
  if (chatThreadId === undefined && afterSequenceNo !== undefined) return null;
  if (
    chatThreadId !== undefined &&
    vercelDynamicThreadId !== undefined &&
    vercelDynamicThreadId !== chatThreadId
  ) {
    return null;
  }
  if (
    chatThreadId !== undefined &&
    pathThreadId !== undefined &&
    pathThreadId !== chatThreadId
  ) {
    return null;
  }

  if (hasChatOpen) {
    return { kind: 'chat-open', route: CHAT_OPEN_ROUTE };
  }

  if (recordsRoute === undefined && chatThreadId === undefined) {
    if (url.pathname !== PROFILE_ROUTE) return null;
    return { kind: 'profile', route: PROFILE_ROUTE };
  }

  if (recordsRoute === 'life-record') {
    if (readingRecordId !== undefined) return null;
    return { kind: 'records', route: LIFE_RECORD_ROUTE };
  }
  if (recordsRoute === 'readings') {
    return {
      kind: 'records',
      route: READINGS_ROUTE,
      ...(readingRecordId === undefined ? {} : { readingId: readingRecordId }),
    };
  }
  if (recordsRoute === 'memories') {
    if (readingRecordId !== undefined) return null;
    return { kind: 'records', route: MEMORIES_ROUTE };
  }
  if (recordsRoute !== undefined) return null;

  if (chatThreadId === undefined || !isUuid(chatThreadId)) return null;
  if (afterSequenceNo !== undefined && !/^(0|[1-9][0-9]*)$/u.test(afterSequenceNo)) return null;

  return {
    kind: 'chat-read',
    route: `${CHAT_ROUTE_PREFIX}${chatThreadId}`,
    ...(afterSequenceNo === undefined ? {} : { afterSequenceNo }),
    ...(pageSize === undefined ? {} : { pageSize }),
  };
}

export function resolveMeDispatchTargetForTestV1(request: Request): DispatchTarget | null {
  const target = resolveDispatchTarget(request);
  return target === null ? null : Object.freeze({ ...target });
}

export function toCanonicalMeRequestForTestV1(
  request: Request,
  targetInput?: DispatchTarget,
): Request {
  const target = targetInput ?? resolveDispatchTarget(request);
  if (target === null) throw new Error('Cannot canonicalize an unresolved /api/me dispatch target.');

  if (target.kind === 'contact-inquiry') return request;

  const url = new URL(`https://myeongha.internal${target.route}`);
  if (target.kind === 'chat-read') {
    if (target.afterSequenceNo !== undefined) {
      url.searchParams.set(CHAT_CURSOR_PARAM, target.afterSequenceNo);
    }
    if (target.pageSize !== undefined) {
      url.searchParams.set(CHAT_PAGE_SIZE_PARAM, target.pageSize);
    }
  }
  if (target.kind === 'records' && target.route === READINGS_ROUTE && target.readingId !== undefined) {
    url.searchParams.set(READING_RECORD_ID_PARAM, target.readingId);
  }
  if (target.kind === 'narrative' && target.route === '/api/records/narrative') {
    const sourceParams = new URL(request.url).searchParams;
    for (const key of [READING_RECORD_ID_PARAM, NARRATIVE_SPECIALTY_PARAM, NARRATIVE_TARGET_PARAM, NARRATIVE_CHAPTER_ID_PARAM]) {
      for (const value of sourceParams.getAll(key)) url.searchParams.append(key, value);
    }
  }

  const body = request.method === 'GET' || request.method === 'HEAD'
    ? undefined
    : request.body ?? undefined;

  return new Request(url, {
    method: request.method,
    headers: canonicalizeRequestUiLocaleHeadersV1(request),
    ...(body === undefined ? {} : { body, duplex: 'half' as const }),
  } as RequestInit & { duplex?: 'half' });
}

function cancelUnusedRequestBodyBestEffort(request: Request): void {
  const body = request.body;
  if (body === null || request.bodyUsed) return;

  try {
    void body.cancel().catch(() => undefined);
  } catch {
    // The dispatcher result must not depend on best-effort disposal of an unused body.
  }
}

function routeNotFound(): Response {
  return new Response(null, {
    status: 404,
    headers: { 'Cache-Control': NO_STORE_CACHE_CONTROL },
  });
}

function runtimeForTarget(target: DispatchTarget) {
  switch (target.kind) {
    case 'profile':
      return getProfileRuntime();
    case 'contact-inquiry':
      return {
        handleRequest: ({ request, requestId, serverTime }: {
          request: Request;
          requestId: string;
          serverTime: string;
        }) => handleContactInquiryRequestV1({
          request,
          env: {
            RESEND_API_KEY: process.env.RESEND_API_KEY,
            CONTACT_FROM_EMAIL: process.env.CONTACT_FROM_EMAIL,
            CONTACT_TO_EMAIL: process.env.CONTACT_TO_EMAIL,
          },
          verifySession: async (authorization) => {
            const probe = new Request('https://myeongha.internal/api/me', {
              method: 'GET',
              headers: { Authorization: authorization, Accept: 'application/json' },
            });
            const verification = await getProfileRuntime().handleRequest({
              request: probe,
              requestId,
              serverTime,
            });
            return verification.status === 200;
          },
        }),
      };
    case 'credit-wallet':
      return getCreditWalletRuntime();
    case 'saju-preview-reading':
      return getSajuPreviewReadingRuntime();
    case 'narrative':
      return target.route === '/api/saju/narrative/catalog'
        ? { handleRequest: ({ request }: { request: Request }) => handleSajuNarrativeCatalogHttpV1(request) }
        : {
            handleRequest: ({ request }: { request: Request }) =>
              getSajuNarrativeRuntime().handleRequest(request),
          };
    case 'records':
      if (target.route === LIFE_RECORD_ROUTE) return getLifeRecordRuntime();
      if (target.route === READINGS_ROUTE) return getReadingsRuntime();
      return getMemoriesRuntime();
    case 'chat-open':
    case 'chat-read':
      return getChatRuntime();
    case 'seyeon-memory-grant-status':
      return getSeyeonMemoryGrantStatusRuntime();
    case 'seyeon-memory-grant-revoke':
      return getSeyeonGrantRevokeRuntime();
    case 'chat-turn-send':
      return getSeyeonTurnSendRuntime();
    case 'target-person-list':
    case 'target-person-detail':
      return getTargetPersonRuntime();
    case 'target-person-create':
      return getTargetPersonCreateRuntime();
    case 'device-installation-register':
    case 'device-installation-revoke':
      return getDeviceInstallationRuntime();
  }
}

export default {
  fetch(request: Request): Promise<Response> {
    return executeSecurityObservedRequestV1({
      request,
      routeId: 'api.me.dispatch',
      execute: async ({ requestId, serverTime }) => {
        // Exact buyer claim intake is independently closed until the
        // operations release explicitly enables the installed DB command.
        const withdrawalUrl = new URL(request.url);
        if (withdrawalUrl.searchParams.has('__myeongha_withdrawal_claim')) {
          if (process.env.MYEONGHA_WITHDRAWAL_CLAIM_ENABLED !== '1') {
            return Response.json({ok:false,error:{code:'SERVICE_UNAVAILABLE'}}, {
              status:503,headers:{'Cache-Control':'no-store'},
            });
          }
          return handleDigitalReadingWithdrawalClaimHttpV1({
            request,
            enabled:true,
            ...(process.env.MYEONGHA_WITHDRAWAL_CLAIM_HMAC_SECRET === undefined
              ? {} : {idempotencySecret:process.env.MYEONGHA_WITHDRAWAL_CLAIM_HMAC_SECRET}),
            pool:getSharedPostgresPool(),
            identityEvidenceVerifier:createProductionRequestIdentityVerifierV1({
              config:parseProductionUserDataRuntimeConfigV1(process.env),
            }),
          });
        }
        const heldReader = tryDispatchHeldOfficialReaderV1({ request, requestId, serverTime });
        if (heldReader !== null) return heldReader;
        const target = resolveDispatchTarget(request);
        if (target === null) {
          cancelUnusedRequestBodyBestEffort(request);
          return routeNotFound();
        }

        const admittedOriginalOriginV1 =
          target.kind === 'records' && target.route === READINGS_ROUTE &&
          target.readingId !== undefined && request.method === 'POST' &&
          request.headers.get('Origin') === new URL(request.url).origin;
        const result = await runtimeForTarget(target).handleRequest({
          request: toCanonicalMeRequestForTestV1(request, target),
          requestId,
          serverTime,
          ...(admittedOriginalOriginV1 ? { trustedOriginalOriginV1: true as const } : {}),
        });

        if (target.kind === 'narrative') {
          const payload = await result.json() as unknown;
          return Response.json(result.ok ? { ok: true, data: payload } : { ok: false, error: { code: typeof payload === 'object' && payload !== null && 'error' in payload && typeof payload.error === 'string' ? payload.error : 'NARRATIVE_SERVICE_UNAVAILABLE' } }, { status: result.status, headers: { 'Cache-Control': 'private, no-store', Vary: 'authorization, cookie' } });
        }

        // Last Vercel Fetch dispatch defense: a refactor removing the earlier
        // pre-Provider G3 HOLD must NOT turn a generated assistant answer into
        // a publicly serialized Response. Only the explicit original-Grant
        // Node send boundary may eventually carry protected positive output.
        return target.kind === 'chat-turn-send'
          ? enforceSeyeonVercelFetchRevealFenceV1(result, requestId)
          : result;
      },
    });
  },
};
