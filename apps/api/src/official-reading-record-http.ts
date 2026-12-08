import { ApiCommandError } from './api-error.js';
import {
  buildOfficialWealthLunaSourceV1,
  createOfficialWealthLunaSupplementFromSourceV1,
  type AuthorizedOfficialWealthLunaWriterPortV1,
} from './official-wealth-luna-reader-v1.js';
import { readBoundedUpstreamJsonTextV1 } from './upstream-json-response-resource.js';
import type { OfficialWealthLunaProductSourceAuthorityV1 } from './official-wealth-luna-product-source-v1.js';
import { getSajuProductChapterBlueprintV1 } from '../../../packages/domain/src/saju-product-chapter-blueprints-v1.js';
import type { createAdminAnalyticsVerifiedReadingAdapterV1 } from './admin-analytics-verified-reading-v1.js';
import type { IdentityEvidenceVerificationPortV1 } from './current-subject-profile-http.js';
import {
  createPostgresApprovedSajuReadingAccessV1, readPostgresApprovedSajuPurchaseReadingsV1,
} from './postgres-approved-saju-reading-access-v1.js';
import {
  getOfficialReadingRecord,
  OfficialReadingRecordReadAuthorityPortErrorV1,
  type OfficialReadingRecordAuthorityRowV1,
  type OfficialReadingBirthRevisionStatusV1,
  type OfficialReadingRecordReadAuthorityPortV1,
} from './official-reading-record-read.js';
import {
  executePostgresSubjectTransactionV1,
  type PostgresSubjectPoolV1,
  type PostgresTransactionQueryV1,
} from './postgres-subject-execution.js';

const GET_METHOD = 'GET' as const;
const API_CONTRACT_VERSION = 'v0.10' as const;
const NO_STORE_CACHE_CONTROL = 'no-store' as const;
const READINGS_ROUTE = '/api/readings' as const;
const UUID_V1 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

export const OFFICIAL_READING_RECORD_HTTP_BINDING_V1 = Object.freeze({
  method: GET_METHOD,
  route: READINGS_ROUTE,
  queryIdentity: 'readingId',
  readAuthority: 'public.qry_official_reading_record_runtime_v1',
  apiContractVersion: API_CONTRACT_VERSION,
} as const);

type QueryRow = Readonly<{
  readingId: unknown;
  readingSessionId: unknown;
  sajuDomain: unknown;
  readingContractVersion: unknown;
  productResponseState: unknown;
  responseSnapshotJsonb: unknown;
  responseHash: unknown;
  readerCharacterIds: unknown;
  completedAt: unknown;
}>;

const READ_OFFICIAL_READING_RECORD_SQL = `
select
  reading_id::text as "readingId",
  reading_session_id::text as "readingSessionId",
  saju_domain as "sajuDomain",
  reading_contract_version as "readingContractVersion",
  product_response_state as "productResponseState",
  response_snapshot_jsonb as "responseSnapshotJsonb",
  response_hash as "responseHash",
  reader_character_ids as "readerCharacterIds",
  completed_at as "completedAt"
from public.qry_official_reading_record_runtime_v1($1::uuid, $2::uuid)
`.trim();

type BirthRevisionQueryRowV1 = Readonly<{
  issuedRevisionNo: unknown;
  currentRevisionNo: unknown;
  revisionState: unknown;
}>;

const READ_OFFICIAL_BIRTH_REVISION_SQL = `
select
  issued_revision_no as "issuedRevisionNo",
  current_revision_no as "currentRevisionNo",
  revision_state as "revisionState"
from public.qry_official_reading_birth_revision_status_v1($1::uuid, $2::uuid)
`.trim();

function requireBirthRevisionRow(row: BirthRevisionQueryRowV1): OfficialReadingBirthRevisionStatusV1 {
  const validNo = (value: unknown): value is number | null =>
    value === null || (typeof value === 'number' && Number.isSafeInteger(value) && value > 0);
  if (!validNo(row.issuedRevisionNo) || !validNo(row.currentRevisionNo)
      || (row.revisionState !== 'current'
          && row.revisionState !== 'changed'
          && row.revisionState !== 'unknown')) {
    throw new Error('Official Reading Birth revision query returned invalid provenance.');
  }
  return Object.freeze({
    issuedRevisionNo: row.issuedRevisionNo,
    currentRevisionNo: row.currentRevisionNo,
    state: row.revisionState,
  });
}

