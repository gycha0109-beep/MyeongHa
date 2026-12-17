import { readFileSync,existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expertV11Digest,type FieldRef,type Json,type Panel } from './saju-expert-v11-service-adapter.js';
import { admitExpertV11Product,expertV11Sections,editorialPanelSourceState,canReadEditorialPanelProse,requireExpertV11,type VerifiedExpertV11Consumption,type ExpertV11Chart } from './saju-expert-v11-consumption.js';
import { checkV3Header,type V3ArchiveOpen,type V3Header } from './saju-expert-v11-v3-archive.js';
import { v3PacketBytes,EXPERT_V11_V3_VERSION,type V3Reader } from './saju-expert-v11-v3-adapter.js';
type Unit=VerifiedExpertV11Consumption['units'][number];
type Evidence=VerifiedExpertV11Consumption['evidence'][number];
export type V3ProjectedSource=Pick<VerifiedExpertV11Consumption,'version'|'requestId'|'product'|'scope'|'relationshipContext'|'archiveHash'|'receiptHash'|'charts'|'requestedPeriod'|'periodRefs'|'authorityConstraints'|'units'|'evidence'> & {deliveryVersion:typeof EXPERT_V11_V3_VERSION};
const hex=/^[a-f0-9]{64}$/u;
const sectionTitles = ['분야 판단', '원국 구조', '강점과 제약', '상호작용', '대운 변화', '시기 흐름', '적용 범위'];
class Missing extends Error{constructor(readonly hash:string){super('EXPERT_V11_V3_PACKET_NEEDED')}}
function stateOf(s:string):Unit['state']{
 switch(s){
 case 'established':case 'limited':case 'mixed':case 'conflicted':case 'conditional':case 'conditional_or_conflicted':case 'not_established':case 'withheld':return s;
 case 'clear': return 'established';
 case 'bounded': return 'limited';
 case 'bounded_application_only':return 'limited';
 case 'source_linked_conditional':return 'conditional';
 default:throw Error('EXPERT_V11_SOURCE_STATE_UNSUPPORTED');
 }
}
function strings(x:unknown):string[]{requireExpertV11(Array.isArray(x)&&x.every(v=>typeof v==='string'),'EXPERT_V11_V3_SOURCE_LIST');return x}
function str(x:unknown):string{requireExpertV11(typeof x==='string'&&x.length>0,'EXPERT_V11_V3_SOURCE_STRING');return x}
function rules(x:unknown):(string|Json)[]{requireExpertV11(Array.isArray(x)&&x.every(v=>typeof v==='string'||v&&typeof v==='object'&&!Array.isArray(v)),'EXPERT_V11_V3_RULES');return x}
/** Reads only signed directory-reachable hashes. Bounded cache on disk; no decrypted raw graph in API/worker. */
export async function withV3PacketReader<T>(input:V3ArchiveOpen,header:V3Header,cacheDir:string,readPacket:(h:string)=>Promise<Json|undefined>,use:(reader:V3Reader,resolve:<R>(fn:()=>R)=>Promise<R>)=>Promise<T>){
 checkV3Header(input,header);
 let count=0,bytes=0,cacheBytes=0,cacheHits=0,diskReads=0;
 const cache=new Map<string,{value:Json;cost:number}>();
 // A small immutable cache for this already-authorized purchase only. All
 // packet hashes are still checked by the original engine on every read.
 const cacheLimit=8*1024*1024;
 const freeze=(v:unknown):void=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){for(const x of Object.values(v))freeze(x);Object.freeze(v)}};
 const path=(h:string)=>{requireExpertV11(hex.test(h),'EXPERT_V11_V3_PACKET_INVALID');return join(cacheDir,h+'.json')};
 const get=(h:string):Json=>{
  const p=path(h),hit=cache.get(h);
  if(hit){cacheHits++;cache.delete(h);cache.set(h,hit);return hit.value;}
  if(!existsSync(p))throw new Missing(h);
  const value=JSON.parse(readFileSync(p,'utf8')) as Json;diskReads++;
  const cost=v3PacketBytes(h,value)*4; // conservative serialized-size estimate
  if(cost<=cacheLimit){
   freeze(value);
   while(cache.size&&(cache.size>=256||cacheBytes+cost>cacheLimit)){
    const oldest=cache.keys().next().value!;
    cacheBytes-=cache.get(oldest)!.cost;cache.delete(oldest);
   }
   cache.set(h,{value,cost});cacheBytes+=cost;
  }
  return value;
 };
 async function resolve<R>(fn:()=>R):Promise<R>{
  for(;;)try{return fn()}catch(e){
   if(!(e instanceof Missing))throw e;
   requireExpertV11(count<header.manifest.payload.packetCount,'EXPERT_V11_V3_PACKET_BUDGET');
   const packet=await readPacket(e.hash);requireExpertV11(packet,'EXPERT_V11_V3_PACKET_MISSING');
   bytes+=v3PacketBytes(e.hash,packet);requireExpertV11(bytes<=header.manifest.payload.totalDiskBytes,'EXPERT_V11_V3_PACKET_BUDGET');
   await writeFile(path(e.hash),JSON.stringify(packet),{flag:'wx',mode:0o600});count++;
  }
 }
 const reader=await resolve(()=>input.engine.openServiceDeliveryReader(header.receipt,input.scope.request,input.trust,header.authorization,get));
 return {value:await use(reader,resolve),selectedPackets:count,selectedBytes:bytes,packetCacheHits:cacheHits,packetDiskReads:diskReads};
}
/** v3 selected units never transfer a claim from one chart to the other.
 * A directional slot is not a new verdict: the public selected-chapter contract
 * does not currently establish independent directional meaning. */
