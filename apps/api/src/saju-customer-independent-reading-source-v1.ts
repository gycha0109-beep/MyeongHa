import {createRequire} from 'node:module';
import {BUSINESS_PARTNER_ROLES,type BusinessPartnerRole,parseBusinessPartnerSelection} from '../../../packages/domain/src/saju-business-partner-input-v1.js';
export {BUSINESS_PARTNER_ROLES};
import {join} from 'node:path';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {assertV3Isolated,loadPinnedExpertV11V3,pinnedExpertV11V3Root,EXPERT_V11_V3_PIN,type V3Request} from './saju-expert-v11-v3-adapter.js';
import {expertV11Digest,type Birth,type Period} from './saju-expert-v11-service-adapter.js';
import {requireExpertV11} from './saju-expert-v11-consumption.js';

type Person={personRef:string;birth:Birth};
type Context='friend'|'family'|'colleague'|'romantic_partner'|'married_couple';
type Frame={id:string;start:string;endExclusive:string;layers:readonly {kind:string;periodKey?:string;pillar:string}[];records:readonly unknown[]};
type Scenario={frames:readonly Frame[];parentFrames:readonly Frame[];transitions:readonly unknown[];episodes:readonly unknown[];claim:unknown;upstreamClaims:readonly unknown[];upstreamEvidence:readonly unknown[]};
type NativePerson={personRef:string;snapshot:{snapshotId:string;calculationHash:string};chronology?:{scenarios:readonly Scenario[]}};
type PairSection={id:string;title:string;paragraphs:readonly string[];evidence:unknown};
type PairResult={subject:NativePerson;target:NativePerson;relationshipContext:Context;sections:readonly PairSection[];researchOnly:true;maySell:false;relationshipEffect:string};
type Themes={themes:readonly {scope:'annual'|'monthly';claimId:string;frameId:string;start:string;endExclusive:string;actualClaimIds:readonly string[];headline:string;summary:string}[];claims:readonly {claimId:string}[];evidence:readonly {claimId:string}[]};
type ThemeDomain='general'|'wealth'|'career'|'business'|'relationship';
const domains:readonly ThemeDomain[]=['general','wealth','career','business','relationship'];
function native(){
 assertV3Isolated();
 loadPinnedExpertV11V3(); // immutable engine commit/tree, registry and isolated scope
 const root=pinnedExpertV11V3Root(),req=createRequire(join(root,'package.json'));
 const pair=req(join(root,'dist/reading/expert-compatibility-context.js')) as {
  prepareExpertCompatibilityPerson(ref:string,birth:Birth,reference:string,period:Period):NativePerson;
  intersectExpertCompatibilityFrames(a:readonly Frame[],b:readonly Frame[]):readonly {start:string;endExclusive:string;subject:Frame;target:Frame;relationshipEffect:'withheld'}[];
  compareExpertCompatibilityPeople(a:NativePerson,b:NativePerson,q:{requestId:string;subjectPersonRef:string;targetPersonRef:string;referenceDateTime:string;relationshipContext:Context;period:Period}):PairResult;
 };
 const time=req(join(root,'dist/reading/expert-domain-period-themes.js')) as {
  bindExistingDomainPeriodThemes(snapshot:NativePerson['snapshot'],domain:ThemeDomain,scenario:Scenario):Themes;
 };
 return {...pair,...time};
}
type Request={productId:'relationship'|'compatibility'|'year'|'month';subject:Person;target?:Person;relationshipContext?:Context;referenceDateTime:string;period:V3Request['period'];requestId:string};
/** Derive the existing calendar period from the immutable paid reference instant,
 * not the browser clock or the current issue/re-open date. */
