import { SAJU_EXPERT_V11_PRODUCTS } from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import {
  EXPERT_V11_DELIVERY_VERSION, EXPERT_V11_ENGINE_VERSION, expertV11Digest,
  type ChapterId, type Engine, type FieldRef, type Json, type Panel, type Receipt,
  type Request, type Trust,
} from './saju-expert-v11-service-adapter.js';

export const EXPERT_V11_CONSUMPTION_VERSION = 'myeongha-expert-v11-consumption-v1';
export const expertV11Sections = [
  'domain-judgment', 'natal-structure', 'strengths-constraints', 'interactions',
  'dayun-changes', 'period-flows', 'practical-guidance',
] as const;
export const expertV11DeliveryPeriods = Object.freeze({
  [EXPERT_V11_DELIVERY_VERSION]: Object.freeze({ minMonths: 1, maxMonths: 1, mode: 'synthetic_validation' }),
});
type Domain = (typeof SAJU_EXPERT_V11_PRODUCTS)[number]['domain'];
export type ExpertV11Product = { domain: Domain; chapterId: ChapterId | null };
type State = 'established' | 'conditional' | 'conflicted' | 'conditional_or_conflicted'
  | 'mixed' | 'limited' | 'not_established' | 'withheld' | 'missing';
type Perspective = 'subject' | 'subject_to_target' | 'target_to_subject' | 'pair';
export type ExpertV11Chart = {
  role: FieldRef['role']; personRef: string; birthRevisionId: string;
  snapshotId: string; calculationHash: string; birthTimeKnown: boolean;
};
type Evidence = {
  id: string; ref: FieldRef; archiveHash: string; person: ExpertV11Chart;
  claimType: string; scenarioRef: string | null; state: string; polarity: unknown;
  subject: unknown; predicate: unknown;
  methodology: unknown; sourceRefs: string[]; factRefs: string[]; rules: (string | Json)[]; upstreamClaimRefs: string[];
};
type Unit = {
  id: string; title: string; perspective: Perspective; origin: string;
  state: State; sourceState: string; reason: string | null;
  evidenceIds: string[]; unitRefs: string[]; limits: string[]; sourceText: string[];
};
type Consumption = {
  version: typeof EXPERT_V11_CONSUMPTION_VERSION;
  deliveryVersion: typeof EXPERT_V11_DELIVERY_VERSION | 'myeongha-expert-v11-service-delivery-v3';
  requestId: string; product: ExpertV11Product; scope: 'single' | 'pair';
  relationshipContext: string | null; archiveHash: string; receiptHash: string;
  charts: ExpertV11Chart[]; requestedPeriod: Request['period']; periodRefs: Json[];
  authorityConstraints: Json;
  units: Unit[]; evidence: Evidence[];
};
declare const sourceBrand: unique symbol;
export type VerifiedExpertV11Consumption = Consumption & { readonly [sourceBrand]: true };
const verified = new WeakMap<VerifiedExpertV11Consumption, string>();

const hex = /^[a-f0-9]{64}$/u;
export function requireExpertV11(ok: unknown, reason: string): asserts ok {
  if (!ok) throw Error(reason);
}
export function admitExpertV11Period(version: string, period: Request['period']) {
  requireExpertV11(version === EXPERT_V11_DELIVERY_VERSION, 'EXPERT_V11_DELIVERY_UNSUPPORTED');
  const { minMonths, maxMonths } = expertV11DeliveryPeriods[version];
  requireExpertV11(period && Number.isInteger(period.monthCount) && period.monthCount >= minMonths
    && period.monthCount <= maxMonths && Number.isInteger(period.startMonth?.year)
    && period.startMonth.year >= 1 && period.startMonth.year <= 9999
    && Number.isInteger(period.startMonth.month) && period.startMonth.month >= 1
    && period.startMonth.month <= 12, 'EXPERT_V11_PERIOD_UNSUPPORTED');
}

const pairContexts: Readonly<Partial<Record<ChapterId, readonly string[]>>> = Object.freeze({
  'business.partner': ['colleague'],
  'romance.develop': ['romantic_partner', 'married_couple'],
  'marriage.conjugal': ['married_couple'],
});
export function admitExpertV11Product(product: ExpertV11Product, relationshipContext?: string) {
  const selected = SAJU_EXPERT_V11_PRODUCTS.filter(row =>
    row.domain === product.domain && (product.chapterId === null || row.id === product.chapterId));
  requireExpertV11(selected.length, 'EXPERT_V11_PRODUCT_UNAVAILABLE');
  if (relationshipContext !== undefined) {
    requireExpertV11(product.chapterId && pairContexts[product.chapterId]?.includes(relationshipContext),
      'EXPERT_V11_PAIR_SCOPE');
  }
  return selected;
}

