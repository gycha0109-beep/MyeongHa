import { describe, expect, it } from 'vitest';
import { handleSajuNarrativeReaderHttpV1 } from './saju-narrative-reader-http-v1.js';

const readingId = '11111111-1111-4111-8111-111111111111';

const readyResult = {
  state: 'ready' as const,
  authority: 'official_signed' as const,
  artifactId: '22222222-2222-4222-8222-222222222222',
  reportId: readingId,
  readingId,
  target: { kind: 'base' as const },
  editionRef: 'career-edition-v1',
  sourcePayloadHash: 'source-hash-v1',
  narrativeContentHash: 'content-hash-v1',
  metadata: {
    provider: 'approved-provider',
    model: 'approved-model',
    promptVersion: 'prompt-v1',
    validatorVersion: 'validator-v1',
    narratorPolicyRef: 'yeoul-career-v1',
    proofRef: 'sha256:v1:' + 'a'.repeat(64),
    evidenceUnitIds: ['unit-1'],
    usage: { inputTokens: 1, outputTokens: 2, cachedInputTokens: 0 },
    cost: { currency: 'KRW', amountMinor: 0, priceVersion: 'price-v1' },
    validationOutcome: 'passed' as const,
    createdAt: '2026-12-01T03:00:00.000Z',
  },
  sections: [{
    chapterId: 'domain-judgment',
    paragraphs: ['근거를 바탕으로 설명합니다.'],
    evidenceUnitIds: ['unit-1'],
  }],
};

describe('standalone narrative Reader HTTP contract', () => {
  it('serves a no-store report without a chat or session identifier', async () => {
    const response = await handleSajuNarrativeReaderHttpV1({
      request: new Request(
        `https://myeongha.example/api/records/narrative?readingId=${readingId}&specialtyId=career&target=base`,
      ),
      identityVerifier: {
        async verifyRequestIdentity() {
          return { state: 'verified', identityEvidence: { member: true } };
        },
      },
      reader: {
        async read(input) {
          expect(input.readingId).toBe(readingId);
          expect(input.specialtyId).toBe('career');
          expect(input.target).toEqual({ kind: 'base' });
          return readyResult;
        },
      },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    const body = await response.json() as { artifact: { authority: string }; sections: unknown[] };
    expect(body.artifact.authority).toBe('official_signed');
    expect(body.sections).toHaveLength(1);
  });

  it('rejects unauthenticated access and missing chapter scope', async () => {
    const unauthenticated = await handleSajuNarrativeReaderHttpV1({
      request: new Request(
        `https://myeongha.example/api/records/narrative?readingId=${readingId}&specialtyId=career&target=base`,
      ),
      identityVerifier: { async verifyRequestIdentity() { return { state: 'rejected' }; } },
      reader: { async read() { throw new Error('must not be called'); } },
    });
    expect(unauthenticated.status).toBe(401);

    const invalidTarget = await handleSajuNarrativeReaderHttpV1({
      request: new Request(
        `https://myeongha.example/api/records/narrative?readingId=${readingId}&specialtyId=career&target=chapter`,
      ),
      identityVerifier: {
        async verifyRequestIdentity() {
          return { state: 'verified', identityEvidence: { member: true } };
        },
      },
      reader: { async read() { throw new Error('must not be called'); } },
    });
    expect(invalidTarget.status).toBe(400);
  });

  it('rejects duplicate, unrelated, and malformed chapter query values before authentication', async () => {
    const invalidRequests = [
      `https://myeongha.example/api/records/narrative?readingId=${readingId}&readingId=${readingId}&specialtyId=career&specialtyId=career&target=base`,
      `https://myeongha.example/api/records/narrative?readingId=${readingId}&specialtyId=career&specialtyId=career&target=base&threadId=chat-1`,
      `https://myeongha.example/api/records/narrative?readingId=${readingId}&specialtyId=career&target=chapter&chapterId=../private`,
    ];
    for (const url of invalidRequests) {
      const response = await handleSajuNarrativeReaderHttpV1({
        request: new Request(url),
        identityVerifier: { async verifyRequestIdentity() { throw new Error('must not be called'); } },
        reader: { async read() { throw new Error('must not be called'); } },
      });
      expect(response.status).toBe(400);
    }
  });

  it('uses a non-enumerating 404 for missing Grants and rejects other methods', async () => {
    const missing = await handleSajuNarrativeReaderHttpV1({
      request: new Request(
        `https://myeongha.example/api/records/narrative?readingId=${readingId}&specialtyId=career&target=base`,
      ),
      identityVerifier: {
        async verifyRequestIdentity() {
          return { state: 'verified', identityEvidence: { member: true } };
        },
      },
      reader: { async read() { return { state: 'not_found' }; } },
    });
    expect(missing.status).toBe(404);

    const post = await handleSajuNarrativeReaderHttpV1({
      request: new Request('https://myeongha.example/api/records/narrative', { method: 'POST' }),
      identityVerifier: { async verifyRequestIdentity() { throw new Error('must not be called'); } },
      reader: { async read() { throw new Error('must not be called'); } },
    });
    expect(post.status).toBe(405);
  });
});
