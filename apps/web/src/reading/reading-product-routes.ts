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
