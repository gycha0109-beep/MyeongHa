import { readFileSync } from 'node:fs';
import { describe,expect,it } from 'vitest';
import { renderPersonalReadingPdf } from './saju-personal-reading-pdf.js';

const fontPath=process.env.MYEONGHA_READING_PDF_FONT;
describe('personal reading PDF',()=>{
 it.skipIf(!fontPath)('creates paginated embedded-font PDF without regenerating text',async()=>{
  const font=readFileSync(fontPath!);
  const pdf=await renderPersonalReadingPdf({title:'결혼·배우자운',character:'라현',issuedAt:'2026-12-07T00:00:00Z',referenceAt:'2026-12-01T00:00:00Z',periodLabel:'2026년 12월 ~ 2027년 11월',preview:true,sections:[{title:'첫 번째 해설',paragraphs:Array.from({length:75},(_,i)=>'본문 '+(i+1)+' · 한글 English 日本語 中文 繁體')} ]},font);
  expect(pdf.subarray(0,5).toString()).toBe('%PDF-');
  expect(pdf.toString('latin1')).toContain('/ToUnicode');
  expect(pdf.toString('latin1').match(/\/Type \/Page\b/g)!.length).toBeGreaterThan(3);
  console.log('PDF_SYNTHETIC_BYTES',pdf.length);
 });
});
