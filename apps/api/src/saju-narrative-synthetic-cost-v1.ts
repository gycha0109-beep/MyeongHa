import type { SajuNarrativeOfficialCostPortV1 } from './saju-narrative-official-generation-v1.js';
import { deepseekNarrativePriceV1, type DeepSeekNarrativeObservationV1 } from './saju-narrative-deepseek-v1.js';
import { estimateSeyeonAiCallCostV1 } from './seyeon-ai-usage-cost-v1.js';

type Quote = Readonly<{ currency: string; amountMinor: number; priceVersion: string }>;
type Reservation = { state: 'reserved' | 'settled' | 'released'; jobId: string; attempt: number; observation?: DeepSeekNarrativeObservationV1; quote?: Quote };

/** Isolated, non-invoiced cost governor. This is not an operations ledger or a production budget authority. */
export class SyntheticNarrativeCostLedgerV1 implements SajuNarrativeOfficialCostPortV1 {
  private readonly reservations = new Map<string, Reservation>();
  private readonly events: DeepSeekNarrativeObservationV1[] = [];
  private spentMicroUsd = 0;
  constructor(private readonly perCallMicroUsd: number, private readonly totalMicroUsd: number) {
    if (!Number.isSafeInteger(perCallMicroUsd) || perCallMicroUsd < 1 ||
        !Number.isSafeInteger(totalMicroUsd) || totalMicroUsd < perCallMicroUsd) throw Error('INVALID_SYNTHETIC_BUDGET');
  }
  async reserve(input: Parameters<SajuNarrativeOfficialCostPortV1['reserve']>[0]) {
    if (input.provider !== 'synthetic-fake') throw Error('SYNTHETIC_PROVIDER_REQUIRED');
    const model = input.model;
    if (model !== 'deepseek-flash' && model !== 'deepseek-v4-pro') throw Error('INVALID_SYNTHETIC_MODEL');
    const existing = this.reservations.get(input.reservationRef);
    if (existing && existing.state !== 'released') throw Error('RESERVATION_ALREADY_USED');
    const pending = [...this.reservations.values()].filter(r => r.state === 'reserved').length;
    if (this.spentMicroUsd + (pending + 1) * this.perCallMicroUsd > this.totalMicroUsd)
      throw Error('NARRATIVE_TOTAL_BUDGET_LIMIT');
    this.reservations.set(input.reservationRef, {state:'reserved', jobId:input.jobId, attempt:input.attempt});
    return {reservationRef:input.reservationRef, priceVersion:deepseekNarrativePriceV1(model).priceVersion};
  }
  async record(observation: DeepSeekNarrativeObservationV1) {
    if (!observation.synthetic || !observation.jobId || !observation.attempt) throw Error('UNBOUND_SYNTHETIC_OBSERVATION');
    const r = [...this.reservations.values()].find(x => x.state === 'reserved' && x.jobId === observation.jobId && x.attempt === observation.attempt);
    if (!r || r.observation) throw Error('UNBOUND_OR_DUPLICATE_COST_EVENT');
    r.observation = structuredClone(observation);
    this.events.push(r.observation);
  }
  async settle(input: Parameters<SajuNarrativeOfficialCostPortV1['settle']>[0]): Promise<Quote> {
    const r = this.reservations.get(input.reservationRef);
    const o = r?.observation;
    if (!r || !o || !o.usage || o.estimatedCostMicroUsd === null ||
        o.usage.inputTokens !== input.inputTokens || o.usage.outputTokens !== input.outputTokens ||
        o.usage.cachedInputTokens !== input.cachedInputTokens) throw Error('NARRATIVE_COST_EVIDENCE_MISMATCH');
    if (r.state === 'settled' && r.quote) return r.quote;
    if (r.state !== 'reserved') throw Error('NARRATIVE_COST_RESERVATION_INACTIVE');
    const price = deepseekNarrativePriceV1(o.model);
    const micros = estimateSeyeonAiCallCostV1({providerKey:'deepseek', modelKey:o.model,price,
      usage:{...o.usage, reasoningTokens:null}}).estimatedCostMicroUsd;
    if (micros === null || micros !== o.estimatedCostMicroUsd || o.priceVersion !== price.priceVersion) throw Error('NARRATIVE_COST_QUOTE_MISMATCH');
    this.spentMicroUsd += micros;
    r.state = 'settled';
    r.quote = {currency:'USD', amountMinor:Math.ceil(micros/10000), priceVersion:price.priceVersion};
    return r.quote;
  }
  async release(input: Parameters<SajuNarrativeOfficialCostPortV1['release']>[0]) {
    const r = this.reservations.get(input.reservationRef);
    if (!r || r.state !== 'reserved' || r.observation) throw Error('DISPATCH_OUTCOME_REQUIRES_RECONCILIATION');
    r.state = 'released';
  }
  snapshot() {
    return {spentMicroUsd:this.spentMicroUsd,
      unresolvedReservations:[...this.reservations.values()].filter(r=>r.state==='reserved').length,
      events: structuredClone(this.events)};
  }
  /** Admin-ready aggregate, not a production Admin endpoint. Unknown usage stays unknown. */
  summarize() {
    const groups = new Map<string, {specialtyId:string; target:string; calls:number; failures:number; unknownCost:number; estimatedMicroUsd:number}>();
    for (const e of this.events) {
      const target = e.target.kind==='base'?'base':e.target.chapterId;
      const key = e.specialtyId + ':' + target;
      const row = groups.get(key) ?? {specialtyId:e.specialtyId,target,calls:0,failures:0,unknownCost:0,estimatedMicroUsd:0};
      row.calls++;
      if (e.outcome !== 'response_received') row.failures++;
      if (e.estimatedCostMicroUsd === null) row.unknownCost++;
      else row.estimatedMicroUsd += e.estimatedCostMicroUsd;
      groups.set(key,row);
    }
    return [...groups.values()];
  }
}
