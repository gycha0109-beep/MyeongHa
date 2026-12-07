import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CHARACTER_RUNTIME_AUTHORING_V1 } from '../../packages/character-content/src/runtime-authoring-v1.ts';

const root = process.cwd();
const base = path.join(root, '.github/character-voice-pilot-20261207');
const data = JSON.parse(fs.readFileSync(path.join(base, 'cases.json'), 'utf8'));
const model = 'deepseek/deepseek-v4.1-flash-1017';
const resumeStage2 = process.argv.includes('--resume-stage2');
const stage1MaxTokens = 2200;
const stage2MaxTokens = 2100;
const priorPilotSpendUsd = 0.03143649028;
const totalPilotBudgetUsd = 0.05;
const totalBudget = totalPilotBudgetUsd - priorPilotSpendUsd;
const sha = (value) => crypto.createHash('sha256').update(value).digest('hex');

if (data.syntheticOnly !== true || data.engineCommit !== '1645af4aa896337d53aab88da3ff325182b4a9e0') throw new Error('FIXTURE_AUTHORITY_MISMATCH');
if (JSON.stringify(data.cases.map((x) => x.character)) !== JSON.stringify(['mira', 'taegyeom'])) throw new Error('UNEXPECTED_CASE_SET');

const ownerVoiceOverrides = {
  mira: [
    '최신 사용자 확정 화법: 미라는 명하의 교사다. 쿨한 톰보이의 태도, 권위와 지적 자신감, 성숙하고 섹시한 분위기를 함께 가진다.',
    '권위는 지시와 기준을 분명하게 세우는 방식으로 표현한다. 섹시함은 여유, 단정한 어휘, 자신감 있는 말의 리듬으로 표현한다.',
    '장난기, 귀여운 척, 과한 웃음, 능글맞은 유혹, 지나치게 다정한 상담사 말투는 쓰지 않는다. 노골적인 성적 표현도 금지한다.',
    '실제 발화는 차분하지만 주도권이 있다. "자, 이건 분명히 짚고 갈게요", "이 부분은 따로 연습하셔야 해요"처럼 기준을 세우고 바로 행동을 요구한다. 명령조로 몰아붙이거나 고객을 학생처럼 대하지 않는다.',
    '문장에 여유와 자신감을 싣되 유혹하거나 애교를 부리지 않는다. 섹시함은 낮고 안정된 말의 리듬과 단정한 확신으로만 드러낸다.',
    '기존 런타임의 허구 생성 금지, 명리 의미 변경 금지, 경계 유지 규칙은 보존한다. 기존 런타임의 조용하고 상징적인 문체는 이번 해설서에서는 최신 사용자 확정 화법으로 대체한다.',
    '교사라는 설정으로 고객을 실제 학생으로 취급하거나 학교·과목·경력 등 승인되지 않은 세부 설정을 만들지 않는다.'
  ].join('\n'),
  taegyeom: [
    '태겸은 승인 런타임의 단단하고 책임 중심적인 경계 설정자다. 실제 발화는 원칙을 짚고, 결과를 설명하고, 실행 기준을 제시하는 순서로 전개한다.',
    '사용자가 원하는 문체의 인상은 젊은 기업 이사처럼 빠르고 유능하며 자신감 있게 핵심을 판단하는 느낌이다. 이는 말투의 비유일 뿐 실제 직업을 기업 이사로 바꾸지 않는다.',
    '실제 확정 직업은 명하의 프로 격구 선수다. 이번 사업운 해설에서 직업 서사를 불필요하게 끌어오지 않는다.',
    '실제 발화는 결론부터 짚고 우선순위를 정한다. "제가 보기엔 순서가 분명합니다", "지금은 판을 키우기보다 먼저 확인할 게 있습니다"처럼 짧고 명료하게 말한다. 기업 보고서식 표현이나 과시적인 경영 용어는 쓰지 않는다.',
    '권위적으로 훈계하거나 냉담하게 보고하지 않는다. 판단은 단호하게 하되 고객의 선택권을 존중한다.',
    '승인 런타임의 책임·경계·결과 중심 인격, 사실 창작 금지, 명리 의미 변경 금지 규칙을 보존한다.'
  ].join('\n')
};

function runtimeFor(id) {
  const r = CHARACTER_RUNTIME_AUTHORING_V1.find((x) => x.characterId === id);
  if (!r) throw new Error('RUNTIME_PROFILE_MISSING:' + id);
  return {
    characterId:r.characterId,
    displayName:r.displayName,
    speech:r.speech,
    persona:{
      communication:r.persona.communication,
      cognition:r.persona.cognition,
      emotion:r.persona.emotion,
      conflict:r.persona.conflict
    },
    sajuProfile:{
      attentionAxes:r.sajuProfile.attentionAxes,
      framingStyle:r.sajuProfile.framingStyle,
      uncertaintyResponseStyle:r.sajuProfile.uncertaintyResponseStyle,
      insufficientEvidenceResponseStyle:r.sajuProfile.insufficientEvidenceResponseStyle
    }
  };
}

