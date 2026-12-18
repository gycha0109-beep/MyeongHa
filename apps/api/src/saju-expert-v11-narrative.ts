import { expertV11Digest } from './saju-expert-v11-service-adapter.js';
import type { CustomerEditorialManuscript } from './saju-customer-editorial-writer-v1.js';
import { getEditorialProductV2 } from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {
  requireExpertV11, verifiedExpertV11ConsumptionHash, type VerifiedExpertV11Consumption,
} from './saju-expert-v11-consumption.js';
import {
  decryptSajuNarrativeArtifactBodyV1, encryptSajuNarrativeArtifactBodyV1,
  type EncryptedSajuNarrativeArtifactBodyV1, type SajuNarrativeArtifactCryptoIdentityV1,
  type SajuNarrativeArtifactKeyProviderV1,
} from './saju-narrative-artifact-crypto-v1.js';

export const EXPERT_V11_NARRATIVE_VERSION = 'myeongha-expert-v11-narrative-v1';
export const EXPERT_V11_RENDER_VERSION = 'myeongha-expert-v11-ko-synthetic-render-v1';
type Source = VerifiedExpertV11Consumption;
type Plan = {
  version: typeof EXPERT_V11_NARRATIVE_VERSION;
  sourceHash: string;
  sections: { id: string; evidenceIds: string[]; unitRefs: string[] }[];
};
export type ExpertV11Narrative = {
  version: typeof EXPERT_V11_NARRATIVE_VERSION;
  authority: 'preview_only';
  product: Source['product'];
  scope: Source['scope'];
  period: Source['requestedPeriod'];
  editorial?: CustomerEditorialManuscript;
  sections: {
    id: string; title: string; perspective: Source['units'][number]['perspective'];
    state: Source['units'][number]['state']; sourceState: string; paragraphs: string[];
    evidenceIds: string[]; unitRefs: string[];
  }[];
};

const stateText: Record<Source['units'][number]['state'], string> = {
  established: '연결된 근거를 바탕으로 이 주제의 구조를 읽습니다.',
  limited: '원본에서 확인된 국소 범위까지만 해석할 수 있습니다.',
  conditional: '원본에 연결된 조건 범위에서만 살펴볼 수 있습니다.',
  conflicted: '원본에 상반된 작용이 함께 기록되어 있습니다.',
  conditional_or_conflicted: '원본이 조건부 또는 상충 상태로 남아 있습니다.',
  mixed: '원본에서 서로 다른 범위의 판단이 함께 확인됩니다.',
  not_established: '이 명식과 선택 기간에서 해당 작용의 성립이 확인되지 않았습니다.',
  withheld: '원본 판단을 유보합니다.',
  missing: '이 목차에 사용할 근거가 부족해 판단을 유보합니다.',
};
const pathLabels: Record<string, string> = {
  occurrences: '원국의 위치', stars: '십신', functions: '전통 기능', pattern: '격국',
  conditions: '적용 조건', holds: '유보 사유', temporal: '시기별 기록',
  independentDayunRecords: '독립 대운 기록', findings: '개별 관찰', paths: '작용 경로',
  effects: '상호작용', scope: '판정 범위', requiredInputs: '필요 입력',
  timeChanges: '시기별 변화', routes: '작용 경로', strengths: '강점', constraints: '제약',
  confirmedContactEffects: '접촉 작용', supportiveLocalPaths: '국소 지원 경로',
  limitedLocalPaths: '국소 제약 경로', recordRefs: '판정 기록',
};
const topic: Record<Source['product']['domain'], string> = {
  wealth: '재물', career: '직업', business: '사업', romance: '연애', interpersonal: '대인관계',
  marriage: '혼인', family: '가족', health: '전통적 균형', academic: '학업',
};
const perspectiveText = {
  subject: '', pair: '두 명식의 전통 구조를 비교하는 범위입니다.',
  subject_to_target: '첫째 명식을 기준으로 둘째 명식과의 전통 구조를 살펴봅니다.',
  target_to_subject: '둘째 명식을 기준으로 첫째 명식과의 전통 구조를 살펴봅니다.',
};
const realityTags = ['결론', '왜', '시기', '행동', '주의'] as const;
export function selectExpertRealityParagraphs(sourceText: readonly string[]): string[] {
  // Only accept one complete block from verified engine source; never promote chat or editorial input.
  for (let start = 0; start <= sourceText.length - 3; start++) {
    const legacyExtra=sourceText[start+3]?.startsWith('[행동] ')||sourceText[start+3]?.startsWith('[주의] ');
    const block = sourceText.slice(start, start + (legacyExtra?5:3));
    if(legacyExtra&&block.length!==5)continue;
    if (block.every((line, i) => line.startsWith('[' + realityTags[i] + '] ')
      && !/[\r\n\u0000-\u0008]/u.test(line)
      && line.length > realityTags[i]!.length + 3)) return block;
  }
  return [];
}

export function planExpertV11Narrative(source: Source): Plan {
  const sourceHash = verifiedExpertV11ConsumptionHash(source);
  const sections = source.units.map(({ id, evidenceIds, unitRefs }) => ({ id, evidenceIds, unitRefs }));
  requireExpertV11(sections.length > 0 && new Set(sections.map(section => section.id)).size === sections.length,
    'EXPERT_V11_PLAN_INVALID');
  return { version: EXPERT_V11_NARRATIVE_VERSION, sourceHash, sections };
}

