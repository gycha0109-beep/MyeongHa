import { buildSajuNarrativeProviderPromptV1 } from './saju-narrative-prompt-v1.js';
import { estimateSeyeonAiCallCostV1, type SeyeonAiPriceV1 } from './seyeon-ai-usage-cost-v1.js';
import { SajuNarrativeProviderFailureV1 } from './saju-narrative-official-generation-v1.js';
import { evaluateSajuNarrativeOfficialReleaseGateV1 } from './saju-narrative-generation-v1.js';
import type { SajuNarrativeWriterInputV1, SajuNarrativeWriterPortV1, SajuNarrativeWriterResultV1 } from './saju-narrative-writer-port-v1.js';

export const DEEPSEEK_NARRATIVE_ENDPOINT_V1 = 'https://api.deepseek.com/chat/completions';
export const DEEPSEEK_NARRATIVE_PRICE_VERSION_V1 = 'deepseek-direct-2026-12-02-peak-upper-bound';
export const DEEPSEEK_NARRATIVE_RATES_V1 = Object.freeze({
  'deepseek-flash': { miss: 300000, hit: 6000, output: 1200000 },
  'deepseek-v4-pro': { miss: 1320000, hit: 44000, output: 3960000 },
});
type Model = keyof typeof DEEPSEEK_NARRATIVE_RATES_V1;
type Obj = Record<string, unknown>;
function obj(v: unknown): v is Obj { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function count(v: unknown): number {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) throw Error('INVALID_PROVIDER_USAGE');
  return v;
}
export function deepseekNarrativePriceV1(model: Model): SeyeonAiPriceV1 {
  const r = DEEPSEEK_NARRATIVE_RATES_V1[model];
  if (!r) throw Error('UNAPPROVED_MODEL');
  return { providerKey: 'deepseek', modelKey: model, priceVersion: DEEPSEEK_NARRATIVE_PRICE_VERSION_V1,
    inputMicroUsdPerMillion: r.miss, cachedInputMicroUsdPerMillion: r.hit, outputMicroUsdPerMillion: r.output };
}
export const DEEPSEEK_NARRATIVE_MODEL_VERSIONS_V1 = Object.freeze({ 'deepseek-flash': 'DeepSeek-V4.1-Flash-1017', 'deepseek-v4-pro': 'DeepSeek-V4-Pro-0813' });
export interface DeepSeekNarrativeObservationV1 {
  readonly readingId: string;
  readonly jobId: string | null;
  readonly attempt: number | null;
  readonly editionRef: string;
  readonly specialtyId: string;
  readonly target: SajuNarrativeWriterInputV1['request']['target'];
  readonly promptVersion: string;
  readonly provider: 'deepseek';
  readonly model: Model;
  readonly documentedModelVersion: string;
  readonly observedAt: string;
  readonly outcome: string;
  readonly elapsedMs: number;
  readonly usage: { inputTokens: number; outputTokens: number; cachedInputTokens: number } | null;
  readonly estimatedCostMicroUsd: number | null;
  readonly priceVersion: string;
  readonly synthetic: boolean;
}
export interface DeepSeekNarrativeConfigV1 {
  readonly model: Model;
  readonly maxOutputTokens: number;
  readonly timeoutMs: number;
  readonly budgetMicroUsd: number;
  readonly transport: typeof fetch;
  readonly beforeDispatch?: (execution: NonNullable<SajuNarrativeWriterInputV1['execution']>) => Promise<void>;
  readonly record: (observation: DeepSeekNarrativeObservationV1) => Promise<void>;
}
function checkedConfig(c: DeepSeekNarrativeConfigV1) {
  deepseekNarrativePriceV1(c.model);
  if (!Number.isSafeInteger(c.maxOutputTokens) || c.maxOutputTokens < 1 || c.maxOutputTokens > 393216 ||
      !Number.isSafeInteger(c.timeoutMs) || c.timeoutMs < 1 || c.timeoutMs > 90000 ||
      !Number.isSafeInteger(c.budgetMicroUsd) || c.budgetMicroUsd < 1) throw Error('INVALID_PROVIDER_CONFIGURATION');
}
/** No live composition root, environment credential lookup, automatic fallback or retry. */
function writer(config: DeepSeekNarrativeConfigV1, apiKey: string, synthetic: boolean): SajuNarrativeWriterPortV1 {
  checkedConfig(config);
  const price = deepseekNarrativePriceV1(config.model);
  const provider = synthetic ? 'synthetic-fake' : 'deepseek';
  const model = config.model;
  return {
    provider, model,
    async generate(input): Promise<SajuNarrativeWriterResultV1> {
      let prompt;
      try { prompt = buildSajuNarrativeProviderPromptV1(input); }
      catch { throw new SajuNarrativeProviderFailureV1('PROVIDER_PROMPT_INVALID', 'not_dispatched', undefined, false); }
      const body = JSON.stringify({ model, messages: [
        { role: 'system', content: prompt.system }, { role: 'user', content: prompt.user },
      ], response_format: { type: 'json_object' }, stream: false,
        thinking: { type: 'disabled' }, max_tokens: config.maxOutputTokens });
      // Conservative reservation for test only; exact vendor tokenizer not available.
      // Bound UTF-8 bytes plus framing allowance, no cache discount.
      const inputBound = Buffer.byteLength(body, 'utf8') + 1024;
      const maxCost = estimateSeyeonAiCallCostV1({ providerKey: 'deepseek', modelKey: model, price,
        usage: { inputTokens: inputBound, cachedInputTokens: 0, outputTokens: config.maxOutputTokens, reasoningTokens: null } }).estimatedCostMicroUsd!;
      if (inputBound + config.maxOutputTokens > 1000000 || maxCost > config.budgetMicroUsd)
        throw new SajuNarrativeProviderFailureV1('PROVIDER_BUDGET_LIMIT', 'not_dispatched', undefined, false);
      if (config.beforeDispatch) {
        if (!input.execution) throw new SajuNarrativeProviderFailureV1('EXECUTION_REQUIRED','not_dispatched',undefined,false);
        await config.beforeDispatch(input.execution);
      }
      const start = Date.now();
      let usage: DeepSeekNarrativeObservationV1['usage'] = null;
      let estimatedCostMicroUsd: number | null = null;
      let outcome = 'unknown';
      let result: SajuNarrativeWriterResultV1 | undefined;
      const abort = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const exchange = async () => {
          const response = await config.transport(DEEPSEEK_NARRATIVE_ENDPOINT_V1, {
            method: 'POST', redirect: 'error', signal: abort.signal,
            headers: { 'content-type': 'application/json', authorization: 'Bearer ' + apiKey },
            body,
          });
          if (abort.signal.aborted) throw Error('PROVIDER_TIMEOUT');
          if (!response.ok) { outcome = 'http_' + response.status; throw Error('PROVIDER_HTTP_FAILURE'); }
          if (!response.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw Error('PROVIDER_CONTENT_TYPE');
          if (!response.body) throw Error('PROVIDER_EMPTY_RESPONSE');
          const reader = response.body.getReader();
          const chunks: Uint8Array[] = [];
          let size = 0;
          try { while (true) { const part = await reader.read(); if (part.done) break;
            size += part.value.byteLength; if (size > 2_000_000) { await reader.cancel(); throw Error('PROVIDER_RESPONSE_TOO_LARGE'); }
            chunks.push(part.value);
          } } finally { reader.releaseLock(); }
          const raw: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          if (abort.signal.aborted) throw Error('PROVIDER_TIMEOUT');
          if (!obj(raw) || raw.model !== model || !obj(raw.usage)) throw Error('PROVIDER_RESPONSE_IDENTITY_OR_USAGE');
          const inputTokens = count(raw.usage.prompt_tokens);
          const outputTokens = count(raw.usage.completion_tokens);
          const cachedInputTokens = count(raw.usage.prompt_cache_hit_tokens);
          if (cachedInputTokens + count(raw.usage.prompt_cache_miss_tokens) !== inputTokens ||
              count(raw.usage.total_tokens) !== inputTokens + outputTokens) throw Error('INVALID_PROVIDER_USAGE');
          estimatedCostMicroUsd = estimateSeyeonAiCallCostV1({ providerKey: 'deepseek', modelKey: model, price,
            usage: { inputTokens, outputTokens, cachedInputTokens, reasoningTokens: null } }).estimatedCostMicroUsd;
          usage = { inputTokens, outputTokens, cachedInputTokens };
          if (estimatedCostMicroUsd === null || estimatedCostMicroUsd > config.budgetMicroUsd ||
              outputTokens > config.maxOutputTokens) { outcome = 'budget_exceeded'; throw Error('PROVIDER_BUDGET_OVERRUN'); }
          if (!Array.isArray(raw.choices) || raw.choices.length !== 1 || !obj(raw.choices[0]) ||
              raw.choices[0].finish_reason !== 'stop' || !obj(raw.choices[0].message) ||
              typeof raw.choices[0].message.content !== 'string') {
            outcome = 'incomplete'; throw Error('PROVIDER_INCOMPLETE');
          }
          const output: unknown = JSON.parse(raw.choices[0].message.content);
          if (!obj(output) || !Array.isArray(output.sections)) throw Error('PROVIDER_INVALID_OUTPUT');
          const sections = output.sections.map(s => {
            if (!obj(s) || !Array.isArray(s.evidenceUnitIds)) throw Error('PROVIDER_INVALID_OUTPUT');
            return { ...s, evidenceUnitIds: s.evidenceUnitIds.map(id => {
              if (typeof id !== 'string' || !prompt.reverse.has(id)) throw Error('PROVIDER_UNKNOWN_EVIDENCE');
              return prompt.reverse.get(id)!;
            }) };
          });
          outcome = 'response_received';
          result = { provider, model, output: { ...output, sections },
            usage: { ...usage, totalTokens: inputTokens + outputTokens, costMicros: estimatedCostMicroUsd },
            providerRequestId: typeof raw.id === 'string' ? raw.id : null };
        };
        await Promise.race([exchange(), new Promise<never>((_, reject) => {
          timer = setTimeout(() => { outcome = 'timeout'; abort.abort(); reject(Error('PROVIDER_TIMEOUT')); }, config.timeoutMs);
        })]);
      } catch { if (outcome === 'unknown') outcome = 'invalid_or_unknown_response'; }
      finally { if (timer !== undefined) clearTimeout(timer); }
      await config.record({ readingId: input.request.reportId, jobId: input.execution?.jobId ?? null, attempt: input.execution?.attempt ?? null,
        editionRef: input.request.editionRef, specialtyId: prompt.specialtyId, target: prompt.target,
        promptVersion: input.request.promptVersion, provider: 'deepseek', model, documentedModelVersion: DEEPSEEK_NARRATIVE_MODEL_VERSIONS_V1[model], observedAt:new Date().toISOString(), outcome,
        elapsedMs: Date.now() - start, usage, estimatedCostMicroUsd, priceVersion: price.priceVersion, synthetic });
      if (!result || outcome !== 'response_received')
        throw new SajuNarrativeProviderFailureV1('PROVIDER_' + outcome.toUpperCase(), usage ? 'observed' : 'unknown', usage ?? undefined);
      return result;
    },
  };
}
/** Explicit test transport only. Never reads a real API key or uses the global fetch. */
export function createSyntheticDeepSeekNarrativeWriterV1(config: DeepSeekNarrativeConfigV1) {
  return writer(config, 'synthetic-placeholder', true);
}
/** Reserved server-side factory. Current release policy cannot be bypassed by configuration. */
export function createHeldDeepSeekNarrativeWriterV1(config: DeepSeekNarrativeConfigV1 & { getServerCredential?: () => string }) {
  checkedConfig(config);
  return { provider: 'deepseek', model: config.model,
    async generate(input: SajuNarrativeWriterInputV1): Promise<SajuNarrativeWriterResultV1> {
      const gate = evaluateSajuNarrativeOfficialReleaseGateV1({sourceAuthority:'verified_official',provider:'deepseek'});
      if (!gate.allowed) throw new SajuNarrativeProviderFailureV1(gate.code, 'not_dispatched');
      const key = config.getServerCredential?.();
      if (!key || !key.startsWith('sk-')) throw new SajuNarrativeProviderFailureV1('SERVER_CREDENTIAL_UNAVAILABLE','not_dispatched');
      return writer(config,key,false).generate(input);
    } } satisfies SajuNarrativeWriterPortV1;
}
