import {
  SAJU_NARRATIVE_OUTPUT_DRAFT_SCHEMA_V0,
  type SajuNarrativeDraftOutput,
  type SajuNarrativeEvidenceBundleDraft,
  type SajuNarrativeGenerationRequestDraft,
} from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import type { CharacterRuntimeAuthoringV1Definition } from '../../../packages/character-content/src/runtime-authoring-v1.js';

export const SAJU_NARRATIVE_FAKE_PROVIDER_V1 = 'synthetic-fake' as const;
export const DEEPSEEK_SAJU_NARRATIVE_PROVIDER_V1 = Object.freeze({
  provider: 'deepseek',
  enabled: false,
  apiCallAllowed: false,
  baseUrl: null,
  modelId: null,
  responseFormat: 'json_object',
} as const);

export interface SajuNarrativeWriterSectionV1 {
  readonly sectionId: string;
  readonly title: string;
  readonly purpose: string;
}

export interface SajuNarrativeWriterInputV1 {
  readonly request: SajuNarrativeGenerationRequestDraft;
  readonly evidence: SajuNarrativeEvidenceBundleDraft;
  readonly character: CharacterRuntimeAuthoringV1Definition;
  readonly sections: readonly SajuNarrativeWriterSectionV1[];
  readonly sectionEvidenceById: Readonly<Record<string, readonly string[]>>;
  readonly execution?: Readonly<{jobId: string; attempt: number}>;
}

export interface SajuNarrativeWriterUsageV1 {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly totalTokens: number;
  readonly cachedInputTokens?: number;
  readonly costMicros: number;
}

export interface SajuNarrativeWriterResultV1 {
  readonly output: unknown;
  readonly provider: string;
  readonly model: string;
  readonly usage: SajuNarrativeWriterUsageV1;
  readonly providerRequestId: string | null;
}

export interface SajuNarrativeWriterPortV1 {
  readonly provider: string;
  readonly model: string;
  generate(input: SajuNarrativeWriterInputV1): Promise<SajuNarrativeWriterResultV1>;
}

/** Deterministic test provider. It never calls an external model. */
export class FakeSajuNarrativeWriterV1 implements SajuNarrativeWriterPortV1 {
  readonly provider = SAJU_NARRATIVE_FAKE_PROVIDER_V1;
  readonly model = 'fixture-writer-v1';

  async generate(input: SajuNarrativeWriterInputV1): Promise<SajuNarrativeWriterResultV1> {
    const sections = input.sections.map((section) => {
      const evidenceUnitIds = input.sectionEvidenceById[section.sectionId] ?? [];
      const selected = input.evidence.semanticUnits.filter(
        (unit) => evidenceUnitIds.includes(unit.unitId),
      );
      const conditional = selected.some((unit) => unit.disposition === 'conditional');
      const paragraph = [
        '[합성 검증 결과]',
        section.title + '에 연결된 원본 근거만 사용합니다.',
        conditional ? '적용 조건과 해석의 한계를 함께 고려해야 합니다.' : '',
        selected.map((unit) => unit.meaning).join(' / '),
      ].filter(Boolean).join(' ');
      return Object.freeze({
        chapterId: section.sectionId,
        paragraphs: Object.freeze([paragraph]),
        evidenceUnitIds: Object.freeze([...evidenceUnitIds]),
      });
    });
    const output: SajuNarrativeDraftOutput = Object.freeze({
      schemaVersion: SAJU_NARRATIVE_OUTPUT_DRAFT_SCHEMA_V0,
      target: input.request.target,
      sections: Object.freeze(sections),
    });
    return Object.freeze({
      output,
      provider: this.provider,
      model: this.model,
      usage: Object.freeze({ inputTokens: 0, outputTokens: 0, totalTokens: 0, costMicros: 0 }),
      providerRequestId: null,
    });
  }
}

/** Explicitly disabled until the owner selects and approves a DeepSeek route/model. */
export class DisabledDeepSeekSajuNarrativeWriterV1 implements SajuNarrativeWriterPortV1 {
  readonly provider = DEEPSEEK_SAJU_NARRATIVE_PROVIDER_V1.provider;
  readonly model = 'unselected';

  async generate(): Promise<SajuNarrativeWriterResultV1> {
    throw new Error('DEEPSEEK_NARRATIVE_PROVIDER_DISABLED');
  }
}
