import {MyeongHaApiClientErrorV1,readReadingHistoryPageV1,type MyeongHaApiClientV1,type ReadingHistoryItemV1} from '@myeongha/api-client';

/** The same owner-scoped archive as the public web records page. */
export async function readMobilePublicReportLibrary(client:MyeongHaApiClientV1,bearer:string):Promise<readonly ReadingHistoryItemV1[]>{
 const readings:ReadingHistoryItemV1[]=[],seenIds=new Set<string>(),seenCursors=new Set<string>();
 let cursor:string|undefined;
 for(;;){
  const page=await readReadingHistoryPageV1(client,bearer,{pageSize:50,...(cursor?{cursor}:{})});
  for(const item of page.readings){
   if(seenIds.has(item.readingId))throw new MyeongHaApiClientErrorV1('malformed_response','ARCHIVE_DUPLICATE_RECORD','Archive returned duplicate records.');
   seenIds.add(item.readingId);readings.push(item);
  }
  if(!page.pagination.hasMore)return readings;
  const next=page.pagination.nextCursor;
  if(!next||seenCursors.has(next))throw new MyeongHaApiClientErrorV1('malformed_response','ARCHIVE_CURSOR_INVALID','Archive cursor did not advance.');
  seenCursors.add(next);cursor=next;
 }
}
