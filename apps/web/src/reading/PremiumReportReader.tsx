import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react';
import {useSajuEditorialLocale,sajuUi,sajuCount} from './saju-editorial-locale.js';
import {formatStaticUi} from '../../ui-i18n.js';
import type {SajuReportLocale} from '../../../../packages/domain/src/saju-report-locale.js';
import {resolveCharacterDisplayNameV1} from '../../character-display-locale.js';
import {findReaderPresentation} from '../../reader-presentation-catalog.js';
import {SAJU_EDITORIAL_PRODUCTS_V2} from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import {narrativeRetentionDays,type NarrativeRetention,type NarrativeReaderSection} from '../../../../packages/api-client/src/saju-narrative-surface.js';
import './premium-report-reader.css';

const colors:Record<string,string>={wealth:'#d6b47c',business:'#d29481',career:'#a9bfdc',academic:'#bca9dc',romance:'#df9fb6',marriage:'#d7bea1',interpersonal:'#a3c4ad',family:'#d6b386',health:'#b2c49b',relationship:'#a3c4ad',compatibility:'#df9fb6',year:'#d6b47c',month:'#bca9dc'};
const rooms:Record<string,string>={doyun:'doyoon',mira:'mira',yeoul:'yeoul'};
const number=(n:number)=>String(n+1).padStart(2,'0');
type Props={title:string;productId:string;characterKey?:string|undefined;characterName?:string|undefined;status:string;retention?:NarrativeRetention|undefined;sections:readonly NarrativeReaderSection[]|null;busy:boolean;onPdf?:(()=>void)|undefined;children?:ReactNode;actions?:ReactNode;notice?:ReactNode;reportNavigation?:ReactNode;recordsHref?:string;reportLocale?:SajuReportLocale|undefined};
export function PremiumReportReader({title,productId,characterKey,characterName,status,retention,sections,busy,onPdf,children,actions,notice,reportNavigation,reportLocale,recordsHref="records.html"}:Props){
 const locale=useSajuEditorialLocale();const t=(source:string)=>sajuUi(source,locale);
 const reportLanguage=reportLocale??locale;const tr=(source:string)=>sajuUi(source,reportLanguage);
 const product=SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===productId);
 const key=product?.character??characterKey??'seyeon';
 const reader=findReaderPresentation(key);
 const name=reportLocale?(resolveCharacterDisplayNameV1(key,reportLanguage)??tr(characterName||reader?.name||'명하')):t(characterName||reader?.name||'명하');
 const displayTitle=tr(title);
 const accent=colors[product?.domain??productId]??'#d6b47c';
 const room='assets/characters/rooms/'+(rooms[key]??key)+'-room.webp';
 const [active,setActive]=useState(0);
 const [expanded,setExpanded]=useState(false);
 const articleRef=useRef<HTMLElement>(null);
 const layoutRef=useRef<HTMLDivElement>(null);
 const tocRef=useRef<HTMLDivElement>(null);
 const ready=status==='ready'&&!retention?.expired;
 const date=(v:string)=>new Date(v).toLocaleDateString(locale,{timeZone:'Asia/Seoul'});
 const rows=ready?sections:null;
 useEffect(()=>{
  const header=document.querySelector<HTMLElement>('.reading-product-header');
  const layout=layoutRef.current;
  if(!header||!layout)return;
  const measure=()=>layout.style.setProperty('--pr-header',Math.ceil(header.getBoundingClientRect().height)+'px');
  measure();
  const observer=new ResizeObserver(measure);
  observer.observe(header);
  return()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  const list=tocRef.current;
  const link=list?.querySelector<HTMLElement>('[aria-current="location"]');
  if(!list||!link||list.clientHeight===0)return;
  const rect=link.getBoundingClientRect(),bounds=list.getBoundingClientRect();
  if(rect.top<bounds.top)list.scrollTop-=bounds.top-rect.top+4;
  else if(rect.bottom>bounds.bottom)list.scrollTop+=rect.bottom-bounds.bottom+4;
 },[active]);

 useEffect(()=>{
  if(!rows?.length)return;
  let frame=0;
  const update=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
   const nodes=articleRef.current?.querySelectorAll<HTMLElement>('[data-premium-chapter]');
   if(!nodes?.length)return;
   let index=0;
   const header=document.querySelector('.reading-product-header')?.getBoundingClientRect().bottom??0;
   const threshold=Math.max(header+90,window.innerHeight*.29);
   nodes.forEach((el,i)=>{if(el.getBoundingClientRect().top<=threshold)index=i});
   if(window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-4)index=nodes.length-1;
   setActive(index);
  })};
  update();window.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',update);window.removeEventListener('resize',update)};
 },[rows]);
 const toc=rows?.map((s,i)=><a key={s.id} href={'#report-section-'+i} aria-current={active===i?'location':undefined} onClick={()=>{setActive(i);setExpanded(false)}}><span>{number(i)}</span><strong title={tr(s.title??s.id)}>{tr(s.title??s.id)}</strong></a>);
 return <div ref={layoutRef} className="mh-premium-reader" data-ui-react-owned style={{'--pr-accent-source':accent} as CSSProperties}>
  <aside className="pr-sidebar">
   <a className="pr-back" href={recordsHref}>← <span>{t('보관함')} / {displayTitle}</span></a>
   <div className="pr-book">
    <div className="pr-book-identity">{reader&&<img src={reader.portrait} alt=""/>}<div><h2>{displayTitle}</h2><p>{name}</p></div></div>
    <div className="pr-book-edition">{t('전문 해설서 · 개인 소장용')}</div>
    {retention&&<dl><div><dt>{t('발급일')}</dt><dd>{date(retention.issuedAt)}</dd></div><div><dt>{t('보관 만료일')}</dt><dd>{date(retention.expiresAt)}</dd></div><div><dt>{t('남은 보관기간')}</dt><dd>{sajuCount('{count}일',narrativeRetentionDays(retention),locale)}</dd></div></dl>}
    {ready&&retention?.pdfAvailable&&onPdf&&<button type="button" className="pr-pdf" data-testid="narrative-pdf-download" disabled={busy} onClick={onPdf}><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>{t('PDF 다운로드')}</button>}
    {!ready&&<div className="pr-state" role="status">{t(retention?.expired?'온라인 보관기간 종료':status)}</div>}{actions}
   </div>
   {rows&&<nav className="pr-toc" aria-label={t("보고서 목차")}><h2>{t('목차')} <small>{sajuCount('{count} CHAPTERS',rows.length,locale)}</small></h2><button type="button" className="pr-mobile-toc" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded}> {number(active)} · {t(rows[active]?.title??'')} <span>{expanded?'−':'＋'}</span></button><div ref={tocRef} className={'pr-toc-links'+(expanded?' is-open':'')}>{toc}</div></nav>}
   {reportNavigation}
   <div className="pr-side-ornament" aria-hidden="true"><span>命 河</span><small>MYEONGHA</small></div>
  </aside>
  <article ref={articleRef} className="pr-article" lang={reportLanguage}>
   <header className="pr-hero">
    {reader&&<img className="pr-hero-portrait" src={room} alt=""/>}
    <div className="pr-hero-copy"><span className="pr-eyebrow">M Y E O N G H A</span><h1>{displayTitle}</h1><p>{formatStaticUi('{name}의 전문 해설서',{name},reportLanguage)}</p><div className="pr-hero-rule"/><small>{tr('당신의 삶을 명리의 시선으로 풀어낸')}<br/>{tr('개인 소장용 해설서입니다.')}</small></div>
    <div className="pr-seal" aria-hidden="true">命<br/>河</div>
   </header>
   {ready&&!rows&&<p className="pr-loading" role="status">{t('해설서를 불러오는 중입니다.')}</p>}
   {rows&&<div className="pr-chapters">{rows.map((s,i)=><section className="pr-chapter" key={s.id} id={'report-section-'+i} data-premium-chapter>
    <header className="pr-chapter-head"><span className="pr-chapter-num">{number(i)}</span><h2>{tr(s.title??s.id)}</h2><span className="pr-chapter-brand">MYEONGHA · {displayTitle}</span></header>
    {s.summary&&<p className="pr-summary">{s.summary}</p>}
    {s.keyPoint&&<aside className="pr-keypoint"><span className="pr-box-label"><span aria-hidden="true">✿</span> {tr('핵심 해석')}</span><blockquote>{s.keyPoint}</blockquote></aside>}
    <div className="pr-prose">{s.paragraphs.map((p,j)=><p key={j}>{p}</p>)}</div>
    {s.reflectionQuestion&&<aside className="pr-question"><span className="pr-question-label"><span aria-hidden="true">✧</span> {tr('스스로에게')}<br/>{tr('묻는 질문')}</span><p>{s.reflectionQuestion}</p></aside>}
    {s.basis&&<details className="pr-chapter-evidence"><summary>{tr('이 사주의 근거 보기')}</summary><p>{s.basis}</p></details>}
    <div className="pr-divider" aria-hidden="true"><span>✿</span></div>
   </section>)}</div>}
   {notice}{children}
   <footer className="pr-footer"><span>{t('MYEONGHA · 개인 소장용 해설서')}</span><a href={recordsHref}>{t('보관함으로 돌아가기 →')}</a></footer>
  </article>
 </div>;
}
