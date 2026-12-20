const memberOrderIdPattern=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
export function isMemberOrderReadingId(value:unknown):value is string {
 return typeof value==='string'&&memberOrderIdPattern.test(value);
}
export function memberOrderReadingHref(readingId:string):string {
 return 'reading-detail.html?memberOrder='+encodeURIComponent(readingId);
}
export function memberOrderReadingId(search:string):string|null {
 const value=new URLSearchParams(search).get('memberOrder');
 return isMemberOrderReadingId(value)?value:null;
}
export type ReadingProductView = 'catalog'|'detail'|'reader'|'library';
export function readingProductHref(params:Readonly<Record<string,string>>={}):string {
 const page=params.view==='reader'?'reading-detail.html':params.view==='library'?'records.html':'reading.html';
 const query=new URLSearchParams(params).toString();
 return page+(query?'?'+query:'');
}
export function readingProductDetailSelected(search:string):boolean {
 const params=new URLSearchParams(search);
 return params.get('view')==='detail'&&(params.has('product')||params.has('specialty'));
}
export function readingProductReaderSelected(search:string):boolean {
 return new URLSearchParams(search).get('view')==='reader';
}
