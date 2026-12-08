import { createHash, randomUUID } from 'node:crypto';
import {
  parseSajuNarrativeEvidenceBundleDraft,
  parseSajuNarrativeGenerationRequestDraft,
  type SajuNarrativeDraftSection,
  type SajuNarrativeTargetDraft,
} from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import {
  SAJU_NARRATIVE_BASE_SECTIONS_V1,
  getSajuNarrativeCharacterPolicyV1,
  type SajuNarrativeSpecialtyIdV1,
} from '../../../packages/domain/src/index.js';
import {
  FakeSajuNarrativeWriterV1,
  type SajuNarrativeWriterPortV1,
  type SajuNarrativeWriterSectionV1,
} from './saju-narrative-writer-port-v1.js';
import { validateSajuNarrativeDraftV1 } from './saju-narrative-validator-v1.js';

export const SAJU_NARRATIVE_RELEASE_GATE_V1 = Object.freeze({
  salesEnabled: false,
  officialIssuanceEnabled: false,
  allowedProviders: Object.freeze([] as string[]),
} as const);

export interface SajuNarrativePreviewArtifactV1 {
  readonly artifactId: string;
  readonly authority: 'preview_only';
  readonly reportId: string;
  readonly target: SajuNarrativeTargetDraft;
  readonly editionRef: string;
  readonly sourcePayloadHash: string;
  readonly contentHash: string;
  readonly validatedSections: readonly SajuNarrativeDraftSection[];
  readonly evidenceUnitIds: readonly string[];
  readonly provider: string;
  readonly model: string;
  readonly usage: Readonly<{
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    cachedInputTokens?: number;
    costMicros: number;
  }>;
  readonly createdAt: string;
}

export interface SajuNarrativePreviewStoreV1 {
  getOrCreate(
    idempotencyKey: string,
    create: () => Promise<SajuNarrativePreviewArtifactV1>,
  ): Promise<Readonly<{ artifact: SajuNarrativePreviewArtifactV1; reused: boolean }>>;
}

export class InMemorySajuNarrativePreviewStoreV1 implements SajuNarrativePreviewStoreV1 {
  private readonly artifacts = new Map<string, SajuNarrativePreviewArtifactV1>();
  private readonly pending = new Map<string, Promise<SajuNarrativePreviewArtifactV1>>();

  async getOrCreate(
    idempotencyKey: string,
    create: () => Promise<SajuNarrativePreviewArtifactV1>,
  ) {
    const existing = this.artifacts.get(idempotencyKey);
    if (existing !== undefined) return Object.freeze({ artifact: existing, reused: true });
    const running = this.pending.get(idempotencyKey);
    if (running !== undefined) {
      return Object.freeze({ artifact: await running, reused: true });
    }
    const pending = create();
    this.pending.set(idempotencyKey, pending);
    try {
      const artifact = await pending;
      this.artifacts.set(idempotencyKey, artifact);
      return Object.freeze({ artifact, reused: false });
    } finally {
      this.pending.delete(idempotencyKey);
    }
  }
}

export type SajuNarrativePreviewResultV1 =
  | Readonly<{ state: 'ready_preview'; artifact: SajuNarrativePreviewArtifactV1; reused: boolean }>
  | Readonly<{ state: 'held'; code: string }>;

export async function generateSajuNarrativePreviewV1(input: Readonly<{
  sourceAuthority: 'synthetic_fixture';
  specialtyId: SajuNarrativeSpecialtyIdV1;
  request: unknown;
  evidence: unknown;
  sections?: readonly SajuNarrativeWriterSectionV1[];
  sectionEvidenceById: Readonly<Record<string, readonly string[]>>;
  writer?: SajuNarrativeWriterPortV1;
  store: SajuNarrativePreviewStoreV1;
  now?: () => Date;
}>): Promise<SajuNarrativePreviewResultV1> {
  const request = parseSajuNarrativeGenerationRequestDraft(input.request);
  const evidence = parseSajuNarrativeEvidenceBundleDraft(input.evidence);
  if (request.reportId !== evidence.reportId
    || request.sourcePayloadHash !== evidence.source.sourcePayloadHash) {
    return { state: 'held', code: 'SOURCE_REQUEST_MISMATCH' };
  }

  const baseSections = request.target.kind === 'base'
    ? SAJU_NARRATIVE_BASE_SECTIONS_V1.map((section) => ({
      sectionId: section.sectionId,
      title: section.title,
      purpose: section.purpose,
    }))
    : input.sections ?? [{
      sectionId: request.target.chapterId,
      title: request.target.chapterId,
      purpose: '선택한 심화 챕터의 승인 근거만 설명합니다.',
    }];
  const requiredBaseSectionIds = request.target.kind === 'base'
    ? SAJU_NARRATIVE_BASE_SECTIONS_V1.map((section) => section.sectionId) : [];
  const writer = input.writer ?? new FakeSajuNarrativeWriterV1();
  if (writer.provider !== 'synthetic-fake') {
    return { state: 'held', code: 'PREVIEW_MODE_REQUIRES_SYNTHETIC_WRITER' };
  }
  const character = getSajuNarrativeCharacterPolicyV1(input.specialtyId);

  const result = await input.store.getOrCreate(request.idempotencyKey, async () => {
    const generated = await writer.generate({
      request,
      evidence,
      character,
      sections: baseSections,
      sectionEvidenceById: input.sectionEvidenceById,
    });
    const validated = validateSajuNarrativeDraftV1({
      request,
      evidence,
      output: generated.output,
      requiredBaseSectionIds,
      sectionEvidenceById: input.sectionEvidenceById,
    });
    const serialized = JSON.stringify(validated);
    const contentHash = createHash('sha256').update(serialized, 'utf8').digest('hex');
    const now = (input.now ?? (() => new Date()))().toISOString();
    return Object.freeze({
      artifactId: randomUUID(),
      authority: 'preview_only' as const,
      reportId: request.reportId,
      target: request.target,
      editionRef: request.editionRef,
      sourcePayloadHash: request.sourcePayloadHash,
      contentHash,
      validatedSections: validated.sections,
      evidenceUnitIds: Object.freeze([...new Set(validated.sections.flatMap(
        (section) => section.evidenceUnitIds,
      ))]),
      provider: generated.provider,
      model: generated.model,
      usage: generated.usage,
      createdAt: now,
    });
  });
  return Object.freeze({
    state: 'ready_preview',
    artifact: result.artifact,
    reused: result.reused,
  });
}

export function evaluateSajuNarrativeOfficialReleaseGateV1(input: Readonly<{
  sourceAuthority: 'verified_official' | 'research_only' | 'synthetic_fixture';
  provider: string;
  chapterId?: string;
}>): Readonly<{ allowed: true }> | Readonly<{ allowed: false; code: string }> {
  if (!SAJU_NARRATIVE_RELEASE_GATE_V1.salesEnabled
    || !SAJU_NARRATIVE_RELEASE_GATE_V1.officialIssuanceEnabled) {
    return { allowed: false, code: 'OFFICIAL_NARRATIVE_RELEASE_HELD' };
  }
  if (input.sourceAuthority !== 'verified_official') {
    return { allowed: false, code: 'SIGNED_ENGINE_SOURCE_REQUIRED' };
  }
  if (!SAJU_NARRATIVE_RELEASE_GATE_V1.allowedProviders.includes(input.provider)) {
    return { allowed: false, code: 'NARRATIVE_PROVIDER_NOT_APPROVED' };
  }
  return { allowed: true };
}
