import {
  SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1,
  type SajuNarrativeSpecialtyIdV1,
} from '../../../packages/domain/src/index.js';
import type { SajuNarrativeTargetDraft } from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import { handleSajuNarrativeCatalogHttpV1 } from './saju-narrative-catalog-http-v1.js';
import {
  handleSajuNarrativeReaderHttpV1,
  type SajuNarrativeReaderRequestPortV1,
} from './saju-narrative-reader-http-v1.js';

import {SAJU_EXPERT_V11_PRODUCTS} from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';

import { SAJU_EDITORIAL_PRODUCTS_V2 } from '../../../packages/domain/src/saju-editorial-products-v2.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const MAX_BODY_BYTES = 16_384;

export interface SajuNarrativeServiceIdentityVerifierV1 {
  verifyRequestIdentity(request: Request): Promise<unknown | null>;
}

export type SajuNarrativeServiceGenerateResultV1 =
  | Readonly<{ state: 'queued' | 'already_running' | 'already_ready'; jobId: string }>
  | Readonly<{ state: 'held'; code: string }>
  | Readonly<{ state: 'not_found' }>;

export interface SajuNarrativeServiceGenerationPortV1 {
  request(input: Readonly<{
    identityEvidence: unknown;
    readingId: string;
    specialtyId: SajuNarrativeSpecialtyIdV1;
    target: SajuNarrativeTargetDraft;
    requestIdempotencyKey: string;
  }>): Promise<SajuNarrativeServiceGenerateResultV1>;
}

export interface SajuNarrativeServiceJobReadPortV1 {
  read(input: Readonly<{ identityEvidence: unknown; jobId: string }>): Promise<
    | Readonly<{ state: 'not_found' }>
    | Readonly<{
        state: 'found';
        jobId: string;
        status: 'waiting_source' | 'queued' | 'leased' | 'generating' | 'validating' | 'ready' |
          'retryable_failed' | 'held' | 'terminal_failed' | 'revoked' | 'deleted';
        attempt: number;
        failureCode: string | null;
        artifactId: string | null;
      }>
  >;
}

import {isSajuReportLocale,type SajuReportLocale} from '../../../packages/domain/src/saju-report-locale.js';
export type NarrativeCheckoutSelectionV1 = Readonly<{productId:string;readingId?:string;consentId?:string;chargeMode?:'zero-krw';reportLocale?:SajuReportLocale}>;
export interface NarrativeCheckoutPortV1 {
  // Server-owned order, verified payment and grant; never accept a client price or payment assertion.
  purchase(identityEvidence:unknown, selection:NarrativeCheckoutSelectionV1):Promise<Response>;
}
export function parseNarrativeCheckoutSelectionV1(value:unknown,directTrial=false):NarrativeCheckoutSelectionV1|null {
  if(!isRecord(value)||Object.keys(value).some(k=>!['productId','readingId','consentId','chargeMode','reportLocale'].includes(k)))return null;
  const product=SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===value.productId);
  if(!product)return null;
  const reading=value.readingId,consent=value.consentId,charge=value.chargeMode;
  if(charge!==undefined&&charge!=='zero-krw')return null;
  if(value.reportLocale!==undefined&&!isSajuReportLocale(value.reportLocale))return null;
  if(product.kind==='deep'&&!directTrial ? typeof reading!=='string'||!UUID.test(reading) : reading!==undefined)return null;
  if(product.route==='pair' ? typeof consent!=='string'||!UUID.test(consent) : consent!==undefined)return null;
  return Object.freeze({productId:product.id,...(typeof reading==='string'?{readingId:reading}:{}),...(typeof consent==='string'?{consentId:consent}:{}),...(charge==='zero-krw'?{chargeMode:'zero-krw' as const}:{}),...(isSajuReportLocale(value.reportLocale)?{reportLocale:value.reportLocale}:{})});
}
export interface SajuNarrativeServiceHttpDependenciesV1 {
  readonly checkout?: NarrativeCheckoutPortV1;
  /** Explicit 0 KRW scope. Never falls through to ordinary or paid checkout. */
  readonly zeroCheckout?: NarrativeCheckoutPortV1;
  readonly directTrial?: boolean;
  /** Active prices based on the same issuer and DB budget used to reserve a job. */
  readonly zeroCheckoutProducts?: () => Promise<readonly string[]>;
  readonly identityVerifier: SajuNarrativeServiceIdentityVerifierV1;
  readonly generation?: SajuNarrativeServiceGenerationPortV1;
  readonly jobs?: SajuNarrativeServiceJobReadPortV1;
  readonly library?: { read(identityEvidence: unknown): Promise<readonly unknown[]> };
  readonly reader?: SajuNarrativeReaderRequestPortV1;
}

function json(status: number, body: unknown): Response {
  return Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'private, no-store, max-age=0',
      Pragma: 'no-cache',
      Vary: 'authorization, cookie',
    },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isSpecialty(value: unknown): value is SajuNarrativeSpecialtyIdV1 {
  return typeof value === 'string' &&
    SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1.some((item) => item.specialtyId === value);
}

