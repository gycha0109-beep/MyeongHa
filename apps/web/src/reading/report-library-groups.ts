import type {NarrativeOwnedItem} from '../../../../packages/api-client/src/saju-narrative-surface.js';

export type ReportLibraryGroup={key:string;base:NarrativeOwnedItem|null;deep:NarrativeOwnedItem[]};
export function groupReportLibrary(items:readonly NarrativeOwnedItem[]):ReportLibraryGroup[]{
 const groups=new Map<string,ReportLibraryGroup>();
 for(const item of items){
  const key=JSON.stringify([item.specialtyId,item.readingId]);
  let group=groups.get(key);
  if(!group){group={key,base:null,deep:[]};groups.set(key,group)}
  if(item.chapterId===null)group.base=item;
  else group.deep.push(item);
 }
 return [...groups.values()];
}

export function reportGroupPages(group:ReportLibraryGroup){
 return group.base?[group.base,...group.deep]:[...group.deep];
}
export function selectedReportPage(group:ReportLibraryGroup,chapterId:string|null|undefined){
 const pages=reportGroupPages(group);
 const index=pages.findIndex(p=>p.chapterId===chapterId);
 return Math.max(0,index);
}
