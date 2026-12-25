import PDFDocument from 'pdfkit';
import {readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {reportLocaleOrKorean,type SajuReportLocale} from '../../../packages/domain/src/saju-report-locale.js';
import {reportText,reportByline} from './saju-report-localization.js';

export type PersonalReadingSection={title:string;paragraphs:readonly string[];roleLabel?:string;summary?:string;keyPoint?:string;reflectionQuestion?:string;basis?:string};
export type PersonalReadingDocument={
 title:string;character:string;issuedAt:string;referenceAt:string;periodLabel:string;
 preview:boolean;sections:readonly PersonalReadingSection[];reportLocale?:SajuReportLocale;
};
export const PERSONAL_PDF_NOTICE='개인 소장용 · 전통 명리 해석이며 의료·법률·투자 등 전문적 판단을 대체하지 않습니다.';
const characters:Record<string,[string,string]>={'백헌':['baekheon','#9b713b'],'태겸':['taegyeom','#9e5141'],'여울':['yeoul','#a06379'],'세연':['seyeon','#9a744c'],'서린':['seorin','#6c788b'],'라현':['rahyeon','#92724d'],'미라':['mira','#678674'],'윤호':['yunho','#61768c'],'도윤':['doyoon','#81718f']};
const root=resolve(process.cwd(),'apps/api/assets/reading-pdf');
const artCache=new Map<string,Promise<Buffer|undefined>>();
function artwork(name:string){
 let value=artCache.get(name);
 if(!value){value=readFile(resolve(root,name+'.jpg')).catch(()=>undefined);artCache.set(name,value)}
 return value;
}
export async function renderPersonalReadingPdf(input:PersonalReadingDocument,font:Buffer):Promise<Buffer>{
 if(!input.title.trim()||!input.character.trim()||!input.sections.length||!Number.isFinite(Date.parse(input.issuedAt))||!Number.isFinite(Date.parse(input.referenceAt)))throw Error('READING_PDF_INVALID');
 const identity=Object.entries(characters).find(([name,[key]])=>input.character===name||input.character===key||(key==='doyoon'&&input.character==='doyun'));
 const name=identity?.[0]??input.character,accent=identity?.[1][1]??'#8e6940';
 const locale=reportLocaleOrKorean(input.reportLocale),t=(s:string)=>reportText(s,locale),displayName=t(name);
 const notice=t(PERSONAL_PDF_NOTICE),expertByline=reportByline(name,locale,'expert'),keyByline=reportByline(name,locale,'key');
 const art=await Promise.all([identity?artwork(identity[1][0]):Promise.resolve(undefined),artwork('ink-paper'),artwork('ink-dark')]);
 // PDFKit caches string sources within each document, but re-embeds a Buffer
 // on every draw. Stable data URLs reuse one embedded image per artwork.
 const [portrait,paper,dark]=art.map(bytes=>bytes?'data:image/jpeg;base64,'+bytes.toString('base64'):undefined);
 const doc=new PDFDocument({size:'A5',margin:0,bufferPages:true,autoFirstPage:false,info:{Title:input.title,Author:'MyeongHa',Subject:'Personal reading'}});
 const chunks:Buffer[]=[];
 const done=new Promise<Buffer>((resolve,reject)=>{doc.on('data',b=>chunks.push(Buffer.from(b)));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject)});
 doc.registerFont('reading',font).font('reading');
 const currentTypeface=()=>(doc as unknown as {_font:{font:{hasGlyphForCodePoint(c:number):boolean}}})._font.font;
 const glyphFont=currentTypeface();
 const labels=['명하','MYEONGHA','개인 소장용 해설서','전문 해설서','해설서 정보','해설 분야','담당 해설','발급일','분석 기준일','분석 기간','목차','시험용 미리보기 · 공식 발급본 아님','핵심 해석','스스로에게 묻는 질문','부록 · 이 사주의 근거','핵심 정리','계속','사주가 전하는 흐름, 당신만의 길을 비추는 해설서'];
 const all=[input.title,input.character,name,displayName,expertByline,keyByline,input.periodLabel,notice,...labels.map(t),...input.sections.flatMap(s=>[s.title,s.roleLabel??'',s.summary??'',s.keyPoint??'',s.reflectionQuestion??'',s.basis??'',...s.paragraphs])];
 if(all.join('').length>1_000_000||all.some(s=>Array.from(s).some(ch=>!/[\r\n\t]/u.test(ch)&&!glyphFont.hasGlyphForCodePoint(ch.codePointAt(0)!))))throw Error('READING_PDF_GLYPH_UNAVAILABLE');
 // Use real regular and bold typefaces when installed. Never depend on a
 // platform font for correctness: the validated caller font remains the fallback.
 let bodyFace='reading',heading='reading';
 const supports=()=>all.every(s=>Array.from(s).every(ch=>/[\r\n\t]/u.test(ch)||currentTypeface().hasGlyphForCodePoint(ch.codePointAt(0)!)));
 if(process.env.MYEONGHA_READING_PDF_FONT){
  const fontDir=dirname(process.env.MYEONGHA_READING_PDF_FONT);
  for(const [file,alias] of [['NotoSansCJKkr-Regular.otf','body'],['HANBatangB.ttf','heading'],['NotoSansCJKkr-Bold.otf','heading-fallback']] as const){
   try{
    const bytes=await readFile(resolve(fontDir,file));doc.registerFont(alias,bytes).font(alias);
    if(supports()){if(alias==='body')bodyFace=alias;else{heading=alias;break}}
   }catch{/* use validated caller font */}
  }
 }
 if(heading==='reading')heading=bodyFace;
 doc.font(bodyFace);
 const W=419.53,H=595.28,L=39,R=W-39,C=R-L,B=H-58;
 const ink='#382b23',muted='#735e4c',gold='#d8b67d',cream='#fbefdb';
 const date=(v:string)=>new Intl.DateTimeFormat(locale==='ko-KR'?'sv-SE':locale,{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v)).replace(/-/g,'. ');
 let page=0,y=0,sectionIndex=0;
 const darkPages=new Set<number>();
 const line=(x1:number,y1:number,x2:number,y2:number,color:string,width=.65)=>doc.save().lineWidth(width).strokeColor(color).moveTo(x1,y1).lineTo(x2,y2).stroke().restore();
 const label=(s:string,x:number,top:number,size:number,color:string,width=C,align:'left'|'center'|'right'='left',face=bodyFace)=>{
  doc.font(face).fontSize(size).fillColor(color).text(s==='명하'||s==='명 하'?s:t(s),x,top,{width,align,lineGap:2});
 };
 const measure=(s:string,size=11.5,width=C,face=bodyFace,gap=5)=>doc.font(face).fontSize(size).heightOfString(s,{width,lineGap:gap});
 const frame=(color:string)=>{
  doc.save().lineWidth(.65).strokeColor(color).rect(12,12,W-24,H-24).stroke().lineWidth(.35).rect(16,16,W-32,H-32).stroke();
  for(const [x0,y0,sx,sy] of [[20,20,1,1],[W-20,20,-1,1],[20,H-20,1,-1],[W-20,H-20,-1,-1]] as const){
   doc.moveTo(x0,y0+30*sy).lineTo(x0,y0).lineTo(x0+30*sx,y0).stroke();
   for(let i=0;i<3;i++){const a=4+i*5;doc.rect(sx===1?x0+a:x0-a-7,sy===1?y0+a:y0-a-7,7,7).stroke()}
  }doc.restore();
 };
 const pageArt=(isDark=false,cover=false)=>{
  doc.addPage();page++;
  if(isDark)darkPages.add(page);
  const asset=cover&&portrait?portrait:isDark?dark:paper;
  doc.rect(0,0,W,H).fill(isDark?'#1d1d1e':'#f9f0e2');
  if(asset)doc.image(asset,0,0,{width:W,height:H});
  frame(isDark?gold:'#b69b76');y=47;
 };
 const logo=(top:number,color:string)=>{
  label('명 하',L,top,25,color,C,'center',heading);
  label('M Y E O N G H A',L,top+33,8,color,C,'center');
  doc.save().roundedRect(W/2+40,top+4,18,23,2).fill('#a14b40').restore();
  label('명하',W/2+41,top+10,7,'#fff0d8',16,'center');
 };
 const rule=(at:number,color=accent)=>line(L,at,R,at,color,.7);
 const fit=(s:string,max:number,min:number,width=C,face=heading)=>{let size=max;while(size>min&&measure(s,size,width,face,2)>size*2.7)size--;return size};
 const chapterPages:number[]=[];
 const tocEntries=input.sections.map((s,i)=>({s,i,h:Math.max(30,measure(s.title,11,C-72,bodyFace,2)+10)}));
 const tocGroups:typeof tocEntries[]=[];let group:typeof tocEntries=[],used=0;
 for(const row of tocEntries){if(group.length&&used+row.h>390){tocGroups.push(group);group=[];used=0}group.push(row);used+=row.h}
 if(group.length)tocGroups.push(group);
 // 1. Illustrated cover, 2. colophon, 3+. dark contents pages.
 pageArt(true,true);logo(29,gold);
 if(dark){doc.save().rect(0,445,W,H-445).clip();doc.image(dark,0,0,{width:W,height:H});doc.restore()}
 const shade=doc.linearGradient(0,335,0,480).stop(0,'#151416',0).stop(.60,'#151416',.87).stop(1,'#151416',.95);
 doc.save().rect(0,335,W,145).fill(shade).restore();
 frame(gold);
 label('개인 소장용 해설서',L,389,10,gold);
 const coverSize=fit(input.title,40,20,C,heading);
 label(input.title,L,415,coverSize,cream,C,'left',heading);
 const coverTitleH=measure(input.title,coverSize,C,heading,2);
 label(expertByline,L,420+coverTitleH,15,gold,C,'left',heading);
 if(input.preview)label('시험용 미리보기 · 공식 발급본 아님',L,H-65,8,cream);
 pageArt();logo(35,ink);
 label('해설서 정보',L,108,25,ink,C,'left',heading);rule(147);
 let infoY=164;
 for(const [k,v] of [['해설 분야',input.title],['담당 해설',displayName],['발급일',date(input.issuedAt)],['분석 기준일',date(input.referenceAt)],['분석 기간',input.periodLabel]] as const){
  const h=Math.max(39,measure(v,11,C-92,bodyFace,2)+17);
  label(k,L,infoY+7,10,accent,83);
  label(v,L+92,infoY+5,11,ink,C-92);
  line(L,infoY+h,R,infoY+h,'#cbb79b',.45);infoY+=h;
 }
 label(input.preview?'시험용 미리보기 · 공식 발급본 아님':'개인 소장용 해설서',L,infoY+18,10,accent,C,'center');
 label(PERSONAL_PDF_NOTICE,L,infoY+44,9,muted,C,'center');
 const tocPages:number[]=[];
 for(const _ of tocGroups){pageArt(true);tocPages.push(page)}
 const newChapterPage=(continued:boolean)=>{
  pageArt();
  const s=input.sections[sectionIndex]!;
  label(String(sectionIndex+1).padStart(2,'0'),L,42,continued?18:30,accent,57,'left',heading);
  label(input.title+' · '+t(continued?'계속':'전문 해설서'),L+65,continued?49:55,9,muted,C-65);
  const titleSize=continued?17:fit(s.title,25,18,C,heading);
  label(s.title,L,continued?78:95,titleSize,ink,C,'left',heading);
  y=(continued?78:95)+measure(s.title,titleSize,C,heading,2)+13;
  rule(y);y+=18;
  if(!continued&&s.roleLabel){label(s.roleLabel,L,y,10,muted);y+=measure(s.roleLabel,10)+8}
 };
 // Explicit block pagination prevents clipped paragraphs and keeps callout labels with text.
 function block(content:string,kind:'body'|'summary'|'key'|'question'){
  if(!content.trim())return;
  const boxed=kind==='key'||kind==='question',pad=boxed?12:0,w=C-2*pad;
  const size=kind==='key'?12:11.5,gap=5;
  const title=kind==='key'?'핵심 해석':kind==='question'?'스스로에게 묻는 질문':'';
  let rest=Array.from(content);
  while(rest.length){
   const overhead=boxed?45:0;
   if(B-y<overhead+35)newChapterPage(true);
   let n=rest.length;
   const height=(len:number)=>measure(rest.slice(0,len).join(''),size,w,bodyFace,gap);
   if(height(n)>B-y-overhead-7){
    let lo=1,hi=n;
    while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(height(mid)<=B-y-overhead-7)lo=mid;else hi=mid-1}
    n=lo;
    if(n<rest.length){const cut=rest.slice(0,n).join('').search(/\s+[^\s]*$/u);if(cut>n*.8)n=cut+1}
   }
   const piece=rest.slice(0,n).join(''),h=height(n);
   if(boxed){
    const boxH=h+overhead;doc.save().roundedRect(L,y,C,boxH,3).fillAndStroke(kind==='key'?'#f0dfc4':'#f7eadd',accent).restore();
    doc.save().lineWidth(.35).strokeColor(accent).roundedRect(L+3,y+3,C-6,boxH-6,2).stroke().restore();
    label(title,L+pad,y+9,10,accent,w,'left',heading);
    line(L+pad,y+26,R-pad,y+26,'#c5aa82',.45);
    doc.font(bodyFace).fontSize(size).fillColor(ink).text(piece,L+pad,y+33,{width:w,lineGap:gap});y+=boxH+14;
   }else{
    doc.font(bodyFace).fontSize(size).fillColor(kind==='summary'?muted:ink).text(piece,L,y,{width:w,lineGap:gap});y+=h+12;
   }
   rest=rest.slice(n);
   if(rest.length)newChapterPage(true);
  }
 }
 for(const [i,s] of input.sections.entries()){
  sectionIndex=i;newChapterPage(false);chapterPages.push(page);
  if(s.summary)block(s.summary,'summary');
  if(s.keyPoint)block(s.keyPoint,'key');
  for(const p of s.paragraphs)block(p,'body');
  if(s.reflectionQuestion)block(s.reflectionQuestion,'question');
 }
 // A summary is a verbatim extract of supplied key points, never an invented prediction.
 const keyPoints=input.sections.filter(s=>s.keyPoint?.trim());
 if(keyPoints.length){
  const startSummary=()=>{pageArt();label('핵심 정리',L,44,25,ink,C,'left',heading);rule(83);y=101};
  startSummary();
  for(const s of keyPoints){
   const titleH=measure(s.title,10.5,C,bodyFace,2);
   if(y+titleH+45>B)startSummary();
   label(s.title,L,y,10.5,accent);y+=titleH+5;
   let rest=Array.from(s.keyPoint!);
   while(rest.length){
    if(B-y<28)startSummary();
    let n=rest.length;
    while(n>1&&measure(rest.slice(0,n).join(''),11,C,bodyFace,4)>B-y-10)n=Math.max(1,Math.floor(n*.8));
    const piece=rest.slice(0,n).join('');
    doc.font(bodyFace).fontSize(11).fillColor(ink).text(piece,L,y,{width:C,lineGap:4});
    y+=measure(piece,11,C,bodyFace,4)+12;rest=rest.slice(n);
    if(rest.length)startSummary();
   }
   rule(y-3,'#c5aa82');y+=10;
  }
  const closing=keyPoints[keyPoints.length-1]!.keyPoint!;
  const quoteH=measure(closing,13,C-36,bodyFace,4);
  if(quoteH<=165){
   if(y+quoteH+91>B)startSummary();
   const h=quoteH+78;
   doc.save().roundedRect(L,y,C,h,3).clip().rect(L,y,C,h).fill('#252322');
   if(dark)doc.image(dark,L,y,{width:C,height:h});
   doc.restore();
   doc.save().lineWidth(.8).strokeColor(gold).roundedRect(L,y,C,h,3).stroke().roundedRect(L+4,y+4,C-8,h-8,2).stroke().restore();
   label(keyByline,L+18,y+13,12,gold,C-36,'center',heading);
   doc.font(bodyFace).fontSize(13).fillColor(cream).text(closing,L+18,y+39,{width:C-36,lineGap:4,align:'center'});
   label(displayName,L+18,y+h-21,10,gold,C-36,'right',heading);
  }
 }
 pageArt();logo(226,ink);rule(287,'#b69b76');
 label(locale==='ko-KR'?'사주가 전하는 흐름,\n당신만의 길을 비추는 해설서':t('사주가 전하는 흐름, 당신만의 길을 비추는 해설서'),L,307,13,muted,C,'center',heading);
 label(PERSONAL_PDF_NOTICE,L,H-90,8,muted,C,'center');
 const appendix=input.sections.flatMap((section,i)=>section.basis?.trim()?[{i,title:section.title,text:section.basis.trim()}]:[]);
 if(appendix.length){
  const startAppendix=()=>{pageArt();label('부록 · 이 사주의 근거',L,44,24,ink,C,'left',heading);rule(83);y=101};
  startAppendix();
  for(const item of appendix){
   const title=String(item.i+1).padStart(2,'0')+' · '+item.title;
   const titleH=measure(title,11,C,heading,2);
   if(y+titleH+50>B)startAppendix();
   label(title,L,y,11,accent,C,'left',heading);y+=titleH+7;
   let rest=Array.from(item.text);
   while(rest.length){
    if(B-y<26)startAppendix();
    let n=rest.length;
    while(n>1&&measure(rest.slice(0,n).join(''),11,C,bodyFace,4)>B-y-10)n=Math.max(1,Math.floor(n*.8));
    const piece=rest.slice(0,n).join('');
    doc.font(bodyFace).fontSize(11).fillColor(ink).text(piece,L,y,{width:C,lineGap:4});
    y+=measure(piece,11,C,bodyFace,4)+13;rest=rest.slice(n);
    if(rest.length)startAppendix();
   }
   rule(y-4,'#c5aa82');y+=10;
  }
 }
 const total=page;
 for(const [idx,rows] of tocGroups.entries()){
  doc.switchToPage(tocPages[idx]!-1);
  label('목차',L,48,29,gold,C,'left',heading);label('C O N T E N T S',L,88,9,gold);line(L,110,R,110,gold);
  let top=126;
  for(const {s,i,h} of rows){
   doc.save().strokeColor(gold).lineWidth(.65).rect(L,top+2,22,22).stroke().restore();
   label(String(i+1).padStart(2,'0'),L,top+7,9,gold,22,'center');
   label(s.title,L+32,top+5,11,cream,C-72);
   label('p.'+String(chapterPages[i]!).padStart(2,'0'),R-36,top+5,9,gold,36,'right');
   line(L+32,top+h-2,R,top+h-2,'#645644',.35);top+=h;
  }
 }
 for(let i=1;i<=total;i++){
  doc.switchToPage(i-1);
  label('MYEONGHA   |   '+i+' / '+total,L,H-35,8,darkPages.has(i)?gold:muted,C,'center');
 }
 doc.end();return done;
}
export async function readIsolatedPdfFont(){
 if(process.env.NODE_ENV==='production'||process.env.MYEONGHA_EXPERT_V11_DB!=='explicit-local-only')throw Error('READING_PDF_ISOLATED_ONLY');
 const path=process.env.MYEONGHA_READING_PDF_FONT;
 if(!path)throw Error('READING_PDF_FONT_REQUIRED');
 const font=await readFile(path);if(font.length>64*1024*1024)throw Error('READING_PDF_FONT_INVALID');return font;
}
