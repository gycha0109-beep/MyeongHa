import type { SajuNarrativeArtifactKeyProviderV1 } from './saju-narrative-artifact-crypto-v1.js';

const KEY_REF = /^[a-zA-Z0-9._:-]{3,128}$/u;

export interface SajuNarrativeKeySecretStoreV1 {
  getKeyMaterial(input: Readonly<{ keyRef: string }>): Promise<Uint8Array | null>;
}

export function createSajuNarrativeSecretStoreKeyProviderV1(input: Readonly<{
  activeKeyRef: string;
  store: SajuNarrativeKeySecretStoreV1;
}>): SajuNarrativeArtifactKeyProviderV1 {
  if (!KEY_REF.test(input.activeKeyRef)) throw new Error('NARRATIVE_ARTIFACT_KEYRING_NOT_CONFIGURED');
  return Object.freeze({
    async getKey(request: Parameters<SajuNarrativeArtifactKeyProviderV1['getKey']>[0]) {
      const keyRef = request.keyRef ?? input.activeKeyRef;
      if (!KEY_REF.test(keyRef)) throw new Error('NARRATIVE_ARTIFACT_KEY_REFERENCE_INVALID');
      const material = await input.store.getKeyMaterial({ keyRef });
      if (material === null || material.byteLength !== 32) {
        throw new Error('NARRATIVE_ARTIFACT_KEY_NOT_AVAILABLE');
      }
      return Object.freeze({ keyRef, keyBytes: Buffer.from(material) });
    },
  });
}
