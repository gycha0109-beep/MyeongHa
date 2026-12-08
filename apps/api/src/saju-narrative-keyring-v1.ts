import type { SajuNarrativeArtifactKeyProviderV1 } from './saju-narrative-artifact-crypto-v1.js';

export const SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1 = Object.freeze({
  activeKeyRef: 'MYEONGHA_SAJU_NARRATIVE_ARTIFACT_ACTIVE_KEY_REF',
  keyringJson: 'MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEYRING_JSON',
  legacyKeyRef: 'MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEY_REF',
  legacyKeyBase64: 'MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEY_BASE64',
} as const);

const KEY_REF = /^[a-zA-Z0-9._:-]{3,128}$/u;

function fail(code: string): never {
  throw new Error(code);
}

function validateKey(ref: string, encoded: unknown): string {
  if (!KEY_REF.test(ref) || typeof encoded !== 'string' ||
      encoded.length === 0 || encoded.trim() !== encoded) {
    return fail('NARRATIVE_ARTIFACT_KEYRING_INVALID');
  }
  const bytes = Buffer.from(encoded, 'base64');
  const valid = bytes.length === 32 && bytes.toString('base64') === encoded;
  bytes.fill(0);
  if (!valid) return fail('NARRATIVE_ARTIFACT_KEYRING_INVALID');
  return encoded;
}

export function createSajuNarrativeEnvironmentKeyProviderV1(
  env: Readonly<Record<string, string | undefined>>,
): SajuNarrativeArtifactKeyProviderV1 {
  const activeRef = env[SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1.activeKeyRef];
  const json = env[SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1.keyringJson];
  const legacyRef = env[SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1.legacyKeyRef];
  const legacyKey = env[SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1.legacyKeyBase64];
  let selectedRef: string;
  let encodedByRef: ReadonlyMap<string, string>;

  if (activeRef !== undefined || json !== undefined) {
    if (typeof activeRef !== 'string' || !KEY_REF.test(activeRef) ||
        typeof json !== 'string' || json.trim() !== json) {
      return fail('NARRATIVE_ARTIFACT_KEYRING_NOT_CONFIGURED');
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch {
      return fail('NARRATIVE_ARTIFACT_KEYRING_INVALID');
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return fail('NARRATIVE_ARTIFACT_KEYRING_INVALID');
    }
    const entries = Object.entries(parsed as Record<string, unknown>);
    if (entries.length < 1 || entries.length > 32) {
      return fail('NARRATIVE_ARTIFACT_KEYRING_INVALID');
    }
    const values = new Map<string, string>();
    for (const [ref, encoded] of entries) {
      values.set(ref, validateKey(ref, encoded));
    }
    if (!values.has(activeRef)) return fail('NARRATIVE_ARTIFACT_ACTIVE_KEY_MISSING');
    selectedRef = activeRef;
    encodedByRef = values;
  } else {
    if (typeof legacyRef !== 'string' || !KEY_REF.test(legacyRef) ||
        typeof legacyKey !== 'string') {
      return fail('NARRATIVE_ARTIFACT_KEYRING_NOT_CONFIGURED');
    }
    selectedRef = legacyRef;
    encodedByRef = new Map([[legacyRef, validateKey(legacyRef, legacyKey)]]);
  }

  return Object.freeze({
    async getKey(input: Parameters<SajuNarrativeArtifactKeyProviderV1['getKey']>[0]) {
      const keyRef = input.keyRef ?? selectedRef;
      const encoded = encodedByRef.get(keyRef);
      if (encoded === undefined) return fail('NARRATIVE_ARTIFACT_KEY_NOT_AVAILABLE');
      return Object.freeze({ keyRef, keyBytes: Buffer.from(encoded, 'base64') });
    },
  });
}
