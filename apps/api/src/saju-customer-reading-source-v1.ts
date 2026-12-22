import {getEditorialProductV2,type EditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {requireExpertV11} from './saju-expert-v11-consumption.js';
import {readStoredEditorialPlanV2} from './saju-expert-v11-editorial-plan-v2.js';
import {bindBusinessPartnerSelectionV1,projectCustomerBusinessPartnerSourceV1,projectCustomerIndependentReadingSourceV1,type BusinessPartnerRequest} from './saju-customer-independent-reading-source-v1.js';
import {projectCustomerSeasonalSourceV1} from './saju-customer-seasonal-source-v1.js';
import type {Period} from './saju-expert-v11-service-adapter.js';

type SpecialistRequest=Omit<Parameters<typeof readStoredEditorialPlanV2>[0],'editorialProductId'>;
type IndependentRequest=Omit<Parameters<typeof projectCustomerIndependentReadingSourceV1>[0],'productId'>;
type SeasonalRequest=Parameters<typeof projectCustomerSeasonalSourceV1>[0];
type Coverage='linked'|'partial'|'missing';
type Chapter={id:string;title:string;order:number;mode:'interpretation'|'application'|'advice';engineTopics:string[];sourceGroups:string[];evidenceIds:string[];missingSources:string[];coverage:Coverage;sourceStatus:string;season?:string};
type CoverageSummary={totalChapters:number;linkedChapters:number;partialChapters:number;missingChapters:number};
type Result={version:'myeongha-customer-reading-source-v1';productId:string;title:string;character:string;route:EditorialProductV2['route'];scope:'single'|'pair';period:Period;engineCommit:string;sourceHash:string;chapters:Chapter[];coverageSummary:CoverageSummary;sourceData:unknown;sourceAuthority:'isolated_test_only'|'isolated_research_preview';authority:'isolated_preview_only';officialIssueAuthorized:false;releaseAuthorized:false;maySell:false};
type Input={productId:'business.partner';businessPartner:BusinessPartnerRequest}|{productId:string;specialist:SpecialistRequest}|{productId:string;independent:IndependentRequest}|{productId:string;seasonal:SeasonalRequest};

function coverageSummary(chapters:readonly Chapter[]):CoverageSummary{
 return {totalChapters:chapters.length,linkedChapters:chapters.filter(x=>x.coverage==='linked').length,partialChapters:chapters.filter(x=>x.coverage==='partial').length,missingChapters:chapters.filter(x=>x.coverage==='missing').length};
}
function specialistCoverage(value:'source_available'|'partial_source'|'needs_source'):Coverage{
 return value==='source_available'?'linked':value==='partial_source'?'partial':'missing';
}
function hasIndependentSourceContent(value:unknown):boolean{
 if(Array.isArray(value))return value.length>0;
 if(typeof value==='string')return value.trim().length>0;
 if(!value||typeof value!=='object')return false;
 const row=value as Record<string,unknown>;
 if(Array.isArray(row.paragraphs))return row.paragraphs.length>0||hasIndependentSourceContent(row.evidence);
 if(Array.isArray(row.themes))return row.themes.length>0;
 if(Array.isArray(row.frames))return row.frames.length>0||hasIndependentSourceContent(row.transitions);
 return Object.values(row).some(hasIndependentSourceContent);
}
function independentProductId(id:string):id is 'relationship'|'compatibility'|'year'|'month'{
 return id==='relationship'||id==='compatibility'||id==='year'||id==='month';
}
function assertSameOutline(product:EditorialProductV2,rows:readonly {id:string;title:string;mode:'interpretation'|'application'|'advice'}[]){
 requireExpertV11(rows.length===product.sections.length,'CUSTOMER_READING_CHAPTER_COUNT');
 for(let i=0;i<rows.length;i++){
  const expected=product.sections[i],actual=rows[i];
  requireExpertV11(expected&&actual&&expected.id===actual.id&&expected.title===actual.title&&expected.mode===actual.mode,'CUSTOMER_READING_CHAPTER_ORDER');
 }
}
/** Only receives a plan already derived from an admitted, verified reader. */
export function projectCustomerSpecialistPlanV1(plan:ReturnType<typeof readStoredEditorialPlanV2>,scope:'single'|'pair'):Result{
 const product=getEditorialProductV2(plan.product.id);
 requireExpertV11(product.route==='specialist'&&plan.authority==='isolated_test_only'&&plan.maySell===false,'CUSTOMER_READING_SOURCE_ROUTE');
  assertSameOutline(product,plan.sections);
  const chapters=plan.sections.map((section,index)=>({
   id:section.id,title:section.title,order:index+1,mode:section.mode,engineTopics:section.topicCoverage.map(x=>x.engineChapter),
   sourceGroups:[...new Set(section.groupCoverage.map(x=>x.group))],evidenceIds:[...new Set([...section.fieldIds,...section.nativeTextIds])],
   missingSources:section.topicCoverage.flatMap(topic=>topic.missingGroups.map(group=>topic.engineChapter+':'+group)),
   coverage:specialistCoverage(section.coverage),sourceStatus:section.coverage,...(section.season?{season:section.season}:{})
  }));
  return {version:'myeongha-customer-reading-source-v1',productId:product.id,title:product.title,character:product.character,route:product.route,
   scope,period:plan.period,engineCommit:plan.engineCommit,sourceHash:plan.sourceHash,
   chapters,coverageSummary:coverageSummary(chapters),sourceData:{fields:plan.fields,nativeTexts:plan.nativeTexts,
    sections:plan.sections.map(section=>({id:section.id,groupCoverage:section.groupCoverage,topicCoverage:section.topicCoverage})),coverage:plan.coverageSummary},
   sourceAuthority:plan.authority,authority:'isolated_preview_only',officialIssueAuthorized:false,releaseAuthorized:false,maySell:false};
}
export function projectCustomerReadingSourceV1(input:Input):Result{
 const product=getEditorialProductV2(input.productId);
 if('businessPartner' in input){
  requireExpertV11(product.id==='business.partner','CUSTOMER_READING_SOURCE_ROUTE');
  const source=projectCustomerBusinessPartnerSourceV1(input.businessPartner);
  assertSameOutline(product,source.sections);
  const populatedIds=new Set(source.sourceData.values.filter(v=>v.value.length>0).map(v=>v.id));
  const chapters:Chapter[]=source.sections.map((s,index)=>({id:s.id,title:s.title,order:index+1,mode:s.mode,engineTopics:['business.partner'],sourceGroups:[...s.sourceIds],evidenceIds:s.sourceIds.filter(id=>populatedIds.has(id)),missingSources:s.missingSources,coverage:s.coverage as Coverage,sourceStatus:'native_business_pair_comparison'}));
  return {version:'myeongha-customer-reading-source-v1',productId:product.id,title:product.title,character:product.character,route:product.route,scope:source.scope,period:source.period,engineCommit:source.engineCommit,sourceHash:source.sourceHash,chapters,coverageSummary:coverageSummary(chapters),sourceData:source.sourceData,sourceAuthority:source.authority,authority:'isolated_preview_only',officialIssueAuthorized:false,releaseAuthorized:false,maySell:false};
 }
 if(product.route==='specialist'){
  requireExpertV11('specialist' in input&&product.domain!==null,'CUSTOMER_READING_SOURCE_ROUTE');
  requireExpertV11(product.id!=='business.partner'||!input.specialist.request.target,'BUSINESS_PARTNER_ROLE_AND_RESOURCE_REQUIRED');
  const plan=readStoredEditorialPlanV2({...input.specialist,editorialProductId:product.id});
  return projectCustomerSpecialistPlanV1(plan,input.specialist.request.target?'pair':'single');
 }
 if(product.route==='seasonal'){
  requireExpertV11('seasonal' in input&&product.id==='health.seasonal','CUSTOMER_READING_SOURCE_ROUTE');
  return projectCustomerSeasonalPlanV1(projectCustomerSeasonalSourceV1(input.seasonal));
 }
 requireExpertV11((product.route==='pair'||product.route==='temporal')&&'independent' in input&&independentProductId(product.id),'CUSTOMER_READING_SOURCE_ROUTE');
 const source=projectCustomerIndependentReadingSourceV1({...input.independent,productId:product.id});
 requireExpertV11(typeof source.engineCommit==='string'&&source.engineCommit.length>0,'CUSTOMER_READING_ENGINE_COMMIT');
 assertSameOutline(product,source.sections);
 const sourceById=new Map(source.sources.map(row=>[row.id,row]));
 const chapters=source.sections.map((section,index)=>{
  const linkedSourceIds=section.sourceIds.filter(id=>{
   const row=sourceById.get(id);
   if(!row)return false;
   const content='paragraphs' in row?{paragraphs:row.paragraphs,evidence:row.evidence}:'value' in row?row.value:undefined;
   return hasIndependentSourceContent(content);
  });
  const missingSources=section.sourceIds.filter(id=>!linkedSourceIds.includes(id));
  const coverage:Coverage=linkedSourceIds.length===0?'missing':linkedSourceIds.length===section.sourceIds.length?'linked':'partial';
  return {id:section.id,title:section.title,order:index+1,mode:section.mode,engineTopics:[],sourceGroups:[...section.sourceIds],
   evidenceIds:linkedSourceIds,missingSources,coverage,sourceStatus:section.coverage};
 });
 return {version:'myeongha-customer-reading-source-v1',productId:product.id,title:product.title,character:product.character,route:product.route,
  scope:source.scope,period:source.period,engineCommit:source.engineCommit!,sourceHash:source.sourceHash,chapters,coverageSummary:coverageSummary(chapters),
  sourceData:{sources:source.sources,charts:source.charts},sourceAuthority:'isolated_research_preview',authority:'isolated_preview_only',
  officialIssueAuthorized:false,releaseAuthorized:false,maySell:false};
}

// Internal preview only: authorized person records are supplied by the caller, never by the browser.
export function prepareCustomerBusinessPartnerPreviewV1(selection:unknown,authorized:Pick<BusinessPartnerRequest,'subject'|'target'|'referenceDateTime'|'period'|'requestId'>){
 return projectCustomerReadingSourceV1({productId:'business.partner',businessPartner:bindBusinessPartnerSelectionV1(selection,authorized)});
}


export function projectCustomerSeasonalPlanV1(source:ReturnType<typeof projectCustomerSeasonalSourceV1>):Result{
 const product=getEditorialProductV2('health.seasonal');
  assertSameOutline(product,source.sections);
  const chapters=source.sections.map((section,index)=>{
   const catalog=product.sections[index]!,evidenceIds=[...new Set(section.selected.flatMap(row=>row.healthClaimIds))];
   const coverage:Coverage=section.coverage==='native_health_record_linked'&&evidenceIds.length>0?'linked':'missing';
   return {id:section.id,title:section.title,order:index+1,mode:section.mode,engineTopics:[...catalog.engineIds],sourceGroups:[...catalog.sources],
    evidenceIds,missingSources:coverage==='missing'?['health.time']:[],coverage,sourceStatus:section.coverage,...(section.season?{season:section.season}:{})};
  });
  return {version:'myeongha-customer-reading-source-v1',productId:product.id,title:product.title,character:product.character,route:product.route,
   scope:'single',period:source.period,engineCommit:source.engineCommit,sourceHash:source.sourceHash,chapters,coverageSummary:coverageSummary(chapters),
   sourceData:{snapshotId:source.snapshotId,calculationHash:source.calculationHash,natal:source.natal,sourceRows:source.sourceRows,sections:source.sections},sourceAuthority:'isolated_research_preview',
   authority:'isolated_preview_only',officialIssueAuthorized:false,releaseAuthorized:false,maySell:false};
}
