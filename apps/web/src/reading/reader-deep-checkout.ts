import {SAJU_EDITORIAL_PRODUCTS_V2,getEditorialApprovedSinglePriceKrwV2} from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import type {NarrativeOwnedItem} from '../../../../packages/api-client/src/saju-narrative-surface.js';
import {readingProductHref} from './reading-product-routes.js';

export function readerDeepCheckoutProduct(base:NarrativeOwnedItem,chapterId:string,available:boolean){
 if(!available||base.status!=='ready'||base.retention?.expired||base.chapterId!==null||base.editorialProductId!==base.specialtyId+'.base')return null;
 const product=SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===chapterId&&p.kind==='deep'&&p.domain===base.specialtyId);
 if(!product||getEditorialApprovedSinglePriceKrwV2(product.id)===null)return null;
 return product;
}
export function findOwnedDeepReading(rows:readonly NarrativeOwnedItem[],base:NarrativeOwnedItem,productId:string){
 return rows.find(x=>x.readingId===base.readingId&&x.specialtyId===base.specialtyId&&x.chapterId===productId&&x.editorialProductId===productId);
}
export function ownedDeepReaderHref(item:NarrativeOwnedItem){
 if(!item.chapterId)throw Error('DEEP_READING_REQUIRED');
 return readingProductHref({view:'reader',specialty:item.specialtyId,reading:item.readingId,chapter:item.chapterId});
}

export function readerReportFamily(rows:readonly NarrativeOwnedItem[],current:NarrativeOwnedItem){
 const family=rows.filter(i=>i.readingId===current.readingId&&i.specialtyId===current.specialtyId);
 const base=family.find(i=>i.chapterId===null);
 return {base,owned:base?[base,...family.filter(i=>i.chapterId!==null)]:family};
}
