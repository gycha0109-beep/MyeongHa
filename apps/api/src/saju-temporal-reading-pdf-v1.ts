import type { OfficialReadingRecordAuthorityRowV1 } from './official-reading-record-read.js';
import { getOfficialReadingRecord } from './official-reading-record-read.js';
import { projectProductReadingResponseV2 } from '../../../packages/api-client/src/product-reading-display.js';
import { verifyArchivedSajuProductionIssueProofV1, verifyArchivedTemporalPdfBodyV1, type SajuProductionIssueProofTrustV1 } from './saju-production-reading-issue-source-v1.js';
import { renderPersonalReadingPdf, type PersonalReadingDocument } from './saju-personal-reading-pdf.js';
import { ApiCommandError } from './api-error.js';

/** Uses the existing archived response and signed period; never calls the engine or writer. */
export async function prepareTemporalReadingPdfV1(input:Readonly<{
 subjectId:string; row:OfficialReadingRecordAuthorityRowV1; receipt:unknown;
 trusts:readonly SajuProductionIssueProofTrustV1[];
 deletedEvidence?:Readonly<{component:'year'|'month';periodReference:string}>;
}>):Promise<PersonalReadingDocument>{
 const row=input.row;
 const component=row.approvedComponent;
 if(component!=='year'&&component!=='month')throw new ApiCommandError('NOT_FOUND','Temporal reading not found.');
 const record=await getOfficialReadingRecord({resolvedSubjectId:input.subjectId,readingId:row.readingId,authorityPort:{readRecord:()=>row}});
 const verifyInput={receipt:input.receipt,trusts:input.trusts,readingId:row.readingId,storedResponse:record.reading,storedResponseHash:row.responseHash};
 const proof=input.deletedEvidence?verifyArchivedTemporalPdfBodyV1(verifyInput,input.deletedEvidence):verifyArchivedSajuProductionIssueProofV1(verifyInput);
 const temporal=proof?.readerSource?.temporal;
 const receipt=input.receipt as {component?:unknown;periodReferenceDateTime?:unknown}|null;
 if(!proof||!receipt||receipt.component!==component||typeof receipt.periodReferenceDateTime!=='string'||(!input.deletedEvidence&&temporal?.calendar.scope!==(component==='year'?'annual':'monthly')))throw new ApiCommandError('NOT_FOUND','Signed temporal archive unavailable.');
 const display=projectProductReadingResponseV2(record.reading);
 if(display.kind!=='delivered'||display.responseState!=='delivered'||display.readingId!==row.readingId)throw new ApiCommandError('NOT_FOUND','Temporal archive unavailable.');
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'numeric'}).formatToParts(new Date(receipt.periodReferenceDateTime));
 const year=parts.find(p=>p.type==='year')?.value,month=parts.find(p=>p.type==='month')?.value;
 if(!year||!month||record.readerCharacterIds.length!==1)throw Error('TEMPORAL_PDF_METADATA_INVALID');
 const periodLabel=year+'년'+(component==='month'?' '+month+'월':'');
 return {title:periodLabel+(component==='year'?' 올해의 운세':' 이달의 운세'),character:record.readerCharacterIds[0]!,issuedAt:record.completedAt,referenceAt:receipt.periodReferenceDateTime,periodLabel,preview:false,sections:[...display.steps.map(s=>({title:s.title,paragraphs:[s.primary,...s.supporting,...s.structure]})),...(display.notices.length?[{title:'해설 안내',paragraphs:display.notices}]:[])]};
}
export async function renderTemporalReadingPdfV1(input:Parameters<typeof prepareTemporalReadingPdfV1>[0],font:Buffer){
 return renderPersonalReadingPdf(await prepareTemporalReadingPdfV1(input),font);
}