const sectionTitles = ['분야 판단', '원국 구조', '강점과 제약', '상호작용', '대운 변화', '시기 흐름', '적용 범위'];
function strings(value: unknown): string[] {
  requireExpertV11(Array.isArray(value) && value.every(x => typeof x === 'string'), 'EXPERT_V11_SOURCE_LIST');
  return value;
}
function sourceString(value: unknown): string {
  requireExpertV11(typeof value === 'string' && value.length > 0, 'EXPERT_V11_SOURCE_STRING');
  return value;
}
function ruleReferences(value: unknown): (string | Json)[] {
  requireExpertV11(Array.isArray(value) && value.every(x => typeof x === 'string'
    || (x !== null && typeof x === 'object' && !Array.isArray(x))), 'EXPERT_V11_RULE_REFS');
  return value;
}
export function editorialPanelSourceState(panel:Pick<Panel,'state'|'coverage'|'meaningState'>){
  if(panel.state==='withheld'||panel.coverage==='withheld'||panel.meaningState==='withheld')return 'withheld';
  if(panel.coverage==='bounded'&&(panel.meaningState==null||panel.meaningState==='established'))return 'bounded';
  if(panel.coverage==='clear'&&(panel.meaningState==null||panel.meaningState==='established'))return 'clear';
  return panel.meaningState??panel.state;
}
export function canReadEditorialPanelProse(state:string){
  return state==='clear'||state==='bounded';
}
function stateOf(native: string): State {
  switch (native) {
    case 'established': return 'established';
    case 'clear': return 'established';
    case 'bounded': return 'limited';
    case 'limited': case 'bounded_application_only': return 'limited';
    case 'mixed': return 'mixed';
    case 'conflicted': return 'conflicted';
    case 'source_linked_conditional': case 'conditional': return 'conditional';
    case 'conditional_or_conflicted': return 'conditional_or_conflicted';
    case 'not_established': return 'not_established';
    case 'withheld': return 'withheld';
    default: throw Error('EXPERT_V11_SOURCE_STATE_UNSUPPORTED');
  }
}

class MissingPacket extends Error {
  constructor(readonly hash: string) { super('EXPERT_V11_PACKET_NEEDED'); }
}