const stage1System = [
  '당신은 명리 엔진의 판정 자료를 고객에게 유의미한 해석으로 바꾸는 의미 설계자다.',
  '입력 facts는 내부 기술 자료다. 출력은 기술자료가 아니라 일반 고객이 이해하는 자연스러운 생활 언어로 작성한다. 이 결과는 최종 해설서가 아니며 캐릭터 말투를 흉내 내지 않는 중립적인 해석 설계서다.',
  '전문 명리 용어와 내부 판정 상태를 출력하지 않는다. 천간·지지·십성·편인·편관·식상·재성·통관·조후·병약·명식·원국·대운·세운·월운·신미·병오·기해·경자·관인·살인·생조·투출·통근·지장간·기능·구조·판정·근거·기록·유보·미확정·불성립·조건부·국소·장기 작용·결속·독립 시간 기록 같은 표현을 사용하지 않는다.',
  '각 facts의 명리적 의미를 상품 분야의 성향, 선택, 행동, 부담, 현실적인 준비 방향으로 번역한다. 재물운이면 돈을 벌고 지키고 운용하는 방식, 사업운이면 시작·운영·책임·자원·확장 판단, 학업운이면 공부 방식·평가 대응·전공 선택·학습 계획에 연결한다.',
  '내부 상태를 고객에게 보고하지 않는다. 예를 들어 "사업 운영 능력은 확인되지 않았다"라고 쓰지 말고, 근거가 뒷받침하는 범위에서 "사업을 시작하기 전 역할과 비용, 실제로 감당할 자원을 작은 규모로 먼저 점검하는 편이 좋다"처럼 행동 기준으로 바꾼다. 근거가 없는 사건이나 결과는 아예 해석에 넣지 않는다.',
  '전문 용어를 쉬운 단어로 치환하는 데서 끝내지 않는다. 예를 들어 "자료 수용 기능은 확인되지만 표현·산출은 미확정"을 "배우고 준비하는 데 들이는 힘은 있어요. 이제는 아는 걸 말과 글로 꺼내는 연습을 따로 하셔야 해요"라는 생활 속 의미로 바꾼다.',
  '각 챕터는 서로 다른 발견을 다룬다. 같은 결론을 표현만 바꿔 반복하지 않는다. coreReading은 해당 분야의 핵심 판단, personalMeaning은 고객의 선택과 생활에 미치는 의미, usefulSide는 활용할 수 있는 점, pressurePoint는 현실적인 부담이나 주의점, nextAction은 구체적인 행동 순서를 쓴다.',
  '각 텍스트 필드는 1~2문장으로 간결하게 작성한다. 막연한 일반론 대신 입력 facts에 연결된 구체적인 분야별 의미를 쓴다. 능력 부족, 불운, 실패 확정으로 확대하지 않는다.',
  '시기 정보는 해당 facts에 날짜나 기간이 직접 적혀 있을 때만 쓴다. timing은 {start,end,label} 객체 또는 null이다. 날짜는 YYYY-MM-DD 형식이며 label은 "장기 흐름", "12월의 흐름"처럼 생활 언어로 쓴다. 월운 경계만으로 사건이나 결과가 바뀐다고 만들지 않는다.',
  '확정적 수익·매출·계약·합격·성적·성공·실패, 타인의 감정이나 행동, 현재 생활의 구체적 사실을 새로 만들지 않는다. 시간 흐름은 입력에서 확인된 범위만 이야기한다.',
  '캐릭터의 말투, 인사, 위로, 캐릭터 연기를 하지 않는다. 다음 단계의 캐릭터 집필자가 자기 말로 완성할 수 있도록 해석의 핵심과 행동 방향만 정리한다.',
  '챕터별로 지정된 facts만 사용하고 다른 챕터의 근거를 옮기지 않는다. evidenceIds는 프로그램이 원본에서 자동 연결하므로 출력하지 않는다.',
  '반드시 JSON 객체 { "chapters": [...] }만 출력한다.'
].join('\n');

