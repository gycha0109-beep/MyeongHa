import {createRequire} from 'node:module';
import {join} from 'node:path';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {assertV3Isolated,loadPinnedExpertV11V3,pinnedExpertV11V3Root,EXPERT_V11_V3_PIN} from './saju-expert-v11-v3-adapter.js';
import {type Birth,type Period,expertV11Digest} from './saju-expert-v11-service-adapter.js';
import {requireExpertV11} from './saju-expert-v11-consumption.js';

type Season='spring'|'summer'|'autumn'|'winter';
const seasons:Readonly<Record<string,Season>>={인:'spring',묘:'spring',진:'spring',사:'summer',오:'summer',미:'summer',신:'autumn',유:'autumn',술:'autumn',해:'winter',자:'winter',축:'winter'};
type RecordRow={recordRefs:readonly string[];claimIds:readonly string[];method:string;kind:string};
type Frame={id:string;start:string;endExclusive:string;layers:readonly {kind:string;pillar:string}[];records:readonly RecordRow[]};
type Change={id:string;beforeRefs:readonly string[];afterRefs:readonly string[];claimIds:readonly string[]};
type Scenario={natalClaimId:string;frames:readonly Frame[];transitions:readonly {at:string;changes:readonly Change[]}[]};
type NativePerson={personRef:string;snapshot:{snapshotId:string;calculationHash:string};assessment:{scenarios:readonly {integratedYongshin:{claim:{claimId:string}}}[]};chronology?:{scenarios:readonly Scenario[]}};
type Paragraph={stage:string;text:string;claim:{claimId:string;snapshotId:string;upstreamClaimRefs:readonly string[]};index:{claimId:string};recordRefs:readonly string[]};
type Health={chapterId:string;scenarios:readonly {paragraphs:readonly Paragraph[];upstreamClaims:readonly {claimId:string}[];upstreamEvidence:readonly {claimId:string}[]}[]};
function monthlySeason(frame:Frame){
 const m=frame.layers.filter(l=>l.kind==='monthly');
 requireExpertV11(m.length===1,'SEASON_NATIVE_MONTH_MISSING');
 const season=seasons[m[0]!.pillar.slice(-1)];
 requireExpertV11(season,'SEASON_NATIVE_BRANCH_UNKNOWN');
 return season;
}
type Request={personRef:string;birth:Birth;referenceDateTime:string;period:Period};
/** Only the existing health reader and exact native monthly branch boundaries are used.
 * Seasonal selection is not a new health judgment or medical risk classifier. */
