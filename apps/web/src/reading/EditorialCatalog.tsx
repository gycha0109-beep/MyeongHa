import { useEffect,useRef,useState } from 'react';
import { createPortal } from 'react-dom';
import { editorialProductPresentation,editorialProductGlyph } from './editorial-product-presentation.js';
import { narrativeRehearsal } from '../../../../packages/api-client/src/narrative-rehearsal.js';
import { TrialCheckoutPanel } from './TrialCheckoutPanel.js';
import { SajuPurchasePanel } from './SajuPurchasePanel.js';
import type { CSSProperties } from 'react';
import { SAJU_EDITORIAL_PRODUCTS_V2, getEditorialDisplayPriceKrwV2, type EditorialProductV2 } from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import { findReaderPresentation } from '../../reader-presentation-catalog.js';
import {getActiveBearer,readMemberSession} from '../../product-auth.js';
import './editorial-catalog.css';
import {directTrialHeaders} from './direct-trial-access.js';
import {isMemberOrderReadingId,memberOrderReadingHref,publicEditorialProductId} from './reading-product-routes.js';
import {resolveCharacterDisplayNameV1} from '../../character-display-locale.js';
import {formatStaticUi,type WebUiLocale} from '../../ui-i18n.js';
import {sajuUi,sajuWon,sajuCount,useSajuEditorialLocale} from './saju-editorial-locale.js';

