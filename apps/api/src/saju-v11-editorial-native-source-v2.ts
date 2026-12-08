import { EDITORIAL_OUTLINE_VERSION,getEditorialProduct,type EvidenceGroup } from '../../../packages/domain/src/saju-v11-editorial-outline-v2.js';
import { EXPERT_V11_V3_PIN,validateV3Selection,type V3VerifiedReader,type V3Request } from './saju-expert-v11-v3-adapter.js';
import { expertV11Digest,type ChapterId,type FieldRef,type Panel } from './saju-expert-v11-service-adapter.js';

type Selected=ReturnType<typeof validateV3Selection>;
type Topic=ReturnType<typeof getEditorialProduct>['nativeChapters'][number];
type SourceField={topic:Topic;ref:FieldRef;metadata:unknown;value:unknown};
const sectionGroups=new Set<EvidenceGroup>(['domain-judgment','natal-structure','strengths-constraints','interactions','dayun-changes','period-flows','practical-guidance']);
function panelRefs(p:Panel):FieldRef[]{return [...p.claimRefs,...p.pairEvidence.flatMap(e=>e.claimRefs),...p.children.flatMap(panelRefs)]}
function ownPanel(p:Panel):unknown{return {id:p.id,title:p.title,state:p.state,meaningState:p.meaningState,coverage:p.coverage,paragraphs:p.paragraphs,claims:panelRefs(p).map(expertV11Digest),children:p.children.map(ownPanel)}}
function requireState(ok:unknown,code:string):asserts ok{if(!ok)throw Error(code)}

/** Separate preview contract. The old signed archive, stored report, and purchase identifiers are not changed.
 * Inputs must come from the verified native reader, not the metadata-only reader or an LLM. */
export function buildEditorialNativeSource(productId:string,q:V3Request,reader:V3VerifiedReader){
 const product=getEditorialProduct(productId);
 requireState(process.env.NODE_ENV!=='production','EDITORIAL_PREVIEW_ONLY');
 requireState(product.domain&&product.nativeChapters.length>0,'EDITORIAL_SEPARATE_SOURCE_REQUIRED');
 requireState(q.domains.includes(product.domain)&&product.nativeChapters.every(t=>q.chapters.includes(t as ChapterId)),'EDITORIAL_NATIVE_SELECTION_MISMATCH');
 requireState(q.chapters.every(t=>product.nativeChapters.includes(t as Topic)),'EDITORIAL_UNRELATED_NATIVE_SELECTION');
 requireState(q.target===undefined||product.kind==='deep'&&product.nativeChapters.length===1,'EDITORIAL_PAIR_PRODUCT_SCOPE');
 const selections=new Map<Topic,Selected>();
 const panels:Record<string,unknown>={},fields:Record<string,SourceField>={};
 for(const topic of product.nativeChapters){
  const selected=validateV3Selection(q,reader,topic as ChapterId);
  selections.set(topic,selected);panels[topic]=ownPanel(selected.selected.panel);
 }
 function materialize(topic:Topic,ref:FieldRef){
  const id=expertV11Digest(ref);
  const cacheKey=topic+':'+id;
  if(!fields[cacheKey]){
   const verified=selections.get(topic)?.evidence.get(id);
   requireState(verified,'EDITORIAL_UNVERIFIED_FIELD');
   const resolved=reader.resolve(topic as ChapterId,ref);
   requireState(expertV11Digest(resolved.metadata)===expertV11Digest(verified.metadata),'EDITORIAL_FIELD_METADATA_MISMATCH');
   requireState(ref.role==='subject'||q.target,'EDITORIAL_FOREIGN_PERSON');
   fields[cacheKey]={topic,ref,metadata:verified.metadata,value:resolved.value};
  }
  return cacheKey;
 }
 const sections=product.chapters.map(chapter=>{
  const selectedFields=new Set<string>(),panelEvidence=new Set<string>();
  const sourceStates:{topic:Topic;group:EvidenceGroup;state:string}[]=[];
  for(const topic of chapter.topics){
   const {selected}=selections.get(topic)!;
   const pRefs=panelRefs(selected.panel),ownClaims=new Set(pRefs.map(r=>r.role+':'+r.claimId));
   for(const group of chapter.groups){
    requireState(sectionGroups.has(group),'EDITORIAL_INVALID_GROUP');
    const s=selected.sections.find(row=>row.sectionId===group);
    requireState(s,'EDITORIAL_SOURCE_GROUP_MISSING');
    sourceStates.push({topic,group,state:s.state});
    const allowed=s.sourceFields.filter(ref=>ref.chapterId===topic||
      (!ref.chapterId&&(product.kind==='base'||product.kind==='seasonal'||ownClaims.has(ref.role+':'+ref.claimId))));
    for(const ref of allowed)selectedFields.add(materialize(topic,ref));
   }
   for(const ref of pRefs)panelEvidence.add(materialize(topic,ref));
  }
  const temporal=chapter.groups.includes('dayun-changes')||chapter.groups.includes('period-flows');
  const evidenceStatus=selectedFields.size?'linked':temporal?'missing_temporal_source':'panel_only';
  return {id:chapter.id,title:chapter.title,topics:chapter.topics,groups:chapter.groups,advice:chapter.advice,
   evidenceStatus,sourceStates,fieldKeys:[...selectedFields],panelFieldKeys:[...panelEvidence]};
 });
 const period=reader.periodFrames('subject');
 const targetPeriod=q.target?reader.periodFrames('target'):undefined;
 return {version:EDITORIAL_OUTLINE_VERSION,engineCommit:EXPERT_V11_V3_PIN,productId:product.id,character:product.character,
  scope:q.target?'pair':'single',requestId:q.requestId,requestedPeriod:q.period,referenceDateTime:q.referenceDateTime,
  releaseAuthorized:false,sections,panels,fields,period,targetPeriod};
}