export function projectCustomerSeasonalSourceV1(q:Request,verifiedNativeRoot?:string){
 if(verifiedNativeRoot===undefined){assertV3Isolated();loadPinnedExpertV11V3();}
 else requireExpertV11(verifiedNativeRoot==='/saju-native-2831','SEASON_NATIVE_ROOT');
 requireExpertV11(q.period.monthCount===12,'SEASON_FULL_PERIOD_REQUIRED');
 const root=verifiedNativeRoot??pinnedExpertV11V3Root(),req=createRequire(join(root,'package.json'));
 const pair=req(join(root,'dist/reading/expert-compatibility-context.js')) as {prepareExpertCompatibilityPerson(ref:string,birth:Birth,reference:string,period:Period):NativePerson};
 const health=req(join(root,'dist/reading/expert-health-domain.js')) as {executeExpertHealthChapters(ids:readonly string[],snapshot:NativePerson['snapshot'],assessment:NativePerson['assessment'],chronology:NativePerson['chronology']):Health[]};
 const person=pair.prepareExpertCompatibilityPerson(q.personRef,q.birth,q.referenceDateTime,q.period);
 requireExpertV11(person.chronology?.scenarios.length,'SEASON_CHRONOLOGY_MISSING');
 const native=health.executeExpertHealthChapters(['historical','balance','time'],person.snapshot,person.assessment,person.chronology);
 requireExpertV11(native.length===3,'SEASON_HEALTH_SOURCE_MISSING');
 const natal=native.filter(x=>x.chapterId!=='time'),time=native.find(x=>x.chapterId==='time');
 requireExpertV11(time&&time.scenarios.length===person.assessment.scenarios.length,'SEASON_NATIVE_SCENARIO');
 const sourceRows=person.assessment.scenarios.map((n,index)=>{
  const scenario=person.chronology!.scenarios.find(s=>s.natalClaimId===n.integratedYongshin.claim.claimId);
  requireExpertV11(scenario,'SEASON_SCENARIO_MISMATCH');
  const h=time.scenarios[index]!;
  const claims=new Set(h.upstreamClaims.map(c=>c.claimId)),proofs=new Set(h.upstreamEvidence.map(c=>c.claimId));
  const paragraphs=h.paragraphs.filter(p=>p.stage==='time');
  for(const p of paragraphs)requireExpertV11(p.claim.snapshotId===person.snapshot.snapshotId&&p.index.claimId===p.claim.claimId&&p.claim.upstreamClaimRefs.every(id=>claims.has(id)&&proofs.has(id)),'SEASON_HEALTH_CLAIM_MISMATCH');
  function frameEntry(f:Frame){
   const season=monthlySeason(f),recordRefs=new Set(f.records.flatMap(r=>r.recordRefs)),claimIds=new Set(f.records.flatMap(r=>r.claimIds));
   const matched=paragraphs.filter(p=>p.recordRefs.some(id=>recordRefs.has(id))&&p.claim.upstreamClaimRefs.some(id=>claimIds.has(id)));
   return {season,frameId:f.id,start:f.start,endExclusive:f.endExclusive,monthlyPillar:f.layers.find(l=>l.kind==='monthly')!.pillar,
    healthClaimIds:matched.map(p=>p.claim.claimId),matchingRecordRefs:[...new Set(matched.flatMap(p=>p.recordRefs.filter(id=>recordRefs.has(id))))]};
  }
  const frames=scenario.frames.map(frameEntry);
  const transitions=frames.slice(1).flatMap((after,i)=>{
   const before=frames[i]!;
   if(before.season===after.season||Date.parse(before.endExclusive)!==Date.parse(after.start))return [];
   const t=scenario.transitions.find(t=>Date.parse(t.at)===Date.parse(after.start));
   const changes=t?.changes??[];
   const refs=new Set(changes.flatMap(c=>[c.id,...c.beforeRefs,...c.afterRefs]));
   const cids=new Set(changes.flatMap(c=>c.claimIds));
   return [{at:after.start,from:before.season,to:after.season,beforeFrame:before.frameId,afterFrame:after.frameId,
    healthClaimIds:paragraphs.filter(p=>p.recordRefs.some(id=>refs.has(id))&&p.claim.upstreamClaimRefs.some(id=>cids.has(id))).map(p=>p.claim.claimId)}];
  });
  return {index,natalClaimId:scenario.natalClaimId,frames,transitions,paragraphs,upstreamClaims:h.upstreamClaims,upstreamEvidence:h.upstreamEvidence};
 });
 const product=getEditorialProductV2('health.seasonal');
 const sections=product.sections.map(s=>{
  const selected=sourceRows.map(r=>{
   const frames=s.season==='transition'?[]:r.frames.filter(f=>s.season==='all'||s.season===f.season);
   const transitions=s.season==='transition'?r.transitions:[];
   return {scenario:r.index,frames,transitions,healthClaimIds:[...new Set([...frames.flatMap(f=>f.healthClaimIds),...transitions.flatMap(t=>t.healthClaimIds)])]};
  });
  return {id:s.id,title:s.title,mode:s.mode,season:s.season,selected,includeNatalContext:s.season==='all',
   coverage:selected.some(x=>x.healthClaimIds.length)?'native_health_record_linked':'needs_section_source'};
 });
 return {productId:product.id,character:product.character,engineCommit:EXPERT_V11_V3_PIN,period:q.period,snapshotId:person.snapshot.snapshotId,calculationHash:person.snapshot.calculationHash,sections,natal,sourceRows,
  sourceHash:expertV11Digest({snapshotId:person.snapshot.snapshotId,calculationHash:person.snapshot.calculationHash,period:q.period,sections,natal,sourceRows}),authority:'isolated_research_preview',maySell:false};
}
