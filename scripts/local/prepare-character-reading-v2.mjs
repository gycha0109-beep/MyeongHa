import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1,SAJU_NARRATIVE_BASE_SECTIONS_V1,getSajuNarrativeCharacterPolicyV1} from '../../dist/packages/domain/src/saju-narrative-product-policy-v1.js';
import {SAJU_EXPERT_V11_PRODUCTS} from '../../dist/packages/domain/src/saju-expert-v11-product-registry.generated.js';

const args=process.argv.slice(2);
if(args.length!==3)throw Error('Usage: node prepare-character-reading-v2.mjs <specialty> <verified synthetic export> <new output path>');
const [specialty,inputPath,outPath]=args;
const profile=SAJU_NARRATIVE_SPECIALTY_PRODUCTS_V1.find(p=>p.specialtyId===specialty);
if(!profile)throw Error('Unknown specialty');
const runtime=getSajuNarrativeCharacterPolicyV1(specialty);
const raw=readFileSync(inputPath);
const d=JSON.parse(raw);
if(d.syntheticOnly!==true||d.providerCalls!==0||!d.engineCommit||!d.archiveHash||!d.receiptHash)throw Error('Expected existing verified synthetic engine export');
const registry=SAJU_EXPERT_V11_PRODUCTS.filter(p=>p.domain===profile.engineDomainId);
const expected=registry.map(p=>p.id);
if(!expected.length||d.panels.length!==expected.length||!expected.every(id=>d.panels.some(p=>p.chapter===id)))throw Error('Incomplete or mismatched engine product chapter set');
const sections=SAJU_NARRATIVE_BASE_SECTIONS_V1;
const ids=Object.keys(d.values);
const aliases=new Map(ids.map((id,i)=>[id,'E'+(i+1)]));
const refs=(list=[])=>list.map(id=>{if(!aliases.has(id))throw Error('Source reference missing');return aliases.get(id)});
const dedup=xs=>[...new Set(xs)];
const panels=d.panels.map(({chapter,panel})=>{
  const row=registry.find(r=>r.id===chapter);
  const visit=p=>({title:p.title,state:p.state,meaningState:p.meaningState,paragraphs:p.paragraphs,sourceIds:refs(p.claims),children:(p.children??[]).map(visit)});
  return {chapter,title:row.title,limit:row.limit,tree:visit(panel)};
});
const sectionPlan=sections.map(s=>{
  const selections=d.sections.map(ch=>{
    const v=ch.sections.find(x=>x.id===s.sectionId);
    if(!v)throw Error('Missing engine section');
    return {chapter:ch.chapter,state:v.state,reason:v.reason,sourceIds:refs(v.sourceFields),contextIds:refs(v.contextRefs),limits:v.limits};
  });
  return {id:s.sectionId,title:s.title,purpose:s.purpose,selections,sourceIds:dedup(selections.flatMap(v=>[...v.sourceIds,...v.contextIds]))};
});
const chronology={
  requestedInterval:d.frames.requestedInterval,
  scenarios:d.frames.scenarios.map(s=>({scenarioRef:s.scenarioRef,frames:s.frames.filter(f=>f.frameRole==='primary').map(f=>({start:f.start,endExclusive:f.endExclusive,layers:f.layers.map(({kind,pillar,start,endExclusive})=>({kind,pillar,start,endExclusive}))}))}))
};
// Project already authored engine meanings, not a second interpretation engine.
// Exact selected fields remain available by ID in the original local archive.
// Explicitly disclose large nested data not sent to the writer.
function project(value){
  if(value===null||typeof value!=='object')return {value,omitted:[]};
  if(Array.isArray(value)){
    const rows=value.map(project);
    return {value:rows.map(r=>r.value),omitted:rows.flatMap((r,i)=>r.omitted.map(p=>i+'.'+p))};
  }
  if(value.value&&typeof value.value==='object'&&'productionAuthority'in value){
    const p=project(value.value);
    return {value:p.value,omitted:p.omitted.map(x=>'value.'+x)};
  }
  const keep=['id','chapterId','title','label','meaning','purpose','state','meaningState','coverage','support','reviewSupport','assessment','paragraphs','holdReasons','boundary','role','scope','stars','palaces','observedPalace','observedStars','channel','factPath','slot','stem','tenGod','occurrence','direction','certainty','conditions','risks','action','method','kind','baseline','actualState','start','endExclusive','period','eventPredictionAuthorized','officialIssueAuthorized','productReleaseAuthorized','researchOnly','requiresCompatibility','unresolved','remaining'];
  const out={},omitted=[];
  for(const [k,v] of Object.entries(value)){
    if(keep.includes(k))out[k]=v;
    else if(k==='evidence'&&Array.isArray(v)){
      out.evidence=v.map(e=>({period:e.period,scenarioRef:e.scenarioRef,recordRefs:e.recordRefs,original:e.original?{native:e.original.native,root:e.original.root}:undefined}));
      omitted.push('evidence.otherMetadata');
    }else omitted.push(k);
  }
  return {value:out,omitted};
}
const records=ids.map(id=>{
  const e=d.values[id],p=project(e.value);
  return {id:aliases.get(id),subject:e.metadata.subject,claimType:e.metadata.claimType,predicate:e.metadata.predicate,meaning:p.value,localOnlyFields:p.omitted};
});
const voice={
  characterId:runtime.characterId,displayName:runtime.displayName,
  speech:runtime.speech,persona:{communication:runtime.persona.communication,cognition:runtime.persona.cognition,emotion:runtime.persona.emotion,conflict:runtime.persona.conflict},
  sajuProfile:runtime.sajuProfile
};
const direction=JSON.parse(readFileSync(new URL('./character-reading-directions-v2.json',import.meta.url),'utf8'))[runtime.characterId]??null;
const packet={version:'character-reading-preparation-v2',syntheticOnly:true,providerCalls:0,
  specialty,character:voice,editorialDirection:direction,
  sections:sectionPlan,productChapters:panels,chronology,records,
  interpretationInstructions:['사주 해석의 정본은 기존 엔진의 판정과 그 범위이다. 생활 상황 예시는 실제 사건으로 만들지 않는다.','일곱 목차를 유지하고 각 목차에서 다른 질문에 답한다. 판정 상태와 시기별 실제 변화를 혼동하지 않는다.','현재 전달되지 않은 하위 자료는 없는 근거라고 해석하지 않는다.'],
  writerInstructions:['캐릭터 본인이 직접 고객에게 말하는 존댓말로 작성한다. 판단 관점과 개성이 표현보다 먼저다.','장별 핵심 의미와 실제 상황에 적용할 수 있는 설명을 충분히 전개한다. 내부 연구 상태를 낭독하지 않는다.','확정되지 않은 능력이나 인물 정보, 사건, 날짜를 지어내지 않는다. 다만이라는 표현은 사용하지 않는다.','자동 문장 검수나 챕터 삭제를 수행하지 않는다.'],
  authority:{researchOnly:true,officialIssueAuthorized:false,productReleaseAuthorized:false,maySell:false},
  localTrace:{engineCommit:d.engineCommit,archiveHash:d.archiveHash,receiptHash:d.receiptHash,inputSha256:createHash('sha256').update(raw).digest('hex'),aliasToOriginal:Object.fromEntries([...aliases].map(([k,v])=>[v,k]))}
};
if(existsSync(outPath))throw Error('Preserve existing output');
mkdirSync(dirname(resolve(outPath)),{recursive:true});
writeFileSync(outPath,JSON.stringify(packet,null,2),{flag:'wx'});
console.log(JSON.stringify({specialty,character:runtime.characterId,sections:sections.length,productChapters:panels.length,records:records.length,primaryFrames:chronology.scenarios.flatMap(s=>s.frames).length,recordsWithLocalOnlyFields:records.filter(r=>r.localOnlyFields.length).length,bytes:Buffer.byteLength(JSON.stringify(packet)),providerCalls:0,outPath}));
