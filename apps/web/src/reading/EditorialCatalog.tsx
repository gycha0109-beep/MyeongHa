import { useEffect,useRef,useState } from 'react';
import { narrativeRehearsal } from '../../../../packages/api-client/src/narrative-rehearsal.js';
import { TrialCheckoutPanel } from './TrialCheckoutPanel.js';
import { SajuPurchasePanel } from './SajuPurchasePanel.js';
import type { CSSProperties } from 'react';
import { SAJU_EDITORIAL_PRODUCTS_V2, getEditorialDisplayPriceKrwV2, type EditorialProductV2 } from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import { findReaderPresentation } from '../../reader-presentation-catalog.js';
import {getActiveBearer,readMemberSession} from '../../product-auth.js';
import './editorial-catalog.css';
import {directTrialHeaders} from './direct-trial-access.js';
import {isMemberOrderReadingId,memberOrderReadingHref} from './reading-product-routes.js';

const price=getEditorialDisplayPriceKrwV2;
const won=(p:EditorialProductV2)=>price(p).toLocaleString('ko-KR')+'원';
const scope=(p:EditorialProductV2)=>p.route==='pair'?'두 사람의 명식 · 향후 12개월':p.id==='year'?'해당 연도':p.id==='month'?'해당 월':'원국·대운 및 향후 12개월';
const themes:Record<string,{color:string;copy:string}> = {
 wealth:{color:'#c5a36a',copy:'재물을 얻고 지키는 흐름, 자신에게 맞는 자산의 방향'},
 business:{color:'#be7967',copy:'사업의 가능성과 운영, 적합한 시기와 확장 방향'},
 career:{color:'#829ab7',copy:'직업의 방향과 적성, 커리어의 성장과 전환'},
 academic:{color:'#a99bc8',copy:'학습 성향과 진로 선택, 학업의 성장 방향'},
 romance:{color:'#c78da3',copy:'인연의 흐름과 관계의 발전, 사랑의 방향'},
 marriage:{color:'#c6ae92',copy:'배우자와의 인연, 결혼의 흐름과 부부관계'},
 interpersonal:{color:'#83aa99',copy:'도움과 협력, 경쟁 속에서 읽는 관계의 흐름'},
 family:{color:'#bd9d75',copy:'가족과 가까운 인연, 관계의 지지와 부담'},
 health:{color:'#96ad86',copy:'생활의 균형과 건강 관리에 관한 전통 명리 해석'},
};
const standalone:Record<string,{color:string;copy:string;glyph:string}>={
 relationship:{color:'#83aa99',copy:'두 사람의 관계와 상호작용',glyph:'緣'},
 compatibility:{color:'#c78da3',copy:'두 사람의 궁합과 조화',glyph:'合'},
 year:{color:'#c5a36a',copy:'올해의 전체 흐름과 주요 시기',glyph:'歲'},
 month:{color:'#a99bc8',copy:'이달의 흐름과 생활 방향',glyph:'月'},
};
const onTrialPage=()=>typeof window!=='undefined'&&window.location.pathname==='/reading-trial.html';
function Outline({product:p}:{product:EditorialProductV2}){
 return <ol className="editorial-outline" style={{'--detail-chapter-rows':Math.ceil(p.sections.length/2)} as CSSProperties}>{p.sections.map(s=><li key={s.id}>{s.title}</li>)}</ol>;
}
function Card({product:p,additional=[],direct=false,trialProducts=[]}:{product:EditorialProductV2;additional?:readonly EditorialProductV2[];direct?:boolean;trialProducts?:readonly string[]}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [active,setActive]=useState<string|null>(null);
 const trial=onTrialPage();
 const localReview=narrativeRehearsal.manualReview===true;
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
    const response=await fetch(trial?'/api/saju/trial/checkout':'/api/saju/narrative/checkout',{method:'POST',credentials:'omit',cache:'no-store',
      headers:{Authorization:'Bearer '+bearer.token,'Content-Type':'application/json',...(trial?directTrialHeaders():{})},body:JSON.stringify({productId:p.id})});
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
 const theme=themes[p.domain??'']??standalone[p.id]??themes.wealth!;
 const glyph=standalone[p.id]?.glyph;
 const titleId='editorial-detail-'+p.id.replaceAll('.','-');
 const open=(showAdditions=false)=>{
   const el=dialog.current;if(!el||el.open)return;
   el.showModal();
   if(localReview||trial)setActive(p.id);
   el.scrollTop=0;
   if(outline.current)outline.current.open=true;
   if(additions.current)additions.current.open=showAdditions;
 };
 useEffect(()=>{if(!localReview&&!trial)return;const q=new URLSearchParams(location.search);const id=q.get("product")??(q.get("specialty")?q.get("specialty")+".base":null);if(id===p.id||additional.some(a=>a.id===id)){open(id!==p.id);if(id)setActive(id);}},[localReview,trial,p.id]);
 return <article className="saju-editorial-card" data-editorial-product={p.id} style={{'--editorial-accent':theme.color} as CSSProperties}>
   <button type="button" className="editorial-card-main" onClick={()=>open()} aria-label={p.title+' 상세 보기'}>
    <div className="editorial-card-heading">
     {p.kind==='base'&&reader?<img className="editorial-portrait" src={reader.portrait} alt="" loading="lazy" decoding="async"/>:<><span className="editorial-symbol" aria-hidden="true">{glyph}</span><span className="editorial-glyph-watermark" aria-hidden="true">{glyph}</span></>}
     <div className="editorial-heading-copy"><h3>{p.title}</h3><span className="editorial-byline">{reader?.name??p.character}</span></div>
     <span className="editorial-card-arrow" aria-hidden="true">›</span>
    </div>
    <p className="editorial-description">{theme.copy}</p>
    <div className="editorial-price-row"><span>{p.kind==='base'?'기본 해설':'독립 해설'}</span><strong className="editorial-price">{won(p)}</strong></div>
   </button>
   <button type="button" className="editorial-card-action" onClick={()=>open(additional.length>0)}>{additional.length>0?'추가 해설 '+additional.length+'종':'상품 보기'} <span aria-hidden="true">{additional.length>0?'⌄':'›'}</span></button>
   <dialog ref={dialog} className="editorial-detail-dialog" aria-labelledby={titleId} onClose={()=>setActive(null)} onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close()}}>
    <div className="editorial-detail-inner">
     <div className="editorial-detail-top"><span>사주 / {p.title}</span><button type="button" className="editorial-close" aria-label="상품 상세 닫기" onClick={()=>dialog.current?.close()}>×</button></div>
     <div className="editorial-detail-visual" aria-hidden="true">
      {reader?<img src={reader.portrait} alt="" loading="lazy" decoding="async"/>:<span className="editorial-detail-glyph">{glyph}</span>}
      <span className="editorial-detail-brand">MYEONGHA / 명하</span>
     </div>
     <div className="editorial-detail-body">
      <div className="editorial-detail-copy"><p className="editorial-detail-reader">{reader?.name??p.character}</p><h2 id={titleId}>{p.title}</h2><p>{theme.copy}</p><small>{scope(p)}</small></div>
      <details ref={outline} className="editorial-detail-outline"><summary>해설 구성 <span>{p.sections.length}개 목차</span></summary><Outline product={p}/></details>
      {additional.length>0&&<details ref={additions} className="editorial-detail-addons">
       <summary>추가 해설 <span>{additional.length}종</span></summary>
       <div className="editorial-addon-list">{additional.map(a=><details key={a.id} className="editorial-addon" data-editorial-product={a.id}><summary><span>{a.title}</span><strong>{won(a)}</strong></summary><p className="editorial-scope">{scope(a)} · {a.sections.length}개 목차</p><Outline product={a}/>{(localReview||trial&&trialProducts.includes(a.id))&&<><button className="editorial-card-action" type="button" onClick={()=>setActive(a.id)}>추가 해설 테스트 결제</button>{active===a.id&&(trial?<TrialCheckoutPanel key={a.id} product={a}/>:<SajuPurchasePanel key={a.id} mode="detail" productId={a.id} compact/>)}</>}</details>)}</div>
      </details>}
      <section className="editorial-detail-purchase" aria-label="상품 가격">
       <div className="editorial-detail-price"><h3>{p.kind==='base'?'기본 해설':'독립 해설'}</h3><strong>{won(p)}</strong></div>
       <div className="editorial-detail-action"><button type="button" disabled={opening||(!localReview&&!direct)} onClick={()=>localReview||trial?setActive(p.id):void enter()}>{localReview||trial&&direct?"테스트 결제":direct?"결제하기":trial?"발급 준비 중":"판매 준비 중"}</button><small>{localReview||trial&&direct?"실제 카드 청구 없이 검수합니다.":trial?"현재 이 상품은 발급할 수 없습니다.":direct?"실제 결제 금액 0원":"판매 예정가 · 현재 구매할 수 없습니다."}</small></div>
       {entryMessage&&<p role="alert">{entryMessage}</p>}{localReview&&active===p.id&&<SajuPurchasePanel key={p.id} mode="detail" productId={p.id} compact/>}{trial&&direct&&active===p.id&&<TrialCheckoutPanel key={p.id} product={p}/>}
      </section>
      <footer className="editorial-detail-footer"><p className="editorial-retention-note"><a href="/saju-product.html#payment">결제·제공 안내</a> · <a href="/refund.html">환불·취소 정책</a></p><p className="editorial-retention-note">발급 완료일부터 1년간 온라인 보관 · 무료 PDF 다운로드</p></footer>
     </div>
    </div>

   </dialog>
 </article>;
}
export function EditorialCatalog(){
 const [direct,setDirect]=useState<readonly string[]>([]);
 useEffect(()=>{
  if(narrativeRehearsal.manualReview)return;
  const ctrl=new AbortController();
  void (async()=>{
   try{
    const r=await fetch(onTrialPage()?'/api/saju/trial/catalog':'/api/saju/narrative/catalog',{cache:'no-store',credentials:'omit',signal:ctrl.signal,headers:onTrialPage()?directTrialHeaders():{}});
    if(!r.ok)return;
    const q=(await r.json())?.temporaryCheckout;
    if(!ctrl.signal.aborted&&q?.chargeKrw===0&&Array.isArray(q.productIds)&&q.productIds.every((id:unknown)=>typeof id==='string'))
      setDirect(q.productIds);
   }catch{/* The current catalog stays unchanged if official issuance is not ready. */}
  })();
  return()=>ctrl.abort();
 },[]);
 const base=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='base'), deep=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='deep'), separate=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='separate');
 return <div className="editorial-catalog" data-local-catalog-review={narrativeRehearsal.manualReview?true:undefined}>
  <div className="editorial-catalog-intro"><p>당신의 삶을 더 깊이, 더 구체적으로 해석하는 전문 해설서입니다.</p><span className="editorial-sale-badge">{onTrialPage()?'ⓘ 테스트 결제 가능':narrativeRehearsal.manualReview?"ⓘ 테스트 결제 가능":"ⓘ 지금은 판매 준비 중입니다."}</span></div>
  <section className="editorial-section" aria-labelledby="editorial-basic"><h3 id="editorial-basic">기본 해설 <span>(9종)</span></h3><p className="editorial-section-note">삶의 주요 영역을 전반적으로 해석하는 기본 상품입니다.</p><div className="editorial-product-grid">{base.map(p=><Card key={p.id} product={p} direct={direct.includes(p.id)} trialProducts={direct} additional={deep.filter(a=>a.domain===p.domain)}/>)}</div></section>
  <section className="editorial-section" aria-labelledby="editorial-separate"><h3 id="editorial-separate">독립 해설 <span>(4종)</span></h3><p className="editorial-section-note">특정 주제에 집중한 단독 상품입니다.</p><div className="editorial-product-grid editorial-independent-grid">{separate.map(p=><Card key={p.id} product={p} direct={direct.includes(p.id)}/>)}</div></section>
  <p className="editorial-retention-note">표시 가격은 판매 예정가입니다. 신규 해설서는 발급 완료일부터 1년간 온라인 보관되며 PDF를 무료로 다운로드할 수 있습니다.</p>
 </div>;
}
