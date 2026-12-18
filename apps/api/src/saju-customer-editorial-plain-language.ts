// Report prose only. The engine payload and cited source IDs are not modified.
export const CUSTOMER_EDITORIAL_PLAIN_LANGUAGE=[
 '독자는 명리 용어를 모르고 이 해설서만 읽는다. 장별 요약, 핵심 문장, 본문, 질문 어디에도 명리 전문 용어와 한자 표기, 계산 과정, 판정 상태를 적지 않는다. 괄호, 각주, 인용문으로도 용어를 노출하지 않는다.',
 '자료의 분류 이름, 달력 주기 번호, 계산 위치는 고객에게 보여 줄 문장이 아니다. 전문 용어를 일대일로 치환하지 말고, 이 해설의 주제에서 무엇이 유리하거나 어렵고 그 이유는 무엇인지 상담하듯 한 문장으로 풀어 쓴다.',
 '예를 들어 근거가 실제로 뒷받침한다면 “새 일에서 돈이 들어올 기회는 있지만, 손에 남기는 건 별개로 봐야 합니다”라고 쓴다. 예시를 다른 사람에게 복사하거나 근거에 없는 사건·시기·개인 사정을 추가하지 않는다.',
 '완성 전에 화면에 보이는 모든 글을 다시 읽고 사주 공부를 해야 뜻을 이해할 수 있는 표현은 문장째 다시 쓴다. 목차 ID·출력 형식·참조한 근거 ID는 그대로 유지한다.',
].join(' ');

const terms=/기근|편재|정재(?=가|는|를|의|성|\s|[).,]|$)|비견(?!하|할|해|했|될|되|될)|겁재|식신|정관(?=이|은|을|의|성|\s|[).,]|$)|편관|정인(?=이|은|을|의|성|\s|[).,]|$)|편인|십신|육친|일간|(?<![\p{L}\p{N}])일지(?=의|가|는|를|에|와|\s|[).,]|$)(?!를\s*(?:쓰|적|작성|기록)|\s*(?:작성|기록|양식))|시주|월주|연주(?=의|가|는|를|\s*\()|년주|원국|격국|용신|희신|기신|조후|통근|투간|투출|지장간|천간|지지(?=\s+(?:합|충|형|해|파|관계|조합)|(?:합충|삼합|육합))|간지|신살|십이운성|상관견관|식상생재|식상|재성|관성|인성(?=\s*(?:합|과다|부족|제어|약화|강화|이\s*(?:들어|약하|강하)))|비겁|편재격|오행|목화토금수|세운(?!\s+(?:계획|기준|목표|원칙|전략|예산|체계|규칙|가설|순서|방향|일정|대책|가이드|운영|우선순위|계약|전제|사업))|월운|대운|합충|형충|삼합|육합|방합|인신충|사해충|을경합|미오합|재성합|[갑을병정무기경신임계][자축인묘진사오미신유술해](?:년|월|일주|시주|합|충|형)|상관(?=격|생재|이\s*(?:들어오|강하|약하)|\s*(?:운|작용|통변|과다)\b)|\p{Script=Han}/u;

export function hasCustomerEditorialJargon(value:string):boolean{
 const normalized=value.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/gu,'');
 // Also catch spacing inserted inside terms that otherwise leak unchanged.
 return terms.test(normalized)||/(?:기\s+근|편\s+재|원\s+국|십\s+신|용\s+신)/u.test(normalized);
}


