import {
  SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1,
  type SajuNarrativeSpecialtyIdV1,
} from '../../domain/src/saju-narrative-product-policy-v1.js';
import type { SajuNarrativeTargetDraft } from '../../contracts/src/saju-narrative-consumption-draft.js';
import {
  MyeongHaApiClientErrorV1,
  type MyeongHaApiClientV1,
} from './http.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const ROUTE = '/api/me?__myeongha_narrative_route=';

export interface SajuNarrativeCatalogV1 {
  readonly policyVersion: string;
  readonly temporaryCheckout?: Readonly<{chargeKrw:0;productIds:readonly string[]}>;
  readonly release: Readonly<{
    salesEnabled: boolean;
    officialIssuanceEnabled: boolean;
    state: 'held' | 'enabled';
  }>;
  readonly specialties: readonly Readonly<Record<string, unknown>>[];
  readonly temporalProducts: readonly Readonly<Record<string, unknown>>[];
  readonly relationshipExtensions: readonly Readonly<Record<string, unknown>>[];
  readonly engineChapterCandidates: readonly Readonly<Record<string, unknown>>[];
  readonly engineSupportCounts: Readonly<Record<string, number>>;
  readonly engineAuthority: Readonly<Record<string, unknown>>;
  readonly legacyApprovedOfferCount: number;
  readonly legacyOverallSajuOffers: Readonly<Record<string, unknown>>;
}

/** Customer product selection, not a client-side payment confirmation. */
export async function purchaseNarrativeProductV1(client:MyeongHaApiClientV1,bearer:string,selection:Readonly<{productId:string;readingId?:string;consentId?:string;chargeMode?:'zero-krw';reportLocale?:import('../../domain/src/saju-report-locale.js').SajuReportLocale}>):Promise<void|Readonly<{readingId:string}>>{
  const response=await client.requestData({method:'POST',path:ROUTE+'checkout',bearer,body:selection});
  if(selection.chargeMode==='zero-krw'){
    const data=requireRecord(response,'0 KRW checkout');
    if(data.amountKrw!==0||data.productId!==selection.productId)return invalid('0 KRW checkout receipt is invalid.');
    return {readingId:requireUuid(data.readingId,'Reading ID')};
  }
}
export interface SajuNarrativeGenerationRequestV1 {
  readonly readingId: string;
  readonly specialtyId: SajuNarrativeSpecialtyIdV1;
  readonly target: SajuNarrativeTargetDraft;
  readonly requestIdempotencyKey: string;
}

export interface SajuNarrativeGenerationReceiptV1 {
  readonly jobId: string;
  readonly state: 'queued' | 'already_running' | 'already_ready';
}

export interface SajuNarrativeReaderResponseV1 {
  readonly artifact: Readonly<Record<string, unknown>>;
  readonly sections: readonly Readonly<Record<string, unknown>>[];
}

export interface SajuNarrativeJobStatusV1 {
  readonly jobId: string;
  readonly status: 'waiting_source' | 'queued' | 'leased' | 'generating' | 'validating' | 'ready' |
    'retryable_failed' | 'held' | 'terminal_failed' | 'revoked' | 'deleted';
  readonly attempt: number;
  readonly failureCode: string | null;
  readonly artifactId: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalid(message: string): never {
  throw new MyeongHaApiClientErrorV1('malformed_response', 'API_SAJU_NARRATIVE_RESPONSE_INVALID', message);
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) return invalid(`${label} is invalid.`);
  return value;
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) return invalid(`${label} is invalid.`);
  return value;
}

function requireArray(value: unknown, label: string): readonly Readonly<Record<string, unknown>>[] {
  if (!Array.isArray(value) || !value.every(isRecord)) return invalid(`${label} is invalid.`);
  return Object.freeze(value.map((item) => Object.freeze({ ...item })));
}

function requireUuid(value: unknown, label: string): string {
  if (typeof value !== 'string' || !UUID.test(value)) {
    throw new MyeongHaApiClientErrorV1('malformed_response', 'CLIENT_SAJU_NARRATIVE_INPUT_INVALID', `${label} must be a UUID.`);
  }
  return value;
}