function parseTarget(value: unknown): SajuNarrativeTargetDraft | null {
  if (!isRecord(value)) return null;
  if (value.kind === 'base' && Object.keys(value).length === 1) {
    return Object.freeze({ kind: 'base' });
  }
  if (value.kind === 'chapter' && Object.keys(value).length === 2 &&
    typeof value.chapterId === 'string' && /^[a-z0-9][a-z0-9._-]{1,95}$/iu.test(value.chapterId)) {
    return Object.freeze({ kind: 'chapter', chapterId: value.chapterId });
  }
  return null;
}

async function parseGenerateBody(request: Request): Promise<Readonly<{
  readingId: string;
  specialtyId: SajuNarrativeSpecialtyIdV1;
  target: SajuNarrativeTargetDraft;
  requestIdempotencyKey: string;
}> | null> {
  const contentType = request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase();
  if (contentType !== 'application/json') return null;
  const declaredLength = request.headers.get('content-length');
  if (declaredLength !== null && (!/^\d+$/u.test(declaredLength) || Number(declaredLength) > MAX_BODY_BYTES)) {
    return null;
  }
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  if (request.body !== null) {
    const stream = request.body.getReader();
    while (true) {
      const next = await stream.read();
      if (next.done) break;
      totalBytes += next.value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await stream.cancel();
        return null;
      }
      chunks.push(next.value);
    }
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  let raw: string;
  try { raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return null; }
  let value: unknown;
  try { value = JSON.parse(raw) as unknown; } catch { return null; }
  if (!isRecord(value) ||
    Object.keys(value).some((key) => !['readingId', 'specialtyId', 'target', 'requestIdempotencyKey'].includes(key)) ||
    Object.keys(value).length !== 4) return null;
  if (typeof value.readingId !== 'string' || !UUID.test(value.readingId) ||
    !isSpecialty(value.specialtyId) ||
    typeof value.requestIdempotencyKey !== 'string' ||
    value.requestIdempotencyKey.trim().length < 8 ||
    value.requestIdempotencyKey.length > 256) return null;
  const target = parseTarget(value.target);
  if (target === null) return null;
  return Object.freeze({
    readingId: value.readingId,
    specialtyId: value.specialtyId,
    target,
    requestIdempotencyKey: value.requestIdempotencyKey,
  });
}

function identityAdapter(verifier: SajuNarrativeServiceIdentityVerifierV1) {
  return Object.freeze({
    async verifyRequestIdentity(request: Request) {
      const identityEvidence = await verifier.verifyRequestIdentity(request);
      return identityEvidence === null
        ? Object.freeze({ state: 'rejected' as const })
        : Object.freeze({ state: 'verified' as const, identityEvidence });
    },
  });
}

