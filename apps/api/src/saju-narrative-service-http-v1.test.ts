import { describe, expect, it, vi } from 'vitest';
import {
  handleSajuNarrativeServiceHttpV1,
  type SajuNarrativeServiceHttpDependenciesV1,
} from './saju-narrative-service-http-v1.js';

const readingId = '11111111-1111-4111-8111-111111111111';
const jobId = '22222222-2222-4222-8222-222222222222';
const identityEvidence = { kind: 'member', verifiedAuthUserId: 'auth-user-fixture' };

function dependencies(overrides: Partial<SajuNarrativeServiceHttpDependenciesV1> = {}) {
  return {
    identityVerifier: {
      async verifyRequestIdentity() { return identityEvidence; },
    },
    ...overrides,
  } satisfies SajuNarrativeServiceHttpDependenciesV1;
}

function generationRequest(body: unknown) {
  return new Request('https://myeongha.example/api/saju/narrative/generate', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('specialist narrative service HTTP integration boundary', () => {
  it('serves the existing catalog through the service API and keeps release HOLD visible', async () => {
    const response = await handleSajuNarrativeServiceHttpV1(
      new Request('https://myeongha.example/api/saju/narrative/catalog'),
      dependencies(),
    );
    expect(response.status).toBe(200);
    const body = await response.json() as {
      specialties: unknown[];
      release: { salesEnabled: boolean; officialIssuanceEnabled: boolean };
    };
    expect(body.specialties).toHaveLength(9);
    expect(body.release).toEqual({ salesEnabled: false, officialIssuanceEnabled: false, state: 'held' });
  });

  it('requires verified identity and delegates generation with server-verified identity evidence', async () => {
    const requestPort = vi.fn(async (input: {
      identityEvidence: unknown;
      readingId: string;
      specialtyId: string;
      target: { kind: 'base' } | { kind: 'chapter'; chapterId: string };
      requestIdempotencyKey: string;
    }) => {
      expect(input.identityEvidence).toBe(identityEvidence);
      expect(input.readingId).toBe(readingId);
      expect(input.specialtyId).toBe('career');
      expect(input.target).toEqual({ kind: 'base' });
      return { state: 'queued' as const, jobId };
    });
    const body = {
      readingId,
      specialtyId: 'career',
      target: { kind: 'base' },
      requestIdempotencyKey: 'client-request-key-0001',
    };
    const response = await handleSajuNarrativeServiceHttpV1(
      generationRequest(body),
      dependencies({ generation: { request: requestPort } }),
    );
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ job: { jobId, state: 'queued' } });
    expect(requestPort).toHaveBeenCalledTimes(1);

    const denied = await handleSajuNarrativeServiceHttpV1(
      generationRequest(body),
      dependencies({
        identityVerifier: { async verifyRequestIdentity() { return null; } },
        generation: { request: requestPort },
      }),
    );
    expect(denied.status).toBe(401);
    expect(requestPort).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed requests and preserves official release HOLD without invoking generation', async () => {
    const requestPort = vi.fn(async () => ({ state: 'queued' as const, jobId }));
    const malformed = await handleSajuNarrativeServiceHttpV1(
      generationRequest({
        readingId,
        specialtyId: 'career',
        target: { kind: 'chapter', chapterId: 'romance.reunion' },
        requestIdempotencyKey: 'short',
        subjectId: 'client-controlled-subject',
      }),
      dependencies({ generation: { request: requestPort } }),
    );
    expect(malformed.status).toBe(400);
    expect(requestPort).not.toHaveBeenCalled();

    const held = await handleSajuNarrativeServiceHttpV1(
      generationRequest({
        readingId,
        specialtyId: 'career',
        target: { kind: 'base' },
        requestIdempotencyKey: 'client-request-key-0002',
      }),
      dependencies(),
    );
    expect(held.status).toBe(503);
    expect(await held.json()).toEqual({ error: 'OFFICIAL_NARRATIVE_RELEASE_HELD' });
  });

  it('rejects reunion and foreign chapter generation before the generation port', async () => {
    const port=vi.fn(async()=>({state:'queued' as const,jobId}));
    for(const [specialtyId,chapterId] of [['romance','romance.reunion'],['career','wealth.acquire']]) {
      const response=await handleSajuNarrativeServiceHttpV1(generationRequest({readingId,specialtyId,target:{kind:'chapter',chapterId},requestIdempotencyKey:'client-request-key-v11'}),dependencies({generation:{request:port}}));
      expect(response.status).toBe(409);
    }
    expect(port).not.toHaveBeenCalled();
  });

  it('serves a saved artifact through the chat-independent Reader boundary', async () => {
    const reader = {
      async read(input: { identityEvidence: unknown; readingId: string; specialtyId: string; target: unknown }) {
        expect(input.identityEvidence).toBe(identityEvidence);
        expect(input.readingId).toBe(readingId);
        expect(input.specialtyId).toBe('career');
        expect(input.target).toEqual({ kind: 'base' });
        return {
          state: 'ready' as const,
          authority: 'official_signed' as const,
          artifactId: jobId,
          reportId: readingId,
          readingId,
          target: { kind: 'base' as const },
          editionRef: 'career-edition-v1',
          sourcePayloadHash: 'source-hash',
          narrativeContentHash: 'content-hash',
          metadata: {
            provider: 'synthetic-fixture',
            model: 'fixture-v1',
            promptVersion: 'fixture-prompt-v1',
            validatorVersion: 'fixture-validator-v1',
            narratorPolicyRef: 'career-narrator-v1',
            proofRef: 'sha256:v1:' + 'a'.repeat(64),
            evidenceUnitIds: ['unit-1'],
            usage: { inputTokens: 1, outputTokens: 2, cachedInputTokens: 0 },
            cost: { currency: 'KRW', amountMinor: 0, priceVersion: 'fixture-price-v1' },
            validationOutcome: 'passed' as const,
            createdAt: '2026-12-01T00:00:00.000Z',
          },
          sections: [{
            chapterId: 'domain-judgment',
            paragraphs: ['합성 테스트 근거에 연결된 해설입니다.'],
            evidenceUnitIds: ['unit-1'],
          }],
        };
      },
    };
    const response = await handleSajuNarrativeServiceHttpV1(
      new Request(
        `https://myeongha.example/api/records/narrative?readingId=${readingId}&specialtyId=career&target=base`,
      ),
      dependencies({ reader }),
    );
    expect(response.status).toBe(200);
    const body = await response.json() as { sections: Array<{ paragraphs: string[] }> };
    expect(body.sections[0]?.paragraphs[0]).toContain('합성 테스트');
  });

  it('checks job ownership through the injected authority port and does not expose job data without authentication', async () => {
    const jobRead = vi.fn(async (input: { identityEvidence: unknown; jobId: string }) => {
      expect(input.identityEvidence).toBe(identityEvidence);
      return {
        state: 'found' as const,
        jobId: input.jobId,
        status: 'ready' as const,
        attempt: 1,
        failureCode: null,
        artifactId: jobId,
      };
    });
    const response = await handleSajuNarrativeServiceHttpV1(
      new Request(`https://myeongha.example/api/saju/narrative/jobs/${jobId}`),
      dependencies({ jobs: { read: jobRead } }),
    );
    expect(response.status).toBe(200);
    expect((await response.json() as { job: { status: string } }).job.status).toBe('ready');

    const denied = await handleSajuNarrativeServiceHttpV1(
      new Request(`https://myeongha.example/api/saju/narrative/jobs/${jobId}`),
      dependencies({
        identityVerifier: { async verifyRequestIdentity() { return null; } },
        jobs: { read: jobRead },
      }),
    );
    expect(denied.status).toBe(401);
    expect(jobRead).toHaveBeenCalledTimes(1);
  });
});