// This is a model-facing view of approved material, not a new calculation.
// Dates, identifiers, booleans and verification status are not changed.
const evidenceWords:readonly [RegExp,string][]=[
 [/간지/gu,'달력 주기'],
 [/십신\s*조합|십신/gu,'해석에서 함께 보는 역할'],
 [/인신충|사해충/gu,'두 흐름이 서로 부딪히는 관계'],
 [/을경합|미오합/gu,'두 흐름이 서로 맞물리는 관계'],
 [/합충(?:형파해)?/gu,'두 흐름이 맞물리거나 어긋나는 관계'],
 [/재성\s*합/gu,'수입이나 자원을 보는 두 요소가 맞물리는 흐름'],
 [/식상생재/gu,'만들어 낸 결과가 수입으로 이어지는 흐름'],
 [/년주|연주/gu,'성장 배경을 보는 부분'],
 [/월주/gu,'주어진 환경과 역할을 보는 부분'],
 [/일주/gu,'개인의 기본 성향을 보는 부분'],
 [/시주/gu,'활동과 계획이 펼쳐지는 모습을 보는 부분'],
 [/(?<![\p{L}\p{N}])일지(?=의|에|와|가|는|를|\s|[).,]|$)(?!를\s*(?:쓰|적|작성|기록)|\s*(?:작성|기록|양식))/gu,'일상에서 가까운 관계를 보는 부분'],
 [/천간/gu,'겉으로 드러나는 특징'],
 [/지장간/gu,'겉으로 바로 드러나지 않는 특징'],
 [/(?<![\p{L}\p{N}])지지(?=의|에|와|가|는|를|\s|[).,]|$)/gu,'상황의 바탕을 이루는 부분'],
 [/(?:[갑을병정무기경신임계](?:목|화|토|금|수)?\s+)?편재/gu,'스스로 움직여 얻는 외부 자원과 수입 기회'],
 [/(?:[갑을병정무기경신임계](?:목|화|토|금|수)?\s+)?정재/gu,'꾸준히 확보하고 관리하는 자원'],
 [/(?:[갑을병정무기경신임계](?:목|화|토|금|수)?\s+)?편인/gu,'자기 방식으로 자료를 모으고 준비하는 힘'],
 [/(?:[갑을병정무기경신임계](?:목|화|토|금|수)?\s+)?정인/gu,'배움과 준비로 기반을 갖추는 힘'],
 [/겁재|비겁/gu,'다른 사람과 자원이나 권한을 나누거나 경쟁하는 일'],
 [/비견(?!하|할|해|했|되|될)/gu,'자기 기준을 세우고 독립적으로 움직이는 힘'],
 [/식신/gu,'결과를 꾸준히 만들어 내는 힘'],
 [/(?<![\p{L}\p{N}])상관(?=격|이\s|의\s|\s*작용)/gu,'표현하거나 고쳐 나가는 힘'],
 [/식상/gu,'만들고 표현하는 활동'],
 [/정관/gu,'맡은 역할과 약속을 지키는 힘'],
 [/편관/gu,'압박에 대응하고 경계를 세우는 힘'],
 [/재성/gu,'자원과 수입의 흐름'],
 [/관성/gu,'책임과 역할을 맡는 일'],
 [/일간/gu,'이 사람의 기본 성향'],
 [/원국/gu,'태어날 때부터 가진 전체 성향'],
 [/대운/gu,'여러 해에 걸친 큰 흐름'],
 [/세운(?!\s+(?:계획|기준|목표|원칙|전략|예산|체계|규칙|가설|순서|방향|일정|대책|가이드|운영|우선순위|계약|전제|사업))|연운/gu,'해당 해의 흐름'],
 [/월운/gu,'해당 달의 흐름'],
 [/오행/gu,'전체 흐름을 이루는 다섯 가지 요소'],
 [/국소 작용/gu,'이 부분에서 확인되는 영향'],
 [/국소 제약/gu,'이 부분에만 해당하는 제약'],
 [/병약/gu,'제 힘을 온전히 내기 어려운 상태'],
 [/통관 손상/gu,'두 요소를 이어주는 경로가 약해진 상태'],
 [/통관/gu,'두 요소가 서로 이어지는 경로'],
 [/조후/gu,'계절에 따라 달라지는 조건'],
 [/근을 유지/gu,'이 힘의 바탕을 유지'],
 [/통근/gu,'이 힘을 지탱하는 바탕이 있음'],
 [/격국/gu,'전체 성향의 짜임새'],
 [/용신|희신/gu,'균형을 돕는 요소'],
 [/기신/gu,'균형을 더 어렵게 하는 요소'],
];
const cycleName=/^([갑을병정무기경신임계])([자축인묘진사오미신유술해])(?:\s*(년|월))?$/u;
function everydayEvidenceText(s:string,field?:string):string{
 const c=field&&['pillar','sourcePillar'].includes(field)?s.match(cycleName):null;
 if(c)return '달력 주기 '+('갑을병정무기경신임계'.indexOf(c[1]!)+1)+'-'+('자축인묘진사오미신유술해'.indexOf(c[2]!)+1);
 let v=s;
 for(const [term,meaning] of evidenceWords)v=v.replace(term,meaning);
 return v.replace(/([갑을병정무기경신임계])([자축인묘진사오미신유술해])\s*(?:년|월)(?=의|에|로|입|[\s.,)]|$)/gu,(_,a:string,b:string)=>'달력 주기 '+('갑을병정무기경신임계'.indexOf(a)+1)+'-'+('자축인묘진사오미신유술해'.indexOf(b)+1));
}
export function customerEditorialEvidenceView<T>(value:T,field?:string):T{
 if(typeof value==='string')return everydayEvidenceText(value,field) as T;
 if(Array.isArray(value))return value.map(item=>customerEditorialEvidenceView(item,field)) as T;
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,customerEditorialEvidenceView(v,k)])) as T;
 return value;
}