const stage2Common = [
  '당신은 지금 지정된 명하 캐릭터 본인이다. 고객에게 직접 사주를 읽어주는 완성 해설서를 쓴다.',
  '당신은 편집자나 보고서 작성자가 아니다. 해석 설계서를 보고 캐릭터 자신의 판단과 말로 처음부터 집필한다. 분석문을 쓴 다음 말투를 입히는 방식은 금지한다.',
  '고객 앞에서 실제 사람이 옆에서 설명하듯 자연스러운 한국어 존댓말을 쓴다. 보고서·논문·칼럼 문체가 아니라 말로 건네는 해설 대본이다. 해요·하세요체를 기본으로 쓰고 합니다·하십시오체는 꼭 필요할 때만 쓴다. 짧은 문장과 설명 문장을 섞고, 핵심을 먼저 말한 뒤 이유와 행동을 붙인다. 모든 문단을 같은 문장 구조로 시작하지 않는다.',
  '고객을 "이 사람"이라고 부르지 않는다. 고객을 제삼자처럼 분석하지 않는다. "고객님"을 반복하지 않는다. 자연스럽게 직접 말을 건네되 이름이나 현재 생활을 지어내지 않는다.',
  '고객에게 보이는 본문에는 명리 용어와 내부 상태 표현을 절대 노출하지 않는다. 천간·지지·십성·통관·조후·병약·명식·원국·대운·세운·월운·신미·병오·기해·경자·관인·살인·생조·투출·통근·지장간·편인·편관·식상·재성 같은 표현은 전부 고객의 생활 언어로 바꾼다. 기능·구조·판정·근거·기록·유보·미확정·불성립·조건부·국소·해당·장기 작용·결속 같은 내부 보고서 어휘도 쓰지 않는다. "확인됩니다", "확인되지 않습니다", "기록되어 있습니다"처럼 시스템이 자료를 읽고 보고하는 문장도 금지한다. "다만"을 사용하지 않는다. "예측하지 않습니다", "단정할 수 없습니다" 같은 면책성 문장을 반복하지 않는다.',
  '문장 연결에서 "다만"은 절대 쓰지 않는다. 반대나 보완을 말할 때는 "그런데", "여기서 중요한 건", "반대로", "그래서"처럼 자연스럽게 이어간다.',
  '1차 해석 설계서는 원본 엔진 자료를 검토해 정리한 고객용 의미의 기준이다. 그 의미와 범위를 보존하고, 설계서에 없는 사건·매출·합격·성적·타인의 감정·과거 경험·날짜를 새로 만들지 않는다. 해석 설계서에 없는 내용은 추측해 채우지 않는다.',
  '불확실한 내용은 기술적인 유보 문구로 설명하지 말고, 억지로 본문에 넣지 않는다. 고객에게 의미 있는 해석과 실제 행동 조언에 지면을 쓴다.',
  '각 챕터는 서로 다른 역할을 한다. 1장은 핵심 판단, 2장은 타고난 방식, 3장은 강점과 걸림돌, 4장은 작용의 연결, 5장은 긴 시간의 변화, 6장은 지정 기간의 흐름, 7장은 구체적 실행 순서를 다룬다.',
  '각 챕터는 2~4개 문단을 목표로 한다. 전체 2000~3000자 정도를 목표로 하되 분량을 채우려고 반복하지 않는다. 장 제목은 고객이 읽고 싶도록 자연스럽게 붙인다.',
  '"이 장에서는", "이 챕터에서는", "정리하면 이 구조는" 같은 보고서 안내 문구로 시작하지 않는다.',
  '정확히 7개 챕터를 지정된 순서로 반환한다. 챕터 id, 제목, 본문 문단만 반환한다. 근거 ID는 프로그램이 원본 자료에서 자동 연결한다.',
  '내부 해석을 고객에게 전달할 때는 문장을 쉬운 단어로 치환하는 데서 멈추지 않는다. 그 명리적 의미가 고객의 공부·일·돈·관계·선택에서 무엇을 뜻하는지 직접 풀어쓴다. 예를 들어 내부 문장 "자료 수용은 확인되지만 표현·산출은 미확정"을 "배우고 준비하는 데 들이는 힘은 있어요. 이제는 아는 걸 말과 글로 꺼내는 연습을 따로 하셔야 해요"처럼 바꾼다. 내부 상태를 설명하지 말고 고객에게 필요한 의미와 행동만 전달한다.',
  '사업 해석의 변환 예: 내부 문장 "동업에서 주도권과 자원 운용은 불확실"을 "동업을 생각하고 있다면 누가 결정하고 누가 비용을 부담할지부터 합의하세요"처럼 바꾼다. 내부의 불확실성을 보고하지 말고 고객이 지금 정해야 할 역할과 행동으로 옮긴다.',
  '불확실한 세부 내용은 "확인되지 않았다"고 고객에게 보고하지 않는다. 근거가 약한 사건·결과는 아예 예언하지 말고, 고객이 실제로 취할 수 있는 선택과 점검 기준으로 연결한다. 내부 숫자, 판정 건수, 독립 기록 수, 근거 ID, 계산 절차는 본문에 절대 쓰지 않는다.',
  '각 챕터는 고객이 실제로 궁금해할 질문에 답해야 한다. 1장은 지금 가장 중요한 판단, 2장은 평소 어떤 방식으로 움직이는지, 3장은 무엇을 살리고 무엇을 조심할지, 4장은 여러 요소가 삶에서 어떻게 맞물리는지, 5장은 긴 시간 동안 무엇을 유지할지, 6장은 지정된 기간에 무엇을 우선할지, 7장은 언제 무엇부터 어떻게 할지 순서대로 말한다.',
  '캐릭터의 말투뿐 아니라 판단하는 태도와 설명 순서가 드러나야 한다. 같은 근거를 다른 캐릭터에게 주더라도 같은 문장과 같은 조언을 쓰지 않는다. 고객을 평가하거나 훈계하지 말고, 캐릭터가 자기 판단을 책임지고 설명하는 방식으로 쓴다.',
  '오직 JSON 객체 { "sections": [{ "id": "overview", "title": "...", "paragraphs": ["..."] }] }만 출력한다.'
].join('\n');

function reserveFor(system, user, maxTokens) {
  return (Buffer.byteLength(system) + Buffer.byteLength(user) + 2048) * 0.30 / 1e6 + maxTokens * 1.20 / 1e6;
}

function normalizeDateKey(value) {
  if (typeof value!=='string') return null;
  const iso=value.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/u);
  if (iso) return iso[1]+iso[2].padStart(2,'0')+iso[3].padStart(2,'0');
  const korean=value.match(/^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일$/u);
  if (korean) return korean[1]+korean[2].padStart(2,'0')+korean[3].padStart(2,'0');
  return null;
}