export function independentEditorialTemporalPeriodV1(productId:'year'|'month',referenceDateTime:string):Period {
 requireExpertV11(typeof referenceDateTime==='string'&&Number.isFinite(Date.parse(referenceDateTime))&&new Date(referenceDateTime).toISOString()===referenceDateTime,'INDEPENDENT_REFERENCE');
 const kst=new Date(Date.parse(referenceDateTime)+9*60*60*1000);
 const year=kst.getUTCFullYear(),month=kst.getUTCMonth()+1;
 requireExpertV11(year>=1801&&year<=2299,'INDEPENDENT_PERIOD');
 return {startMonth:{year,month:productId==='year'?1:month},monthCount:productId==='year'?12:1};
}
export function admitIndependentEditorialRequestV1(q:Request){
 const product=getEditorialProductV2(q.productId);
 requireExpertV11(q.requestId.trim()&&q.subject.personRef.trim()&&Number.isFinite(Date.parse(q.referenceDateTime))&&new Date(q.referenceDateTime).toISOString()===q.referenceDateTime,'INDEPENDENT_INPUT');
 const {year,month}=q.period.startMonth;
 requireExpertV11(Number.isInteger(year)&&year>=1801&&year<=2299&&Number.isInteger(month)&&month>=1&&month<=12&&Number.isInteger(q.period.monthCount)&&q.period.monthCount>=1&&q.period.monthCount<=120&&year*12+month-1+q.period.monthCount<=2300*12,'INDEPENDENT_PERIOD');
 if(product.route==='pair'){
  const allowed=q.productId==='compatibility'?['romantic_partner','married_couple']:['friend','family','colleague'];
  requireExpertV11(q.target&&q.target.personRef.trim()&&q.target.personRef!==q.subject.personRef&&q.relationshipContext&&allowed.includes(q.relationshipContext),'INDEPENDENT_PAIR_CONTEXT');
 }else{
  requireExpertV11(product.route==='temporal'&&!q.target&&!q.relationshipContext&&(q.productId==='year'||q.productId==='month'),'INDEPENDENT_TEMPORAL_SCOPE');
  requireExpertV11(expertV11Digest(q.period)===expertV11Digest(independentEditorialTemporalPeriodV1(q.productId,q.referenceDateTime)),'INDEPENDENT_PERIOD');
 }
 return product;
}
function independentSourceDigest(q:Request,charts:readonly unknown[],sections:readonly unknown[],sources:readonly unknown[]){
 // Include all immutable scope inputs, not only the rendered source paragraphs.
 // Only the digest is exposed; raw birth input is not sent to the writer.
 return expertV11Digest({version:'independent-editorial-source-v1',engineCommit:EXPERT_V11_V3_PIN,request:q,charts,sections,sources});
}
/** Separate native research preview. The existing signed V3 specialist contract does not admit
 * these product IDs. Do not use this projection to issue or sell a report. */
