import { createHash } from 'node:crypto';
import {
  parseSajuNarrativeDraftOutput,
  type SajuNarrativeTargetDraft,
} from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import {
  decryptSajuNarrativeArtifactBodyV1,
  type SajuNarrativeArtifactKeyProviderV1,
} from './saju-narrative-artifact-crypto-v1.js';
import {
  getSajuNarrativeEditionRefV1,
  type SajuNarrativeSpecialtyIdV1,
} from '../../../packages/domain/src/index.js';
import type { SajuNarrativeGrantResolverV1 } from './saju-narrative-grant-resolver-v1.js';
import type {
  SajuNarrativeEncryptedArtifactRecordV1,
  SajuNarrativeArtifactMetadataV1,
} from './saju-narrative-persistence-v1.js';

export interface SajuNarrativeArtifactReadRepositoryV1 {
  findArtifact(input: Readonly<{
    subjectId: string;
    readingId: string;
    target: SajuNarrativeTargetDraft;
    editionRef: string;
  }>): Promise<SajuNarrativeEncryptedArtifactRecordV1 | null>;
}

export type SajuNarrativeReaderResultV1 =
  | Readonly<{ state: 'not_found' }>
  | Readonly<{ state: 'corrupt'; code: 'ARTIFACT_AUTHENTICATION_FAILED' | 'ARTIFACT_CONTENT_INVALID' }>
  | Readonly<{
      state: 'ready';
      authority: 'official_signed' | 'preview_only';
      artifactId: string;
      reportId: string;
      readingId: string;
      target: SajuNarrativeTargetDraft;
      editionRef: string;
      sourcePayloadHash: string;
      narrativeContentHash: string;
      metadata: SajuNarrativeArtifactMetadataV1;
      sections: ReturnType<typeof parseSajuNarrativeDraftOutput>['sections'];
    }>;

export async function readSajuNarrativeArtifactV1(input: Readonly<{
  subjectId: string;
  readingId: string;
  specialtyId: SajuNarrativeSpecialtyIdV1;
  target: SajuNarrativeTargetDraft;
  grants: SajuNarrativeGrantResolverV1;
  repository: SajuNarrativeArtifactReadRepositoryV1;
  keyProvider: SajuNarrativeArtifactKeyProviderV1;
  mode?: 'synthetic_fixture';
}>): Promise<SajuNarrativeReaderResultV1> {
  const editionRef = getSajuNarrativeEditionRefV1(input.specialtyId, input.target);
  const stored = await input.repository.findArtifact({
    subjectId: input.subjectId,
    readingId: input.readingId,
    target: input.target,
    editionRef,
  });
  if (stored === null) return { state: 'not_found' };
  const synthetic = stored.metadata.provider === 'synthetic-fake';
  if (synthetic !== (input.mode === 'synthetic_fixture')) return { state: 'not_found' };
  const currentGrant = await input.grants.resolve({
    subjectId: input.subjectId,
    readingId: input.readingId,
    specialtyId: input.specialtyId,
    target: input.target,
    originatingGrantId: stored.originatingGrantId,
  });
  if (currentGrant === null) return { state: 'not_found' };

  if (stored.status !== 'ready'
    || stored.subjectId !== input.subjectId
    || stored.readingId !== input.readingId
    || JSON.stringify(stored.target) !== JSON.stringify(input.target)
    || stored.editionRef !== editionRef
    || stored.metadata.validationOutcome !== 'passed') {
    return { state: 'not_found' };
  }

  let content: ReturnType<typeof parseSajuNarrativeDraftOutput>;
  try {
    const plaintext = await decryptSajuNarrativeArtifactBodyV1({
      identity: {
        subjectId: stored.subjectId,
        readingId: stored.readingId,
        artifactId: stored.artifactId,
        originatingGrantId: stored.originatingGrantId,
        target: stored.target,
        sourcePayloadHash: stored.sourcePayloadHash,
        editionRef: stored.editionRef,
      },
      encrypted: stored.encryptedBody,
      keyProvider: input.keyProvider,
    });
    const parsed = JSON.parse(plaintext) as unknown;
    content = parseSajuNarrativeDraftOutput(parsed);
    const actualHash = createHash('sha256')
      .update(JSON.stringify(content), 'utf8')
      .digest('hex');
    if (actualHash !== stored.narrativeContentHash
      || JSON.stringify(content.target) !== JSON.stringify(stored.target)) {
      return { state: 'corrupt', code: 'ARTIFACT_CONTENT_INVALID' };
    }
  } catch (error) {
    const code = error instanceof Error && error.name === 'SajuNarrativeArtifactCryptoErrorV1'
      ? 'ARTIFACT_AUTHENTICATION_FAILED' as const
      : 'ARTIFACT_CONTENT_INVALID' as const;
    return { state: 'corrupt', code };
  }

  // The resolved current Grant authorizes access. The stored originating Grant
  // remains in the encryption AAD and audit record; it is not a second authority.
  void currentGrant;
  return Object.freeze({
    state: 'ready',
    authority: synthetic ? 'preview_only' : 'official_signed',
    artifactId: stored.artifactId,
    reportId: stored.reportId,
    readingId: stored.readingId,
    target: stored.target,
    editionRef: stored.editionRef,
    sourcePayloadHash: stored.sourcePayloadHash,
    narrativeContentHash: stored.narrativeContentHash,
    metadata: stored.metadata,
    sections: content.sections,
  });
}
