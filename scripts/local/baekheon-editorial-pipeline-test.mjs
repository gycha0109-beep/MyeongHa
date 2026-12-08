import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
export const VERSION='baekheon-editorial-test-v2';
export const sha=v=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex');
const ko={year:'연주',month:'월주',day:'일주',hour:'시주'};
const unique=a=>[...new Set(a)];
export function selectEditorialFacts(source){
 assert.equal(source.syntheticOnly,true);
 assert.equal(source.engineCommit,'1645af4aa896337d53aab88da3ff325182b4a9e0');
 assert.equal(source.providerCalls,0);
 assert.equal(source.period.monthCount,1);
 const rows=Object.entries(source.values);
 const find=(path,pred=()=>true)=>{const a=rows.filter(([,r])=>r.ref.path.join('.')===path&&pred(r));assert.equal(a.length,1,'verified field missing or ambiguous');return a[0]};
 const [occId,occ]=find('value.occurrences');
 const [funId,fun]=find('value.functions');
 const [generalId,general]=find('',r=>r.metadata.subject==='general'&&Array.isArray(r.value.value?.occurrences));
 const [findingId,findings]=find('findings');
 const [temporalId,temporal]=find('value.temporal');
 const [manageId,manage]=find('',r=>r.metadata.subject==='wealth.manage');
 const cards=[],audit={};
 const add=(id,text,ref,selector)=>{assert.ok(text&&selector);cards.push({id,text});audit[id]={ref,selector};};
 const positions=occ.value.map(o=>ko[o.slot]+' 천간 '+o.stem+'('+o.tenGod+')');
 assert.ok(positions.length);
 add('F1','원국에서 재물 분야에 연결된 천간의 위치: '+positions.join(', ')+'.',occId,'value.occurrences');
 const cops=general.value.value.occurrences.filter(x=>x.channel==='hidden');
 const groups=new Map();
 for(const o of cops){const key=o.stem+'('+o.tenGod+')';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(ko[o.slot]);}
 add('F2','지장간의 배치: '+[...groups].map(([k,v])=>k+' — '+unique(v).join('·')).join('; ')+'.',generalId,'value.occurrences[hidden]');
 const strong=fun.value.filter(f=>f.strength.some(s=>s.state==='effective'&&s.roots.length));
 assert.ok(strong.length);
 add('F3',strong.map(f=>ko[f.occurrence.slot]+' '+f.occurrence.stem+' '+f.occurrence.tenGod+'은 '+f.strength.filter(s=>s.state==='effective').map(s=>'왕상 기세 '+s.phase+', 유효 근 '+s.roots.map(x=>ko[x]).join('·')).join('; ')).join('. ')+'.',funId,'value.functions[strength.effective]');
 const working=manage.value.functions.filter(f=>f.state==='working');
 assert.ok(working.length);
 add('F4','재산 관리와 연결되는 실제 국소 기능: '+working.map(f=>f.position+' (유효 근 '+f.roots.map(x=>ko[x]).join('·')+')').join('; ')+'.',manageId,'functions[state=working]');
 const confirmed=fun.value.flatMap(f=>f.methodPaths.filter(p=>p.state==='effective'&&p.certainty==='confirmed'&&p.direction==='favorable'&&p.method==='tongguan').map(p=>({f,p})));
 assert.ok(confirmed.length);
 const bridge=unique(confirmed.map(({f,p})=>ko[f.occurrence.slot]+' '+f.occurrence.stem+' '+f.occurrence.tenGod+': '+p.action+' '+p.conditions.join('; ')));
 add('F5',bridge.join(' '),funId,'value.functions[confirmed favorable tongguan]');
 const warmth=unique(fun.value.flatMap(f=>f.methodPaths.filter(p=>p.state==='effective'&&p.certainty==='confirmed'&&p.direction==='favorable'&&p.method==='tiaohou').map(p=>ko[f.occurrence.slot]+' '+f.occurrence.stem+' '+f.occurrence.tenGod)));
 assert.ok(warmth.length);
 add('F6','조후에서 따뜻하게 하는 작용: '+warmth.join('·')+'.',funId,'value.functions[confirmed favorable tiaohou]');
 // The condition itself is preserved; do not promote it to an unconditional verdict.
 const pressure=fun.value.flatMap(f=>f.methodPaths.filter(p=>p.state==='effective'&&p.certainty==='conditional'&&p.direction==='counterevidence'&&p.method==='bingyak'&&p.conditions.some(x=>x.includes('복수의 제어'))).map(p=>({f,p})));
 assert.ok(pressure.length);
 const groups2=unique(pressure.map(({f})=>ko[f.occurrence.slot]+' '+f.occurrence.stem));
 add('F7','병약의 조건부 작용: '+groups2.join('·')+'의 목 경로가 작용하고 월령 근거가 연결되며 여러 제어 경로가 겹칠 때, 지장간 토의 유지·통근·노출이 제한된다. 목극토의 조건과 결과를 함께 설명한다.',funId,'value.functions[conditional counterevidence bingyak with overlapping controls]');
 const resource=findings.value.find(x=>x.id==='resource'&&x.state==='established'&&x.evidence.claimIds.length);
 assert.ok(resource);
 add('F8','투자 성향에서 수용·준비의 개별 기능이 성립한다. 자원 준비는 월주 병화 편인의 기능과 연결된다.',findingId,'findings[id=resource,state=established]');
 const absence=findings.value.find(x=>x.id==='wealth'&&x.state==='not_established'&&x.reason==='해당 원국 발생 위치가 관찰되지 않습니다.');
 if(absence)add('F9','투자 성향의 자원 운용에 해당하는 원국 발생 위치가 관찰되지 않는다. 이는 원국 배치에 대한 판단이다.',findingId,'findings[id=wealth,state=not_established,occurrence absent]');
 const periods=temporal.value.periods;
 const dayun=periods.find(p=>p.kind==='dayun'),year=periods.find(p=>p.kind==='annual');
 assert.ok(dayun&&year);
 const fmt=v=>new Date(new Date(v).getTime()+9*3600000).toISOString().slice(0,10);
 const frames=source.frames.scenarios;assert.equal(frames.length,1);
 const layers=frames[0].primaryFrames.flatMap(f=>f.layers);
 const lday=layers.find(l=>l.kind==='dayun'),lyear=layers.find(l=>l.kind==='annual');
 assert.equal(lday.pillar,dayun.pillar);assert.equal(lyear.pillar,year.pillar);
 add('F10','현재 대운 '+lday.pillar+'('+fmt(lday.start)+'~'+fmt(lday.endExclusive)+', 한국 시간). 세운 '+lyear.pillar+'.',temporalId,'value.temporal.periods + signed periodFrames dayun/annual');
 const confirmedDay=dayun.independent.filter(r=>r.certainty==='confirmed'&&r.state==='maintained'&&r.recordKey.includes('medicine_state'));
 assert.ok(confirmedDay.length);
 const meds=general.value.value.medicines;
 const retained=confirmedDay.map(r=>{const id=JSON.parse(r.recordKey)[2];const m=meds.find(x=>x.id===id&&x.state==='effective');assert.ok(m);return m});
 add('F11','독립 '+dayun.pillar+' 대운에서는 화의 병약 보완 기능이 유지된다: '+retained.map(m=>m.explanation).join('; ')+'. 원국에서 이 작용의 실제 발현은 투출·통근 및 대상까지의 연결 조건에 따른다.',temporalId,'dayun confirmed maintained medicine_state joined to general effective medicines');
 audit.F11.joinedRefs=[generalId];
 const months=frames[0].primaryFrames.map(f=>({month:f.layers.find(x=>x.kind==='monthly'),start:f.start,end:f.endExclusive}));
 assert.ok(months.every(x=>x.month));
 const localDate=fmt;
 add('F12','2026년 12월 월운: '+months.map(x=>x.month.pillar+'('+localDate(x.start)+'~'+localDate(x.end)+' 경계)').join(', ')+'. '+localDate(months[1].start)+' 월운 전환.',temporalId,'signed periodFrames primaryFrames monthly');
 const after=periods.find(p=>p.kind==='monthly'&&p.pillar===months[1].month.pillar);
 const mediation=p=>p.independent.filter(r=>r.state==='maintained'&&r.certainty==='confirmed'&&r.recordKey.includes('tongguan')&&r.recordKey.includes('mediation:'));
 const annualPaths=mediation(year),monthPaths=mediation(after);
 assert.ok(annualPaths.length&&monthPaths.length);
 const relation=unique(monthPaths.map(r=>JSON.parse(r.recordKey)[3]));
 assert.ok(relation.every(k=>/wood_earth:.*:갑:day:visible_stem:무/.test(k)));
 add('F13','일간 무토와 연주·시주의 갑목 사이를 월주 병화가 이어 주는 통관 작용은 병오 세운 및 경자 월운에서 유지된다. 갑목에서 병화, 병화에서 무토로 이어지는 목생화·화생토의 연결이다.',temporalId,'annual and monthly confirmed maintained tongguan mediation; natal confirmed F5');
 audit.F13.joinedRefs=[funId];
 const chapters=[
 {id:'overview',title:'재물운의 큰 줄기',facts:['F1','F3','F4','F8']},
 {id:'natal',title:'타고난 재물의 구조',facts:['F1','F2','F3','F4','F9']},
 {id:'strengths',title:'강점과 재물 관리의 조건',facts:['F4','F5','F7','F8']},
 {id:'interactions',title:'재물을 움직이는 기운의 관계',facts:['F3','F5','F6','F7']},
 {id:'dayun',title:'긴 시간의 재물 흐름',facts:['F10','F11','F5','F13']},
 {id:'period',title:'2026년 12월의 흐름',facts:['F10','F12','F13']},
 {id:'guidance',title:'백헌이 권하는 재물의 원칙',facts:['F4','F5','F7','F8','F9']}
 ];
 for(const c of chapters)assert.ok(c.facts.every(x=>audit[x]));
 return {cards,chapters,audit,sourceHash:sha(source),archiveHash:source.archiveHash};
}
export const BANNED=/(?:검증용|연구용|공식 발급|상품 출시|판매 가능|엔진|원본 판정|근거 번호|근거 부족|판정 유보|판단을 유보|미확정|미확인|확인되지 않|확정되지 않|단정하지 않|예측하지 않|판정하지 않|판단하지 않|보장하지 않|해석 범위|지원 범위|자료상|조건부 판단|국소 확인|자료에 따르면|다만|[FE][0-9]{1,3}\b)/u;
export function validateDraft(pack,value){
 assert.equal(Object.keys(value).sort().join(','),'sections');
 assert.equal(value.sections.length,pack.chapters.length);
 for(const [i,s] of value.sections.entries()){
  const c=pack.chapters[i];
  assert.equal(s.id,c.id);
  assert.deepEqual(Object.keys(s).sort(),['id','paragraphs']);
  assert.ok(Array.isArray(s.paragraphs)&&s.paragraphs.length>=2&&s.paragraphs.length<=5);
  const t=s.paragraphs.join('\n');
  assert.ok(s.paragraphs.every(p=>typeof p==='string'&&p.trim().length>=35));
  assert.ok(t.length>=180&&t.length<=1600);
  assert.ok(!BANNED.test(t),'CUSTOMER_COPY_POLICY:'+c.id);
  assert.ok(!/(?:반드시 부자|반드시 돈|수익률\s*\d|매수하|매도하|무조건|평생 가난|질병|진단)/u.test(t),'UNSUPPORTED_PREDICTION');
 }
 return value;
}
