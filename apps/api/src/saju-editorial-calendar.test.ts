import {describe,expect,it} from 'vitest';
import {editorialCalendarMonths,overlapsEditorialMonth} from './saju-editorial-calendar.js';
describe('shared editorial report calendar',()=>{
 it('preserves exact Seoul boundaries and rollover for all supported years and months',()=>{
  for(let year=1800;year<=2300;year++)for(let month=1;month<=12;month++){
   const actual=editorialCalendarMonths({startMonth:{year,month},monthCount:12});
   const expected=Array.from({length:12},(_,i)=>{
    const d=new Date(Date.UTC(year,month-1+i,1));
    const key=d.toISOString().slice(0,7);
    const lo=Date.parse(key+'-01T00:00:00+09:00');
    return {key,title:d.getUTCFullYear()+'년 '+(d.getUTCMonth()+1)+'월',lo,hi:Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)-9*3600000};
   });
   expect(actual).toEqual(expected);
  }
 });
 it('uses half-open intervals across year and leap-month boundaries',()=>{
  const [dec,jan,feb,mar]=editorialCalendarMonths({startMonth:{year:2027,month:12},monthCount:4});
  expect(dec!.hi).toBe(jan!.lo);
  expect(feb!.hi-feb!.lo).toBe(29*86400000);
  expect(feb!.hi).toBe(mar!.lo);
  expect(overlapsEditorialMonth(jan!.lo-1,jan!.lo,jan!)).toBe(false);
  expect(overlapsEditorialMonth(jan!.hi,jan!.hi+1,jan!)).toBe(false);
  expect(overlapsEditorialMonth(jan!.lo-1,jan!.lo+1,jan!)).toBe(true);
 });
});
