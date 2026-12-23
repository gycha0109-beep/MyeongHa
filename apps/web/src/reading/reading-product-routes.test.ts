import {describe,it,expect,vi} from 'vitest';
vi.mock('../../reader-picker-dialog.js',()=>({createDelegatePicker:()=>{throw Error('PREVIEW_PICKER_OPENED')}}));
import {standaloneNarrativeRedirectV1} from '../../../../cloudflare/standalone-narrative-redirect.mjs';
import {existsSync,readFileSync} from 'node:fs';
import {memberOrderReadingHref,memberOrderReadingId,readingProductHref,readingProductDetailSelected,readingProductReaderSelected,publicEditorialProductId} from './reading-product-routes.js';
describe('existing Saju customer pages',()=>{
 it('keeps checkout on Saju and sends only owned reading selectors to the existing report route',()=>{
  expect(readingProductHref({view:'detail',product:'month'})).toBe('reading.html?view=detail&product=month');
  expect(readingProductHref({view:'reader',product:'month',reading:'id'})).toBe('reading-detail.html?view=reader&product=month&reading=id');
  expect(readingProductHref({view:'library'})).toBe('records.html?view=library');
  expect(readingProductDetailSelected('?view=detail&product=wealth.base')).toBe(true);
  expect(readingProductDetailSelected('?topic=money')).toBe(false);
  expect(readingProductReaderSelected('?view=reader&reading=id')).toBe(true);
  expect(readingProductReaderSelected('?readingId=id')).toBe(false);
 });
 it('admits only public catalog base or separate metadata in the detail URL',()=>{
  for(const id of ['career.base','wealth.base','romance.base','month'])expect(publicEditorialProductId('?view=detail&product='+id)).toBe(id);
  for(const search of ['?view=detail&product=invalid','?view=detail&product=career.base&product=wealth.base','?view=reader&product=wealth.base','?product=wealth.base','?view=detail&specialty=wealth','?view=detail&product=wealth.deep.unknown','?view=detail&product='])expect(publicEditorialProductId(search)).toBeNull();
 });
 it('round-trips a member order without changing paid reader or malformed URL handling',()=>{
  const id='026fca90-edb9-421a-8e32-69e8e272bfad';
  const href=memberOrderReadingHref(id);
  expect(href).toBe('reading-detail.html?memberOrder='+id);
  expect(memberOrderReadingId(new URL(href,'http://127.0.0.1').search)).toBe(id);
  for(const value of ['',id.toUpperCase(),id+'%0A','invalid','https://example.invalid']){
   expect(memberOrderReadingId('?memberOrder='+value)).toBeNull();
  }
  expect(memberOrderReadingId('?view=reader&reading='+id)).toBeNull();
 });
 it('never intercepts an owned report link for a preview character selection',async()=>{
  const listeners:Record<string,(event:unknown)=>void>={};
  const oldDocument=globalThis.document,oldWindow=globalThis.window,oldAnchor=globalThis.HTMLAnchorElement,oldElement=globalThis.Element;
  class FakeAnchor {href:string;constructor(href:string){this.href=href;}closest(){return this;}}
  try{
   Object.assign(globalThis,{document:{addEventListener:(name:string,fn:(event:unknown)=>void)=>{listeners[name]=fn;}},window:{location:{href:'http://127.0.0.1:4173/reading.html',origin:'http://127.0.0.1:4173'}},HTMLAnchorElement:FakeAnchor,Element:FakeAnchor});
   // Vite resolves the existing JavaScript reader-picker module.
   await import('../../reading-reader-picker.js');
   let prevented=false;
   listeners.click!({button:0,target:new FakeAnchor('http://127.0.0.1:4173/'+readingProductHref({view:'reader',specialty:'wealth',reading:'owned-report'})),preventDefault(){prevented=true;}});
   expect(prevented).toBe(false);
  }finally{Object.assign(globalThis,{document:oldDocument,window:oldWindow,HTMLAnchorElement:oldAnchor,Element:oldElement});}
 });
 it('does not show a separate specialist shop in navigation and preserves the Saju catalog',()=>{
  expect(existsSync('apps/web/narrative.html')).toBe(false);
  expect(existsSync('apps/web/src/narrative/main.tsx')).toBe(false);
  expect(readFileSync('apps/web/src/home/main.tsx','utf8')).toContain('<HomePage />');
  expect(readFileSync('apps/web/src/reading/ReadingPage.tsx','utf8')).not.toContain('narrative.html');
  expect(readFileSync('apps/web/vite.config.ts','utf8')).not.toContain("'narrative.html'");
  expect(readFileSync('apps/web/src/home/HomePage.tsx','utf8')).toContain('reading.html#saju-design-products-title');
  expect(readFileSync('apps/web/src/reading/ReadingPage.tsx','utf8')).toContain('id="saju-design-products-title"');
  for(const page of ['hall','reading','reading-detail','records','my']){
   const html=readFileSync('apps/web/'+page+'.html','utf8');
   expect(html).not.toContain('href="narrative.html"');
   expect(html).not.toMatch(/(?:product-nav-link|mobile-nav-link)[^>]*href="(?:face-reading|chat|chat-hub)\.html/);
  }
 });

 it('redirects public specialist links without changing owned-reader references',()=>{
  for(const path of ['/narrative','/narrative.html','/narrative.html?view=catalog','/narrative.html?view=detail&product=wealth.base','/narrative.html?view=reader']){
   const req=new Request('https://myeongha.example'+path);
   const r=standaloneNarrativeRedirectV1(req,new URL(req.url));
   expect(r?.status).toBe(302);expect(r?.headers.get('Location')).toBe('/reading.html#saju-design-products-title');
  }
  for(const [path,destination] of [
   ['/narrative.html?view=reader&product=month&reading=owned&chapter=first&next=https://example.invalid','/reading-detail.html?view=reader&product=month&reading=owned&chapter=first'],
   ['/narrative.html?view=reader&specialty=wealth&reading=owned','/reading-detail.html?view=reader&specialty=wealth&reading=owned'],
   ['/narrative.html?view=library','/records.html?view=library'],
  ]){
   const req=new Request('https://myeongha.example'+path);
   const r=standaloneNarrativeRedirectV1(req,new URL(req.url));
   expect(r?.status).toBe(302);expect(r?.headers.get('Location')).toBe(destination);
  }
  for(const path of ['/reading.html','/reading-detail.html?view=reader&reading=owned','/records.html?view=library','/api/saju/narrative/catalog']){
   const req=new Request('https://myeongha.example'+path);
   expect(standaloneNarrativeRedirectV1(req,new URL(req.url))).toBeNull();
  }
 });
});
