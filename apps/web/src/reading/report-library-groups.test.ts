import {describe,it,expect} from 'vitest';
import type {NarrativeOwnedItem} from '../../../../packages/api-client/src/saju-narrative-surface.js';
import {groupReportLibrary,reportGroupPages,selectedReportPage} from './report-library-groups.js';
const base:NarrativeOwnedItem={readingId:'wealth-1',specialtyId:'wealth',chapterId:null,editorialProductId:'wealth.base',jobId:'base-job',status:'ready',purchasedAt:'2026-12-14T00:00:00Z'};
const invest:NarrativeOwnedItem={...base,chapterId:'wealth.invest',editorialProductId:'wealth.invest',jobId:'invest-job'};
const acquire:NarrativeOwnedItem={...base,chapterId:'wealth.acquire',editorialProductId:'wealth.acquire',jobId:null,status:'purchased'};
const business:NarrativeOwnedItem={...base,readingId:'business-1',specialtyId:'business',editorialProductId:'business.base',status:'retryable_failed'};
describe('report library grouping',()=>{
 it('groups all purchased chapters under one base regardless of order',()=>{
  const groups=groupReportLibrary([invest,business,base,acquire]);
  expect(groups).toHaveLength(2);
  expect(groups[0]).toMatchObject({base,deep:[invest,acquire]});
  expect(groups[1]).toMatchObject({base:business,deep:[]});
 });
 it('never combines separate readings in the same specialty',()=>{
  const second={...base,readingId:'wealth-2'};
  const secondDeep={...invest,readingId:'wealth-2'};
  const groups=groupReportLibrary([secondDeep,base,invest,second]);
  expect(groups).toHaveLength(2);
  expect(groups.find(g=>g.base===second)?.deep).toEqual([secondDeep]);
  expect(groups.find(g=>g.base===base)?.deep).toEqual([invest]);
 });
 it('keeps owned deep reports accessible even when the base is absent',()=>{
  expect(groupReportLibrary([invest,acquire])).toEqual([{key:JSON.stringify(['wealth','wealth-1']),base:null,deep:[invest,acquire]}]);
 });
 it('preserves each report status and never transfers a chapter across a specialty',()=>{
  const other={...business,readingId:base.readingId};
  const groups=groupReportLibrary([base,other,invest]);
  expect(groups).toHaveLength(2);
  expect(groups.find(g=>g.base===base)?.deep).toEqual([invest]);
  expect(groups.find(g=>g.base===other)?.deep).toEqual([]);
 });
});

describe('one card with selectable reports',()=>{
 it('shows base first even if the deep product was purchased most recently',()=>{
  const group=groupReportLibrary([invest,acquire,base])[0]!;
  expect(reportGroupPages(group)).toEqual([base,invest,acquire]);
  expect(selectedReportPage(group,undefined)).toBe(0);
  expect(selectedReportPage(group,null)).toBe(0);
  expect(selectedReportPage(group,'wealth.invest')).toBe(1);
  expect(selectedReportPage(group,'wealth.acquire')).toBe(2);
 });
 it('retains the chosen product when library refresh changes its status or order',()=>{
  const group=groupReportLibrary([acquire,{...invest,status:'retryable_failed'},base])[0]!;
  expect(reportGroupPages(group)[selectedReportPage(group,'wealth.invest')]).toMatchObject({chapterId:'wealth.invest',status:'retryable_failed'});
 });
 it('falls back to an owned report when a selected item is absent',()=>{
  const group=groupReportLibrary([invest])[0]!;
  expect(reportGroupPages(group)[selectedReportPage(group,'wealth.acquire')]).toBe(invest);
 });
});
