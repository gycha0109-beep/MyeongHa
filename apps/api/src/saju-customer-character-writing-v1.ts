import {getSajuCharacterFirstWritingV1} from '../../../packages/domain/src/saju-character-first-writing-v1.js';
import {projectCustomerReadingSourceV1} from './saju-customer-reading-source-v1.js';

type Source=ReturnType<typeof projectCustomerReadingSourceV1>;
type Row=Record<string,unknown>;
function row(value:unknown):Row {
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('CHARACTER_FIRST_INVALID_SOURCE_ROW');
 return value as Row;
}
function rows(value:unknown):Row[]{
 if(!Array.isArray(value))throw Error('CHARACTER_FIRST_INVALID_SOURCE_ROWS');
 return value.map(row);
}

/** Keep the engine's existing source references and coverage; do not turn missing
 * sources, conditional findings or independent partner periods into conclusions.
 * This prepares an isolated writing request, not an official report or sale. */
export function buildCustomerCharacterFirstPreviewV1(source:Source){
 const writing=getSajuCharacterFirstWritingV1(source.productId);
 if(source.authority!=='isolated_preview_only'||source.officialIssueAuthorized!==false||source.releaseAuthorized!==false||source.maySell!==false)
  throw Error('CHARACTER_FIRST_PREVIEW_AUTHORITY_REQUIRED');
 if(source.character!==writing.character||source.route!==writing.route||source.title!==writing.title||
    source.chapters.length!==writing.sections.length||!source.sourceHash||!source.engineCommit)
  throw Error('CHARACTER_FIRST_PRODUCT_MISMATCH');
 const expectedScope=writing.route==='pair'?'pair':['business.partner','romance.develop','marriage.conjugal'].includes(writing.productId)?source.scope:'single';
 if(source.scope!==expectedScope)throw Error('CHARACTER_FIRST_SCOPE_MISMATCH');
 const data=row(source.sourceData);
 const evidence=new Map<string,Row[]>();
 function add(id:unknown,value:Row){
  if(typeof id!=='string'||!id)throw Error('CHARACTER_FIRST_SOURCE_ID_MISSING');
  const previous=evidence.get(id)??[];
  if(!previous.includes(value))evidence.set(id,[...previous,value]);
 }
 let context:Row={};
 let seasonalSections:Row[]=[];
 if(writing.productId==='business.partner'&&source.scope==='pair'){
  for(const value of rows(data.values))add(value.id,value);
  context={roles:data.roles,resourceArrangement:data.resourceArrangement,pairState:data.pairState,
   pairPattern:data.pairPattern,requiredInputs:data.requiredInputs,jointPeriodJudgment:data.jointPeriodJudgment};
 }else if(writing.route==='specialist'){
  for(const value of [...rows(data.fields),...rows(data.nativeTexts)])add(value.id,value);
 }else if(writing.route==='seasonal'){
  seasonalSections=rows(data.sections);
  for(const scenario of rows(data.sourceRows)){
   for(const value of rows(scenario.paragraphs))add(row(value.claim).claimId,{...value,scenario:scenario.index});
  }
 }else{
  for(const value of rows(data.sources))add(value.id,value);
  context={charts:data.charts};
 }
 const used=new Set<string>();
 const sections=source.chapters.map((chapter,index)=>{
  const outline=writing.sections[index]!;
  if(chapter.id!==outline.id||chapter.title!==outline.title||chapter.mode!==outline.mode||chapter.order!==index+1)
   throw Error('CHARACTER_FIRST_OUTLINE_MISMATCH');
  const ids=[...new Set(chapter.evidenceIds)];
  if((chapter.coverage==='linked'&&ids.length===0)||ids.some(id=>!evidence.has(id)))
   throw Error('CHARACTER_FIRST_UNRESOLVED_EVIDENCE');
  ids.forEach(id=>used.add(id));
  const selected=seasonalSections.find(value=>value.id===chapter.id);
  if(writing.route==='seasonal'&&!selected)throw Error('CHARACTER_FIRST_SEASON_MISMATCH');
  return {id:chapter.id,title:chapter.title,mode:chapter.mode,order:chapter.order,
   evidenceIds:ids,coverage:chapter.coverage,missingSources:chapter.missingSources,
   sourceStatus:chapter.sourceStatus,...(chapter.season?{season:chapter.season}:{}),
   ...(selected?{seasonalSelection:selected,...(selected.includeNatalContext===true?{natalContext:data.natal}:{})}:{})};
 });
 return {version:writing.version,productId:writing.productId,title:writing.title,character:writing.character,
  system:writing.system,source:{scope:source.scope,period:source.period,engineCommit:source.engineCommit,
   sourceHash:source.sourceHash,sourceAuthority:source.sourceAuthority,coverageSummary:source.coverageSummary,
   sections,context,evidence:[...used].map(id=>({id,rows:evidence.get(id)!}))},
  previewOnly:true as const,providerCalls:0 as const,officialIssueAuthorized:false as const,
  releaseAuthorized:false as const,maySell:false as const};
}

/** One entry point for the catalog's specialist, seasonal, pair and temporal routes.
 * The existing source router validates its engine inputs. This wrapper
 * only prepares the character's writing request and does not invoke a model. */
export function prepareCustomerCharacterFirstPreviewV1(input:Parameters<typeof projectCustomerReadingSourceV1>[0]){
 return buildCustomerCharacterFirstPreviewV1(projectCustomerReadingSourceV1(input));
}
