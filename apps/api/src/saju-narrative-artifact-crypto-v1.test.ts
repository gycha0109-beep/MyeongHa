import { describe, expect, it } from 'vitest';
import {
  decryptSajuNarrativeArtifactBodyV1,
  encryptSajuNarrativeArtifactBodyV1,
  type SajuNarrativeArtifactCryptoIdentityV1,
  type SajuNarrativeArtifactKeyProviderV1,
} from './saju-narrative-artifact-crypto-v1.js';

const identity: SajuNarrativeArtifactCryptoIdentityV1 = Object.freeze({
  subjectId: '11111111-1111-4111-8111-111111111111',
  readingId: '22222222-2222-4222-8222-222222222222',
  artifactId: '33333333-3333-4333-8333-333333333333',
  originatingGrantId: '44444444-4444-4444-8444-444444444444',
  target: { kind: 'chapter' as const, chapterId: 'wealth.acquire' },
  sourcePayloadHash: 'source-hash-v1',
  editionRef: 'wealth-edition-v1',
});

const keyProvider: SajuNarrativeArtifactKeyProviderV1 = {
  async getKey() {
    return { keyRef: 'test-key-v1', keyBytes: new Uint8Array(32).fill(7) };
  },
};

describe('standalone narrative artifact encryption', () => {
  it('encrypts and decrypts a stored narrative body with record-scoped AAD', async () => {
    const encrypted = await encryptSajuNarrativeArtifactBodyV1({
      identity,
      plaintext: JSON.stringify({ paragraphs: ['합성 해설'] }),
      keyProvider,
    });
    expect(encrypted.ciphertextBase64).not.toContain('합성 해설');
    await expect(decryptSajuNarrativeArtifactBodyV1({
      identity, encrypted, keyProvider,
    })).resolves.toBe(JSON.stringify({ paragraphs: ['합성 해설'] }));
  });

  it('rejects decryption when the current record-scoped Grant identity changes', async () => {
    const encrypted = await encryptSajuNarrativeArtifactBodyV1({
      identity,
      plaintext: 'encrypted body',
      keyProvider,
    });
    await expect(decryptSajuNarrativeArtifactBodyV1({
      identity: { ...identity, originatingGrantId: '55555555-5555-4555-8555-555555555555' },
      encrypted,
      keyProvider,
    })).rejects.toMatchObject({ code: 'AUTHENTICATION_FAILED' });
  });

  it('rejects decryption when the chapter target or edition changes', async () => {
    const encrypted = await encryptSajuNarrativeArtifactBodyV1({
      identity,
      plaintext: 'encrypted body',
      keyProvider,
    });
    await expect(decryptSajuNarrativeArtifactBodyV1({
      identity: { ...identity, target: { kind: 'base' } },
      encrypted,
      keyProvider,
    })).rejects.toMatchObject({ code: 'AUTHENTICATION_FAILED' });
    await expect(decryptSajuNarrativeArtifactBodyV1({
      identity: { ...identity, editionRef: 'another-edition-v1' },
      encrypted,
      keyProvider,
    })).rejects.toMatchObject({ code: 'AUTHENTICATION_FAILED' });
  });
});
