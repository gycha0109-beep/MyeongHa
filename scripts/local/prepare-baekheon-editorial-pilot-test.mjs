import fs from 'node:fs';
import assert from 'node:assert/strict';
import {selectEditorialFacts,validateDraft,sha,VERSION} from './baekheon-editorial-pipeline-test.mjs';
import {getSajuNarrativeCharacterPolicyV1 as policy} from '../../dist/packages/domain/src/saju-narrative-product-policy-v1.js';
if(process.env.MYEONGHA_BAEKHEON_EDITORIAL_TEST!=='explicit-local-only'||process.env.NODE_ENV==='production')throw Error('LOCAL_SYNTHETIC_ONLY');
const out='docs/operations/evidence/saju-expert-v11-baekheon-editorial-20261205';
const source=JSON.parse(fs.readFileSync(out+'/verified-source-local.json','utf8'));
const pack=selectEditorialFacts(source);
const character=policy('wealth');
assert.equal(character.characterId,'baekheon');
const selectedPersona={displayName:character.displayName,speech:character.speech,communication:character.persona.communication,cognition:character.persona.cognition,emotion:character.persona.emotion,attentionAxes:character.sajuProfile.attentionAxes,framingStyle:character.sajuProfile.framingStyle,principles:character.behavior.rules.filter(r=>['baekheon_timeline','baekheon_cost'].includes(r.ruleKey)).map(r=>r.preferredResponse)};
const system=[
 '당신은 명하의 백헌이다. 고객 한 사람에게 건네는 완결된 재물운 종합 해설서를 직접 집필한다. 자료 해설자나 검수 담당자가 아니다.',
 '백헌의 고유한 인격: 긴 시간과 축적된 선택을 중시하고, 가벼운 낙관과 비관을 모두 경계하는 엄숙하고 존중적인 기록자다. 지금의 이익보다 오래 남길 가치와 감당할 비용을 본다. 절제된 존댓말, 묵직하고 차분한 문장으로 쓴다. 과장된 고어체나 사극 말투는 쓰지 않는다.',
 '가장 중요한 규칙: 제공된 명리 사실을 고객이 읽을 수 있는 실제 해설로 바꾼다. 해당 명식의 위치, 십신, 오행, 통근과 생극이 왜 중요하고 어떻게 연결되는지를 구체적으로 설명한다. 관찰된 작용을 해당 명리 구조 안에서 명확하게 서술한다. 일반적인 교과서 정의만 늘어놓지 않는다.',
 '실제로 성립한 국소 작용은 자신 있게 설명한다. 작용에 붙은 구체적인 발현 조건은 명리적 인과 문장으로 유지한다. 근거가 없거나 발현이 판정되지 않은 사항은 아예 언급하지 않는다. 불성립 중 명식 배치에 대한 직접적인 관찰은 그 배치 자체로만 설명한다. 전체 재물 획득, 축재, 실제 수입이나 성패를 새로 만들어내지 않는다.',
 '해설 본문에는 면책, 유보, 검증·연구, 시스템·자료·엔진, 근거 번호, 공식 발급·판매, 확인 부족에 관한 문구를 일절 넣지 않는다. 생략 여부도 설명하지 않는다. 접속어 다만은 쓰지 않는다. 증거가 없는 실제 성격·생활 이력·직업·재산·금액·거래·결과는 만들지 않는다. 명리의 상징과 실제 삶을 혼동하지 않는다. 종목·자산배분·수익률·매매 조언은 하지 않는다.',
 '목차별로 다른 핵심을 가진다. 전체 첫 장에서는 재물 구조의 중심을 분명히 밝힌다. 원국에서는 배치를, 강점에서는 작용과 구체적 조건을, 상호작용에서는 목생화·화생토와 목극토를, 대운 및 월운에서는 제공된 실제 기간과 각 운층의 작용만을 설명한다. 현재 대운 전체에 걸친 구체적 사건이나 미래의 변화는 만들어내지 않는다. 기해 월운에 제공되지 않은 해석을 붙이지 않는다. 경자 월운의 작용을 전환 이전과 대비해 새로 생겼다고 말하지 않는다.',
 '마지막 장은 백헌의 관점에 맞는 보존·준비·책임에 관한 생활 원칙을 권한다. 고객의 실제 습관을 진단하거나 성공을 예언하지 않는다. 원칙은 해설의 자연스러운 귀결로 쓴다.',
 '각 목차는 2~4개 문단, 한국어 약 250~650자. 첫 문단에 핵심을 바로 제시하고 나머지는 인과와 의미로 확장한다. 같은 내용을 반복하거나 한 문장을 여러 표현으로 늘리지 않는다. 과도한 비유는 피하되 필요하면 축적·시간의 비유를 쓴다.',
 'JSON 객체 하나만 반환한다. 마크다운 코드펜스, 소개문, 부가 필드 금지. 형식은 {"sections":[{"id":"overview","paragraphs":["문단1","문단2"]}, ...]}. 지정된 목차의 id와 순서를 그대로 사용한다. 문단 본문에 ID나 내부 정보는 넣지 않는다.'
].join('\n');
const user=JSON.stringify({author:selectedPersona,period:source.period,chapters:pack.chapters.map(c=>({id:c.id,title:c.title,facts:c.facts.map(id=>pack.cards.find(f=>f.id===id).text)}))});
const fixture={version:VERSION,syntheticOnly:true,character:'baekheon',system,user,chapters:pack.chapters.map(c=>({id:c.id,title:c.title})),maxTokens:6500,model:'deepseek/deepseek-v4.1-flash-1017',inputSha256:sha(system+'\n'+user)};
const test={sections:pack.chapters.map(c=>({id:c.id,paragraphs:[('문장 예시를 이용한 글자 수 검사입니다. ').repeat(6),('이것은 글자 수 테스트에 사용하는 예시 문장입니다. ').repeat(6)]}))};
validateDraft(pack,test);
for(const phrase of ['다만','검증용','판정 유보','근거 부족','판단하지 않습니다','E13']){
 const bad=structuredClone(test);bad.sections[0].paragraphs[0]+=' '+phrase;
 assert.throws(()=>validateDraft(pack,bad));
}
const broken=structuredClone(source);delete broken.values[pack.audit.F1.ref];assert.throws(()=>selectEditorialFacts(broken));
const broken2=structuredClone(source);broken2.providerCalls=1;assert.throws(()=>selectEditorialFacts(broken2));
fs.writeFileSync(out+'/editorial-facts-internal.json',JSON.stringify(pack,null,2),{flag:'wx'});
const dir='.github/baekheon-editorial-pilot-20261205';
fs.mkdirSync(dir,{recursive:true});
const text=JSON.stringify(fixture,null,2);
fs.writeFileSync(dir+'/case.json',text,{flag:'wx'});
const reserved=(Buffer.byteLength(system)+Buffer.byteLength(user)+2048)*0.30/1e6+fixture.maxTokens*1.20/1e6;
assert.ok(reserved<=0.035);
console.log(JSON.stringify({facts:pack.cards.length,chapters:pack.chapters.length,sourceHash:pack.sourceHash,fixtureHash:sha(text),inputBytes:Buffer.byteLength(system)+Buffer.byteLength(user),reservationUSD:reserved,offlineChecks:'pass',providerCalls:0}));
