import { describe, expect, it } from 'vitest';
import { MyeongHaApiClientV1 } from './http.js';
import {
  readSajuNarrativeArtifactV1,
  readSajuNarrativeCatalogV1,
  readSajuNarrativeJobStatusV1,
  requestSajuNarrativeGenerationV1,
} from './saju-narrative.js';

const readingId = '11111111-1111-4111-8111-111111111111';
const jobId = '22222222-2222-4222-8222-222222222222';

describe('specialist narrative API client', () => {
  it('uses the shared /api/me dispatcher for catalog, generation, Reader and job status', async () => {
    const payloads: unknown[] = [
      {
        policyVersion: 'myeongha-specialist-narrative-product-policy-v1',
        release: { salesEnabled: false, officialIssuanceEnabled: false, state: 'held' },
        specialties: [{ specialtyId: 'career', characterId: 'yeoul' }],
        temporalProducts: [],
        relationshipExtensions: [],
        engineChapterCandidates: [],
        engineSupportCounts: { supported: 0, partial: 0, unsupported: 0, unknown: 0, withheld: 0 },
        engineAuthority: { state: 'unverified' },
        legacyApprovedOfferCount: 14,
        legacyOverallSajuOffers: { hiddenFromNewCatalog: true, historicalAccessPreserved: true, count: 4 },
      },
      { job: { jobId, state: 'queued' } },
      {
        artifact: { artifactId: jobId, readingId, authority: 'official_signed' },
        sections: [{ chapterId: 'career.promotion', paragraphs: ['fixture'] }],
      },
      {
        job: {
          state: 'found', jobId, status: 'ready', attempt: 1,
          failureCode: null, artifactId: jobId,
        },
      },
    ];
    const calls: Array<{ url: URL; init: RequestInit }> = [];
    const client = new MyeongHaApiClientV1({
      origin: 'https://myeongha.example',
      fetchImpl: async (input, init = {}) => {
        calls.push({ url: new URL(String(input)), init });
        const data = payloads.shift();
        return Response.json({ ok: true, data });
      },
    });

    const catalog = await readSajuNarrativeCatalogV1(client);
    expect(catalog.specialties).toHaveLength(1);
    expect(catalog.release.state).toBe('held');

    const generation = await requestSajuNarrativeGenerationV1(client, 'member-bearer', {
      readingId,
      specialtyId: 'career',
      target: { kind: 'base' },
      requestIdempotencyKey: 'client-idempotency-key-0001',
    });
    expect(generation).toEqual({ jobId, state: 'queued' });

    const artifact = await readSajuNarrativeArtifactV1(
      client, 'member-bearer', readingId, 'career',
      { kind: 'chapter', chapterId: 'career.promotion' },
    );
    expect(artifact.artifact.readingId).toBe(readingId);
    expect(artifact.sections).toHaveLength(1);

    const status = await readSajuNarrativeJobStatusV1(client, 'member-bearer', jobId);
    expect(status.status).toBe('ready');

    expect(calls.map((call) => call.url.pathname)).toEqual([
      '/api/me', '/api/me', '/api/me', '/api/me',
    ]);
    expect(calls.map((call) => call.url.searchParams.get('__myeongha_narrative_route'))).toEqual([
      'catalog', 'generate', 'reader', 'job',
    ]);
    expect(calls[2]?.url.searchParams.get('readingId')).toBe(readingId);
    expect(calls[2]?.url.searchParams.get('specialtyId')).toBe('career');
    expect(calls[2]?.url.searchParams.get('target')).toBe('chapter');
    expect(calls[2]?.url.searchParams.get('chapterId')).toBe('career.promotion');
    expect(calls[3]?.url.searchParams.get('__myeongha_narrative_job_id')).toBe(jobId);
    expect(new Headers(calls[1]?.init.headers).get('authorization')).toBe('Bearer member-bearer');
    expect(new Headers(calls[2]?.init.headers).get('authorization')).toBe('Bearer member-bearer');
  });
});
