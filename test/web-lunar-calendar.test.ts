import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { lunarMonthInfo } from '../apps/web/src/birth/lunar-calendar.js';

describe('web Korean lunar month geometry',()=>{
 const sample=(year:number,month:number,leap:boolean,iso:string,weekday:number,days:number)=>{
  const info=lunarMonthInfo(year,month,leap)!;
  expect(new Date(info.solarStartDay*86400000).toISOString().slice(0,10)).toBe(iso);
  expect(info.startWeekday).toBe(weekday);
  expect(info.days).toBe(days);
 };
 it('matches known Korean dates including official KASI leap months',()=>{
  sample(1996,1,false,'1996-02-19',1,29);
  // https://astro.kasi.re.kr/kor/life/post/calendarData?year=2023
  sample(2023,2,false,'2023-02-20',1,30);
  sample(2023,2,true,'2023-03-22',3,29);
  // https://astro.kasi.re.kr/kor/life/post/calendarData?year=2025
  sample(2025,6,true,'2025-07-25',5,29);
  expect(lunarMonthInfo(1996,1,true)).toBeNull();
  expect(lunarMonthInfo(2023,3,true)).toBeNull();
 });
 it('supports every month over engine-backed web range without gaps or imaginary leap dates',()=>{
  let previous:number|undefined;
  for(let y=1800;y<=2100;y++){
   for(let m=1;m<=12;m++){
    const normal=lunarMonthInfo(y,m)!;
    expect([29,30]).toContain(normal.days);
    if(previous!==undefined)expect(normal.solarStartDay).toBe(previous);
    previous=normal.solarStartDay+normal.days;
    const leap=lunarMonthInfo(y,m,true);
    if(normal.leapMonth===m){
     expect(leap).not.toBeNull();
     expect(leap!.solarStartDay).toBe(previous);
     previous=leap!.solarStartDay+leap!.days;
    }else expect(leap).toBeNull();
   }
  }
  expect(lunarMonthInfo(1799,1)).toBeNull();
  expect(lunarMonthInfo(2101,1)).toBeNull();
 });
 it('generated data is exactly derived from the checked-in pinned calculation engine',()=>{
  execFileSync(process.execPath,['scripts/operations/build-web-lunar-calendar.mjs','--check']);
 });
});
