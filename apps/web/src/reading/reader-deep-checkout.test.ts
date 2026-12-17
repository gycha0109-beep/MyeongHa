import {describe,it,expect} from 'vitest';
import type {NarrativeOwnedItem} from '../../../../packages/api-client/src/saju-narrative-surface.js';
import {readerDeepCheckoutProduct,findOwnedDeepReading,ownedDeepReaderHref,readerReportFamily} from './reader-deep-checkout.js';
const base:NarrativeOwnedItem={readingId:'base-reading',specialtyId:'wealth',chapterId:null,editorialProductId:'wealth.base',jobId:'base-job',status:'ready',purchasedAt:'2026-12-13T00:00:00Z'};
const deep:NarrativeOwnedItem={...base,chapterId:'wealth.acquire',editorialProductId:'wealth.acquire',jobId:null,status:'purchased'};
describe('inline deep report checkout',()=>{
 it('admits only approved chapters in the current issued report',()=>{
  expect(readerDeepCheckoutProduct(base,'wealth.acquire',true)?.id).toBe('wealth.acquire');
  expect(readerDeepCheckoutProduct(base,'business.base',true)).toBeNull();
  expect(readerDeepCheckoutProduct(base,'wealth.acquire',false)).toBeNull();
  expect(readerDeepCheckoutProduct({...base,status:'purchased'},'wealth.acquire',true)).toBeNull();
  expect(readerDeepCheckoutProduct(deep,'wealth.invest',true)).toBeNull();
 });
 it('does not confuse another reading or a base entitlement with the purchased chapter',()=>{
  expect(findOwnedDeepReading([base,{...deep,readingId:'other'}],base,'wealth.acquire')).toBeUndefined();
  expect(findOwnedDeepReading([base,{...deep,editorialProductId:'wealth.invest'}],base,'wealth.acquire')).toBeUndefined();
  expect(findOwnedDeepReading([base,deep],base,'wealth.acquire')).toBe(deep);
 });
 it('opens the owned deep reader directly without returning to the catalog',()=>{
  expect(ownedDeepReaderHref(deep)).toBe('reading-detail.html?view=reader&specialty=wealth&reading=base-reading&chapter=wealth.acquire');
  expect(()=>ownedDeepReaderHref(base)).toThrow('DEEP_READING_REQUIRED');
 });
});

describe('reader report switcher',()=>{
 it('shows the same owned report family from both base and deep readers, base first',()=>{
  expect(readerReportFamily([deep,base],base)).toEqual({base,owned:[base,deep]});
  expect(readerReportFamily([deep,base],deep)).toEqual({base,owned:[base,deep]});
 });
 it('excludes other readings and specialties',()=>{
  expect(readerReportFamily([deep,base,{...deep,readingId:'other'},{...deep,specialtyId:'business'}],deep).owned).toEqual([base,deep]);
 });
 it('does not make a missing base available for new purchases',()=>{
  expect(readerReportFamily([deep],deep)).toEqual({base:undefined,owned:[deep]});
 });
});