function requireString(name: string, value: unknown): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Official Reading record HTTP ${name} is invalid.`);
  }
  return value;
}

function requireTimestamp(value: unknown): string {
  if (value instanceof Date && Number.isFinite(value.getTime())) return value.toISOString();
  if (typeof value === 'string' && Number.isFinite(Date.parse(value))) return new Date(value).toISOString();
  throw new Error('Official Reading record HTTP completed timestamp is invalid.');
}

function requireStringArray(value: unknown): readonly string[] {
  if (!Array.isArray(value)) throw new Error('Official Reading record HTTP Reader provenance is invalid.');
  return Object.freeze(value.map((item) => requireString('Reader Character identity', item)));
}

function isPostgresConstraint(error: unknown, constraint: string): boolean {
  return typeof error === 'object' && error !== null
    && (error as { constraint?: unknown }).constraint === constraint;
}

function mapRow(row: QueryRow): OfficialReadingRecordAuthorityRowV1 {
  return Object.freeze({
    readingId: requireString('Reading identity', row.readingId),
    readingSessionId: requireString('Reading Session identity', row.readingSessionId),
    sajuDomain: requireString('Saju domain', row.sajuDomain),
    readingContractVersion: requireString('Reading contract version', row.readingContractVersion),
    productResponseState: requireString('Product response state', row.productResponseState),
    responseSnapshotJsonb: row.responseSnapshotJsonb,
    responseHash: requireString('response hash', row.responseHash),
    readerCharacterIds: requireStringArray(row.readerCharacterIds),
    completedAt: requireTimestamp(row.completedAt),
  });
}

class TransactionOfficialReadingRecordPortV1 implements OfficialReadingRecordReadAuthorityPortV1 {
  constructor(private readonly client: PostgresTransactionQueryV1) {}

  async readRecord(input: { readonly subjectId: string; readonly readingId: string }) {
    try {
      const result = await this.client.query<QueryRow>(READ_OFFICIAL_READING_RECORD_SQL, [
        input.subjectId,
        input.readingId,
      ]);
      if (result.rows.length > 1) throw new Error('Official Reading record authority returned duplicate rows.');
      if (result.rows[0] === undefined) return null;
      // Recheck the owner/exact paid Grant through the dedicated metadata
      // authority in this SAME subject-scoped transaction. Never query the
      // private Birth or Reading tables directly as the API executor.
      const birth = await this.client.query<BirthRevisionQueryRowV1>(
        READ_OFFICIAL_BIRTH_REVISION_SQL, [input.subjectId, input.readingId],
      );
      if (birth.rows.length !== 1 || birth.rows[0] === undefined) {
        throw new Error('Official Reading Birth provenance authority did not admit the record.');
      }
      return Object.freeze({
        ...mapRow(result.rows[0]),
        birthRevision: requireBirthRevisionRow(birth.rows[0]),
      });
    } catch (error) {
      if (isPostgresConstraint(error, 'qry_official_reading_record_reading_required')) {
        throw new OfficialReadingRecordReadAuthorityPortErrorV1(
          'INVALID_INPUT',
          'Official Reading record input is invalid.',
        );
      }
      throw error;
    }
  }
}

/** Reuses the current Records authority, including its Birth revision check. */
export function createPostgresOfficialReadingRecordAuthorityPortV1(
  client: PostgresTransactionQueryV1,
  approvedReadingId?: string,
): OfficialReadingRecordReadAuthorityPortV1 {
  const legacy = new TransactionOfficialReadingRecordPortV1(client);
  if (approvedReadingId === undefined) return legacy;
  const { recordPort } = createPostgresApprovedSajuReadingAccessV1(client, approvedReadingId);
  return {
    async readRecord(input) {
      return await recordPort.readRecord(input) ?? legacy.readRecord(input);
    },
  };
}
function requestedArchiveId(request: Request, allowPurchase: boolean) {
  const url = new URL(request.url);
  if (url.pathname !== READINGS_ROUTE) return null;
  const [entry, duplicate] = [...url.searchParams];
  if (entry === undefined || duplicate !== undefined) return null;
  const [key, value] = entry;
  if ((key !== 'readingId' && !(allowPurchase && key === 'purchaseIntentId')) || !UUID_V1.test(value.trim())) return null;
  return { key, id: value.trim() };
}

function jsonError(input: {
  readonly status: number;
  readonly code: string;
  readonly messageKey: string;
  readonly retryable: boolean;
  readonly requestId: string;
}): Response {
  return Response.json(
    {
      ok: false,
      error: {
        code: input.code,
        messageKey: input.messageKey,
        retryable: input.retryable,
      },
      meta: { apiContractVersion: API_CONTRACT_VERSION, requestId: input.requestId },
    },
    { status: input.status, headers: { 'Cache-Control': NO_STORE_CACHE_CONTROL } },
  );
}

function successResponse(data: unknown, requestId: string, serverTime: string): Response {
  return Response.json(
    {
      ok: true,
      data,
      meta: { apiContractVersion: API_CONTRACT_VERSION, requestId, serverTime },
    },
    { headers: { 'Cache-Control': NO_STORE_CACHE_CONTROL } },
  );
}

export async function handleOfficialReadingRecordRequestV1(input: {
  readonly request: Request;
  readonly requestId: string;
  readonly serverTime: string;
  readonly identityEvidenceVerifier: IdentityEvidenceVerificationPortV1;
  readonly pool: PostgresSubjectPoolV1;
  readonly trustedOriginalOriginV1?: true;
  /** Optional gated Luna add-on. Never alters the signed archive Reading. */
  readonly officialWealthLunaWriter?: AuthorizedOfficialWealthLunaWriterPortV1;
  readonly officialWealthLunaProductSource?: OfficialWealthLunaProductSourceAuthorityV1;
  /** Disabled until the approved component archive SQL and grant are installed. */
  readonly approvedSajuArchiveEnabled?: boolean;
  /** Opt-in after an authorized Official archive read. Reads the persisted
   * succeeded Reading again and requires consent before backfilling its
   * completion event. This does not claim complete runtime coverage. */
  readonly verifiedReadingAnalytics?: Pick<ReturnType<typeof createAdminAnalyticsVerifiedReadingAdapterV1>, 'record'>;
}): Promise<Response> {
  const selector = requestedArchiveId(input.request, input.approvedSajuArchiveEnabled === true);
  if (selector === null) return new Response(null, { status: 404, headers: { 'Cache-Control': NO_STORE_CACHE_CONTROL } });
  const isLunaRequest = input.request.method === 'POST' && selector.key === 'readingId';
  if (input.request.method !== GET_METHOD && !isLunaRequest) {
    return new Response(null, { status: 405, headers: { Allow: GET_METHOD, 'Cache-Control': NO_STORE_CACHE_CONTROL } });
  }

  const requestId = requireString('request id', input.requestId);
  const serverTime = requireTimestamp(input.serverTime);
  const verifiedEvidence = await input.identityEvidenceVerifier.verifyRequestIdentity(input.request);
  if (verifiedEvidence === null) {
    return jsonError({ status: 401, code: 'AUTH_REQUIRED', messageKey: 'auth.required', retryable: false, requestId });
  }

  try {
    if (isLunaRequest) {
      if (verifiedEvidence.kind !== 'member') {
        return jsonError({ status: 403, code: 'ACCESS_DENIED', messageKey: 'auth.denied', retryable: false, requestId });
      }
      const origin = new URL(input.request.url).origin;
      const sameOrigin = input.request.headers.get('Origin') === origin ||
        input.trustedOriginalOriginV1 === true;
      if (!sameOrigin ||
          input.request.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
        return jsonError({ status: 403, code: 'ACCESS_DENIED', messageKey: 'auth.denied', retryable: false, requestId });
      }
      if (input.officialWealthLunaWriter === undefined ||
          input.officialWealthLunaProductSource === undefined) {
        return jsonError({ status: 503, code: 'WEALTH_LUNA_UNAVAILABLE', messageKey: 'reading.supplement_unavailable', retryable: false, requestId });
      }
      let body: unknown;
      try {
        body = JSON.parse(await readBoundedUpstreamJsonTextV1(input.request, {
          maximumBodyBytes: 512,
          signal: AbortSignal.any([input.request.signal, AbortSignal.timeout(5000)]),
        }));
      } catch {
        return jsonError({ status: 400, code: 'INVALID_REQUEST', messageKey: 'request.invalid', retryable: false, requestId });
      }
      if (typeof body !== 'object' || body === null || Array.isArray(body) ||
          Object.keys(body).length !== 0 || verifiedEvidence.kind !== 'member') {
        return jsonError({ status: 403, code: 'ACCESS_DENIED', messageKey: 'auth.denied', retryable: false, requestId });
      }
      const record = await executePostgresSubjectTransactionV1({
        pool: input.pool,
        verifiedEvidence,
        execute: ({ resolvedSubject, client }) =>
          getOfficialReadingRecord({
            resolvedSubjectId: resolvedSubject.subjectId,
            readingId: selector.id,
            authorityPort: createPostgresOfficialReadingRecordAuthorityPortV1(
              client, input.approvedSajuArchiveEnabled === true ? selector.id : undefined,
            ),
          }),
      });
      if (buildOfficialWealthLunaSourceV1(record) === null) {
        return jsonError({ status: 404, code: 'NOT_FOUND', messageKey: 'readings.not_found', retryable: false, requestId });
      }
      try {
        const approvedSource = await input.officialWealthLunaProductSource.getSixChapterSourceFromApprovedPlan(record);
        const expectedTitles = getSajuProductChapterBlueprintV1('wealth').map(chapter => chapter.fixedTitle);
        if (approvedSource === null ||
            approvedSource.readingId !== record.readingId ||
            approvedSource.readerCharacterId !== 'taegyeom' ||
            approvedSource.chapters.length !== expectedTitles.length ||
            approvedSource.chapters.some((chapter, i) =>
              chapter.index !== i || chapter.title !== expectedTitles[i] ||
              chapter.excerpts.length === 0 ||
              chapter.excerpts.some(excerpt => !excerpt.includes('승인 의미 [') ||
                !excerpt.includes('근거 블록:')))) {
          return jsonError({ status: 503, code: 'WEALTH_REPORT_NOT_READY', messageKey: 'reading.supplement_unavailable', retryable: false, requestId });
        }
        const narrative = await createOfficialWealthLunaSupplementFromSourceV1(
          approvedSource, input.officialWealthLunaWriter,
        );
        return successResponse(narrative, requestId, serverTime);
      } catch {
        return jsonError({ status: 503, code: 'WEALTH_LUNA_UNAVAILABLE', messageKey: 'reading.supplement_unavailable', retryable: true, requestId });
      }
    }
    if (selector.key === 'purchaseIntentId') {
      const purchaseIntentId = selector.id.toLowerCase();
      const readings = await executePostgresSubjectTransactionV1({
        pool: input.pool,
        verifiedEvidence,
        execute: ({ resolvedSubject, client }) => resolvedSubject.subjectKind === 'member'
          ? readPostgresApprovedSajuPurchaseReadingsV1(client, resolvedSubject.subjectId, purchaseIntentId) : [],
      });
      if (readings.length === 0) throw new ApiCommandError('NOT_FOUND', 'Approved Saju purchase is unavailable.');
      return successResponse({ purchaseIntentId, readings }, requestId, serverTime);
    }
    const readingId = selector.id;
    const data = await executePostgresSubjectTransactionV1({
      pool: input.pool,
      verifiedEvidence,
      execute: ({ resolvedSubject, client }) =>
        getOfficialReadingRecord({
          resolvedSubjectId: resolvedSubject.subjectId,
          readingId,
          authorityPort: createPostgresOfficialReadingRecordAuthorityPortV1(
            client, input.approvedSajuArchiveEnabled === true ? readingId : undefined,
          ),
        }),
    });
    // The DB transaction has committed and the owner-scoped archive was
    // admitted. Optional analytics must independently verify committed
    // Reading completion and consent; failure cannot deny the reading.
    if (input.verifiedReadingAnalytics !== undefined) {
      try {
        await input.verifiedReadingAnalytics.record(input.request, data.readingId);
      } catch {
        // Withheld consent, unapproved collection, old completions and
        // unavailable analytics never affect the Official Reading response.
      }
    }
    // This switch is only a UI availability hint. Actual grant, active publication
    // and cost authority are rechecked by the server-side POST writer.
    return successResponse({
      ...data,
      wealthLunaAvailable:
        input.officialWealthLunaWriter !== undefined &&
        input.officialWealthLunaProductSource !== undefined &&
        buildOfficialWealthLunaSourceV1(data) !== null,
    }, requestId, serverTime);
  } catch (error) {
    if (!(error instanceof ApiCommandError)) throw error;
    if (error.code === 'AUTH_REQUIRED') {
      return jsonError({ status: 401, code: 'AUTH_REQUIRED', messageKey: 'auth.required', retryable: false, requestId });
    }
    if (error.code === 'INVALID_REQUEST') {
      return jsonError({ status: 400, code: 'INVALID_REQUEST', messageKey: 'request.invalid', retryable: false, requestId });
    }
    if (error.code === 'NOT_FOUND') {
      return jsonError({ status: 404, code: 'NOT_FOUND', messageKey: 'readings.not_found', retryable: false, requestId });
    }
    throw error;
  }
}