export function projectCustomerIndependentReadingSourceV1(q:Request){
 const p=admitIndependentEditorialRequestV1(q);
 const e=native();
 if(p.route==='pair'){
  const allowed=q.productId==='compatibility'?['romantic_partner','married_couple']:['friend','family','colleague'];
  requireExpertV11(q.target&&q.target.personRef!==q.subject.personRef&&q.relationshipContext&&allowed.includes(q.relationshipContext),'INDEPENDENT_PAIR_CONTEXT');
  const a=e.prepareExpertCompatibilityPerson(q.subject.personRef,q.subject.birth,q.referenceDateTime,q.period);
  const b=e.prepareExpertCompatibilityPerson(q.target.personRef,q.target.birth,q.referenceDateTime,q.period);
  const result=e.compareExpertCompatibilityPeople(a,b,{requestId:q.requestId,subjectPersonRef:a.personRef,targetPersonRef:b.personRef,referenceDateTime:q.referenceDateTime,relationshipContext:q.relationshipContext,period:q.period});
  requireExpertV11(result.researchOnly===true&&result.maySell===false&&result.subject.snapshot.snapshotId===a.snapshot.snapshotId&&result.target.snapshot.snapshotId===b.snapshot.snapshotId&&result.relationshipContext===q.relationshipContext,'INDEPENDENT_PAIR_SOURCE');
  const sources=result.sections.filter(s=>s.id!=='limits').map(s=>({id:s.id,title:s.title,paragraphs:s.paragraphs,evidence:s.evidence}));
  const sections=p.sections.map(s=>{
   const selected=s.sources.map(id=>sources.find(x=>x.id===id));
   requireExpertV11(selected.every(Boolean),'INDEPENDENT_PAIR_SECTION');
   return {id:s.id,title:s.title,mode:s.mode,sourceIds:s.sources,coverage:'native_structural_comparison' as const};
  });
  const charts=[a,b].map(x=>({personRef:x.personRef,snapshotId:x.snapshot.snapshotId,calculationHash:x.snapshot.calculationHash}));
  return {productId:p.id,character:p.character,engineCommit:EXPERT_V11_V3_PIN,requestId:q.requestId,period:q.period,scope:'pair' as const,sections,sources,charts,
   sourceHash:independentSourceDigest(q,charts,sections,sources),authority:'isolated_research_preview' as const,maySell:false as const};
 }
 requireExpertV11(p.route==='temporal'&&!q.target&&!q.relationshipContext,'INDEPENDENT_TEMPORAL_SCOPE');
 const scope=q.productId==='year'?'annual':'monthly';
 requireExpertV11(scope==='annual'?q.period.monthCount===12&&q.period.startMonth.month===1:q.period.monthCount===1,'INDEPENDENT_PERIOD');
 const a=e.prepareExpertCompatibilityPerson(q.subject.personRef,q.subject.birth,q.referenceDateTime,q.period);
 requireExpertV11(a.chronology?.scenarios.length,'INDEPENDENT_CHRONOLOGY_MISSING');
 const sources=a.chronology.scenarios.flatMap((s,index)=>{
  const rows:{id:string;scenario:number;value:unknown}[]=[];
  for(const domain of domains){
   const result=e.bindExistingDomainPeriodThemes(a.snapshot,domain,s);
   const selected=result.themes.filter(t=>t.scope===scope);
   const claims=new Set(result.claims.map(c=>c.claimId)),evidence=new Set(result.evidence.map(c=>c.claimId));
   requireExpertV11(selected.every(t=>claims.has(t.claimId)&&evidence.has(t.claimId)&&s.frames.some(f=>f.id===t.frameId&&f.start===t.start&&f.endExclusive===t.endExclusive)),'INDEPENDENT_THEME_BINDING');
   rows.push({id:domain+':'+scope,scenario:index,value:{themes:selected,claims:result.claims,evidence:result.evidence}});
  }
  for(const kind of ['annual','monthly','dayun']){
   const selected=[...s.frames,...s.parentFrames].filter(f=>f.layers.some(l=>l.kind===kind));
   rows.push({id:kind,scenario:index,value:{frames:selected,transitions:s.transitions,episodes:s.episodes,claim:s.claim,upstreamClaims:s.upstreamClaims,upstreamEvidence:s.upstreamEvidence}});
  }
  return rows;
 });
 const sections=p.sections.map(s=>{
  requireExpertV11(s.sources.every(id=>sources.some(x=>x.id===id)),'INDEPENDENT_TEMPORAL_SECTION');
  return {id:s.id,title:s.title,mode:s.mode,sourceIds:s.sources,coverage:'native_period_source_requires_review' as const};
 });
 const charts=[{personRef:a.personRef,snapshotId:a.snapshot.snapshotId,calculationHash:a.snapshot.calculationHash}];
 return {productId:p.id,character:p.character,engineCommit:EXPERT_V11_V3_PIN,requestId:q.requestId,period:q.period,scope:'single' as const,sections,sources,charts,
  sourceHash:independentSourceDigest(q,charts,sections,sources),
  authority:'isolated_research_preview' as const,maySell:false as const};
}


