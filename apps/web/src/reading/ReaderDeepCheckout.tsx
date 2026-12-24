import {useEffect,useRef} from 'react';
import {getEditorialApprovedSinglePriceKrwV2,type EditorialProductV2} from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import {findReaderPresentation} from '../../reader-presentation-catalog.js';
import './premium-report-reader.css';

export function ReaderDeepCheckout({product,busy,notice,manual,onConfirm,onCancel}:{product:EditorialProductV2;busy:boolean;notice:string;manual:boolean;onConfirm:()=>void;onCancel:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close()}},[]);
 const reader=findReaderPresentation(product.character);
 const price=getEditorialApprovedSinglePriceKrwV2(product.id);
 return <dialog ref={ref} className="pr-checkout-dialog" aria-labelledby="pr-checkout-title" onCancel={e=>{e.preventDefault();if(!busy)onCancel()}} onClick={e=>{if(e.target===e.currentTarget&&!busy)onCancel()}}>
  <div className="pr-checkout-inner">
   <header><span className="pr-eyebrow">MYEONGHA · 심화 해설</span><button type="button" className="pr-checkout-close" aria-label="닫기" disabled={busy} onClick={onCancel}>×</button></header>
   <div className="pr-checkout-product">{reader&&<img src={reader.portrait} alt=""/>}<div><h2 id="pr-checkout-title">{product.title}</h2><p>{reader?.name??product.character} · 전문 해설서</p></div></div>
   <div className="pr-checkout-outline"><h3>해설 구성 · {product.sections.length}개 목차</h3><ol>{product.sections.map(s=><li key={s.id}>{s.title}</li>)}</ol></div>
   <div className="pr-checkout-price"><span>결제 금액</span><strong>{price===null?'가격 미확정':price.toLocaleString('ko-KR')+'원'}</strong></div>
   <p className="pr-checkout-terms">현재 분야별 해설서와 연결된 심화 해설입니다. 발급 후 1년간 온라인 보관되며 PDF를 무료로 소장할 수 있습니다.</p>
   {manual&&<p className="pr-checkout-terms">테스트 결제이며 실제 카드 청구는 없습니다. 해설 생성은 구매 후 직접 요청할 수 있습니다.</p>}
   {notice&&<p className="pr-checkout-notice" role="alert">{notice}</p>}
   <button className="pr-checkout-submit" type="button" data-testid="reader-deep-checkout-confirm" disabled={busy||price===null} onClick={onConfirm}>{busy?'구매 확인 중…':manual?'테스트 결제 후 해설서 열기':'결제 후 해설서 열기'}</button>
   <button className="pr-checkout-cancel" type="button" disabled={busy} onClick={onCancel}>취소</button>
  </div>
 </dialog>;
}
