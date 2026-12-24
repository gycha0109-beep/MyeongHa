import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {describe,it,expect} from 'vitest';

const web=new URL('../apps/web/',import.meta.url);
const read=(name:string)=>readFileSync(new URL(name,web),'utf8');
const manifest=JSON.parse(read('fonts/sources.json')) as Record<string,{fonts:Record<string,{bytes:number;sha256:string}>}>;

describe('self-hosted brand fonts',()=>{
 it('keeps branded web fonts on our origin across the site',()=>{
  for(const file of ['product.css','styles.css']){
   const css=read(file);
   expect(css).toContain('./fonts/noto-serif-kr/font.css');
   expect(css).toContain('./fonts/pretendard-variable/font.css');
   expect(css).not.toMatch(/fonts\.googleapis\.com|cdn\.jsdelivr\.net/);
  }
  const header=read('shared-product-header.css');
  expect(header).toContain('./fonts/maru-buri/font.css');
  expect(header).toContain('600 19px/1.15 "Maru Buri"');
 });
 for(const [family,entry] of Object.entries(manifest)){
  it(`ships all verified ${family} subsets and their font license`,()=>{
   const folder=`fonts/${family}/`,css=read(folder+'font.css');
   const urls=[...css.matchAll(/url\("([^"/]+\.woff2)"\)/g)].map(m=>m[1]);
   expect(css).not.toContain('https://');
   expect(new Set(urls)).toEqual(new Set(Object.keys(entry.fonts)));
   expect(css).toContain('unicode-range:');
   expect(read(folder+'OFL.txt')).toMatch(/SIL OPEN FONT LICENSE/i);
   for(const [name,info] of Object.entries(entry.fonts)){
    const bytes=readFileSync(new URL(folder+name,web));
    expect(bytes.subarray(0,4).toString()).toBe('wOF2');
    expect(bytes.length).toBe(info.bytes);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(info.sha256);
   }
  });
 }
});
