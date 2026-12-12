import {buildCustomerCharacterFirstPreviewV1} from './saju-customer-character-writing-v1.js';
import {projectCustomerSpecialistPlanV1} from './saju-customer-reading-source-v1.js';
import type {assembleEditorialPlanV2} from './saju-expert-v11-editorial-plan-v2.js';
import {expertV11Digest} from './saju-expert-v11-service-adapter.js';

type Plan=ReturnType<typeof assembleEditorialPlanV2>;
type Row=Record<string,unknown>;
const record=(v:unknown):v is Row=>Boolean(v&&typeof v==='object'&&!Array.isArray(v));
const scalar=(v:unknown)=>v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v);
// First candidate: explicit engine-authored text and structured judgment rows.
// These fields carry meaning, conditions, scope and time; not the full proof graph.
// Unknown fields are counted, not silently certified as covered.
const leaves=new Set([
 'chapterId','domain','purpose','meaningState','state','coverage','support','certainty','direction','status','polarity','predicate',
 'text','paragraphs','meaning','reason','explanation','note','rationale','action','conditions','risks','holds','holdReasons','limits','limit','requiredInputs','neededInputs','requiredContext','contextStatus','contextState',
 'family','position','slot','channel','stem','branch','tenGod','factPath','role','kind','method','target','key','pattern','phase','working','restricted','valid','eligible','dayunKnown','scenarioRef',
 'start','endExclusive','at','scope','pillar','frameId','beforeId','afterId','parentId','layerId','occurrenceKey','periodKey','boundaries','beforeStates','afterStates','causeCodes','causeStatus','causalAttributionAuthorized','sourceOccurrences','requiredOccurrences','exclusiveOccurrence','routeKeys','eventKeys',
 'roots','rootPositions','activeRoots','primaryFactPaths','workingPrimaryPaths','confirmedEdges','unsettledEdges','starWorking','starLimited','palaceWorking','palaceLimited',
 'from','to','balancePending','relation','left','right','observedPeriod','temporalAvailable','jointPeriodJudgment','eventPredictionAuthorized','officialIssueAuthorized'
]);
const containers=new Set([
 'value','assessment','findings','functions','paths','localPaths','methods','methodPaths','rules','relations','contacts','settlements','routes','pairs','pressures','pressureMedicines','diseases','medicines','remedies','connections','controls','finding','occurrence','kinCore','kinObservations','observedStars','observedPalace','meaningSources','contactEffects','verdict','helper','fromOccurrence','toOccurrence','opposing',
 'time','frames','independent','periods','layers','observations','records','changes','episodes','overlays','pendingRecords','pendingChanges','change','record','before','after','axes','edges','careerChains','researchEvidence','temporal','natalFacts','methodEvidence','resourcePressure','wealthResource','fuyi','chains','pathRows','independentPairs','temporalFunctions'
]);
const proofKeys=new Set(['id','claimId','claimIds','sourceClaimId','originalClaimId','recordRefs','sourceRefs','factRefs','upstreamClaimRefs','upstreamClaims','upstreamEvidence','evidenceCatalog','evidenceIndex','nativePanelRef','snapshotId','calculationHash','personRef','requestId','birthRevisionId','tokenHash','metadataHash','nativeClaimIndex','reviewIndex','ruleRefs','methodology','methodologyRef','evidence','keys','sourceDefinitionHashes','calculationSourceIds','researchOnly','productReleaseAuthorized','maySell','version']);
function assert(ok:unknown,code:string):asserts ok{if(!ok)throw Error(code)}
/** Research-only candidate. No purchase path, AI dispatch, or authority change.
 * Original signed plan is untouched. Unmapped keys and group coverage differences
 * must be reviewed before replacing the existing full evidence writer. */
