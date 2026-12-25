import {useEffect,useRef,useState} from 'react';
import {MyeongHaApiClientV1,readCurrentBirthProfileV1} from '../../../../packages/api-client/src/index.js';
import type {EditorialProductV2} from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import {getEditorialDisplayPriceKrwV2} from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import {getActiveBearer,readMemberSession} from '../../product-auth.js';
import {directTrialHeaders,directTrialPageHref} from './direct-trial-access.js';
import {isMemberOrderReadingId} from './reading-product-routes.js';
import {IssuedReportAction} from './IssuedReportAction.js';
import {sajuUi,sajuWon,useSajuEditorialLocale} from './saju-editorial-locale.js';

type Order={readingId:string;productId:string;phase:'queued'|'generating'|'held'|'ready'};
type State={kind:'loading'|'login'|'error'|'ready';birth?:boolean;orders?:Order[]};
export function TrialCheckoutPanel({product}:{product:EditorialProductV2}){
 const locale=useSajuEditorialLocale(),t=(source:string)=>sajuUi(source,locale);
 const [state,setState]=useState<State>({kind:'loading'});
 const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const lock=useRef(false);
 useEffect(()=>{let alive=true;void (async()=>{
  try{const owner=readMemberSession()?.user?.id;if(!owner){if(alive)setState({kind:'login'});return;}
   const b=await getActiveBearer();if(b?.kind!=='member'){if(alive)setState({kind:'login'});return;}
   const [birth,r]=await Promise.all([readCurrentBirthProfileV1(new MyeongHaApiClientV1({origin:location.origin}),b.token),fetch('/api/saju/trial/member-orders',{headers:{Authorization:'Bearer '+b.token,...directTrialHeaders()},cache:'no-store',signal:AbortSignal.timeout(20000)})]);
   if(!r.ok)throw Error();const data=await r.json();
   if(!Array.isArray(data.items))throw Error();
   if(alive&&readMemberSession()?.user?.id===owner)setState({kind:'ready',birth:!!birth,orders:data.items.filter((o:Order)=>isMemberOrderReadingId(o?.readingId)&&['queued','generating','held','ready'].includes(o.phase))});
  }catch{if(alive)setState({kind:'error'});}
 })();return()=>{alive=false};},[product.id]);
 const existing=state.orders?.find(o=>o.productId===product.id&&o.phase==='ready'&&isMemberOrderReadingId(o.readingId))??state.orders?.find(o=>o.productId===product.id&&isMemberOrderReadingId(o.readingId));
 const detail=(id:string)=>directTrialPageHref('detail','?memberOrder='+encodeURIComponent(id));
 const baseReady=product.kind!=='deep'||state.orders?.some(o=>o.productId===product.domain+'.base'&&o.phase==='ready');
 async function purchase(){
  if(lock.current||!state.birth||!baseReady)return;
  const owner=readMemberSession()?.user?.id;if(!owner)return;lock.current=true;setBusy(true);setNotice('');
  try{const b=await getActiveBearer();if(b?.kind!=='member'||readMemberSession()?.user?.id!==owner)throw Error();
   const r=await fetch('/api/saju/trial/checkout',{method:'POST',headers:{Authorization:'Bearer '+b.token,'Content-Type':'application/json',...directTrialHeaders()},body:JSON.stringify({productId:product.id,reportLocale:locale}),cache:'no-store',signal:AbortSignal.timeout(30000)});
   const data=await r.json();
   if(r.status===409&&data?.error==='BIRTH_PROFILE_REQUIRED'){location.assign('birth.html?trial=1');return;}
   if(!r.ok||data?.data?.productId!==product.id||data?.data?.amountKrw!==0||!isMemberOrderReadingId(data?.data?.readingId))throw Error();
   if(readMemberSession()?.user?.id===owner)location.assign(detail(data.data.readingId));
  }catch{setNotice('해설 신청에 실패했습니다. 다시 시도해 주세요.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <div className="saju-existing-checkout" data-ui-react-owned>
  {state.kind==='loading'&&<p role="status">{t('출생 정보 확인 중')}</p>}
  {state.kind==='login'&&<a href="auth.html?next=reading-trial.html">{t('로그인')}</a>}
  {state.kind==='error'&&<p role="alert">{t('출생 정보 또는 기록을 불러오지 못했습니다.')}</p>}
  {state.kind==='ready'&&existing?.phase==='ready'&&<IssuedReportAction href={detail(existing.readingId)} label={t('발급된 해설서가 있습니다.')} readLabel={t('해설서 읽기')}/>}
  {state.kind==='ready'&&!existing&&!state.birth&&<p>{t('출생 정보를 등록해 주세요.')} · <a href="birth.html?trial=1">{t('출생 정보 등록')}</a></p>}
  {existing?(existing.phase!=='ready'&&<a className="official-report-return" href={detail(existing.readingId)}>{t(existing.phase==='held'?'무료 재시도':'발급 상태 보기')}</a>):state.kind==='ready'&&state.birth&&(baseReady?<button className="saju-design-product-test-button" data-testid="rehearsal-buy-base" disabled={busy} onClick={()=>setConfirm(true)}>{t(product.kind==='deep'?'심화 해설 테스트 결제':'테스트 결제 (실제 청구 없음)')}</button>:<p>{t('분야별 해설 발급 후 추가 해설을 신청할 수 있습니다.')}</p>)}
  {confirm&&!existing&&<div role="dialog" aria-label={t('테스트 결제 확인')} className="saju-design-card"><h3>{t('결제 확인')}</h3><p>{t(product.title)}</p><p>{sajuWon(getEditorialDisplayPriceKrwV2(product),locale)} · {t('실제 청구 없음')}</p><p>{t('발급 완료일부터 1년간 온라인 보관 · 무료 PDF 다운로드')}</p><p>{t('결제 확정 후 해설이 자동 생성됩니다.')}</p><button className="saju-design-product-test-button" disabled={busy} onClick={()=>void purchase()}>{t('테스트 결제 확정')}</button><button disabled={busy} onClick={()=>setConfirm(false)}>{t('취소')}</button></div>}
  {notice&&<p role="alert">{t(notice)}</p>}
 </div>
}

