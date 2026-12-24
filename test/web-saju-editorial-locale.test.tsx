import {describe,expect,it} from 'vitest';
import {SAJU_EDITORIAL_PRODUCTS_V2,getEditorialApprovedPriceKrwV2} from '../packages/domain/src/saju-editorial-products-v2.js';
import {translateStaticUi,formatStaticUi} from '../apps/web/ui-i18n.js';
import {sajuWon} from '../apps/web/src/reading/saju-editorial-locale.js';
import {editorialProductPresentation} from '../apps/web/src/reading/editorial-product-presentation.js';

describe('Saju product localization',()=>{
 const locales=['en-US','ja-JP','zh-TW','zh-CN'] as const;
 for(const locale of locales)it('localizes every product title, outline and description in '+locale,()=>{
  for(const product of SAJU_EDITORIAL_PRODUCTS_V2){
   const labels=[product.title,editorialProductPresentation(product).copy,...product.sections.map(section=>section.title)];
   for(const label of labels){
    expect(translateStaticUi(label,locale),label).not.toMatch(/[가-힣]/u);
    expect(translateStaticUi(label,'ko-KR')).toBe(label);
   }
  }
  expect(formatStaticUi('{count}개 목차',{count:'8'},locale)).not.toMatch(/[가-힣]/u);
 });
 it('displays unconverted KRW in all five locales',()=>{
  for(const id of ['relationship','compatibility'])expect(getEditorialApprovedPriceKrwV2(id)).toBe(8900);
  expect(sajuWon(8900,'ko-KR')).toBe('8,900원');
  expect(sajuWon(8900,'en-US')).toBe('₩8,900');
  expect(sajuWon(8900,'ja-JP')).toBe('8,900ウォン');
  expect(sajuWon(8900,'zh-TW')).toBe('8,900韓元');
  expect(sajuWon(8900,'zh-CN')).toBe('8,900韩元');
 });
});
