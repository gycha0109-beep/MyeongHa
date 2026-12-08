import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { SAJU_NARRATIVE_OUTPUT_DRAFT_SCHEMA_V0 } from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import { getSajuNarrativeEditionRefV1 } from '../../../packages/domain/src/index.js';
import {
  encryptSajuNarrativeArtifactBodyV1,
  type SajuNarrativeArtifactKeyProviderV1,
} from './saju-narrative-artifact-crypto-v1.js';
import { readSajuNarrativeArtifactV1 } from './saju-narrative-reader-v1.js';
import type {
  SajuNarrativeArtifactMetadataV1,
  SajuNarrativeEncryptedArtifactRecordV1,
} from './saju-narrative-persistence-v1.js';

const subjectId = '11111111-1111-4111-8111-111111111111';
const readingId = '22222222-2222-4222-8222-222222222222';
const artifactId = '33333333-3333-4333-8333-333333333333';
const originGrantId = '44444444-4444-4444-8444-444444444444';
const target = { kind: 'base' } as const;
const editionRef = getSajuNarrativeEditionRefV1('career', target);

const keyProvider: SajuNarrativeArtifactKeyProviderV1 = {
  async getKey() {
    return { keyRef: 'test-key-v1', keyBytes: new Uint8Array(32).fill(9) };
  },
};

const output = Object.freeze({
  schemaVersion: SAJU_NARRATIVE_OUTPUT_DRAFT_SCHEMA_V0,
  target,
  sections: Object.freeze([Object.freeze({
    chapterId: 'domain-judgment',
    paragraphs: Object.freeze(['확인된 근거를 정리합니다.']),
    evidenceUnitIds: Object.freeze(['unit-1']),
  })]),
});
const body = JSON.stringify(output);
const contentHash = createHash('sha256').update(body, 'utf8').digest('hex');

const metadata: SajuNarrativeArtifactMetadataV1 = Object.freeze({
  provider: 'approved-provider',
  model: 'approved-model',
  promptVersion: 'prompt-v1',
  validatorVersion: 'validator-v1',
  narratorPolicyRef: 'yeoul-career-v1',
  proofRef: 'sha256:v1:' + 'a'.repeat(64),
  evidenceUnitIds: ['unit-1'],
  usage: { inputTokens: 10, outputTokens: 20, cachedInputTokens: 0 },
  cost: { currency: 'KRW', amountMinor: 0, priceVersion: 'price-v1' },
  validationOutcome: 'passed',
  createdAt: '2026-12-01T03:00:00.000Z',
});

async function storedRecord(): Promise<SajuNarrativeEncryptedArtifactRecordV1> {
  const encryptedBody = await encryptSajuNarrativeArtifactBodyV1({
    identity: {
      subjectId, readingId, artifactId, originatingGrantId: originGrantId,
      target, sourcePayloadHash: 'source-hash-v1', editionRef,
    },
    plaintext: body,
    keyProvider,
  });
  return Object.freeze({
    artifactId,
    subjectId,
    reportId: readingId,
    readingId,
    originatingGrantId: originGrantId,
    target,
    generationRevision: 1,
    editionRef,
    sourcePayloadHash: 'source-hash-v1',
    narrativeContentHash: contentHash,
    encryptedBody,
    metadata,
    status: 'ready',
  });
}

describe('standalone narrative Reader', () => {
  it('returns an encrypted stored report after current record-scoped Grant validation', async () => {
    const record = await storedRecord();
    let repositoryReads = 0;
    let resolvedOriginatingGrantId: string | undefined;
    const result = await readSajuNarrativeArtifactV1({
      subjectId,
      readingId,
      specialtyId: 'career',
      target,
      grants: {
        async resolve(input) {
          resolvedOriginatingGrantId = input.originatingGrantId;
          return { grantId: 'new-current-grant', source: 'existing_approved_saju_grant' };
        },
        async resolveBaseGrant() { return null; },
        async resolveChapterGrant() { return null; },
      },
      repository: {
        async findArtifact() {
          repositoryReads += 1;
          return record;
        },
      },
      keyProvider,
    });
    expect(result.state).toBe('ready');
    if (result.state !== 'ready') return;
    expect(result.authority).toBe('official_signed');
    expect(result.sections).toEqual(output.sections);
    expect(result.artifactId).toBe(artifactId);
    expect(repositoryReads).toBe(1);
    expect(resolvedOriginatingGrantId).toBe(originGrantId);
  });

  it('does not query or reveal an artifact when the current Grant is absent', async () => {
    let repositoryReads = 0;
    const result = await readSajuNarrativeArtifactV1({
      subjectId,
      readingId,
      specialtyId: 'career',
      target,
      grants: {
        async resolve() { return null; },
        async resolveBaseGrant() { return null; },
        async resolveChapterGrant() { return null; },
      },
      repository: {
        async findArtifact() {
          repositoryReads += 1;
          return await storedRecord();
        },
      },
      keyProvider,
    });
    expect(result).toEqual({ state: 'not_found' });
    expect(repositoryReads).toBe(1);
  });

  it('returns no artifact for a non-ready validation outcome', async () => {
    const record = await storedRecord();
    const result = await readSajuNarrativeArtifactV1({
      subjectId, readingId, specialtyId: 'career', target,
      grants: {
        async resolve() { return { grantId: originGrantId, source: 'existing_approved_saju_grant' }; },
        async resolveBaseGrant() { return null; },
        async resolveChapterGrant() { return null; },
      },
      repository: {
        async findArtifact() {
          return { ...record, metadata: { ...record.metadata, validationOutcome: 'failed' as never } };
        },
      },
      keyProvider,
    });
    expect(result).toEqual({ state: 'not_found' });
  });

  it('detects ciphertext or source-content tampering instead of returning it', async () => {
    const record = await storedRecord();
    const result = await readSajuNarrativeArtifactV1({
      subjectId, readingId, specialtyId: 'career', target,
      grants: {
        async resolve() { return { grantId: originGrantId, source: 'existing_approved_saju_grant' }; },
        async resolveBaseGrant() { return null; },
        async resolveChapterGrant() { return null; },
      },
      repository: {
        async findArtifact() {
          return {
            ...record,
            narrativeContentHash: 'tampered-hash',
          };
        },
      },
      keyProvider,
    });
    expect(result).toEqual({ state: 'corrupt', code: 'ARTIFACT_CONTENT_INVALID' });
  });
});