const price=getEditorialDisplayPriceKrwV2;
const won=(p:EditorialProductV2,locale:WebUiLocale)=>sajuWon(price(p),locale);
const scope=(p:EditorialProductV2)=>p.route==='pair'?'두 사람의 명식 · 향후 12개월':p.id==='year'?'해당 연도':p.id==='month'?'해당 월':'원국·대운 및 향후 12개월';
const onTrialPage=()=>typeof window!=='undefined'&&window.location.pathname==='/reading-trial.html';
function Outline({product:p,locale}:{product:EditorialProductV2;locale:WebUiLocale}){
 return <ol className="editorial-outline" style={{'--detail-chapter-rows':Math.ceil(p.sections.length/2)} as CSSProperties}>{p.sections.map(s=><li key={s.id}>{sajuUi(s.title,locale)}</li>)}</ol>;
}
function Card({product:p,locale,additional=[],direct=false,trialProducts=[]}:{product:EditorialProductV2;locale:WebUiLocale;additional?:readonly EditorialProductV2[];direct?:boolean;trialProducts?:readonly string[]}){
 const t=(source:string)=>sajuUi(source,locale);
 const dialog=useRef<HTMLDialogElement>(null);
 const [active,setActive]=useState<string|null>(null);
 const [dialogVisible,setDialogVisible]=useState(false);
 const trial=onTrialPage();
 const inlineTrial=trial&&direct;
 const localReview=narrativeRehearsal.manualReview===true;
 const inlineCheckout=inlineTrial||localReview&&dialogVisible&&active===p.id;
 const [publicLink]=useState(()=>!localReview&&!trial&&typeof window!=='undefined'&&location.pathname==='/reading.html'&&publicEditorialProductId(location.search)===p.id);
 const posting=useRef(false);
 const [opening,setOpening]=useState(false);
 const [entryMessage,setEntryMessage]=useState('');
 async function enter(){
   if(!direct||localReview||posting.current)return;
   const owner=readMemberSession()?.user?.id;
   if(!owner){window.location.assign(trial?'auth.html?next=reading-trial.html':'auth.html');return;}
   posting.current=true;setOpening(true);setEntryMessage('');
   try{
    const bearer=await getActiveBearer();
    if(bearer?.kind!=='member'||readMemberSession()?.user?.id!==owner)return;
    const response=await fetch(trial?'/api/saju/trial/checkout':'/api/saju/narrative/checkout',{method:'POST',credentials:trial?'same-origin':'omit',cache:'no-store',
      headers:{Authorization:'Bearer '+bearer.token,'Content-Type':'application/json',...(trial?directTrialHeaders():{})},body:JSON.stringify({productId:p.id,reportLocale:locale})});
    const body=await response.json();
    if(readMemberSession()?.user?.id!==owner)return;
    if(response.status===409&&body?.error==='BIRTH_PROFILE_REQUIRED'){window.location.assign(trial?'birth.html?trial=1':'birth.html');return;}
    if(!response.ok||body?.ok!==true||body.data?.productId!==p.id||body.data.amountKrw!==0||!isMemberOrderReadingId(body.data.readingId))throw Error('SAJU_ACCESS');
    window.location.assign(trial?'reading-trial-detail.html?memberOrder='+encodeURIComponent(body.data.readingId):memberOrderReadingHref(body.data.readingId));
   }catch{if(readMemberSession()?.user?.id===owner)setEntryMessage('해설을 불러오지 못했습니다.');}
   finally{posting.current=false;setOpening(false);}
 }
 const additions=useRef<HTMLDetailsElement>(null);
 const outline=useRef<HTMLDetailsElement>(null);
 const reader=findReaderPresentation(p.character);
 const readerName=resolveCharacterDisplayNameV1(p.character,locale)??reader?.name??p.character;
 const theme=editorialProductPresentation(p);
 const glyph=editorialProductGlyph(p.id);
 const titleId='editorial-detail-'+p.id.replaceAll('.','-');
 const open=(showAdditions=false)=>{
   const el=dialog.current;if(!el||el.open)return;
   el.showModal();
   setDialogVisible(true);
   if(localReview||trial)setActive(p.id);
   el.scrollTop=0;
   if(outline.current)outline.current.open=true;
   if(additions.current)additions.current.open=showAdditions;
 };
 useEffect(()=>{if(!localReview&&!trial)return;const q=new URLSearchParams(location.search);const id=q.get("product")??(q.get("specialty")?q.get("specialty")+".base":null);if(id===p.id||additional.some(a=>a.id===id)){open(id!==p.id);if(id)setActive(id);}},[localReview,trial,p.id]);
 useEffect(()=>{if(publicLink)open();},[publicLink]);
 const detailDialog=<dialog ref={dialog} className="editorial-detail-dialog" aria-labelledby={titleId} onClose={()=>{setActive(null);setDialogVisible(false)}} onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close()}}>
    <div className="editorial-detail-inner">
     <div className="editorial-detail-top"><span>{t('사주')} / {t(p.title)}</span><button type="button" className="editorial-close" aria-label={t('상품 상세 닫기')} onClick={()=>dialog.current?.close()}>×</button></div>
     <div className="editorial-detail-visual" aria-hidden="true">
      {reader?<img src={reader.portrait} alt="" loading="lazy" decoding="async"/>:<span className="editorial-detail-glyph">{glyph}</span>}
      <span className="editorial-detail-brand">MYEONGHA / {t('명하')}</span>
     </div>
     <div className="editorial-detail-body">
      <div className="editorial-detail-copy"><p className="editorial-detail-reader">{readerName}</p><h2 id={titleId}>{t(p.title)}</h2><p>{t(theme.copy)}</p><small>{t(scope(p))}</small></div>
      <details ref={outline} className="editorial-detail-outline"><summary>{t('해설 구성')} <span>{sajuCount('{count}개 목차',p.sections.length,locale)}</span></summary><Outline product={p} locale={locale}/></details>
      {additional.length>0&&<details ref={additions} className="editorial-detail-addons">
       <summary>{t('추가 해설')} <span>{sajuCount('{count}종',additional.length,locale)}</span></summary>
       <div className="editorial-addon-list">{additional.map(a=><details key={a.id} className="editorial-addon" data-editorial-product={a.id}><summary><span>{t(a.title)}</span><strong>{won(a,locale)}</strong></summary><p className="editorial-scope">{t(scope(a))} · {sajuCount('{count}개 목차',a.sections.length,locale)}</p><Outline product={a} locale={locale}/>{(localReview||trial&&trialProducts.includes(a.id))&&<><button className="editorial-card-action" type="button" onClick={()=>setActive(a.id)}>{t('추가 해설 테스트 결제')}</button>{active===a.id&&(trial?<TrialCheckoutPanel key={a.id} product={a}/>:<SajuPurchasePanel key={a.id} mode="detail" productId={a.id} compact/>)}</>}</details>)}</div>
      </details>}
      <section className={'editorial-detail-purchase'+(inlineCheckout?' editorial-detail-purchase--inline':'')} aria-label={t('상품 가격')}>
       <div className="editorial-detail-price"><h3>{t(p.kind==='base'?'분야별 해설':'특별 해설')}</h3><strong>{won(p,locale)}</strong></div>
       {!inlineCheckout&&<div className="editorial-detail-action"><button type="button" disabled={opening||(!localReview&&!direct)} onClick={()=>localReview||trial?setActive(p.id):void enter()}>{t(localReview||trial&&direct?"테스트 결제":direct?"결제하기":trial?"발급 준비 중":"판매 준비 중")}</button><small>{t(localReview||trial&&direct?"실제 카드 청구 없이 검수합니다.":trial?"현재 이 상품은 발급할 수 없습니다.":direct?"실제 결제 금액 0원":"판매 예정가 · 현재 구매할 수 없습니다.")}</small></div>}
       {entryMessage&&<p role="alert">{t(entryMessage)}</p>}{localReview&&active===p.id&&<SajuPurchasePanel key={p.id} mode="detail" productId={p.id} compact/>}{inlineTrial&&dialogVisible&&<TrialCheckoutPanel key={p.id} product={p}/>}
      </section>
      <footer className="editorial-detail-footer"><p className="editorial-retention-note"><a href="/saju-product.html#payment">{t('결제·제공 안내')}</a> · <a href="/refund.html">{t('환불·취소 정책')}</a></p><p className="editorial-retention-note">{t('발급 완료일부터 1년간 온라인 보관 · 무료 PDF 다운로드')}</p></footer>
     </div>
    </div>

   </dialog>;
 return <article className="saju-editorial-card" data-editorial-product={p.id} style={{'--editorial-accent':theme.color} as CSSProperties}>
   <button type="button" className="editorial-card-main" onClick={()=>open()} aria-label={formatStaticUi('{title} 상세 보기',{title:t(p.title)},locale)}>
    <div className="editorial-card-heading">
     {p.kind==='base'&&reader?<img className="editorial-portrait" src={reader.portrait} alt="" loading="lazy" decoding="async"/>:<><span className="editorial-symbol" aria-hidden="true">{glyph}</span><span className="editorial-glyph-watermark" aria-hidden="true">{glyph}</span></>}
     <div className="editorial-heading-copy"><h3>{t(p.title)}</h3><span className="editorial-byline">{readerName}</span></div>
     <span className="editorial-card-arrow" aria-hidden="true">›</span>
    </div>
    <p className="editorial-description">{t(theme.copy)}</p>
    <div className="editorial-price-row"><span>{t(p.kind==='base'?'분야별 해설':'특별 해설')}</span><strong className="editorial-price">{won(p,locale)}</strong></div>
   </button>
   <button type="button" className="editorial-card-action" onClick={()=>open(additional.length>0)}>{additional.length>0?sajuCount('추가 해설 {count}종',additional.length,locale):t('상품 보기')} <span aria-hidden="true">{additional.length>0?'⌄':'›'}</span></button>
   {publicLink ? createPortal(<div className="editorial-catalog editorial-public-detail" data-ui-react-owned style={{'--editorial-accent':theme.color} as CSSProperties}><div data-detail-product={p.id}>{detailDialog}</div></div>,document.body) : detailDialog}

 </article>;
}
export function EditorialCatalog(){
 const locale=useSajuEditorialLocale();
 const t=(source:string)=>sajuUi(source,locale);
 const [direct,setDirect]=useState<readonly string[]>([]);
 useEffect(()=>{
  if(narrativeRehearsal.manualReview)return;
  const ctrl=new AbortController();
  void (async()=>{
   try{
    const r=await fetch(onTrialPage()?'/api/saju/trial/catalog':'/api/saju/narrative/catalog',{cache:'no-store',credentials:onTrialPage()?'same-origin':'omit',signal:ctrl.signal,headers:onTrialPage()?directTrialHeaders():{}});
    if(!r.ok)return;
    const q=(await r.json())?.temporaryCheckout;
    if(!ctrl.signal.aborted&&q?.chargeKrw===0&&Array.isArray(q.productIds)&&q.productIds.every((id:unknown)=>typeof id==='string'))
      setDirect(q.productIds);
   }catch{/* The current catalog stays unchanged if official issuance is not ready. */}
  })();
  return()=>ctrl.abort();
 },[]);
 const base=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='base'), deep=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='deep'), separate=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='separate');
 return <div className="editorial-catalog" data-ui-react-owned data-local-catalog-review={narrativeRehearsal.manualReview?true:undefined}>
  <div className="editorial-catalog-intro"><p>{t('당신의 삶을 더 깊이, 더 구체적으로 해석하는 전문 해설서입니다.')}</p><span className="editorial-sale-badge">{t(onTrialPage()?'ⓘ 테스트 결제 가능':narrativeRehearsal.manualReview?"ⓘ 테스트 결제 가능":"ⓘ 지금은 판매 준비 중입니다.")}</span></div>
  <section className="editorial-section" aria-labelledby="editorial-basic"><h3 id="editorial-basic">{t('분야별 해설')} <span>({sajuCount('{count}종',base.length,locale)})</span></h3><p className="editorial-section-note">{t('재물, 직업, 연애 등 삶의 주요 영역을 분야별로 깊이 해석합니다.')}</p><div className="editorial-product-grid">{base.map(p=><Card key={p.id} product={p} locale={locale} direct={direct.includes(p.id)} trialProducts={direct} additional={deep.filter(a=>a.domain===p.domain)}/>)}</div></section>
  <section className="editorial-section" aria-labelledby="editorial-separate"><h3 id="editorial-separate">{t('특별 해설')} <span>({sajuCount('{count}종',separate.length,locale)})</span></h3><p className="editorial-section-note">{t('올해와 이달의 운세, 궁합 등 특정 주제를 집중적으로 해석합니다.')}</p><div className="editorial-product-grid editorial-independent-grid">{separate.map(p=><Card key={p.id} product={p} locale={locale} direct={direct.includes(p.id)}/>)}</div></section>
  <p className="editorial-retention-note">{t('표시 가격은 판매 예정가입니다. 신규 해설서는 발급 완료일부터 1년간 온라인 보관되며 PDF를 무료로 다운로드할 수 있습니다.')}</p>
 </div>;
}