describe('customer product checkout',()=>{
  const request=(body:unknown)=>new Request('https://myeongha.example/api/saju/narrative/checkout',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  it('passes only the approved selection and verified identity to the payment adapter',async()=>{
    const purchase=vi.fn(async()=>Response.json({ok:true}));
    const deps=dependencies({checkout:{purchase}});
    for(const selection of [{productId:'wealth.base'},{productId:'wealth.acquire',readingId},{productId:'health.seasonal',readingId},{productId:'month'},{productId:'compatibility',consentId:jobId}]){
      expect((await handleSajuNarrativeServiceHttpV1(request(selection),deps)).status).toBe(200);
      expect(purchase).toHaveBeenLastCalledWith(identityEvidence,selection);
    }
    for(const selection of [{productId:'fake'},{productId:'wealth.acquire'},{productId:'wealth.base',price:1},{productId:'wealth.base',readingId},{productId:'compatibility'},{productId:'month',consentId:jobId}]){
      expect((await handleSajuNarrativeServiceHttpV1(request(selection),deps)).status).toBe(400);
    }
    expect(purchase).toHaveBeenCalledTimes(5);
  });
  it('does not issue grants or accept payment when the adapter is absent or identity is missing',async()=>{
    expect((await handleSajuNarrativeServiceHttpV1(request({productId:'wealth.base'}),dependencies())).status).toBe(503);
    const purchase=vi.fn(async()=>Response.json({ok:true}));
    expect((await handleSajuNarrativeServiceHttpV1(request({productId:'wealth.base'}),dependencies({identityVerifier:{async verifyRequestIdentity(){return null}},checkout:{purchase}}))).status).toBe(401);
    expect(purchase).not.toHaveBeenCalled();
  });
});
