import { describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { encryptSajuNarrativeArtifactBodyV1, decryptSajuNarrativeArtifactBodyV1 } from './saju-narrative-artifact-crypto-v1.js';
import { createSajuNarrativeEnvironmentKeyProviderV1 } from './saju-narrative-keyring-v1.js';
import { createSajuNarrativeSecretStoreKeyProviderV1 } from './saju-narrative-secret-store-v1.js';

const oldKey = randomBytes(32);
const newKey = randomBytes(32);
const identity = {
  subjectId: '11111111-1111-4111-8111-111111111111',
  readingId: '22222222-2222-4222-8222-222222222222',
  artifactId: '33333333-3333-4333-8333-333333333333',
  originatingGrantId: '44444444-4444-4444-8444-444444444444',
  target: { kind: 'base' as const },
  sourcePayloadHash: 'sha256:v1:' + 'a'.repeat(64),
  editionRef: 'saju-specialty-wealth-base-v1',
};
const encoded = (key: Buffer) => key.toString('base64');

describe('Saju narrative versioned environment keyring', () => {
  it('encrypts with the active key and decrypts historical artifacts after rotation', async () => {
    const before = createSajuNarrativeEnvironmentKeyProviderV1({
      MYEONGHA_SAJU_NARRATIVE_ARTIFACT_ACTIVE_KEY_REF: 'narrative-key-v1',
      MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEYRING_JSON: JSON.stringify({
        'narrative-key-v1': encoded(oldKey),
      }),
    });
    const oldArtifact = await encryptSajuNarrativeArtifactBodyV1({
      identity, plaintext: JSON.stringify({ value: 'historical' }), keyProvider: before,
    });
    expect(oldArtifact.keyRef).toBe('narrative-key-v1');

    const rotated = createSajuNarrativeEnvironmentKeyProviderV1({
      MYEONGHA_SAJU_NARRATIVE_ARTIFACT_ACTIVE_KEY_REF: 'narrative-key-v2',
      MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEYRING_JSON: JSON.stringify({
        'narrative-key-v1': encoded(oldKey),
        'narrative-key-v2': encoded(newKey),
      }),
    });
    const newArtifact = await encryptSajuNarrativeArtifactBodyV1({
      identity, plaintext: JSON.stringify({ value: 'current' }), keyProvider: rotated,
    });
    expect(newArtifact.keyRef).toBe('narrative-key-v2');
    await expect(decryptSajuNarrativeArtifactBodyV1({
      identity, encrypted: oldArtifact, keyProvider: rotated,
    })).resolves.toBe(JSON.stringify({ value: 'historical' }));
    await expect(decryptSajuNarrativeArtifactBodyV1({
      identity, encrypted: newArtifact, keyProvider: rotated,
    })).resolves.toBe(JSON.stringify({ value: 'current' }));
  });

  it('fails closed when an old key is removed or the active key is absent', async () => {
    const provider = createSajuNarrativeEnvironmentKeyProviderV1({
      MYEONGHA_SAJU_NARRATIVE_ARTIFACT_ACTIVE_KEY_REF: 'narrative-key-v2',
      MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEYRING_JSON: JSON.stringify({
        'narrative-key-v2': encoded(newKey),
      }),
    });
    const oldArtifact = {
      cryptoVersion: 'aes-256-gcm-v1' as const,
      keyRef: 'narrative-key-v1',
      nonceBase64: randomBytes(12).toString('base64'),
      authTagBase64: randomBytes(16).toString('base64'),
      ciphertextBase64: randomBytes(24).toString('base64'),
    };
    await expect(decryptSajuNarrativeArtifactBodyV1({
      identity, encrypted: oldArtifact, keyProvider: provider,
    })).rejects.toThrow('NARRATIVE_ARTIFACT_KEY_NOT_AVAILABLE');
    expect(() => createSajuNarrativeEnvironmentKeyProviderV1({
      MYEONGHA_SAJU_NARRATIVE_ARTIFACT_ACTIVE_KEY_REF: 'narrative-key-v3',
      MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEYRING_JSON: JSON.stringify({
        'narrative-key-v2': encoded(newKey),
      }),
    })).toThrow('NARRATIVE_ARTIFACT_ACTIVE_KEY_MISSING');
  });

  it('validates every key and keeps the legacy single-key environment readable', async () => {
    expect(() => createSajuNarrativeEnvironmentKeyProviderV1({
      MYEONGHA_SAJU_NARRATIVE_ARTIFACT_ACTIVE_KEY_REF: 'narrative-key-v1',
      MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEYRING_JSON: JSON.stringify({
        'narrative-key-v1': encoded(randomBytes(16)),
      }),
    })).toThrow('NARRATIVE_ARTIFACT_KEYRING_INVALID');
    const legacy = createSajuNarrativeEnvironmentKeyProviderV1({
      MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEY_REF: 'legacy-key-v1',
      MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEY_BASE64: encoded(oldKey),
    });
    const material = await legacy.getKey({ identity });
    expect(material.keyRef).toBe('legacy-key-v1');
    expect(material.keyBytes).toEqual(oldKey);
    material.keyBytes.fill(0);
  });
  it('loads historical and active key IDs from an injected secret store', async () => {
    const values = new Map([
      ['narrative-key-v1', Buffer.from(oldKey)],
      ['narrative-key-v2', Buffer.from(newKey)],
    ]);
    const requested: string[] = [];
    const provider = createSajuNarrativeSecretStoreKeyProviderV1({
      activeKeyRef: 'narrative-key-v2',
      store: {
        async getKeyMaterial({ keyRef }) {
          requested.push(keyRef);
          return values.get(keyRef) ?? null;
        },
      },
    });
    const historical = await encryptSajuNarrativeArtifactBodyV1({
      identity,
      plaintext: JSON.stringify({ value: 'historical-secret-store' }),
      keyProvider: {
        async getKey() {
          return { keyRef: 'narrative-key-v1', keyBytes: Buffer.from(oldKey) };
        },
      },
    });
    const current = await encryptSajuNarrativeArtifactBodyV1({
      identity,
      plaintext: JSON.stringify({ value: 'active-secret-store' }),
      keyProvider: provider,
    });
    expect(current.keyRef).toBe('narrative-key-v2');
    await expect(decryptSajuNarrativeArtifactBodyV1({
      identity, encrypted: historical, keyProvider: provider,
    })).resolves.toBe(JSON.stringify({ value: 'historical-secret-store' }));
    await expect(decryptSajuNarrativeArtifactBodyV1({
      identity, encrypted: current, keyProvider: provider,
    })).resolves.toBe(JSON.stringify({ value: 'active-secret-store' }));
    expect(requested).toEqual(['narrative-key-v2', 'narrative-key-v1', 'narrative-key-v2']);
    await expect(provider.getKey({ identity, keyRef: 'missing-key-v3' }))
      .rejects.toThrow('NARRATIVE_ARTIFACT_KEY_NOT_AVAILABLE');
  });

});