/** Single HTTP boundary for the specialist catalog, generation, job status and independent Reader. */
export async function handleSajuNarrativeServiceHttpV1(
  request: Request,
  dependencies: SajuNarrativeServiceHttpDependenciesV1,
): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === '/api/saju/narrative/catalog') {
    if(!dependencies.zeroCheckout||!dependencies.zeroCheckoutProducts)return handleSajuNarrativeCatalogHttpV1(request);
    try{return handleSajuNarrativeCatalogHttpV1(request,await dependencies.zeroCheckoutProducts());}
    catch{return handleSajuNarrativeCatalogHttpV1(request);}
  }

  if(url.pathname==='/api/saju/narrative/checkout'){
    if(request.method!=='POST')return json(405,{error:'METHOD_NOT_ALLOWED'});
    if(url.search!==''||request.headers.get('content-type')?.split(';')[0]?.trim()!=='application/json')return json(400,{error:'INVALID_CHECKOUT_REQUEST'});
    try{
      const identity=await dependencies.identityVerifier.verifyRequestIdentity(request);
      if(identity===null)return json(401,{error:'AUTHENTICATION_REQUIRED'});
      if(!dependencies.checkout&&!dependencies.zeroCheckout)return json(503,{error:'NARRATIVE_CHECKOUT_UNAVAILABLE'});
      const declared=request.headers.get('content-length');
      if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>4096))return json(400,{error:'INVALID_CHECKOUT_REQUEST'});
      const stream=request.body?.getReader();if(!stream)return json(400,{error:'INVALID_CHECKOUT_REQUEST'});
      const chunks:Uint8Array[]=[];let n=0;
      try{for(;;){const next=await stream.read();if(next.done)break;n+=next.value.byteLength;if(n>4096){await stream.cancel();return json(400,{error:'INVALID_CHECKOUT_REQUEST'});}chunks.push(next.value);}}finally{stream.releaseLock();}
      const bytes=new Uint8Array(n);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength;}
      let selection:NarrativeCheckoutSelectionV1|null;
      try{selection=parseNarrativeCheckoutSelectionV1(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),dependencies.directTrial===true);}catch{return json(400,{error:'INVALID_CHECKOUT_REQUEST'});}
      if(!selection)return json(400,{error:'INVALID_CHECKOUT_REQUEST'});
      // When the existing checkout is configured exclusively for zero charge,
      // the server determines the charge mode from its mounted adapter.
      const serverZero=selection.chargeMode===undefined&&!dependencies.checkout&&!!dependencies.zeroCheckout;
      const selectedCheckout=selection.chargeMode==='zero-krw'||serverZero?dependencies.zeroCheckout:dependencies.checkout;
      if(!selectedCheckout)return json(503,{error:'NARRATIVE_CHECKOUT_UNAVAILABLE'});
      return await selectedCheckout.purchase(identity,serverZero?{...selection,chargeMode:'zero-krw'}:selection);
    }catch{return json(503,{error:'NARRATIVE_CHECKOUT_UNAVAILABLE'});}
  }

  if (url.pathname === '/api/saju/narrative/library') {
    if (request.method !== 'GET') return json(405, { error: 'METHOD_NOT_ALLOWED' });
    if (url.search !== '') return json(400, { error: 'INVALID_NARRATIVE_QUERY' });
    try {
      const identity = await dependencies.identityVerifier.verifyRequestIdentity(request);
      if (identity === null) return json(401, { error: 'AUTHENTICATION_REQUIRED' });
      if (!dependencies.library) return json(503, { error: 'NARRATIVE_LIBRARY_UNAVAILABLE' });
      return json(200, { items: await dependencies.library.read(identity) });
    } catch { return json(503, { error: 'NARRATIVE_LIBRARY_UNAVAILABLE' }); }
  }

  if (url.pathname === '/api/records/narrative') {
    if (dependencies.reader === undefined) {
      return json(503, { error: 'NARRATIVE_READER_UNAVAILABLE' });
    }
    try {
      return await handleSajuNarrativeReaderHttpV1({
        request,
        identityVerifier: identityAdapter(dependencies.identityVerifier),
        reader: dependencies.reader,
      });
    } catch {
      return json(503, { error: 'NARRATIVE_READER_UNAVAILABLE' });
    }
  }

  if (url.pathname === '/api/saju/narrative/generate') {
    if (request.method !== 'POST') return json(405, { error: 'METHOD_NOT_ALLOWED' });
    let identityEvidence: unknown | null;
    try {
      identityEvidence = await dependencies.identityVerifier.verifyRequestIdentity(request);
    } catch {
      return json(503, { error: 'AUTHENTICATION_UNAVAILABLE' });
    }
    if (identityEvidence === null) return json(401, { error: 'AUTHENTICATION_REQUIRED' });
    if (dependencies.generation === undefined) {
      return json(503, { error: 'OFFICIAL_NARRATIVE_RELEASE_HELD' });
    }
    const body = await parseGenerateBody(request);
    if (body === null) return json(400, { error: 'INVALID_GENERATION_REQUEST' });
    let result: SajuNarrativeServiceGenerateResultV1;
    try {
      const target=body.target;
      if(target.kind==='chapter'&&!SAJU_EXPERT_V11_PRODUCTS.some(c=>c.id===target.chapterId&&c.domain===body.specialtyId))return json(409,{error:'CHAPTER_NOT_RELEASE_ELIGIBLE'});
      result = await dependencies.generation.request({ identityEvidence, ...body });
    } catch {
      return json(503, { error: 'NARRATIVE_GENERATION_UNAVAILABLE' });
    }
    if (result.state === 'not_found') return json(404, { error: 'READING_NOT_FOUND' });
    if (result.state === 'held') {
      return json(result.code === 'OFFICIAL_NARRATIVE_RELEASE_HELD' ? 503 : 409, {
        error: result.code,
      });
    }
    return json(result.state === 'queued' ? 202 : 200, {
      job: { jobId: result.jobId, state: result.state },
    });
  }

  const jobMatch = /^\/api\/saju\/narrative\/jobs\/([^/]+)$/u.exec(url.pathname);
  if (jobMatch !== null) {
    if (request.method !== 'GET') return json(405, { error: 'METHOD_NOT_ALLOWED' });
    let identityEvidence: unknown | null;
    try {
      identityEvidence = await dependencies.identityVerifier.verifyRequestIdentity(request);
    } catch {
      return json(503, { error: 'AUTHENTICATION_UNAVAILABLE' });
    }
    if (identityEvidence === null) return json(401, { error: 'AUTHENTICATION_REQUIRED' });
    if (dependencies.jobs === undefined) return json(503, { error: 'NARRATIVE_JOB_READ_UNAVAILABLE' });
    const jobId = jobMatch[1] ?? '';
    if (!UUID.test(jobId) || url.search !== '') return json(400, { error: 'INVALID_JOB_ID' });
    let result: Awaited<ReturnType<SajuNarrativeServiceJobReadPortV1['read']>>;
    try {
      result = await dependencies.jobs.read({ identityEvidence, jobId });
    } catch {
      return json(503, { error: 'NARRATIVE_JOB_READ_UNAVAILABLE' });
    }
    if (result.state === 'not_found') return json(404, { error: 'NARRATIVE_JOB_NOT_FOUND' });
    return json(200, { job: result });
  }

  return json(404, { error: 'NOT_FOUND' });
}