export function assertV3ProjectedRoleBindings(source:Pick<V3ProjectedSource,'scope'|'charts'|'units'|'evidence'|'archiveHash'>){
 const paired=source.scope==='pair';
 requireExpertV11(source.charts.length===(paired?2:1)&&source.charts[0]?.role==='subject'&&(!paired||source.charts[1]?.role==='target'),'EXPERT_V11_V3_ROLE_CHARTS');
 for(const key of ['personRef','birthRevisionId'] as const)requireExpertV11(new Set(source.charts.map(c=>c[key])).size===source.charts.length,'EXPERT_V11_V3_ROLE_CHARTS');
 const evidence=new Map(source.evidence.map(e=>[e.id,e]));
 requireExpertV11(evidence.size===source.evidence.length,'EXPERT_V11_V3_ROLE_EVIDENCE');
 for(const e of evidence.values()){
  const chart=source.charts.find(c=>c.role===e.ref.role);
  requireExpertV11(chart&&e.archiveHash===source.archiveHash&&e.id===expertV11Digest(e.ref)&&expertV11Digest(e.person)===expertV11Digest(chart),'EXPERT_V11_V3_ROLE_EVIDENCE');
 }
 for(const unit of source.units){
  const refs=unit.evidenceIds.map(id=>evidence.get(id));
  requireExpertV11(refs.every(Boolean)&&new Set(unit.evidenceIds).size===unit.evidenceIds.length,'EXPERT_V11_V3_ROLE_EVIDENCE');
  switch(unit.perspective){
   case 'subject':
    requireExpertV11(refs.every(e=>e?.person.role==='subject'),'EXPERT_V11_V3_CROSS_ROLE');
    break;
   case 'pair':
    requireExpertV11(paired,'EXPERT_V11_V3_CROSS_ROLE');
    break;
   case 'subject_to_target':case 'target_to_subject':
    requireExpertV11(paired&&refs.every(e=>e?.person.role===(unit.perspective==='subject_to_target'?'subject':'target')),'EXPERT_V11_V3_CROSS_ROLE');
    requireExpertV11(unit.state==='withheld'&&unit.sourceState==='withheld'&&unit.sourceText.length===0,'EXPERT_V11_V3_DIRECTION_UNSUPPORTED');
    break;
   default:throw Error('EXPERT_V11_V3_CROSS_ROLE');
  }
 }
 if(paired)for(const role of ['subject_to_target','target_to_subject'])requireExpertV11(source.units.filter(u=>u.perspective===role).length===1,'EXPERT_V11_V3_DIRECTION_MISSING');
}

