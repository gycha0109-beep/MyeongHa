import {getEditorialProductV2,type EditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {SAJU_EXPERT_V11_PRODUCTS} from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import {expertV11Digest,type ChapterId,type FieldRef,type Panel} from './saju-expert-v11-service-adapter.js';
import {admitExpertV11Product,editorialPanelSourceState,requireExpertV11,type ExpertV11Product} from './saju-expert-v11-consumption.js';
import {assertV3Isolated,EXPERT_V11_V3_PIN,type V3Engine,type V3Request,type V3Trust,type V3Authorization,type V3VerifiedReader} from './saju-expert-v11-v3-adapter.js';

export const EDITORIAL_PLAN_VERSION_V2='myeongha-specialist-editorial-source-v2' as const;
export type EditorialPlanSourceScopeV2=Pick<V3Request,'domains'|'chapters'|'period'|'target'>;
export type EditorialPlanScopedReaderV2=Pick<V3VerifiedReader,'selectChapter'|'resolveMetadata'|'periodFrames'|'resolve'>;
type Resolved=ReturnType<V3VerifiedReader['resolve']>;
type SourceField={id:string;engineChapter:ChapterId;ref:FieldRef;metadata:Resolved['metadata'];value:unknown;valuePath?:string[]};
type NativeText={id:string;engineChapter:ChapterId;title:string;state:string;coverage:string;root:boolean;paragraphs:string[];refs:FieldRef[]};
type SectionCoverage='source_available'|'partial_source'|'needs_source';
type GroupCoverage={engineChapter:ChapterId;group:string;state:string;reason:string|null;fieldIds:string[];meaningfulFieldIds:string[];limits:string[]};
type TopicCoverage={engineChapter:ChapterId;requiredGroups:string[];linkedGroups:string[];missingGroups:string[];coverage:SectionCoverage};
type SectionPlan={id:string;title:string;mode:'interpretation'|'application'|'advice';fieldIds:string[];nativeTextIds:string[];groupCoverage:GroupCoverage[];topicCoverage:TopicCoverage[];coverage:SectionCoverage;season?:string};
type CoverageSummary={totalSections:number;sourceAvailableSections:number;partialSections:number;needsSourceSections:number;topicGroupPairs:number;linkedTopicGroupPairs:number;sourceAvailableTopicGroupPairs:number};
type Plan={version:typeof EDITORIAL_PLAN_VERSION_V2;engineCommit:typeof EXPERT_V11_V3_PIN;product:EditorialProductV2;period:V3Request['period'];periodComplete:boolean;sourceHash:string;sections:SectionPlan[];coverageSummary:CoverageSummary;fields:SourceField[];nativeTexts:NativeText[];authority:'isolated_test_only';maySell:false};
const registryIds=new Set<string>(SAJU_EXPERT_V11_PRODUCTS.map(p=>p.id));
const chapterId=(id:string):ChapterId=>{
 requireExpertV11(registryIds.has(id),'EDITORIAL_ENGINE_CHAPTER_UNKNOWN');
 return id as ChapterId;
};
function isRecord(value:unknown):value is Record<string,unknown>{
 return Boolean(value&&typeof value==='object'&&!Array.isArray(value));
}
function ownPanelRefs(panel:Panel):FieldRef[]{
 return [...panel.claimRefs,...panel.pairEvidence.flatMap(p=>p.claimRefs)];
}
function panelRefs(panel:Panel):FieldRef[]{
 return [...ownPanelRefs(panel),...panel.children.flatMap(panelRefs)];
}
function nativeTextRows(panel:Panel,engineChapter:ChapterId,root=true):NativeText[]{
 const refs=ownPanelRefs(panel);
 requireExpertV11(!panel.unresolvedClaimRefs.length&&panel.pairEvidence.every(p=>!p.unresolvedClaimRefs.length),'EDITORIAL_UNRESOLVED_NATIVE_PANEL');
 const state=editorialPanelSourceState(panel);
 const current=panel.paragraphs.length&&refs.length?[{id:expertV11Digest({engineChapter,panel:panel.nativePanelRef}),engineChapter,title:panel.title,state,coverage:panel.coverage,root,paragraphs:[...panel.paragraphs],refs}]:[];
 return [...current,...(state==='withheld'?[]:panel.children.flatMap(child=>nativeTextRows(child,engineChapter,false)))];
}
const meaningful=(field:SourceField)=>field.ref.observation!=='evaluated_empty'&&field.ref.observation!=='evaluated_withheld'&&field.ref.observation!=='withheld_context'&&field.value!==undefined&&field.value!==null&&(!Array.isArray(field.value)||field.value.length>0)&&!(field.valuePath?.at(-1)==='meaningState'&&field.value==='withheld')&&!(isRecord(field.value)&&field.value.state==='withheld');
export function editorialGroupHasSourceV2(row:Pick<GroupCoverage,'fieldIds'|'state'|'reason'>):boolean{
 // A domain-level withholding is not evidence that a specific chapter was evaluated.
 return row.fieldIds.length>0;
}
export function editorialCoverageStateV2(rows:readonly Pick<GroupCoverage,'fieldIds'|'state'|'reason'>[]):SectionCoverage{
 const linked=rows.filter(editorialGroupHasSourceV2).length;
 return linked===0?'needs_source':linked===rows.length?'source_available':'partial_source';
}
export function editorialSourceRefAllowedV2(ref:FieldRef,engineChapter:ChapterId,product:Pick<EditorialProductV2,'kind'|'route'>,panelClaimKeys:ReadonlySet<string>):boolean{
 if(ref.chapterId)return ref.chapterId===engineChapter;
 return product.kind!=='deep'||product.route==='seasonal'||panelClaimKeys.has(ref.role+':'+ref.claimId);
}
function dayunPaths(frames:unknown,basePath:string[],academic:boolean):string[][]{
 if(!Array.isArray(frames))return [];
 return frames.flatMap((frame,index)=>{
  if(!isRecord(frame))return [];
  const layers=Array.isArray(frame.layers)?frame.layers:[];
  const records=Array.isArray(frame.records)?frame.records:[];
  const academicLayers=layers.length===1&&typeof layers[0]==='string'&&layers[0].startsWith('occurrence/dayun/');
  const isDayun=academic
   ?(frame.scope===undefined||frame.scope==='dayun')&&(frame.kind===undefined||frame.kind==='dayun')&&(layers.length?academicLayers:frame.scope==='dayun'||frame.kind==='dayun')
   :layers.length===1&&isRecord(layers[0])&&layers[0].kind==='dayun';
  return isDayun&&records.length>0?[[...basePath,String(index)]]:[];
 });
}
function hasExactHealthDayunRecord(value:Record<string,unknown>,upstreamClaimRefs:readonly string[],periodFrames:unknown):boolean{
 const text=value.text;
 const recordRefs=new Set(Array.isArray(value.recordRefs)?value.recordRefs.filter((x):x is string=>typeof x==='string'):[]);
 const upstream=new Set(upstreamClaimRefs);
 if(typeof text!=='string'||!text.startsWith('대운 ')||!recordRefs.size||!upstream.size||!isRecord(periodFrames))return false;
 const scenarios=Array.isArray(periodFrames.scenarios)?periodFrames.scenarios:[];
 return scenarios.some(scenario=>{
  if(!isRecord(scenario)||!Array.isArray(scenario.frames))return false;
  return scenario.frames.some(frame=>{
   if(!isRecord(frame)||frame.dayunKnown!==true||!Array.isArray(frame.layers)||frame.layers.length!==1)return false;
   const layer=frame.layers[0];
   if(!isRecord(layer)||layer.kind!=='dayun'||!Array.isArray(frame.records))return false;
   return frame.records.some(record=>{
    if(!isRecord(record))return false;
    const recordMatch=Array.isArray(record.recordRefs)&&record.recordRefs.some(x=>typeof x==='string'&&recordRefs.has(x));
    const claimMatch=Array.isArray(record.claimIds)&&record.claimIds.some(x=>typeof x==='string'&&upstream.has(x));
    return recordMatch&&claimMatch;
   });
  });
 });
}
export type EditorialNativePathInputV2={engineChapter:ChapterId;claimType:string;value:unknown;sourceGroup:string;upstreamClaimRefs?:readonly string[];periodFrames?:unknown};
export function editorialNativePathsV2(input:EditorialNativePathInputV2):string[][]{
 if(!isRecord(input.value))return [];
 const root=input.value;
 const wrapped=isRecord(root.value);
 const v=(wrapped?root.value:root) as Record<string,unknown>;
 const prefix=wrapped?['value']:[];
 if(v.chapterId!==input.engineChapter&&!(input.claimType==='EXPERT_HEALTH_CHAPTER'&&input.engineChapter.startsWith('health.')&&v.chapter===input.engineChapter.split('.')[1]))return [];
 if(input.claimType==='EXPERT_HEALTH_CHAPTER'){
  if(input.sourceGroup==='dayun-changes'){
   return hasExactHealthDayunRecord(v,input.upstreamClaimRefs??[],input.periodFrames)?[['text'],['recordRefs']].map(path=>[...prefix,...path]):[];
  }
  const stages:Record<string,string[]>={'domain-judgment':['core'],'natal-structure':['core','evidence'],'strengths-constraints':['balance','evidence'],'interactions':['balance'],'period-flows':['time']};
  return stages[input.sourceGroup]?.includes(String(v.stage))?[['text'],['recordRefs']].map(path=>[...prefix,...path]):[];
 }
 if(input.claimType==='EXPERT_CHAPTER_MEANING_REVIEW'){
  const axes=Array.isArray(v.axes)?v.axes:[];
  if(input.sourceGroup==='dayun-changes')return axes.flatMap((axis,i)=>isRecord(axis)&&Array.isArray(axis.records)?axis.records.flatMap((row,j)=>isRecord(row)&&Array.isArray(row.layers)&&row.layers.length===1&&isRecord(row.layers[0])&&row.layers[0].kind==='dayun'&&isRecord(row.record)&&Array.isArray(row.record.recordRefs)&&row.record.recordRefs.length>0?[[...prefix,'axes',String(i),'records',String(j)]]:[]):[]);
  const fields:Record<string,string[]>={'natal-structure':['paths'],'strengths-constraints':['paths'],'period-flows':['records','changes','episodes','overlays','pendingRecords','pendingChanges']};
  const paths=axes.flatMap((axis,i)=>isRecord(axis)?(fields[input.sourceGroup]??[]).filter(k=>Array.isArray(axis[k])&&(axis[k] as unknown[]).length>0).map(k=>[...prefix,'axes',String(i),k]):[]);
  if(input.sourceGroup==='interactions')return [['edges'],['careerChains']].map(p=>[...prefix,...p]);
  return paths;
 }
 if(input.sourceGroup==='dayun-changes'){
  const time=isRecord(v.time)?v.time:undefined;
  const timeFrames=time?dayunPaths(time.independent,[...prefix,'time','independent'],false):[];
  const research=isRecord(v.researchEvidence)?v.researchEvidence:undefined;
  const temporal=research&&isRecord(research.temporal)?research.temporal:undefined;
  const researchFrames=temporal?dayunPaths(temporal.frames,[...prefix,'researchEvidence','temporal','frames'],true):[];
  return [...timeFrames,...researchFrames];
 }
 if(input.claimType==='EXPERT_V11_PRODUCT_INTEGRATION'){
  if(input.sourceGroup==='period-flows')return ['timing','timingMonths'].filter(k=>Array.isArray(v[k])&&(v[k] as unknown[]).length>0).map(k=>[...prefix,k]);
  return input.sourceGroup==='domain-judgment'&&['established','limited','mixed','not_established','withheld'].includes(String(v.meaningState))?[[...prefix,'meaningState']]:[];
 }
 const keys:Record<string,string[][]>={
  'domain-judgment':[['assessment'],['meaningSources'],['researchEvidence','natalFacts']],
  'natal-structure':[['functions'],['kinObservations'],['meaningSources'],['researchEvidence','natalFacts'],['researchEvidence','methodEvidence']],
  'strengths-constraints':[['functions'],['assessment'],['researchEvidence','natalFacts'],['researchEvidence','resourcePressure'],['researchEvidence','wealthResource'],['researchEvidence','fuyi'],['researchEvidence','methodEvidence']],
  'interactions':[['rules'],['contactEffects'],['researchEvidence','chains'],['researchEvidence','wealthResource'],['researchEvidence','fuyi']],
  'period-flows':[['time'],['researchEvidence','temporal']]
 };
 return (keys[input.sourceGroup]??[]).map(path=>[...prefix,...path]);
}
// Original chapter-bound review rows, authorized by the verified reader.
export function editorialReviewDayunPathsV2(ref:Pick<FieldRef,'kind'|'path'>,value:unknown,periodFrames?:unknown):string[][]{
 if(ref.kind!=='review-field'||!Array.isArray(value)||ref.path.length!==1)return [];
 const dayun=(v:unknown)=>isRecord(v)&&v.scope==='dayun'&&Array.isArray(v.layers)&&v.layers.length===1&&isRecord(v.layers[0])&&v.layers[0].kind==='dayun'&&isRecord(v.record)&&Array.isArray(v.record.recordRefs)&&v.record.recordRefs.length>0;
 if(ref.path[0]==='time')return value.flatMap((family,i)=>isRecord(family)&&Array.isArray(family.observations)?family.observations.flatMap((row,j)=>dayun(row)?[[String(i),'observations',String(j)]]:[]):[]);
 if(ref.path[0]==='temporal')return value.flatMap((row,i)=>dayun(row)&&isRecord(row)&&row.valid===true?[[String(i)]]:[]);
 if(ref.path[0]==='temporalFunctions'&&isRecord(periodFrames)&&Array.isArray(periodFrames.scenarios)){
  const frames=periodFrames.scenarios.flatMap(s=>isRecord(s)&&Array.isArray(s.frames)?s.frames:[]).filter(f=>isRecord(f)&&f.dayunKnown===true&&f.eligible===true&&Array.isArray(f.layers)&&f.layers.length===1&&isRecord(f.layers[0])&&f.layers[0].kind==='dayun'&&Array.isArray(f.records));
  const strings=(v:unknown):string[]=>Array.isArray(v)?v.filter((x):x is string=>typeof x==='string'):[];
  const same=(a:unknown,b:unknown)=>{const x=strings(a),y=strings(b);return x.length>0&&x.length===y.length&&[...x].sort().join('\u0000')===[...y].sort().join('\u0000')};
  return value.flatMap((row,i)=>{
   if(!isRecord(row)||row.scope!=='independent'||!Array.isArray(row.records)||!row.records.length)return [];
   const matching=frames.filter(f=>isRecord(f)&&f.frameId===row.frameId&&f.start===row.start&&f.endExclusive===row.endExclusive);
   if(matching.length!==1||!isRecord(matching[0])||!Array.isArray(matching[0].records))return [];
   const records=matching[0].records;
   return row.records.every(r=>isRecord(r)&&r.certainty==='confirmed'&&records.some(n=>isRecord(n)&&n.key===r.key&&same(n.recordRefs,r.recordRefs)&&same(n.claimIds,r.claimIds)))?[[String(i)]]:[];
  });
 }
 return [];
}
/** A fixed editorial outline is a consumer projection, never a new engine judgment.
 * Raw signed values are retained in a deduplicated internal table, not sent wholesale to an LLM.
 * A source_available status means a scoped original source exists; its verdict may be withheld.
 */
export function assertEditorialScopeV2(product:EditorialProductV2,engineProduct:ExpertV11Product,request:EditorialPlanSourceScopeV2){
 requireExpertV11(product.route==='specialist'||product.route==='seasonal','EDITORIAL_SEPARATE_SOURCE_REQUIRED');
 requireExpertV11(product.domain===engineProduct.domain&&request.domains.length===1&&request.domains[0]===product.domain,'EDITORIAL_DOMAIN_MISMATCH');
 const expected=product.kind==='base'||product.route==='seasonal'?null:product.id;
 requireExpertV11(engineProduct.chapterId===expected,'EDITORIAL_PRODUCT_MISMATCH');
 requireExpertV11(request.chapters.length===product.engineIds.length&&new Set(request.chapters).size===request.chapters.length&&product.engineIds.every(id=>request.chapters.includes(chapterId(id))),'EDITORIAL_SOURCE_SELECTION');
 if(request.target){
  requireExpertV11(product.kind==='deep'&&product.route==='specialist','EDITORIAL_PAIR_SCOPE');
  admitExpertV11Product(engineProduct,request.target.relationshipContext);
 }
}
export function assembleEditorialPlanV2(product:EditorialProductV2,engineProduct:ExpertV11Product,request:EditorialPlanSourceScopeV2,sourceHash:string,reader:EditorialPlanScopedReaderV2):Plan{
 assertEditorialScopeV2(product,engineProduct,request);
 const selected=new Map(product.engineIds.map(id=>{const key=chapterId(id),selection=reader.selectChapter(key);
  requireExpertV11(selection.chapterId===key&&selection.domainId===product.domain,'EDITORIAL_NATIVE_SELECTION');
  return [id,selection] as const;
 }));
 const fields=new Map<string,SourceField>(),nativeTexts=new Map<string,NativeText>();
 const resolvedCache=new Map<string,Resolved>();
 const periodCache=new Map<FieldRef['role'],ReturnType<V3VerifiedReader['periodFrames']>>();
 function periodFor(role:FieldRef['role']){
  if(!periodCache.has(role))periodCache.set(role,reader.periodFrames(role));
  return periodCache.get(role)!;
 }
 const panelKeysCache=new Map<ChapterId,Set<string>>();
 function chapterClaimKeys(id:ChapterId,refs:FieldRef[]){
  let keys=panelKeysCache.get(id);
  if(keys)return keys;
  keys=new Set<string>();
  for(const ref of refs){
   if(ref.role==='target'&&!request.target)continue;
   keys.add(ref.role+':'+ref.claimId);
   const metadata=reader.resolveMetadata(id,ref);
   requireExpertV11(metadata.role===ref.role&&metadata.claimId===ref.claimId&&metadata.nativeClaimIndex===ref.nativeClaimIndex&&metadata.indexVerified===true,'EDITORIAL_NATIVE_REFERENCE');
   if(Array.isArray(metadata.upstreamClaimRefs))for(const upstream of metadata.upstreamClaimRefs)if(typeof upstream==='string')keys.add(ref.role+':'+upstream);
  }
  panelKeysCache.set(id,keys);
  return keys;
 }
 function resolve(id:ChapterId,ref:FieldRef){
  requireExpertV11(ref.role==='subject'||Boolean(request.target),'EDITORIAL_PERSON_SCOPE');
  const key=expertV11Digest({id,ref});
  let resolved=resolvedCache.get(key);
  if(!resolved){
   resolved=reader.resolve(id,ref);
   requireExpertV11(resolved.metadata.role===ref.role&&resolved.metadata.claimId===ref.claimId&&resolved.metadata.nativeClaimIndex===ref.nativeClaimIndex&&resolved.metadata.indexVerified===true,'EDITORIAL_NATIVE_REFERENCE');
   resolvedCache.set(key,resolved);
  }
  return resolved;
 }
 function bind(id:ChapterId,ref:FieldRef,valuePath?:string[]){
  const key=expertV11Digest({id,ref,valuePath:valuePath??null});
  if(!fields.has(key)){
   const resolved=resolve(id,ref);
   let value=resolved.value;
   for(const part of valuePath??[]){
    if(!value||typeof value!=='object'||!Object.hasOwn(value,part))return undefined;
    value=(value as Record<string,unknown>)[part];
   }
   if(value===undefined||value===null)return undefined;
   if((Array.isArray(value)&&value.length===0||isRecord(value)&&Object.keys(value).length===0||typeof value==='string'&&!value.trim())&&!['evaluated_empty','evaluated_withheld','withheld_context'].includes(ref.observation??''))return undefined;
   fields.set(key,{id:key,engineChapter:id,ref,metadata:resolved.metadata,value,...(valuePath?{valuePath}:{})});
  }
  return key;
 }
 const sections=product.sections.map(section=>{
  const fieldIds=new Set<string>(),nativeTextIds=new Set<string>(),groupCoverage:GroupCoverage[]=[];
  for(const id of section.engineIds){
   const s=selected.get(id),key=chapterId(id);
   requireExpertV11(s&&product.engineIds.includes(id),'EDITORIAL_SECTION_SELECTION');
   const textRows=nativeTextRows(s.panel,key);
   const panelEvidenceRefs=panelRefs(s.panel);
   const panelClaimKeys=chapterClaimKeys(key,panelEvidenceRefs);
   const groupRows=new Map<string,{group:typeof s.sections[number];fieldIds:Set<string>;limits:string[]}>();
   for(const sourceId of section.sources){
    const group=s.sections.find(x=>x.sectionId===sourceId);
    requireExpertV11(group&&group.domainId===product.domain,'EDITORIAL_SOURCE_GROUP');
    const ids=new Set<string>();
    for(const ref of [...group.sourceFields,...group.contextRefs]){
     if(ref.role==='target'&&!request.target)continue;
     if(!editorialSourceRefAllowedV2(ref,key,product,panelClaimKeys))continue;
     const bound=bind(key,ref);
     if(bound){fieldIds.add(bound);ids.add(bound)}
    }
    const limitTexts:string[]=[];
    for(const limit of group.limits){
     if(limit.chapterId!==key)continue;
     limitTexts.push(limit.limit);
     for(const ref of limit.claimRefs){
      if(ref.role==='target'&&!request.target)continue;
      if(ref.chapterId&&ref.chapterId!==key)continue;
      const bound=bind(key,ref);
      if(bound){fieldIds.add(bound);ids.add(bound)}
     }
    }
    groupRows.set(sourceId,{group,fieldIds:ids,limits:limitTexts});
   }
   if(section.sources.includes('dayun-changes')&&product.route==='specialist'){
    const periodGroup=s.sections.find(g=>g.sectionId==='period-flows');
    for(const ref of periodGroup?.sourceFields??[]){
     if(ref.kind!=='review-field'||ref.chapterId!==key||ref.role==='target'&&!request.target||!['time','temporal','temporalFunctions'].includes(String(ref.path[0])))continue;
     for(const path of editorialReviewDayunPathsV2(ref,resolve(key,ref).value,ref.path[0]==='temporalFunctions'?periodFor(ref.role):undefined)){
      const bound=bind(key,ref,path);
      if(bound){fieldIds.add(bound);groupRows.get('dayun-changes')?.fieldIds.add(bound)}
     }
    }
   }
   for(const ref of panelEvidenceRefs){
    if(ref.role==='target'&&!request.target)continue;
    const resolved=resolve(key,ref);
    if(product.route==='specialist'){
     for(const sourceId of section.sources){
      const paths=editorialNativePathsV2({engineChapter:key,claimType:String(resolved.metadata.claimType??''),value:resolved.value,sourceGroup:sourceId,
       upstreamClaimRefs:Array.isArray(resolved.metadata.upstreamClaimRefs)?resolved.metadata.upstreamClaimRefs.filter((x):x is string=>typeof x==='string'):[],
       ...(sourceId==='dayun-changes'&&resolved.metadata.claimType==='EXPERT_HEALTH_CHAPTER'?{periodFrames:periodFor(ref.role)}:{})});
      const row=groupRows.get(sourceId);
      for(const path of paths){
       const bound=bind(key,ref,path);
       if(bound){fieldIds.add(bound);row?.fieldIds.add(bound)}
      }
     }
    }
   }
   for(const text of textRows){
    nativeTexts.set(text.id,text);nativeTextIds.add(text.id);
   }
   for(const sourceId of section.sources){
    const row=groupRows.get(sourceId);
    requireExpertV11(row,'EDITORIAL_SOURCE_GROUP');
    const ids=[...row.fieldIds],meaningfulIds=ids.filter(fieldId=>meaningful(fields.get(fieldId)!));
    groupCoverage.push({engineChapter:key,group:sourceId,state:row.group.state,reason:row.group.reason,fieldIds:ids,meaningfulFieldIds:meaningfulIds,limits:[...row.limits]});
   }
  }
  const topicCoverage=section.engineIds.map(engineChapter=>{
   const key=chapterId(engineChapter);
   const rows=groupCoverage.filter(row=>row.engineChapter===key);
   const linkedGroups=rows.filter(editorialGroupHasSourceV2).map(row=>row.group);
   const missingGroups=rows.filter(row=>!editorialGroupHasSourceV2(row)).map(row=>row.group);
   return {engineChapter:key,requiredGroups:[...section.sources],linkedGroups,missingGroups,coverage:editorialCoverageStateV2(rows)};
  });
  const coverage=section.season?'needs_source' as const:editorialCoverageStateV2(groupCoverage);
  return {id:section.id,title:section.title,mode:section.mode,fieldIds:[...fieldIds],nativeTextIds:[...nativeTextIds],groupCoverage,topicCoverage,coverage,...(section.season?{season:section.season}:{})};
 });
 const coverageSummary:CoverageSummary={
  totalSections:sections.length,
  sourceAvailableSections:sections.filter(section=>section.coverage==='source_available').length,
  partialSections:sections.filter(section=>section.coverage==='partial_source').length,
  needsSourceSections:sections.filter(section=>section.coverage==='needs_source').length,
  topicGroupPairs:sections.reduce((count,section)=>count+section.groupCoverage.length,0),
  linkedTopicGroupPairs:sections.reduce((count,section)=>count+section.groupCoverage.filter(row=>row.meaningfulFieldIds.length>0).length,0),
  sourceAvailableTopicGroupPairs:sections.reduce((count,section)=>count+section.groupCoverage.filter(editorialGroupHasSourceV2).length,0)
 };
 return {version:EDITORIAL_PLAN_VERSION_V2,engineCommit:EXPERT_V11_V3_PIN,product,period:request.period,periodComplete:request.period.monthCount===12,sourceHash,sections,coverageSummary,fields:[...fields.values()],nativeTexts:[...nativeTexts.values()],authority:'isolated_test_only',maySell:false};
}
/** Real signed archive integration. No model call, official issuance or purchase changes.
 * The previous seven-section reader remains unchanged for historical artifacts.
 */
export function readStoredEditorialPlanV2(input:{engine:V3Engine;trust:V3Trust;authorization:V3Authorization;request:V3Request;engineProduct:ExpertV11Product;editorialProductId:string;directory:string}){
 assertV3Isolated();
 const product=getEditorialProductV2(input.editorialProductId);
 assertEditorialScopeV2(product,input.engineProduct,input.request);
 const {archive,delivery}=input.engine.openStoredServiceArchive(input.directory);
 const reader=input.engine.openVerifiedServiceDelivery(delivery.receipt,delivery.packets,archive,input.request,input.trust,input.authorization);
 return assembleEditorialPlanV2(product,input.engineProduct,input.request,delivery.receipt.payload.nativeGraphHash,reader);
}