export function buildSpecialistWritingCandidateV1(plan:Plan){
 assert(plan.product.route==='specialist'&&plan.authority==='isolated_test_only'&&plan.maySell===false,'WRITING_CANDIDATE_SCOPE');
 const original=projectCustomerSpecialistPlanV1(plan,'single');
 const nativeIds=new Set(plan.nativeTexts.map(t=>t.id));
 const omitted=new Map<string,number>(),memo=new WeakMap<object,unknown>();
 const count=(k:string)=>omitted.set(k,(omitted.get(k)??0)+1);
 function select(v:unknown,explicit=false):unknown{
  if(scalar(v))return explicit?v:undefined;
  if(!v||typeof v!=='object')return undefined;
  if(!explicit&&memo.has(v))return memo.get(v);
  if(Array.isArray(v)){
   const selected=v.map(x=>select(x,explicit)).filter(x=>x!==undefined);
   const result=selected.length||v.length===0?selected:undefined;
   if(!explicit)memo.set(v,result);return result;
  }
  if(!record(v))return undefined;
  const out:Row={};
  for(const [k,x] of Object.entries(v)){
   if(proofKeys.has(k))continue;
   if(leaves.has(k)||containers.has(k)){
    const selected=select(x,leaves.has(k));
    if(selected!==undefined)out[k]=selected;else if(x!==undefined)count(k);
   }else count(k);
  }
  const result=Object.keys(out).length?out:undefined;
  if(!explicit)memo.set(v,result);return result;
 }
 const fields=plan.fields.flatMap(f=>{
  const path=[...f.ref.path,...(f.valuePath??[])],last=String(path.at(-1)??'');
  const projected=select(f.value,leaves.has(last));
  if(projected===undefined)return [];
  return [{id:f.id,engineChapter:f.engineChapter,ref:{role:f.ref.role,claimId:f.ref.claimId,path:f.ref.path,observation:f.ref.observation},valuePath:f.valuePath,
   metadata:{claimType:f.metadata.claimType,scenarioRef:f.metadata.scenarioRef,subject:f.metadata.subject,predicate:f.metadata.predicate,state:f.metadata.state,polarity:f.metadata.polarity},
   value:projected}];
 });
 const mapped=new Set(fields.map(f=>f.id));
 const groupCoverage=plan.sections.flatMap(s=>s.groupCoverage.map(g=>({section:s.id,chapter:g.engineChapter,group:g.group,
  original:g.meaningfulFieldIds.length,selected:g.meaningfulFieldIds.filter(id=>mapped.has(id)).length})));
 const chapters=original.chapters.map(c=>{
  const evidenceIds=c.evidenceIds.filter(id=>nativeIds.has(id)||mapped.has(id));
  const uncovered=groupCoverage.filter(g=>g.section===c.id&&g.original>0&&g.selected===0);
  const missingSources=[...new Set([...c.missingSources,...uncovered.map(g=>g.chapter+':'+g.group)])];
  return {...c,evidenceIds,missingSources,coverage:evidenceIds.length===0?'missing' as const:uncovered.length||c.coverage!=='linked'?'partial' as const:'linked' as const};
 });
 const source={...original,chapters,coverageSummary:{totalChapters:chapters.length,linkedChapters:chapters.filter(c=>c.coverage==='linked').length,partialChapters:chapters.filter(c=>c.coverage==='partial').length,missingChapters:chapters.filter(c=>c.coverage==='missing').length},
  sourceData:{fields,nativeTexts:plan.nativeTexts}};
 const preview=buildCustomerCharacterFirstPreviewV1(source);
 // Native text is unchanged and all candidate IDs must come from the admitted
 // original section. This is an exact subset proof, not a completeness proof.
 assert(plan.nativeTexts.every(t=>preview.source.evidence.some(e=>e.id===t.id&&e.rows.some(r=>r===t))),'WRITING_CANDIDATE_NATIVE_TEXT');
 assert(chapters.every((c,i)=>c.evidenceIds.every(id=>original.chapters[i]!.evidenceIds.includes(id))),'WRITING_CANDIDATE_EVIDENCE_SCOPE');
 return {preview,metrics:{fields:plan.fields.length,selectedFields:fields.length,nativeTexts:plan.nativeTexts.length,
  originalGroups:groupCoverage.filter(g=>g.original>0).length,uncoveredGroups:groupCoverage.filter(g=>g.original>0&&g.selected===0).length,
  partialGroups:groupCoverage.filter(g=>g.selected>0&&g.selected<g.original).length,unmappedKeys:[...omitted].sort((a,b)=>b[1]-a[1]).map(([key,count])=>({key,count})),sourceBinding:expertV11Digest({productId:plan.product.id,sourceHash:plan.sourceHash,sections:chapters.map(c=>({id:c.id,evidenceIds:c.evidenceIds}))})}};
}