export async function projectV3Source(input:V3ArchiveOpen,header:V3Header,cacheDir:string,readPacket:(h:string)=>Promise<Json|undefined>){
 const q=input.scope.request,product=input.scope.product,rows=admitExpertV11Product(product,q.target?.relationshipContext);
 requireExpertV11(q.chapters.join('|')===rows.map(r=>r.id).join('|'),'EXPERT_V11_V3_SOURCE_SELECTION');
 const charts=header.projection.charts.map((x,i):ExpertV11Chart=>{
  const person=i===0?q.subject:q.target,role=i===0?'subject':'target';
  requireExpertV11(person&&x.role===role&&x.personRef===person.personRef&&x.birthRevisionId===person.birthRevisionId
    &&x.referenceDateTime===q.referenceDateTime&&typeof x.birthTimeKnown==='boolean'&&x.birthTimeKnown===person.birth.time.known&&typeof x.calculationHash==='string'&&hex.test(x.calculationHash),'EXPERT_V11_V3_CHART_BINDING');
  return {role,personRef:person.personRef,birthRevisionId:person.birthRevisionId,snapshotId:str(x.snapshotId),calculationHash:x.calculationHash,birthTimeKnown:x.birthTimeKnown};
 });
 requireExpertV11(charts.length===(q.target?2:1)&&header.projection.periods.length===charts.length&&header.projection.periods.every((p,i)=>p.role===charts[i]!.role&&p.personRef===charts[i]!.personRef&&p.snapshotId===charts[i]!.snapshotId&&expertV11Digest(p.requestedPeriod)===expertV11Digest(q.period)),'EXPERT_V11_V3_PERIOD_BINDING');
 return withV3PacketReader(input,header,cacheDir,readPacket,async(reader,resolve)=>{
  const evidence=new Map<string,Evidence>(),units:Unit[]=[];
  const archiveHash=header.receipt.payload.nativeGraphHash;
  const selections=new Map<string,ReturnType<V3Reader['selectChapter']>>();
  for(const row of rows){
   const selected=await resolve(()=>reader.selectChapter(row.id));
   // Resolve each reference separately; retry does not re-walk all prior metadata.
   requireExpertV11(selected.chapterId===row.id&&selected.domainId===row.domain&&selected.approval.approval===row.approval&&selected.approval.limit===row.limit&&selected.sections.length===7&&selected.sections.every((s,i)=>s.sectionId===expertV11Sections[i]&&s.domainId===row.domain&&s.officialSupport==='unapproved'),'EXPERT_V11_V3_SELECTION_INVALID');
   selections.set(row.id,selected);
   const panelRefs=(p:Panel):FieldRef[]=>[...p.claimRefs,...p.pairEvidence.flatMap(e=>e.claimRefs),...p.children.flatMap(panelRefs)];
   for(const ref of [...panelRefs(selected.panel),...selected.sections.flatMap(s=>[...s.sourceFields,...s.contextRefs,...s.limits.flatMap(l=>l.claimRefs)])]){
    const id=expertV11Digest(ref);
    if(evidence.has(id))continue;
    const chart=charts.find(c=>c.role===ref.role);
    requireExpertV11(chart&&hex.test(ref.tokenHash)&&hex.test(ref.metadataHash)&&Number.isSafeInteger(ref.nativeClaimIndex)&&ref.nativeClaimIndex>=0,'EXPERT_V11_V3_FIELD_SCOPE');
    const m=await resolve(()=>reader.resolveMetadata(row.id,ref));
    requireExpertV11(m.role===ref.role&&m.claimId===ref.claimId&&m.nativeClaimIndex===ref.nativeClaimIndex&&m.indexVerified===true&&m.snapshotId===chart.snapshotId&&strings(m.unresolvedUpstreamClaimRefs).length===0&&(m.scenarioRef===null||typeof m.scenarioRef==='string'),'EXPERT_V11_V3_EVIDENCE_SCOPE');
    evidence.set(id,{id,ref,archiveHash,person:chart,claimType:str(m.claimType),scenarioRef:m.scenarioRef,state:str(m.state),polarity:m.polarity,subject:m.subject,predicate:m.predicate,methodology:m.methodology,sourceRefs:strings(m.sourceRefs),factRefs:strings(m.factRefs),rules:rules(m.ruleRefs),upstreamClaimRefs:strings(m.upstreamClaimRefs)});
   }
  }
  function ids(refs:FieldRef[]){const keys=[...new Set(refs.map(expertV11Digest))];requireExpertV11(keys.every(k=>evidence.has(k)),'EXPERT_V11_V3_EVIDENCE_MISSING');return keys}
  if(product.chapterId===null){
   for(const [i,sectionId] of expertV11Sections.entries()){
    const sections=[...selections.values()].map(c=>c.sections[i]!);
    const section=sections[0]!;
    requireExpertV11(sections.every(s=>s.state===section.state&&expertV11Digest(s.unitRefs)===expertV11Digest(section.unitRefs)),'EXPERT_V11_V3_TOC_CONFLICT');
    const refs=sections.flatMap(s=>[...s.sourceFields,...s.contextRefs,...s.limits.flatMap(l=>l.claimRefs)]);
    requireExpertV11(refs.every(r=>r.role==='subject'),'EXPERT_V11_V3_TOC_SCOPE');
    const evidenceIds=ids(refs),state=evidenceIds.length===0&&!section.unitRefs.length?'missing':stateOf(section.state);
    requireExpertV11(state!=='missing'||section.state==='withheld','EXPERT_V11_V3_TOC_DANGLING');
    units.push({id:sectionId,title:sectionTitles[i]!,perspective:'subject',origin:product.domain,state,sourceState:section.state,reason:section.reason,evidenceIds,unitRefs:section.unitRefs,limits:sectionId==='practical-guidance'?rows.map(r=>r.limit):[],sourceText:[]});
   }
  }else{
   const row=rows[0]!,chapter=selections.get(row.id)!;
   const typedRefs=chapter.sections.flatMap(s=>s.sourceFields.filter(r=>r.chapterId===row.id));
   function visit(p:Panel,id:string){
    requireExpertV11(p.unresolvedClaimRefs.length===0&&p.claimRefs.every(r=>r.role==='subject'),'EXPERT_V11_V3_PANEL_SOURCE');
    for(const binding of p.pairEvidence){const chart=charts.find(x=>x.personRef===binding.personRef&&x.snapshotId===binding.snapshotId);requireExpertV11(chart&&binding.unresolvedClaimRefs.length===0&&binding.claimRefs.every(r=>r.role===chart.role),'EXPERT_V11_V3_PAIR_EVIDENCE_SCOPE')}
    const sourceState=editorialPanelSourceState(p),state=stateOf(sourceState),refs=[...p.claimRefs,...p.pairEvidence.flatMap(e=>e.claimRefs),...(id===row.id?typedRefs:[])];
    const evidenceIds=ids(refs);
    requireExpertV11(evidenceIds.length||state==='withheld'||state==='not_established','EXPERT_V11_V3_PANEL_WITHOUT_EVIDENCE');
    units.push({id,title:p.title,perspective:p.pairEvidence.length?'pair':'subject',origin:p.id,state,sourceState,reason:null,evidenceIds,unitRefs:[expertV11Digest(p.nativePanelRef)],limits:id===row.id?[row.limit]:[],sourceText:!q.target&&evidenceIds.length>0&&canReadEditorialPanelProse(sourceState)?p.paragraphs:[]});
    if(state!=='withheld')p.children.forEach((child,i)=>visit(child,id+'/'+i));
   }
   visit(chapter.panel,row.id);
   // v3 exposes selected chapter pair evidence, not arbitrary compatibility panels.
   // Preserve both actual chart roles without upgrading a shared/withheld result to directional meaning.
   if(q.target){
    const pairUnits=units.filter(u=>u.perspective==='pair');
    for(const [role,perspective] of [['subject','subject_to_target'],['target','target_to_subject']] as const){
     const linked=pairUnits.flatMap(u=>u.evidenceIds).filter(k=>evidence.get(k)?.person.role===role);
     units.push({id:perspective,title:role==='subject'?'주체 명식의 관계 근거':'상대 명식의 관계 근거',perspective,origin:row.id,
      state:'withheld',sourceState:'withheld',reason:'No independently selectable directional verdict in v3 chapter reader',evidenceIds:[...new Set(linked)],unitRefs:[...new Set(pairUnits.flatMap(u=>u.unitRefs))],limits:[row.limit],sourceText:[]});
    }
   }
  }
  const source:V3ProjectedSource={version:'myeongha-expert-v11-consumption-v1',deliveryVersion:EXPERT_V11_V3_VERSION,requestId:q.requestId,product,scope:q.target?'pair':'single',relationshipContext:q.target?.relationshipContext??null,archiveHash,receiptHash:expertV11Digest(header.receipt),charts,requestedPeriod:q.period,periodRefs:header.projection.periods,authorityConstraints:{researchOnly:true,officialIssueAuthorized:false,productReleaseAuthorized:false,maySell:false,mayGenerateNewMeaning:false},units,evidence:[...evidence.values()]};
  assertV3ProjectedRoleBindings(source);
  return source;
 });
}
