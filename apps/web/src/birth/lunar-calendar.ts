import { LUNAR_START_YEAR, LUNAR_YEAR_ROWS } from './lunar-calendar-data.js';

export function lunarMonthInfo(year:number,month:number,leap=false) {
 const row=LUNAR_YEAR_ROWS[year-LUNAR_START_YEAR];
 if(!Number.isInteger(year)||!Number.isInteger(month)||month<1||month>12||!row)return null;
 const [yearStart,code]=row;
 if(yearStart===undefined||code===undefined)return null;
 const leapMonth=code&15;
 if(leap&&leapMonth!==month)return null;
 const normalDays=(m:number)=>(code&(65536>>m))?30:29;
 const leapDays=(code&65536)?30:29;
 let start=yearStart;
 for(let m=1;m<month;m++){
  start+=normalDays(m);
  if(m===leapMonth) start+=leapDays;
 }
 if(leap)start+=normalDays(month);
 const date=new Date(start*86400000);
 return {startWeekday:date.getUTCDay(),days:leap?leapDays:normalDays(month),leapMonth,solarStartDay:start};
}