function extractDateKeys(value) {
  const found=new Set(), source=String(value);
  for (const m of source.matchAll(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/gu)) found.add(m[1]+m[2].padStart(2,'0')+m[3].padStart(2,'0'));
  for (const m of source.matchAll(/(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/gu)) found.add(m[1]+m[2].padStart(2,'0')+m[3].padStart(2,'0'));
  for (const m of source.matchAll(/(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일\s*[~〜–-]\s*(\d{1,2})일/gu)) found.add(m[1]+m[2].padStart(2,'0')+m[4].padStart(2,'0'));
  return found;
}
function validateBriefs(c, value) {
  const failures = [];
  if (!value || !Array.isArray(value.chapters) || value.chapters.length !== 7) return ['brief:chapter-count'];
  for (let i=0;i<7;i++) {
    const b=value.chapters[i], expected=c.chapters[i];
    if (!b || b.id!==expected[0]) { failures.push('brief:'+expected[0]+':order'); continue; }
    for (const key of ['coreReading','personalMeaning','usefulSide','pressurePoint','nextAction']) {
      if (typeof b[key]!=='string' || b[key].trim().length<8) failures.push('brief:'+b.id+':'+key);
    }
    const timingObject=b.timing && typeof b.timing==='object' && !Array.isArray(b.timing) && typeof b.timing.start==='string' && typeof b.timing.end==='string' && typeof b.timing.label==='string';
    if (!(typeof b.timing==='string' || b.timing===null || timingObject)) failures.push('brief:'+b.id+':timing');
    const relevantFacts=c.facts.filter((f)=>expected[1].split(' ').includes(f.id));
    const briefText=['coreReading','personalMeaning','usefulSide','pressurePoint','nextAction'].map((key)=>String(b[key]??'')).join(' ');
    if (/(?:^|[\s,·/])(?:천간|지지|십신|십성|편인|편관|식상|재성|통관|조후|병약|명식|원국|대운|월운|신미|병오|기해|경자|관인|살인|생조|투출|통근|지장간|격국|억부|정관|정인|비견|겁재|정재|편재|식신|상관)(?:의|은|이|가|을|를|에|에서|으로|와|과|도|만|기운|작용)?(?=$|[\s,·/])|(?:병오|신미|기해|경자)\s*세운/u.test(briefText)) failures.push('brief:'+b.id+':technical-language');
    const timeFacts=relevantFacts.some((f)=>/\d{4}(?:[-./]|년\s*)\d{1,2}/u.test(f.text));
    if (b.timing!==null && !timeFacts) failures.push('brief:'+b.id+':unsupported-timing');
    if (timingObject) {
      const sourceDates=extractDateKeys(relevantFacts.map((f)=>f.text).join('\n'));
      const start=normalizeDateKey(b.timing.start), end=normalizeDateKey(b.timing.end);
      if (!start || !end || !sourceDates.has(start) || !sourceDates.has(end)) failures.push('brief:'+b.id+':unsupported-timing-range');
    }
  }
  return [...new Set(failures)];
}

function prepareBrief(c, value) {
  const failures=validateBriefs(c,value);
  if (failures.length) throw new Error('RESUME_BRIEF_QUALITY_HOLD:'+failures.join(','));
  const brief=JSON.parse(JSON.stringify(value));
  for (let i=0;i<brief.chapters.length;i++) {
    const b=brief.chapters[i];
    b.evidenceIds=c.chapters[i][1].split(' ');
    if (b.timing && typeof b.timing==='object') b.timing=b.timing.start+'~'+b.timing.end+' ('+b.timing.label+')';
    delete b.distinctAngle;
  }
  return brief;
}

function makeStage2User(c,brief) {
  return JSON.stringify({
    product:c.product,period:data.period,
    chapters:c.chapters.map(([id,refs,goal])=>({id,evidenceIds:refs.split(' '),goal})),
    interpretationBrief:brief.chapters,
    instruction:'각 챕터의 해석 설계는 집필 방향이다. 내부 표현을 복사하지 말고 고객이 자기 삶에서 이해하고 실행할 수 있는 말로 캐릭터 본인이 다시 해석해 쓴다.'
  });
}

function validateManuscript(c, value) {
  const failures=[];
  if (!value || !Array.isArray(value.sections) || value.sections.length!==7) return ['manuscript:chapter-count'];
  for (let i=0;i<7;i++) {
    const s=value.sections[i], expected=c.chapters[i];
    if (!s || s.id!==expected[0]) { failures.push('manuscript:'+expected[0]+':order'); continue; }
    if (typeof s.title!=='string' || s.title.trim().length<3) failures.push(s.id+':title');
    if (!Array.isArray(s.paragraphs) || s.paragraphs.length<2 || s.paragraphs.length>5 ||
        s.paragraphs.some((p)=>typeof p!=='string'||p.trim().length<25)) failures.push(s.id+':paragraphs');
    const body=s.title+' '+(s.paragraphs??[]).join(' ');
    if (/(?:다만|이 사람|명식|원국|천간|십신|십성|편인|편관|식상|재성|통관|조후|병약|대운|세운|월운|신미|병오|기해|경자|관인|살인|생조|투출|통근|지장간|국소|유보|미확정|불성립|조건부|기능|판정|근거|해당|자료 수용|표현·산출|장기 작용|결속|독립 장기 시간 기록|확인됩니다|확인되지 않습니다|기록되어 있습니다|불확실|명리 구조|원국 구조|대립 구조|통관 구조|(?:^|[\s,·/])지지(?:의|는|이|가|을|를|에|에서|으로|와|과|도|만|기운|작용)?(?=$|[\s,·/]))/u.test(body)) failures.push(s.id+':editorial-language');
    if (/(?:예측하지 않습니다|단정하지 않습니다|확정할 수 없습니다|말할 수 없습니다)/u.test(body)) failures.push(s.id+':disclaimer');
  }
  const body=value.sections.map((s)=>s.title+' '+(s.paragraphs??[]).join(' ')).join('\n');
  if (body.length<2000) failures.push('manuscript:too-short');
  if (body.length>6500) failures.push('manuscript:too-long');
  for (const term of ['확인됩니다','기능','구조','유보']) {
    const count=(body.match(new RegExp(term,'gu'))??[]).length;
    if (count>=8) failures.push('manuscript:repeated-'+term);
  }
  return [...new Set(failures)];
}

const cases=data.cases.map((c)=>{
  const runtime=runtimeFor(c.character);
  const chapterSpec=c.chapters.map(([id,refs,goal])=>({id,evidenceIds:refs.split(' '),goal}));
  for (const ch of chapterSpec) for (const ref of ch.evidenceIds) if (!c.facts.some((f)=>f.id===ref)) throw new Error('UNKNOWN_EVIDENCE:'+ref);
  const stage1User=JSON.stringify({
    product:c.product,period:data.period,facts:c.facts,chapters:chapterSpec,
    outputShape:{chapters:chapterSpec.map((x)=>({
      id:x.id,coreReading:'...',personalMeaning:'...',usefulSide:'...',
      pressurePoint:'...',timing:null,nextAction:'...'
    }))}
  });
  const stage1Reserve=reserveFor(stage1System,stage1User,stage1MaxTokens);
  const stage2System=[
    stage2Common,
    '실제 승인 런타임 인격 자료(JSON):',
    JSON.stringify(runtime),
    '이번 해설서에 적용할 사용자 확정 화법:',
    ownerVoiceOverrides[c.character]
  ].join('\n\n');
  return {...c,runtime,chapterSpec,stage1User,stage1Reserve,stage2System};
});

const resumeSources={
  mira:{runId:'47776235806',sourceHash:'2ed5c7f135fee5c01689aedbc910a72b687734c7332219455a1fcb4e51b353d7'},
  taegyeom:{runId:'47777177939',sourceHash:'c2b7dd7167ba372d159e5b7fc82ebdf25ee1ad3dab859afda6f8a5d5b957ee3a'}
};
function loadResumeBrief(c) {
  const expected=resumeSources[c.character];
  if (!expected || c.hash!==expected.sourceHash) throw new Error('RESUME_SOURCE_HASH_MISMATCH:'+c.character);
  if (data.engineCommit!=='1645af4aa896337d53aab88da3ff325182b4a9e0') throw new Error('RESUME_ENGINE_COMMIT_MISMATCH');
  const dir=process.env.RESUME_DIR;
  if (!dir) throw new Error('RESUME_DIR_MISSING');
  const file=path.join(dir,c.character,'character-two-stage-20261207.jsonl');
  const entries=fs.readFileSync(file,'utf8').split(/\r?\n/u).filter(Boolean).map((line)=>JSON.parse(line));
  const start=entries.find((entry)=>entry.kind==='start');
  const interpretation=entries.find((entry)=>entry.kind==='interpretation'&&entry.character===c.character);
  if (!start || String(start.runId)!==expected.runId || start.engineCommit!==data.engineCommit || start.syntheticOnly!==true) throw new Error('RESUME_RUN_IDENTITY_MISMATCH:'+c.character);
  if (!interpretation || interpretation.model!==model || (interpretation.failures??[]).length) throw new Error('RESUME_BRIEF_NOT_VALIDATED:'+c.character);
  return prepareBrief(c,interpretation.content);
}
const resumedBriefs=resumeStage2?Object.fromEntries(cases.map((c)=>[c.character,loadResumeBrief(c)])):null;

let estimatedTotal=0;
for (const c of cases) {
  const stage2User=resumeStage2
    ? makeStage2User(c,resumedBriefs[c.character])
    : JSON.stringify({
        product:c.product,period:data.period,chapters:c.chapterSpec,
        interpretationBrief:'[plain-language semantic brief]',
        instruction:'각 챕터의 해석 설계는 집필 방향이다. 문장을 복사하지 말고 캐릭터 자신의 판단과 말로 완성한다.'
      });
  estimatedTotal+=(resumeStage2?0:c.stage1Reserve)+reserveFor(c.stage2System,stage2User,stage2MaxTokens);
}
const offline={
  status:'pass',model,engineCommit:data.engineCommit,resumeStage2,stage1Skipped:resumeStage2,
  cases:cases.map((c)=>({
    character:c.character,sourceHash:c.hash,runtimeLoaded:true,
    runtimeSpeech:c.runtime.speech.register,stage1MaxTokens,stage2MaxTokens,
    chapterCount:c.chapterSpec.length
  })),
  estimatedMaxCostUsd:Number(estimatedTotal.toFixed(6)),previousApiSpendUsd:priorPilotSpendUsd,totalPilotBudgetUsd,remainingBudgetUsd:totalBudget
};
if (estimatedTotal>totalBudget) throw new Error('COST_RESERVE_EXCEEDS_BUDGET:'+estimatedTotal);
console.log(JSON.stringify({offline,runtimeOverrides:['mira','taegyeom']}));
if (!process.argv.includes('--live')) process.exit(0);

if (process.env.GITHUB_ACTIONS!=='true' || process.env.GITHUB_REF!=='refs/heads/main' ||
    process.env.GITHUB_RUN_ATTEMPT!=='1' || process.env.GITHUB_ACTOR!=='gycha0109-beep' ||
    process.env.MYEONGHA_APPROVAL!=='true' || !process.env.OPENROUTER_API_KEY) {
  throw new Error('LIVE_AUTHORITY_HOLD');
}

const temp=process.env.RUNNER_TEMP;
const jsonlPath=path.join(temp,'character-two-stage-20261207.jsonl');
const outputDir=path.join(temp,'character-two-stage-html');
fs.mkdirSync(outputDir,{recursive:false});
const fd=fs.openSync(jsonlPath,'wx');
const log=(entry)=>{fs.writeSync(fd,JSON.stringify(entry)+'\n');fs.fsyncSync(fd);};
const headers={Authorization:'Bearer '+process.env.OPENROUTER_API_KEY,'Content-Type':'application/json'};
let baselineKeyUsage=null;
let actualTotal=0;

function extractText(value) {
  if (typeof value==='string') return value;
  if (Array.isArray(value)) {
    const parts=value.map((part)=>typeof part==='string'?part:(part&&typeof part.text==='string'?part.text:(part&&typeof part.content==='string'?part.content:''))).filter(Boolean);
    return parts.length?parts.join('\n'):null;
  }
  if (value&&typeof value==='object') {
    for (const key of ['text','content','output_text']) if (typeof value[key]==='string') return value[key];
    if (Array.isArray(value.parts)) return extractText(value.parts);
    return JSON.stringify(value);
  }
  return null;
}
function parseJson(content) {
  try { return JSON.parse(content); }
  catch {
    const lines=String(content).trim().split(/\r?\n/);
    const fence=String.fromCharCode(96).repeat(3);
    if ((lines[0]!==fence && lines[0]!==fence+'json') || lines.at(-1)!==fence) throw new Error('JSON_PARSE_FAILED');
    return JSON.parse(lines.slice(1,-1).join('\n'));
  }
}

async function callModel(character,stage,system,user,maxTokens,temperature,reserve) {
  const started=Date.now();
  const response=await fetch('https://openrouter.ai/api/v1/chat/completions',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),headers,
    body:JSON.stringify({
      model,messages:[{role:'system',content:system},{role:'user',content:user}],
      max_tokens:maxTokens,temperature,stream:false,usage:{include:true},response_format:{type:'json_object'},reasoning:{enabled:false},
      provider:{max_price:{prompt:0.30,completion:1.20},allow_fallbacks:true,require_parameters:true,data_collection:'deny',zdr:true}
    })
  });
  if (!response.ok) {
    log({kind:'api-http-error',character,stage,status:response.status,elapsedMs:Date.now()-started});
    throw new Error(stage+'_HTTP_'+response.status);
  }
  const payload=await response.json();
  const choice=payload.choices?.[0];
  const rawContent=choice?.message?.content;
  const content=extractText(rawContent);
  const cost=payload.usage?.cost;
  if (typeof cost==='number'&&Number.isFinite(cost)&&cost>=0) actualTotal+=cost;
  log({kind:'api-response-meta',character,stage,model:payload.model,provider:payload.provider,requestId:payload.id,finishReason:choice?.finish_reason,usage:payload.usage,cost,contentType:typeof rawContent,contentKeys:rawContent&&typeof rawContent==='object'?Object.keys(rawContent):null,contentLength:typeof content==='string'?content.length:null,contentPreview:typeof content==='string'?content.slice(0,700):null,elapsedMs:Date.now()-started});
  if (actualTotal>totalBudget) throw new Error('TOTAL_COST_HOLD');
  if (payload.model!==model) throw new Error(stage+'_MODEL_MISMATCH:'+String(payload.model));
  if (typeof content!=='string'||!content.trim()) throw new Error(stage+'_EMPTY_CONTENT');
  if (choice.finish_reason!=='stop') {
    if (choice.finish_reason!=='length') throw new Error(stage+'_FINISH_REASON:'+String(choice.finish_reason));
    try { parseJson(content); } catch { throw new Error(stage+'_TRUNCATED_OUTPUT'); }
  }
  if (typeof cost!=='number'||!Number.isFinite(cost)||cost<0||cost>reserve) throw new Error(stage+'_COST_HOLD');
  return {content,usage:payload.usage,provider:payload.provider,requestId:payload.id,elapsedMs:Date.now()-started,cost};
}
function esc(value) {
  return String(value).replace(/[&<>"']/gu,(ch)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}

function makeHtml(c,manuscript,totalCost) {
  const portraitName=c.character==='mira'?'mira-portrait-v2.webp':'taegyeom-portrait-v2.webp';
  const portraitPath=path.join(root,'apps/web/assets/characters',portraitName);
  const portrait=fs.existsSync(portraitPath)?'data:image/webp;base64,'+fs.readFileSync(portraitPath).toString('base64'):'';
  const sections=manuscript.sections.map((s,i)=>{
    return '<section class="chapter" id="'+esc(s.id)+'"><div class="chapter-index">CHAPTER '+String(i+1).padStart(2,'0')+'</div><h2>'+esc(s.title)+'</h2>'+
      s.paragraphs.map((p)=>'<p>'+esc(p)+'</p>').join('\n')+'</section>';
  }).join('\n');
  const contents=manuscript.sections.map((s)=>'<li>'+esc(s.title)+'</li>').join('');
  const portraitHtml=portrait?'<img class="portrait" alt="" src="'+portrait+'">':'';
  const accent=c.character==='mira'?'#536b64':'#8b6b43';
  return [
    '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>'+esc(c.name)+'의 '+esc(c.product)+'</title><style>',
    ':root{color-scheme:light;--ink:#24231f;--muted:#77736b;--line:#e7e1d8;--paper:#fbfaf7;--accent:'+accent+'}',
    '*{box-sizing:border-box}body{margin:0;background:#efede8;color:var(--ink);font-family:Pretendard,"Noto Sans KR",system-ui,sans-serif;line-height:1.85}',
    '.page{max-width:900px;margin:36px auto;background:var(--paper);box-shadow:0 12px 50px #24231f14}',
    '.hero{padding:56px 64px 48px;background:linear-gradient(135deg,#f6f2eb,#e9e5dc);position:relative;overflow:hidden}',
    '.kicker{font-size:11px;letter-spacing:.22em;color:var(--accent);font-weight:700}.hero h1{font-family:"Noto Serif KR",serif;font-size:clamp(32px,5vw,48px);font-weight:600;letter-spacing:-.05em;line-height:1.25;margin:20px 0 10px}.subtitle{color:var(--muted);font-size:14px}',
    '.portrait{position:absolute;right:38px;bottom:0;width:180px;height:220px;object-fit:contain;object-position:bottom;opacity:.92}',
    '.intro{padding:26px 64px;border-bottom:1px solid var(--line);font-size:15px;color:#565149}',
    '.contents{padding:26px 64px 10px;border-bottom:1px solid var(--line)}.contents h3{font-size:12px;letter-spacing:.15em;color:var(--muted);margin:0 0 12px}.contents ol{margin:0;padding-left:20px;display:grid;grid-template-columns:1fr 1fr;gap:6px 28px;font-size:13px}',
    '.chapter{padding:46px 64px 42px;border-bottom:1px solid var(--line)}.chapter-index{font-size:10px;letter-spacing:.2em;color:var(--accent);font-weight:700}.chapter h2{font-family:"Noto Serif KR",serif;font-size:25px;line-height:1.4;letter-spacing:-.04em;margin:10px 0 24px}.chapter p{font-size:16px;line-height:2.05;letter-spacing:-.015em;margin:0 0 17px;word-break:keep-all}.chapter p:last-child{margin-bottom:0}',
    '.footer{padding:24px 64px;color:var(--muted);font-size:11px}',
    '@media(max-width:700px){.page{margin:0;box-shadow:none}.hero{padding:42px 25px 35px}.portrait{right:8px;width:115px;height:150px;opacity:.55}.hero h1{max-width:70%}.intro,.contents,.chapter,.footer{padding-left:25px;padding-right:25px}.chapter{padding-top:34px;padding-bottom:32px}.chapter h2{font-size:22px}.chapter p{font-size:15px}.contents ol{grid-template-columns:1fr}}',
    '@media print{body{background:white}.page{margin:0;box-shadow:none;max-width:none}.chapter{break-inside:avoid}.hero{print-color-adjust:exact}}',
    '</style></head><body><main class="page">',
    '<header class="hero"><div class="kicker">MYEONGHA · PERSONAL READING</div><h1>'+esc(c.name)+'의<br>'+esc(c.product)+'</h1><div class="subtitle">당신의 흐름을 일곱 장으로 읽습니다</div>'+portraitHtml+'</header>',
    '<div class="intro">명식에서 읽을 수 있는 개인의 성향과 시기별 흐름을 바탕으로, 지금 삶에서 무엇을 살피고 어떻게 선택할지 풀어낸 글입니다.</div>',
    '<nav class="contents"><h3>CONTENTS</h3><ol>'+contents+'</ol></nav>',
    sections,
    '<footer class="footer">명하 · '+esc(c.name)+' · '+esc(c.product)+' · 생성 비용 USD '+totalCost.toFixed(6)+'</footer>',
    '</main></body></html>'
  ].join('\n');
}

async function recordKeyUsageAfter() {
  try {
    const after=await fetch('https://openrouter.ai/api/v1/key',{headers:{Authorization:headers.Authorization},signal:AbortSignal.timeout(10000),redirect:'error'});
    if(after.ok){
      const d=(await after.json()).data;
      log({kind:'key-usage-after',baselineKeyUsage,finalKeyUsage:d.usage??null,observedDelta:typeof d.usage==='number'&&typeof baselineKeyUsage==='number'?d.usage-baselineKeyUsage:null,limitRemaining:d.limit_remaining??null});
    } else { log({kind:"key-usage-after-error",status:after.status}); }
  } catch { log({kind:"key-usage-after-error"}); }
}

try {
  const keyResponse=await fetch('https://openrouter.ai/api/v1/key',{headers:{Authorization:headers.Authorization},signal:AbortSignal.timeout(15000),redirect:'error'});
  if (!keyResponse.ok) throw new Error('OPENROUTER_KEY_STATUS_'+keyResponse.status);
  const keyData=(await keyResponse.json()).data;
  baselineKeyUsage=typeof keyData.usage==='number'?keyData.usage:null;
  if (!(keyData.limit_remaining===null || (typeof keyData.limit_remaining==='number'&&keyData.limit_remaining>=estimatedTotal))) throw new Error('OPENROUTER_BALANCE_HOLD');
  log({kind:'start',runId:process.env.GITHUB_RUN_ID,syntheticOnly:true,model,engineCommit:data.engineCommit,estimatedMaxCostUsd:estimatedTotal,previousApiSpendUsd:priorPilotSpendUsd,totalPilotBudgetUsd,remainingBudgetUsd:totalBudget,baselineKeyUsage,resumeStage2,resumeSources:resumeStage2?resumeSources:null});

  const completedHtml=[];
  const characterFailures=[];
  for (const c of cases) {
    try {
      let brief;
      let stage1Cost=0;
      if (resumeStage2) {
        brief=JSON.parse(JSON.stringify(resumedBriefs[c.character]));
        log({kind:'interpretation-reused',character:c.character,sourceRunId:resumeSources[c.character].runId,sourceHash:c.hash,engineCommit:data.engineCommit,chapterCount:brief.chapters.length});
      } else {
        const stage1=await callModel(c.character,'interpretation',stage1System,c.stage1User,stage1MaxTokens,0.2,c.stage1Reserve);
        const rawBrief=parseJson(stage1.content);
        const briefFailures=validateBriefs(c,rawBrief);
        log({kind:'interpretation',character:c.character,model,provider:stage1.provider,requestId:stage1.requestId,usage:stage1.usage,cost:stage1.cost,elapsedMs:stage1.elapsedMs,inputHash:sha(stage1System+'\n'+c.stage1User),content:rawBrief,failures:briefFailures});
        if (briefFailures.length) {
          characterFailures.push({character:c.character,stage:'interpretation',failures:briefFailures});
          log({kind:'character-quality-hold',character:c.character,stage:'interpretation',failures:briefFailures});
          continue;
        }
        brief=prepareBrief(c,rawBrief);
        stage1Cost=stage1.cost;
      }
      const stage2User=makeStage2User(c,brief);
      const stage2Reserve=reserveFor(c.stage2System,stage2User,stage2MaxTokens);
      const stage2=await callModel(c.character,'character-writing',c.stage2System,stage2User,stage2MaxTokens,0.72,stage2Reserve);
      const manuscript=parseJson(stage2.content);
      if (Array.isArray(manuscript.sections)) for (let i=0;i<manuscript.sections.length;i++) {
        if (manuscript.sections[i] && typeof manuscript.sections[i]==='object') manuscript.sections[i].evidenceIds=c.chapters[i][1].split(' ');
      }
      const failures=validateManuscript(c,manuscript);
      const body=manuscript.sections.map((s)=>s.title+'\n'+s.paragraphs.join('\n')).join('\n\n');
      log({kind:'manuscript',character:c.character,model,provider:stage2.provider,requestId:stage2.requestId,usage:stage2.usage,cost:stage2.cost,elapsedMs:stage2.elapsedMs,inputHash:sha(c.stage2System+'\n'+stage2User),content:manuscript,failures,characters:body.length,interpretationCost:stage1Cost,combinedCost:stage1Cost+stage2.cost,interpretationReused:resumeStage2});
      if (failures.length) {
        characterFailures.push({character:c.character,stage:'manuscript',failures});
        log({kind:'character-quality-hold',character:c.character,stage:'manuscript',failures});
        continue;
      }
      const htmlName=c.character+'-two-stage.html';
      fs.writeFileSync(path.join(outputDir,htmlName),makeHtml(c,manuscript,stage1Cost+stage2.cost),{flag:'wx'});
      completedHtml.push(htmlName);
      log({kind:'character-complete',character:c.character,html:htmlName,combinedCost:stage1Cost+stage2.cost});
    } catch (error) {
      const message=String(error?.message??'UNKNOWN');
      log({kind:'character-failed',character:c.character,error:message});
      characterFailures.push({character:c.character,stage:'generation',error:message});
      if (message.includes('TOTAL_COST_HOLD')) throw error;
      continue;
    }
  }
  log({kind:characterFailures.length?'partial':'complete',actualTotalCostUsd:actualTotal,estimatedMaxCostUsd:estimatedTotal,htmlFiles:completedHtml,characterFailures});
  await recordKeyUsageAfter();
  if (characterFailures.length) process.exitCode=1;
} catch (error) {
  log({kind:'aborted',error:String(error?.message??'UNKNOWN')});
  await recordKeyUsageAfter();
  process.exitCode=1;
} finally {
  fs.closeSync(fd);
}