/** The callback only sees hashes reached through the verified engine directory. */
export async function consumeExpertV11(input: {
  engine: Engine; request: Request; trust: Trust; receipt: Receipt; product: ExpertV11Product;
  readPacket: (hash: string) => Promise<Json | undefined>;
}): Promise<VerifiedExpertV11Consumption> {
  const { engine, request, trust, receipt, product } = input;
  admitExpertV11Period(receipt.directory.version, request.period);
  const context = request.target?.relationshipContext;
  const selected = admitExpertV11Product(product, context);
  requireExpertV11(request.mode === 'synthetic_validation'
    && (request.target === undefined || (context !== undefined && request.target.personRef !== request.subject.personRef
      && request.target.birthRevisionId !== request.subject.birthRevisionId))
    && receipt.directory.engineVersion === EXPERT_V11_ENGINE_VERSION
    && engine.verifyDeliveryReceipt(receipt, request, trust), 'EXPERT_V11_CONSUMPTION_RECEIPT');
  requireExpertV11(selected.every(row => request.chapters.includes(row.id)), 'EXPERT_V11_SOURCE_SELECTION_MISSING');
  const loaded = new Map<string, Json>();
  const reader = engine.openDeliveryReader(receipt, request, trust, h => {
    const packet = loaded.get(h);
    if (!packet) throw new MissingPacket(h);
    return packet;
  });
  async function resolve<T>(operation: () => T) {
    for (;;) {
      try { return operation(); } catch (error) {
        if (!(error instanceof MissingPacket)) throw error;
        requireExpertV11(hex.test(error.hash) && loaded.size < 8192, 'EXPERT_V11_PACKET_BUDGET');
        const packet = await input.readPacket(error.hash);
        requireExpertV11(packet, 'EXPERT_V11_PACKET_MISSING');
        loaded.set(error.hash, packet);
      }
    }
  }
  const charts = receipt.directory.charts.map((chart, index): ExpertV11Chart => {
    requireExpertV11(typeof chart.birthTimeKnown === 'boolean', 'EXPERT_V11_BIRTH_TIME_STATUS');
    return { role: index === 0 ? 'subject' : 'target', personRef: sourceString(chart.personRef),
      birthRevisionId: sourceString(chart.birthRevisionId), snapshotId: sourceString(chart.snapshotId),
      calculationHash: sourceString(chart.calculationHash), birthTimeKnown: chart.birthTimeKnown };
  });
  const directory = receipt.directory as typeof receipt.directory & {
    relationshipContext: string | null; periods: Json[]; compatibility: string[];
  };
  requireExpertV11(directory.relationshipContext === (context ?? null)
    && directory.periods.length === charts.length && directory.periods.every((period, index) =>
      period.personRef === charts[index]!.personRef && period.snapshotId === charts[index]!.snapshotId
      && expertV11Digest(period.requestedPeriod) === expertV11Digest(request.period)),
  'EXPERT_V11_PERIOD_OR_CONTEXT_BINDING');
  const evidence = new Map<string, Evidence>();
  const archiveHash = receipt.directory.archiveHash;
  async function evidenceIds(refs: FieldRef[], allowed: readonly FieldRef['role'][]) {
    const ids = new Set<string>();
    for (const ref of refs) {
      const person = charts.find(chart => chart.role === ref.role);
      requireExpertV11(person && allowed.includes(ref.role) && hex.test(ref.tokenHash)
        && hex.test(ref.metadataHash) && Number.isSafeInteger(ref.nativeClaimIndex)
        && ref.nativeClaimIndex >= 0 && Array.isArray(ref.path)
        && ref.path.every(part => typeof part === 'string' || (Number.isSafeInteger(part) && part >= 0))
        && (ref.kind === undefined || (ref.kind === 'review-field' && ref.role === 'subject'
          && ref.chapterId && request.chapters.includes(ref.chapterId) && Number.isSafeInteger(ref.reviewIndex))),
      'EXPERT_V11_FIELD_SCOPE');
      const id = expertV11Digest(ref);
      if (!evidence.has(id)) {
        const m = await resolve(() => reader.resolveMetadata(ref));
        requireExpertV11(m.snapshotId === person.snapshotId && strings(m.unresolvedUpstreamClaimRefs).length === 0
          && (m.scenarioRef === null || typeof m.scenarioRef === 'string'), 'EXPERT_V11_EVIDENCE_SCOPE');
        evidence.set(id, { id, person, archiveHash, ref, claimType: sourceString(m.claimType),
          scenarioRef: m.scenarioRef, state: sourceString(m.state), polarity: m.polarity, subject: m.subject,
          predicate: m.predicate,
          methodology: m.methodology, sourceRefs: strings(m.sourceRefs), factRefs: strings(m.factRefs),
          rules: ruleReferences(m.ruleRefs), upstreamClaimRefs: strings(m.upstreamClaimRefs) });
      }
      ids.add(id);
    }
    return [...ids];
  }
  async function panelUnit(panel: Panel, id: string, perspective: Perspective, limits: string[],
    extra: FieldRef[] = []): Promise<Unit> {
    requireExpertV11(panel.unresolvedClaimRefs.length === 0 && panel.claimRefs.every(r => r.role === 'subject'),
      'EXPERT_V11_PANEL_SOURCE_MISSING');
    const pairRefs: FieldRef[] = [];
    for (const binding of panel.pairEvidence) {
      const chart = charts.find(x => x.personRef === binding.personRef && x.snapshotId === binding.snapshotId);
      requireExpertV11(chart && binding.unresolvedClaimRefs.length === 0
        && binding.claimRefs.every(ref => ref.role === chart.role), 'EXPERT_V11_PAIR_EVIDENCE_SCOPE');
      pairRefs.push(...binding.claimRefs);
    }
    const sourceState = editorialPanelSourceState(panel);
    const state = stateOf(sourceState);
    const refs = perspective === 'subject' ? [...panel.claimRefs, ...extra] : [...panel.claimRefs, ...extra, ...pairRefs];
    const ids = await evidenceIds(refs, perspective === 'subject' ? ['subject'] : ['subject', 'target']);
    requireExpertV11(ids.length > 0 || state === 'withheld' || state === 'not_established', 'EXPERT_V11_PANEL_WITHOUT_EVIDENCE');
    return { id, title: panel.title, perspective, origin: panel.id, state, sourceState,
      reason: null, evidenceIds: ids, unitRefs: [expertV11Digest(panel.nativePanelRef)], limits,
      sourceText: !request.target && ids.length > 0 && canReadEditorialPanelProse(sourceState) ? panel.paragraphs : [] };
  }

  const units: Unit[] = [];
  if (product.chapterId === null) {
    const representative = await resolve(() => reader.selectChapter(selected[0]!.id));
    requireExpertV11(representative.sections.length === expertV11Sections.length, 'EXPERT_V11_TOC_MISSING');
    for (const [index, section] of representative.sections.entries()) {
      requireExpertV11(section.sectionId === expertV11Sections[index] && section.domainId === product.domain
        && section.officialSupport === 'unapproved', 'EXPERT_V11_TOC_BOUNDARY');
      const refs = [...section.sourceFields, ...section.contextRefs, ...section.limits.flatMap(x => x.claimRefs)];
      let sourceText: string[] = [];
      for (const hash of section.unitRefs) {
        const panel = await resolve(() => reader.panel(hash));
        requireExpertV11(panel.unresolvedClaimRefs.length === 0, 'EXPERT_V11_TOC_SOURCE_MISSING');
        refs.push(...panel.claimRefs);
        if (section.sectionId === 'domain-judgment' && canReadEditorialPanelProse(editorialPanelSourceState(panel))) sourceText = panel.paragraphs;
      }
      const ids = await evidenceIds(refs, ['subject']);
      const state = ids.length === 0 && !section.unitRefs.length ? 'missing' : stateOf(section.state);
      requireExpertV11(state !== 'missing' || section.state === 'withheld', 'EXPERT_V11_TOC_DANGLING');
      units.push({ id: section.sectionId, title: sectionTitles[index]!, perspective: 'subject',
        origin: product.domain, sourceState: section.state, state, reason: section.reason,
        evidenceIds: ids, unitRefs: section.unitRefs,
        limits: section.sectionId === 'practical-guidance' ? selected.map(row => row.limit) : [], sourceText });
    }
  } else {
    const id = product.chapterId;
    const row = selected[0]!;
    const chapter = await resolve(() => reader.selectChapter(id));
    requireExpertV11(chapter.domainId === row.domain && chapter.approval.chapterId === id
      && chapter.approval.approval === row.approval && chapter.approval.limit === row.limit,
    'EXPERT_V11_APPROVAL_BINDING');
    const typedRefs = chapter.sections.flatMap(section => section.sourceFields.filter(ref => ref.chapterId === id));
    const add = async (panel: Panel, key: string) => {
      units.push(await panelUnit(panel, key, panel.pairEvidence.length ? 'pair' : 'subject',
        key === id ? [row.limit] : [], key === id ? typedRefs : []));
    };
    const visit = async (panel: Panel, key: string): Promise<void> => {
      await add(panel, key);
      for (const [index, child] of panel.children.entries()) await visit(child, key + '/' + index);
    };
    await visit(chapter.panel, id);
    if (request.target) {
      requireExpertV11(directory.compatibility.length === 1, 'EXPERT_V11_PAIR_SOURCE_MISSING');
      const shared = await resolve(() => reader.panel(directory.compatibility[0]!));
      const directional = shared.children.find(panel => panel.id === 'compatibility.direction');
      requireExpertV11(directional && directional.paragraphs.length === 2, 'EXPERT_V11_DIRECTION_SOURCE_MISSING');
      const pair = await panelUnit(directional, 'direction', 'pair', []);
      requireExpertV11(new Set(pair.evidenceIds.map(key => evidence.get(key)!.person.role)).size === 2,
        'EXPERT_V11_DIRECTIONS_WITHOUT_BOTH_CHARTS');
      for (const [index, perspective] of (['subject_to_target', 'target_to_subject'] as const).entries()) {
        units.push({ ...pair, id: perspective, perspective, sourceText: [],
          evidenceIds: [...pair.evidenceIds].sort((a, b) => Number(evidence.get(b)!.person.role === charts[index]!.role)
            - Number(evidence.get(a)!.person.role === charts[index]!.role)),
          unitRefs: [...pair.unitRefs, expertV11Digest(directional.paragraphs[index])] });
      }
    }
  }
  const source = { version: EXPERT_V11_CONSUMPTION_VERSION, deliveryVersion: EXPERT_V11_DELIVERY_VERSION,
    requestId: request.requestId, product: { ...product }, scope: request.target ? 'pair' : 'single',
    relationshipContext: context ?? null, archiveHash, receiptHash: expertV11Digest(receipt),
    charts, requestedPeriod: structuredClone(request.period), periodRefs: directory.periods,
    authorityConstraints: directory.constraints,
    units, evidence: [...evidence.values()] } as VerifiedExpertV11Consumption;
  verified.set(source, expertV11Digest(source));
  return source;
}

export function verifiedExpertV11ConsumptionHash(source: VerifiedExpertV11Consumption) {
  const registered = verified.get(source);
  requireExpertV11(registered && registered === expertV11Digest(source), 'EXPERT_V11_UNVERIFIED_CONSUMPTION');
  return registered;
}

/** v3 source registration follows the signed archive and selected-packet verifier.
 * No caller can register a preconstructed projection or bypass the v2 receipt check. */
export async function consumeExpertV11V3(
  input: import('./saju-expert-v11-v3-archive.js').V3ArchiveOpen,
  header: import('./saju-expert-v11-v3-archive.js').V3Header,
  cacheDir: string, readPacket: (hash:string)=>Promise<Json|undefined>
) {
  const { projectV3Source } = await import('./saju-expert-v11-v3-consumption.js');
  const result = await projectV3Source(input,header,cacheDir,readPacket);
  const source = result.value as VerifiedExpertV11Consumption;
  verified.set(source,expertV11Digest(source));
  return {...result,value:source};
}