export async function readSajuNarrativeCatalogV1(
  client: MyeongHaApiClientV1,
): Promise<SajuNarrativeCatalogV1> {
  const value = requireRecord(await client.requestData({
    method: 'GET',
    path: `${ROUTE}catalog`,
  }), 'Narrative catalog');
  const release = requireRecord(value.release, 'Narrative catalog release');
  const temporary=value.temporaryCheckout;
  const quote=isRecord(temporary)&&temporary.chargeKrw===0&&Array.isArray(temporary.productIds)&&
    temporary.productIds.length>0&&temporary.productIds.length<=64&&temporary.productIds.every(x=>typeof x==='string'&&/^[a-z][a-z0-9_.-]{0,80}$/u.test(x))
    ? Object.freeze({chargeKrw:0 as const,productIds:Object.freeze([...temporary.productIds] as string[])}) : undefined;
  if (typeof release.salesEnabled !== 'boolean' ||
    typeof release.officialIssuanceEnabled !== 'boolean' ||
    (release.state !== 'held' && release.state !== 'enabled')) {
    return invalid('Narrative catalog release state is invalid.');
  }
  const engineSupportCounts = requireRecord(value.engineSupportCounts, 'Narrative engine support counts');
  for (const count of Object.values(engineSupportCounts)) {
    if (!Number.isSafeInteger(count) || Number(count) < 0) return invalid('Narrative engine support count is invalid.');
  }
  const engineAuthority = requireRecord(value.engineAuthority, 'Narrative engine authority');
  const legacyOverallSajuOffers = requireRecord(value.legacyOverallSajuOffers, 'Legacy overall Saju policy');
  if (!Number.isSafeInteger(value.legacyApprovedOfferCount) || Number(value.legacyApprovedOfferCount) < 0) {
    return invalid('Legacy Offer count is invalid.');
  }
  return Object.freeze({
    policyVersion: requireString(value.policyVersion, 'Narrative policy version'),
    ...(quote?{temporaryCheckout:quote}:{}),
    release: Object.freeze({
      salesEnabled: release.salesEnabled,
      officialIssuanceEnabled: release.officialIssuanceEnabled,
      state: release.state,
    }),
    specialties: requireArray(value.specialties, 'Narrative specialties'),
    temporalProducts: requireArray(value.temporalProducts, 'Narrative temporal products'),
    relationshipExtensions: requireArray(value.relationshipExtensions, 'Narrative relationship extensions'),
    engineChapterCandidates: requireArray(value.engineChapterCandidates, 'Narrative engine chapters'),
    engineSupportCounts: Object.freeze(Object.fromEntries(
      Object.entries(engineSupportCounts).map(([key, count]) => [key, Number(count)]),
    )),
    engineAuthority: Object.freeze({ ...engineAuthority }),
    legacyApprovedOfferCount: Number(value.legacyApprovedOfferCount),
    legacyOverallSajuOffers: Object.freeze({ ...legacyOverallSajuOffers }),
  });
}

export async function requestSajuNarrativeGenerationV1(
  client: MyeongHaApiClientV1,
  bearer: string,
  request: SajuNarrativeGenerationRequestV1,
): Promise<SajuNarrativeGenerationReceiptV1> {
  requireUuid(request.readingId, 'Reading ID');
  if (typeof request.requestIdempotencyKey !== 'string' ||
    request.requestIdempotencyKey.trim().length < 8 ||
    request.requestIdempotencyKey.length > 256) {
    throw new MyeongHaApiClientErrorV1('malformed_response', 'CLIENT_SAJU_NARRATIVE_INPUT_INVALID', 'Narrative idempotency key is invalid.');
  }
  const value = requireRecord(await client.requestData({
    method: 'POST',
    path: `${ROUTE}generate`,
    bearer,
    body: request,
  }), 'Narrative generation receipt');
  const job = requireRecord(value.job, 'Narrative generation job');
  if (!['queued', 'already_running', 'already_ready'].includes(String(job.state))) {
    return invalid('Narrative generation job state is invalid.');
  }
  return Object.freeze({
    jobId: requireUuid(job.jobId, 'Narrative job ID'),
    state: job.state as SajuNarrativeGenerationReceiptV1['state'],
  });
}

export async function readSajuNarrativeArtifactV1(
  client: MyeongHaApiClientV1,
  bearer: string,
  readingIdInput: unknown,
  specialtyIdInput: unknown,
  target: SajuNarrativeTargetDraft,
): Promise<SajuNarrativeReaderResponseV1> {
  const readingId = requireUuid(readingIdInput, 'Reading ID');
  const specialtyId = SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1.find(
    (product) => product.specialtyId === specialtyIdInput,
  )?.specialtyId;
  if (specialtyId === undefined) {
    throw new MyeongHaApiClientErrorV1('malformed_response', 'CLIENT_SAJU_NARRATIVE_INPUT_INVALID', 'Narrative specialty is invalid.');
  }
  const search = new URLSearchParams({ readingId, specialtyId, target: target.kind });
  if (target.kind === 'chapter') search.set('chapterId', target.chapterId);
  const value = requireRecord(await client.requestData({
    method: 'GET',
    path: `${ROUTE}reader&${search.toString()}`,
    bearer,
  }), 'Narrative Reader response');
  const artifact = requireRecord(value.artifact, 'Narrative artifact');
  const sections = requireArray(value.sections, 'Narrative sections');
  if (artifact.readingId !== readingId) return invalid('Narrative Reader returned a different Reading.');
  return Object.freeze({ artifact: Object.freeze({ ...artifact }), sections });
}

export async function readSajuNarrativeJobStatusV1(
  client: MyeongHaApiClientV1,
  bearer: string,
  jobIdInput: unknown,
): Promise<SajuNarrativeJobStatusV1> {
  const jobId = requireUuid(jobIdInput, 'Narrative job ID');
  const value = requireRecord(await client.requestData({
    method: 'GET',
    path: `${ROUTE}job&__myeongha_narrative_job_id=${encodeURIComponent(jobId)}`,
    bearer,
  }), 'Narrative job status');
  const job = requireRecord(value.job, 'Narrative job');
  const allowed = ['waiting_source', 'queued', 'leased', 'generating', 'validating', 'ready',
    'retryable_failed', 'held', 'terminal_failed', 'revoked', 'deleted'];
  if (job.jobId !== jobId || !allowed.includes(String(job.status)) ||
    !Number.isSafeInteger(job.attempt) || Number(job.attempt) < 0 ||
    (job.failureCode !== null && typeof job.failureCode !== 'string') ||
    (job.artifactId !== null && (typeof job.artifactId !== 'string' || !UUID.test(job.artifactId)))) {
    return invalid('Narrative job status fields are invalid.');
  }
  return Object.freeze({
    jobId,
    status: job.status as SajuNarrativeJobStatusV1['status'],
    attempt: Number(job.attempt),
    failureCode: job.failureCode as string | null,
    artifactId: job.artifactId as string | null,
  });
}
