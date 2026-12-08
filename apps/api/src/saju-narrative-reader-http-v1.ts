import type { SajuNarrativeTargetDraft } from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import {
  SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1,
  type SajuNarrativeSpecialtyIdV1,
} from '../../../packages/domain/src/index.js';
import type { SajuNarrativeReaderResultV1 } from './saju-narrative-reader-v1.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

export interface SajuNarrativeReaderIdentityVerifierV1 {
  verifyRequestIdentity(request: Request): Promise<
    Readonly<{ state: 'verified'; identityEvidence: unknown }>
    | Readonly<{ state: 'rejected' }>
  >;
}

export interface SajuNarrativeReaderRequestPortV1 {
  read(input: Readonly<{
    identityEvidence: unknown;
    readingId: string;
    specialtyId: SajuNarrativeSpecialtyIdV1;
    target: SajuNarrativeTargetDraft;
  }>): Promise<SajuNarrativeReaderResultV1>;
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'private, no-store, max-age=0',
      pragma: 'no-cache',
      vary: 'authorization, cookie',
    },
  });
}

/** Standalone GET endpoint contract. It has no chat, message, or streaming dependency. */
export async function handleSajuNarrativeReaderHttpV1(input: Readonly<{
  request: Request;
  identityVerifier: SajuNarrativeReaderIdentityVerifierV1;
  reader: SajuNarrativeReaderRequestPortV1;
}>): Promise<Response> {
  const request = input.request;
  if (request.method !== 'GET') {
    return jsonResponse(405, { error: 'METHOD_NOT_ALLOWED' });
  }
  const url = new URL(request.url);
  if (url.pathname !== '/api/records/narrative') {
    return jsonResponse(404, { error: 'NOT_FOUND' });
  }
  const allowedQueryKeys = new Set(['readingId', 'specialtyId', 'target', 'chapterId']);
  if ([...url.searchParams.keys()].some((key) => !allowedQueryKeys.has(key)) ||
    ['readingId', 'specialtyId', 'target'].some((key) => url.searchParams.getAll(key).length !== 1) ||
    url.searchParams.getAll('chapterId').length > 1) {
    return jsonResponse(400, { error: 'INVALID_NARRATIVE_QUERY' });
  }
  const readingId = url.searchParams.get('readingId') ?? '';
  const specialtyIdValue = url.searchParams.get('specialtyId');
  const specialtyId = SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1.find(
    (product) => product.specialtyId === specialtyIdValue,
  )?.specialtyId;
  const targetKind = url.searchParams.get('target');
  const chapterId = url.searchParams.get('chapterId');
  if (!UUID.test(readingId)) return jsonResponse(400, { error: 'INVALID_READING_ID' });
  if (specialtyId === undefined) return jsonResponse(400, { error: 'INVALID_NARRATIVE_SPECIALTY' });

  let target: SajuNarrativeTargetDraft;
  if (targetKind === 'base' && chapterId === null) {
    target = { kind: 'base' };
  } else if (targetKind === 'chapter' && chapterId !== null &&
    /^[a-z0-9][a-z0-9._-]{1,95}$/iu.test(chapterId)) {
    target = { kind: 'chapter', chapterId };
  } else {
    return jsonResponse(400, { error: 'INVALID_NARRATIVE_TARGET' });
  }

  const identity = await input.identityVerifier.verifyRequestIdentity(request);
  if (identity.state !== 'verified') return jsonResponse(401, { error: 'AUTHENTICATION_REQUIRED' });

  const result = await input.reader.read({
    identityEvidence: identity.identityEvidence,
    readingId,
    specialtyId,
    target,
  });
  if (result.state === 'not_found') return jsonResponse(404, { error: 'NARRATIVE_NOT_FOUND' });
  if (result.state === 'corrupt') return jsonResponse(409, { error: 'NARRATIVE_ARTIFACT_UNAVAILABLE' });
  return jsonResponse(200, {
    artifact: {
      artifactId: result.artifactId,
      reportId: result.reportId,
      readingId: result.readingId,
      target: result.target,
      editionRef: result.editionRef,
      sourcePayloadHash: result.sourcePayloadHash,
      narrativeContentHash: result.narrativeContentHash,
      metadata: result.metadata,
      authority: result.authority,
    },
    sections: result.sections,
  });
}
