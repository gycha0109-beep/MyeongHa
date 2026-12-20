/** Civil calendar for editorial reports, not astronomical solar-term calculation.
 * Preserve the existing UTC+09:00 report convention and half-open intervals. */
const SEOUL_OFFSET_MS=9*3600000;
export function editorialMonthBounds(year:number,month:number){
 return {lo:Date.UTC(year,month-1,1)-SEOUL_OFFSET_MS,hi:Date.UTC(year,month,1)-SEOUL_OFFSET_MS};
}
export function editorialCalendarMonths(period:{startMonth:{year:number;month:number};monthCount:number}){
 const {year,month}=period.startMonth;
 return Array.from({length:period.monthCount},(_,i)=>{
  const d=new Date(Date.UTC(year,month-1+i,1));
  const y=d.getUTCFullYear(),m=d.getUTCMonth()+1;
  return {key:d.toISOString().slice(0,7),title:y+'년 '+m+'월',...editorialMonthBounds(y,m)};
 });
}
export function overlapsEditorialMonth(start:number,end:number,month:{lo:number;hi:number}){
 return start<month.hi&&end>month.lo;
}