type BusinessRole=BusinessPartnerRole;
export type BusinessPartnerRequest={subject:Person;target:Person;referenceDateTime:string;period:Period;requestId:string;roles:readonly {personRef:string;roles:readonly BusinessRole[]}[];resourceArrangement:'shared'|'separate'};
type Binding={personRef:string;snapshotId:string;calculationHash:string;referenceDateTime:string};
type Prepared={person:NativePerson};
type Proof=Binding&{claimIds:readonly string[];researchClaimIds?:readonly string[];recordRefs:readonly string[];original:unknown};
type Finding={id:string;state:'established'|'limited'|'not_established'|'withheld';meaning:string;evidence:readonly Proof[];holdReasons:readonly string[]};
type Original={personRef:string;snapshotId:string;evidenceCatalog:readonly {claimId:string}[];evidenceIndex:readonly {claimId:string}[]};
type TrackResult={chapters:readonly {chapterId:string;relationship:string;requiredInputs:readonly string[];pairState:string;pairPattern:unknown;findings:readonly Finding[]}[];original:Original;partnerOriginal:Original|null;researchEvidence:{subject:{claim:{claimId:string};index:{claimId:string}}|null;target:{claim:{claimId:string};index:{claimId:string}}|null};researchOnly:true;maySell:false;productReleaseAuthorized:false};
export function assertBusinessPartnerInput(q:BusinessPartnerRequest){
 requireExpertV11(q.subject?.personRef?.trim()&&q.target?.personRef?.trim()&&q.subject.personRef!==q.target.personRef&&q.requestId?.trim()&&Number.isFinite(Date.parse(q.referenceDateTime)),'BUSINESS_PARTNER_TWO_PERSONS');
 requireExpertV11(['shared','separate'].includes(q.resourceArrangement)&&Array.isArray(q.roles)&&q.roles.length===2&&[q.subject.personRef,q.target.personRef].every(id=>q.roles.filter(x=>x.personRef===id).length===1)&&q.roles.every(x=>Array.isArray(x.roles)&&x.roles.length>0&&new Set(x.roles).size===x.roles.length&&x.roles.every((role:BusinessRole)=>BUSINESS_PARTNER_ROLES.includes(role))),'BUSINESS_PARTNER_ROLE_AND_RESOURCE_REQUIRED');
 requireExpertV11([1,12].includes(q.period.monthCount)&&Number.isInteger(q.period.startMonth.year)&&Number.isInteger(q.period.startMonth.month)&&q.period.startMonth.month>=1&&q.period.startMonth.month<=12,'BUSINESS_PARTNER_PERIOD');
}
/** The caller must resolve both people from authorized records; client supplies only selection and roles. */
export function bindBusinessPartnerSelectionV1(selection:unknown,authorized:Pick<BusinessPartnerRequest,'subject'|'target'|'referenceDateTime'|'period'|'requestId'>):BusinessPartnerRequest{
 const q=parseBusinessPartnerSelection(selection);
 requireExpertV11(q.targetPersonId===authorized.target.personRef,'BUSINESS_PARTNER_TARGET_MISMATCH');
 const request:BusinessPartnerRequest={...authorized,roles:[{personRef:authorized.subject.personRef,roles:q.subjectRoles},{personRef:authorized.target.personRef,roles:q.targetRoles}],resourceArrangement:q.resourceArrangement};
 assertBusinessPartnerInput(request);return request;
}
/** Reuses the existing two-person preparation and the approved business-specific research.
 * No general relationship verdict is promoted to a business verdict. Preview only.
 */
