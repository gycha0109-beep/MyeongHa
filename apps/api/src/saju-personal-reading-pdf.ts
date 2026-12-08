import PDFDocument from 'pdfkit';
import { readFile } from 'node:fs/promises';

export type PersonalReadingDocument = {
  title: string; character: string; issuedAt: string; referenceAt: string; periodLabel: string;
  preview: boolean; sections: readonly { title:string; paragraphs:readonly string[]; roleLabel?:string }[];
};
export const PERSONAL_PDF_NOTICE = '개인 소장용 · 전통 명리 해석이며 의료·법률·투자 등 전문적 판단을 대체하지 않습니다.';
export async function renderPersonalReadingPdf(input:PersonalReadingDocument, font:Buffer):Promise<Buffer>{
  if(!input.title.trim()||!input.character.trim()||!input.sections.length||!Number.isFinite(Date.parse(input.issuedAt))||!Number.isFinite(Date.parse(input.referenceAt)))throw Error('READING_PDF_INVALID');
  const doc=new PDFDocument({size:'A5',margins:{top:44,bottom:48,left:36,right:36},bufferPages:true,info:{Title:input.title,Author:'MyeongHa',Subject:'Personal reading'}});
  const chunks:Buffer[]=[];
  const done=new Promise<Buffer>((resolve,reject)=>{doc.on('data',b=>chunks.push(Buffer.from(b)));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject)});
  const fontName='reading';
  doc.registerFont(fontName,font).font(fontName);
  // PDFKit exposes the embedded fontkit font. Fail closed rather than output .notdef glyphs.
  const glyphFont=(doc as unknown as {_font:{font:{hasGlyphForCodePoint(c:number):boolean}}})._font.font;
  const all=[input.title,input.character,input.periodLabel,PERSONAL_PDF_NOTICE,'명하 · MYEONGHA','개인 소장용 해설서','발급일','분석 기준일','분석 기간','목차','시험용 미리보기 · 공식 발급본 아님','첫째 명식','둘째 명식','두 명식 비교',...input.sections.flatMap(s=>[s.title,s.roleLabel??'',...s.paragraphs])];
  if(all.join('').length>1_000_000||all.some(s=>Array.from(s).some(ch=>!/[\r\n\t]/u.test(ch)&&!glyphFont.hasGlyphForCodePoint(ch.codePointAt(0)!))))throw Error('READING_PDF_GLYPH_UNAVAILABLE');
  const date=(v:string)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v));
  const width=doc.page.width-72;
  const ink='#20342f', muted='#57645d', accent='#936b3f';
  const text=(s:string,size=11,color=ink)=>doc.font(fontName).fontSize(size).fillColor(color).text(s,{width,lineGap:5});
  const ensure=(h:number)=>{if(doc.y+h>doc.page.height-48)doc.addPage()};
  doc.rect(0,0,doc.page.width,10).fill(accent);
  text('명하 · MYEONGHA',12,accent);doc.moveDown(2);
  text('개인 소장용 해설서',11,muted);text(input.title,25);text(input.character,14,accent);
  doc.moveDown(2);text('발급일  '+date(input.issuedAt),10);text('분석 기준일  '+date(input.referenceAt),10);text('분석 기간  '+input.periodLabel,10);
  doc.moveDown(1);if(input.preview)text('시험용 미리보기 · 공식 발급본 아님',10,accent);text(PERSONAL_PDF_NOTICE,9,muted);
  doc.addPage();text('목차',20);doc.moveDown();
  for(const [i,s] of input.sections.entries())text(String(i+1).padStart(2,'0')+'  '+s.title,11);
  doc.addPage();
  for(const [i,s] of input.sections.entries()){
    ensure(80);text(String(i+1).padStart(2,'0'),10,accent);text(s.title,17);
    if(s.roleLabel)text(s.roleLabel,10,muted);doc.moveDown(.5);
    for(const p of s.paragraphs){text(p);doc.moveDown(.65)}
    doc.moveDown(.7);
  }
  const pages=doc.bufferedPageRange();
  for(let i=0;i<pages.count;i++){doc.switchToPage(pages.start+i);const old=doc.page.margins.bottom;doc.page.margins.bottom=0;
    doc.font(fontName).fontSize(8).fillColor(muted).text('MYEONGHA   |   '+(i+1)+' / '+pages.count,36,doc.page.height-28,{width,align:'right',lineBreak:false});doc.page.margins.bottom=old;}
  doc.end();return done;
}
export async function readIsolatedPdfFont(){
  if(process.env.NODE_ENV==='production'||process.env.MYEONGHA_EXPERT_V11_DB!=='explicit-local-only')throw Error('READING_PDF_ISOLATED_ONLY');
  const path=process.env.MYEONGHA_READING_PDF_FONT;
  if(!path)throw Error('READING_PDF_FONT_REQUIRED');
  const font=await readFile(path);if(font.length>64*1024*1024)throw Error('READING_PDF_FONT_INVALID');return font;
}