function render(source: Source): ExpertV11Narrative {
  const evidence = new Map(source.evidence.map(row => [row.id, row]));
  return {
    version: EXPERT_V11_NARRATIVE_VERSION, authority: 'preview_only',
    product: source.product, scope: source.scope, period: source.requestedPeriod,
    sections: source.units.map(unit => {
      const refs = unit.evidenceIds.map(id => evidence.get(id)!);
      const labels = [...new Set(refs.flatMap(({ ref }) => ref.path.flatMap(part => {
        if (typeof part !== 'string' || !Object.hasOwn(pathLabels, part)) return [];
        return [pathLabels[part]!];
      })))];
      const empty = refs.some(({ ref }) => ref.observation === 'evaluated_empty');
      const withheld = refs.some(({ ref }) => ref.observation === 'evaluated_withheld' || ref.observation === 'withheld_context');
      const reality = source.scope === 'single' && refs.length && ['clear','bounded','established'].includes(unit.sourceState)
        ? selectExpertRealityParagraphs(unit.sourceText) : [];
      const paragraphs = reality.length ? [...reality,...unit.limits] : [
        perspectiveText[unit.perspective],
        `${topic[source.product.domain]} · ${unit.title}. ${stateText[unit.state]}`,
        labels.length ? `연결된 근거에서 ${labels.slice(0, 5).join('·')} 항목을 확인할 수 있습니다.` : '',
        empty ? '빈 평가 기록에서는 확인된 작용을 읽을 수 없습니다.' : '',
        withheld ? '근거에 포함된 별도 유보 기록은 그대로 유지합니다.' : '',
        ...unit.limits,
      ].filter(Boolean);
      if (source.scope === 'pair') {
        paragraphs.push('이 비교는 실제 행동, 의사, 감정, 관계 사건이나 날짜를 판단하는 근거로 쓰지 않습니다.');
      }
      return { id: unit.id, title: unit.title, state: unit.state, sourceState: unit.sourceState,
        perspective: unit.perspective, paragraphs, evidenceIds: unit.evidenceIds, unitRefs: unit.unitRefs };
    }),
  };
}

/** Local deterministic writer. It accepts only a verified source and an exact selected plan. */
export function writeExpertV11SyntheticNarrative(source: Source, plan: Plan): ExpertV11Narrative {
  requireExpertV11(expertV11Digest(plan) === expertV11Digest(planExpertV11Narrative(source)), 'EXPERT_V11_PLAN_MISMATCH');
  return render(source);
}

/** For the deterministic render contract, exact replay validates all wording and citations. */
export function validateExpertV11Narrative(source: Source, plan: Plan, candidate: unknown) {
  const expected = writeExpertV11SyntheticNarrative(source, plan);
  requireExpertV11(candidate && expertV11Digest(expected) === expertV11Digest(candidate), 'EXPERT_V11_RENDER_INVALID');
  return expected;
}

export function expertV11NarrativeBindings(source: Source, plan: Plan, candidate: unknown) {
  const body = validateExpertV11Narrative(source, plan, candidate);
  return {
    planHash: expertV11Digest(plan),
    renderHash: expertV11Digest({ version: EXPERT_V11_RENDER_VERSION, body }),
    groundingHash: verifiedExpertV11ConsumptionHash(source),
    artifactHash: expertV11Digest(body),
  };
}

export async function encryptExpertV11Narrative(input: {
  body: ExpertV11Narrative; identity: SajuNarrativeArtifactCryptoIdentityV1;
  keys: SajuNarrativeArtifactKeyProviderV1;
}) {
  return encryptSajuNarrativeArtifactBodyV1({ identity: input.identity,
    plaintext: JSON.stringify(input.body), keyProvider: input.keys });
}

/** Independent Reader. The caller supplies the artifact digest from verified issuance. */
export async function openExpertV11Narrative(input: {
  artifactHash: string; encrypted: EncryptedSajuNarrativeArtifactBodyV1;
  identity: SajuNarrativeArtifactCryptoIdentityV1; keys: SajuNarrativeArtifactKeyProviderV1;
}) {
  const plain = await decryptSajuNarrativeArtifactBodyV1({ ...input, keyProvider: input.keys });
  const body = JSON.parse(plain) as ExpertV11Narrative;
  requireExpertV11(body.version === EXPERT_V11_NARRATIVE_VERSION && body.authority === 'preview_only'
    && expertV11Digest(body) === input.artifactHash, 'EXPERT_V11_ARTIFACT_MISMATCH');
  if(body.editorial){
    const e=body.editorial,p=getEditorialProductV2(e.productId);
    requireExpertV11(e.version==='customer-editorial-writer-v1'&&e.previewOnly===true&&e.maySell===false&&(p.route==='specialist'||p.route==='seasonal')&&p.domain===body.product.domain&&
      (p.kind==='base'||p.route==='seasonal'?body.product.chapterId===null:body.product.chapterId===p.id)&&body.scope==='single'&&body.period.monthCount===12&&
      body.sections.length===0&&e.character===p.character&&e.sections.length===p.sections.length&&
      e.sections.every((s,i)=>s.id===p.sections[i]?.id&&s.title===p.sections[i]?.title)&&/^[a-f0-9]{64}$/u.test(e.sourceHash)&&/^[a-f0-9]{64}$/u.test(e.promptHash),
      'EXPERT_V11_EDITORIAL_ARTIFACT_MISMATCH');
  }
  return body;
}