export function projectCustomerBusinessPartnerSourceV1(q:BusinessPartnerRequest){
 assertBusinessPartnerInput(q);
 const e=native(),root=pinnedExpertV11V3Root(),req=createRequire(join(root,'package.json'));
 const registry=req(join(root,'dist/reading/expert-reading-registry.js')) as {prepareExpertReadingFromPerson(p:NativePerson):Prepared};
 const track=req(join(root,'dist/reading/expert-v11-product-track3-relationship.js')) as {
  track3Binding(p:Prepared):Binding;
  runExpertProductTrack3(p:Prepared,s:{chapters:['business.partner'];relationship?:'business_partner';pair?:{prepared:Prepared;subject:Binding;target:Binding;roles:BusinessPartnerRequest['roles'];resourceArrangement:BusinessPartnerRequest['resourceArrangement']}},original?:Original):TrackResult;
 };
 const a=e.prepareExpertCompatibilityPerson(q.subject.personRef,q.subject.birth,q.referenceDateTime,q.period);
 const b=e.prepareExpertCompatibilityPerson(q.target.personRef,q.target.birth,q.referenceDateTime,q.period);
 const pa=registry.prepareExpertReadingFromPerson(a),pb=registry.prepareExpertReadingFromPerson(b);
 const result=track.runExpertProductTrack3(pa,{chapters:['business.partner'],relationship:'business_partner',pair:{prepared:pb,subject:track.track3Binding(pa),target:track.track3Binding(pb),roles:q.roles,resourceArrangement:q.resourceArrangement}});
 const chapter=result.chapters[0];
 requireExpertV11(result.researchOnly===true&&result.maySell===false&&result.productReleaseAuthorized===false&&chapter?.chapterId==='business.partner'&&chapter.relationship==='business_partner','BUSINESS_PARTNER_NATIVE_RESULT');
 // An unresolved birth scenario is a valid held result, never a fabricated pair verdict.
 const other=result.partnerOriginal?track.runExpertProductTrack3(pb,{chapters:['business.partner']},result.partnerOriginal):undefined;
 const charts=[a,b].map(x=>({personRef:x.personRef,snapshotId:x.snapshot.snapshotId,calculationHash:x.snapshot.calculationHash}));
 function verifyFindings(findings:readonly Finding[],run:TrackResult){
  const catalogs=[run.original,...(run.partnerOriginal?[run.partnerOriginal]:[])];
  for(const f of findings){
   requireExpertV11(f.state==='withheld'||f.state==='not_established'||f.evidence.length>0,'BUSINESS_PARTNER_EMPTY_VERDICT');
   for(const proof of f.evidence){
    const chart=charts.find(c=>c.personRef===proof.personRef);
    const original=catalogs.find(c=>c.personRef===proof.personRef);
    requireExpertV11(chart&&original&&chart.snapshotId===proof.snapshotId&&chart.calculationHash===proof.calculationHash&&original.snapshotId===proof.snapshotId&&proof.referenceDateTime===q.referenceDateTime,'BUSINESS_PARTNER_PERSON_BINDING');
    const claims=new Set(original.evidenceCatalog.map(c=>c.claimId)),indexes=new Set(original.evidenceIndex.map(c=>c.claimId));
    requireExpertV11(proof.claimIds.every(id=>claims.has(id)&&indexes.has(id)),'BUSINESS_PARTNER_CLAIM_BINDING');
    const research=original===run.original?run.researchEvidence.subject:run.researchEvidence.target;
    requireExpertV11((proof.researchClaimIds??[]).every(id=>research?.claim.claimId===id&&research.index.claimId===id),'BUSINESS_PARTNER_RESEARCH_BINDING');
   }
  }
 }
 verifyFindings(chapter.findings,result);
 if(other)verifyFindings(other.chapters[0]?.findings??[],other);
 const personal=chapter.findings.filter(f=>f.id.startsWith('personal_'));
 const counterpart=(other?.chapters[0]?.findings??[]).filter(f=>f.id.startsWith('personal_'));
 const paired=chapter.findings.filter(f=>f.id.startsWith('business_'));
 const hasPair=paired.some(f=>new Set(f.evidence.map(x=>x.personRef)).size===2&&['established','limited'].includes(f.state));
 const periods=[a,b].map(person=>({personRef:person.personRef,scenarios:(person.chronology?.scenarios??[]).map((scenario,index)=>{
  const themes=e.bindExistingDomainPeriodThemes(person.snapshot,'business',scenario);
  const claims=new Set(themes.claims.map(x=>x.claimId)),indexes=new Set(themes.evidence.map(x=>x.claimId));
  requireExpertV11(themes.themes.every(t=>claims.has(t.claimId)&&indexes.has(t.claimId)&&scenario.frames.some(f=>f.id===t.frameId&&f.start===t.start&&f.endExclusive===t.endExclusive)),'BUSINESS_PARTNER_TIME_BINDING');
  return {scenario:index,themes};
 })}));
 const alignedPeriods=(a.chronology?.scenarios??[]).flatMap((left,i)=>(b.chronology?.scenarios??[]).flatMap((right,j)=>e.intersectExpertCompatibilityFrames(left.frames,right.frames).map(overlap=>({
  start:overlap.start,endExclusive:overlap.endExclusive,subjectScenario:i,targetScenario:j,
  subject:{personRef:a.personRef,frameId:overlap.subject.id,layers:overlap.subject.layers,themes:periods[0]!.scenarios[i]!.themes.themes.filter(t=>t.frameId===overlap.subject.id)},
  target:{personRef:b.personRef,frameId:overlap.target.id,layers:overlap.target.layers,themes:periods[1]!.scenarios[j]!.themes.themes.filter(t=>t.frameId===overlap.target.id)},
  meaning:'individual_business_observations_in_same_period' as const,relationshipEffect:overlap.relationshipEffect
 }))));
 const values=[
  {id:'subject-role',value:personal},
  {id:'target-role',value:counterpart},
  {id:'pair-comparison',value:paired},
  {id:'pair-conflicts',value:paired.filter(f=>f.state==='limited')},
  {id:'individual-business-periods',value:periods},
  {id:'aligned-business-periods',value:alignedPeriods}
 ];
 const p=getEditorialProductV2('business.partner');
 const sourceIds=[['subject-role','target-role','pair-comparison'],['subject-role','target-role','pair-comparison'],['subject-role','target-role','pair-conflicts','pair-comparison'],['individual-business-periods','aligned-business-periods'],['subject-role','target-role','pair-comparison','individual-business-periods','aligned-business-periods']];
 const hasPersonal=personal.some(f=>f.evidence.length>0)&&counterpart.some(f=>f.evidence.length>0);
 const hasTime=alignedPeriods.some(x=>x.subject.themes.length>0&&x.target.themes.length>0);
 const sections=p.sections.map((s,i)=>({id:s.id,title:s.title,mode:s.mode,sourceIds:sourceIds[i]!,coverage:i===3?(hasTime?'partial':'missing'):(hasPair&&hasPersonal?(i===4?'partial':'linked'):hasPersonal||hasPair?'partial':'missing'),missingSources:i===3?['joint-business-period-judgment']:i===4?['joint-business-period-judgment',...(!hasPair?['pair-comparison']:[])]:!hasPair?['pair-comparison']:!hasPersonal?['individual-role']:[]}));
 const sourceData={values,charts,roles:q.roles,resourceArrangement:q.resourceArrangement,pairState:chapter.pairState,pairPattern:chapter.pairPattern,requiredInputs:chapter.requiredInputs,originalEvidence:{subject:{personRef:result.original.personRef,snapshotId:result.original.snapshotId,evidenceCatalog:result.original.evidenceCatalog,evidenceIndex:result.original.evidenceIndex},target:result.partnerOriginal?{personRef:result.partnerOriginal.personRef,snapshotId:result.partnerOriginal.snapshotId,evidenceCatalog:result.partnerOriginal.evidenceCatalog,evidenceIndex:result.partnerOriginal.evidenceIndex}:null,research:result.researchEvidence,counterpartResearch:other?.researchEvidence??null},jointPeriodJudgment:'not_evaluated' as const};
 return {productId:p.id,character:p.character,period:q.period,engineCommit:EXPERT_V11_V3_PIN,scope:'pair' as const,sections,sourceData,sourceHash:expertV11Digest({period:q.period,sourceData}),authority:'isolated_research_preview' as const,maySell:false as const};
}
