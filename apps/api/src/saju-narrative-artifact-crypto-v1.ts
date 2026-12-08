import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export const SAJU_NARRATIVE_ARTIFACT_CRYPTO_VERSION_V1 = 'aes-256-gcm-v1' as const;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const MAX_PLAINTEXT_BYTES = 1_000_000;

export type SajuNarrativeArtifactTargetV1 =
  | Readonly<{ kind: 'base' }>
  | Readonly<{ kind: 'chapter'; chapterId: string }>;

export interface SajuNarrativeArtifactCryptoIdentityV1 {
  readonly subjectId: string;
  readonly readingId: string;
  readonly artifactId: string;
  readonly originatingGrantId: string;
  readonly target: SajuNarrativeArtifactTargetV1;
  readonly sourcePayloadHash: string;
  readonly editionRef: string;
}

export interface SajuNarrativeArtifactKeyV1 {
  readonly keyRef: string;
  readonly keyBytes: Uint8Array;
}

export interface SajuNarrativeArtifactKeyProviderV1 {
  getKey(input: Readonly<{
    identity: SajuNarrativeArtifactCryptoIdentityV1;
    keyRef?: string;
  }>): Promise<SajuNarrativeArtifactKeyV1>;
}

export interface EncryptedSajuNarrativeArtifactBodyV1 {
  readonly cryptoVersion: typeof SAJU_NARRATIVE_ARTIFACT_CRYPTO_VERSION_V1;
  readonly keyRef: string;
  readonly nonceBase64: string;
  readonly authTagBase64: string;
  readonly ciphertextBase64: string;
}

export class SajuNarrativeArtifactCryptoErrorV1 extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = 'SajuNarrativeArtifactCryptoErrorV1';
  }
}

function targetKey(target: SajuNarrativeArtifactTargetV1): string {
  if (target.kind === 'base') return 'base';
  if (target.chapterId.trim().length === 0) {
    throw new SajuNarrativeArtifactCryptoErrorV1('INVALID_TARGET', 'A chapter target requires a chapter ID.');
  }
  return 'chapter:' + target.chapterId;
}

function aad(identity: SajuNarrativeArtifactCryptoIdentityV1): Buffer {
  const canonical = JSON.stringify({
    version: SAJU_NARRATIVE_ARTIFACT_CRYPTO_VERSION_V1,
    subjectId: identity.subjectId,
    readingId: identity.readingId,
    artifactId: identity.artifactId,
    originatingGrantId: identity.originatingGrantId,
    target: targetKey(identity.target),
    sourcePayloadHash: identity.sourcePayloadHash,
    editionRef: identity.editionRef,
  });
  return Buffer.from(canonical, 'utf8');
}

function copyKey(keyBytes: Uint8Array): Buffer {
  const key = Buffer.from(keyBytes);
  if (key.length !== 32) {
    key.fill(0);
    throw new SajuNarrativeArtifactCryptoErrorV1(
      'INVALID_KEY_LENGTH',
      'Narrative artifact encryption requires a 256-bit key.',
    );
  }
  return key;
}

export async function encryptSajuNarrativeArtifactBodyV1(input: Readonly<{
  identity: SajuNarrativeArtifactCryptoIdentityV1;
  plaintext: string;
  keyProvider: SajuNarrativeArtifactKeyProviderV1;
}>): Promise<EncryptedSajuNarrativeArtifactBodyV1> {
  const plaintext = Buffer.from(input.plaintext, 'utf8');
  if (plaintext.length === 0 || plaintext.length > MAX_PLAINTEXT_BYTES) {
    throw new SajuNarrativeArtifactCryptoErrorV1(
      'PLAINTEXT_SIZE_INVALID',
      'Narrative artifact plaintext is outside the allowed size.',
    );
  }
  const material = await input.keyProvider.getKey({ identity: input.identity });
  const key = copyKey(material.keyBytes);
  const nonce = randomBytes(NONCE_BYTES);
  try {
    const cipher = createCipheriv('aes-256-gcm', key, nonce);
    cipher.setAAD(aad(input.identity));
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    return Object.freeze({
      cryptoVersion: SAJU_NARRATIVE_ARTIFACT_CRYPTO_VERSION_V1,
      keyRef: material.keyRef,
      nonceBase64: nonce.toString('base64'),
      authTagBase64: cipher.getAuthTag().toString('base64'),
      ciphertextBase64: ciphertext.toString('base64'),
    });
  } finally {
    key.fill(0);
    plaintext.fill(0);
  }
}

export async function decryptSajuNarrativeArtifactBodyV1(input: Readonly<{
  identity: SajuNarrativeArtifactCryptoIdentityV1;
  encrypted: EncryptedSajuNarrativeArtifactBodyV1;
  keyProvider: SajuNarrativeArtifactKeyProviderV1;
}>): Promise<string> {
  const encrypted = input.encrypted;
  if (encrypted.cryptoVersion !== SAJU_NARRATIVE_ARTIFACT_CRYPTO_VERSION_V1) {
    throw new SajuNarrativeArtifactCryptoErrorV1(
      'CRYPTO_VERSION_UNSUPPORTED',
      'Narrative artifact crypto version is not supported.',
    );
  }
  const nonce = Buffer.from(encrypted.nonceBase64, 'base64');
  const tag = Buffer.from(encrypted.authTagBase64, 'base64');
  const ciphertext = Buffer.from(encrypted.ciphertextBase64, 'base64');
  if (nonce.length !== NONCE_BYTES || tag.length !== TAG_BYTES
    || ciphertext.length === 0 || ciphertext.length > MAX_PLAINTEXT_BYTES) {
    throw new SajuNarrativeArtifactCryptoErrorV1(
      'CIPHERTEXT_SHAPE_INVALID',
      'Narrative artifact ciphertext metadata is invalid.',
    );
  }
  const material = await input.keyProvider.getKey({
    identity: input.identity,
    keyRef: encrypted.keyRef,
  });
  if (material.keyRef !== encrypted.keyRef) {
    throw new SajuNarrativeArtifactCryptoErrorV1('KEY_REFERENCE_MISMATCH', 'Narrative artifact key reference changed.');
  }
  const key = copyKey(material.keyBytes);
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, nonce);
    decipher.setAAD(aad(input.identity));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    throw new SajuNarrativeArtifactCryptoErrorV1(
      'AUTHENTICATION_FAILED',
      'Narrative artifact authentication failed for this subject, reading, grant, target, or edition.',
    );
  } finally {
    key.fill(0);
  }
}
