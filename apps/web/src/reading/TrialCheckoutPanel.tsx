import {DIRECT_TRIAL_CARDS,isDirectTrialCard} from '../../../../packages/domain/src/saju-direct-trial-cards.js';
import {useEffect,useRef,useState} from 'react';
import {MyeongHaApiClientV1,readCurrentBirthProfileV1} from '../../../../packages/api-client/src/index.js';
import type {EditorialProductV2} from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import {getEditorialApprovedSinglePriceKrwV2} from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import {getActiveBearer,readMemberSession} from '../../product-auth.js';
import {directTrialHeaders,directTrialPageHref} from './direct-trial-access.js';
import {isMemberOrderReadingId} from './reading-product-routes.js';

type Order={readingId:string;productId:string;phase:'queued'|'generating'|'held'|'ready'};
type State={kind:'loading'|'login'|'error'|'ready';birth?:boolean;orders?:Order[]};
type PortOneSdk={requestPayment(input:Record<string,unknown>):Promise<unknown>};
let sdkPromise:Promise<PortOneSdk>|undefined;
function loadOfficialSdk(){
 const existing=(window as Window&{PortOne?:PortOneSdk}).PortOne;
 if(existing)return Promise.resolve(existing);
 if(!sdkPromise)sdkPromise=new Promise<PortOneSdk>((resolve,reject)=>{
  const script=document.createElement('script');script.src='/owner-portone-sdk-v2.js';
  script.onload=()=>{const sdk=(window as Window&{PortOne?:PortOneSdk}).PortOne;if(sdk?.requestPayment)resolve(sdk);else reject(Error('SDK_UNAVAILABLE'));};
  script.onerror=()=>reject(Error('SDK_UNAVAILABLE'));document.head.appendChild(script);
 }).catch(error=>{sdkPromise=undefined;throw error;});
 return sdkPromise;
}
export function TrialCheckoutPanel({product,request=0}:{product:EditorialProductV2;request?:number}){
 const [state,setState]=useState<State>({kind:'loading'});
 const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [cardCompany,setCardCompany]=useState('');
 const lock=useRef(false);
 useEffect(()=>{void loadOfficialSdk().catch(()=>{});},[]);
 useEffect(()=>{if(request>0)setConfirm(true);},[request]);
 useEffect(()=>{let alive=true;void (async()=>{
  try{const owner=readMemberSession()?.user?.id;if(!owner){if(alive)setState({kind:'login'});return;}
   const b=await getActiveBearer();if(b?.kind!=='member'){if(alive)setState({kind:'login'});return;}
   const [birth,r]=await Promise.all([readCurrentBirthProfileV1(new MyeongHaApiClientV1({origin:location.origin}),b.token),fetch('/api/saju/trial/member-orders',{headers:{Authorization:'Bearer '+b.token,...directTrialHeaders()},cache:'no-store',signal:AbortSignal.timeout(20000)})]);
   if(!r.ok)throw Error();const data=await r.json();
   if(alive&&readMemberSession()?.user?.id===owner)setState({kind:'ready',birth:!!birth,orders:data.items});
  }catch{if(alive)setState({kind:'error'});}
 })();return()=>{alive=false};},[product.id]);
 const existing=state.orders?.find(o=>o.productId===product.id);
 const detail=(id:string)=>directTrialPageHref('detail','?memberOrder='+encodeURIComponent(id));
 const baseReady=product.kind!=='deep'||state.orders?.some(o=>o.productId===product.domain+'.base'&&o.phase==='ready');
 async function post(path:string,body:Record<string,string>,owner:string){
  const b=await getActiveBearer();if(b?.kind!=='member'||readMemberSession()?.user?.id!==owner)throw Error('SESSION');
  const r=await fetch('/api/saju/trial/'+path,{method:'POST',headers:{Authorization:'Bearer '+b.token,'Content-Type':'application/json',...directTrialHeaders()},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(30000)});
  return {r,data:await r.json()};
 }
 async function settle(id:string,owner:string,retry=false){
  const {r,data}=await post(retry?'payment-retry':'payment-confirm',{paymentId:id},owner);
  if(!r.ok)return false;
  if(data?.data?.productId!==product.id||data.data.paymentVerified!==true||data.data.environment!=='sandbox'||!isMemberOrderReadingId(data.data.readingId))throw Error('PAYMENT_NOT_VERIFIED');
  if(readMemberSession()?.user?.id===owner)location.assign(detail(data.data.readingId));
  return true;
 }
 useEffect(()=>{
  const q=new URLSearchParams(location.search),id=q.get('trialPaymentId'),owner=readMemberSession()?.user?.id;
  if(q.get('product')!==product.id||!id||!/^mha_tp_[a-f0-9]{32}$/.test(id)||!owner||lock.current)return;
  lock.current=true;setBusy(true);
  void settle(id,owner).then(ok=>{if(!ok)setNotice('테스트 결제가 완료되지 않았거나 아직 확인 중입니다. 다시 확인해 주세요.');}).catch(()=>setNotice('결제 확인에 실패했습니다. 다시 확인해 주세요.')).finally(()=>{lock.current=false;setBusy(false);});
 },[product.id]);
 async function purchase(){
  if(lock.current||!state.birth||!baseReady||!isDirectTrialCard(cardCompany))return;
  const owner=readMemberSession()?.user?.id;if(!owner)return;lock.current=true;setBusy(true);setNotice('');
  try{
   const {r,data}=await post('checkout',{productId:product.id,cardCompany},owner);
   if(r.status===409&&data?.error==='BIRTH_PROFILE_REQUIRED'){location.assign('birth.html?trial=1');return;}
   if(!r.ok)throw Error(data?.error??'CHECKOUT_UNAVAILABLE');
   const prepared=data?.data,p=prepared?.checkout;
   if(prepared?.productId!==product.id||prepared.environment!=='sandbox'||!p||p.card?.cardCompany!==cardCompany||p.payMethod!=='CARD'||!/^mha_tp_[a-f0-9]{32}$/.test(p.paymentId)||p.totalAmount!==(getEditorialApprovedSinglePriceKrwV2(product.id)??4900))throw Error('CHECKOUT_INVALID');
   // Recover a prior successful transaction instead of opening a second payment.
   if(await settle(p.paymentId,owner,prepared.verified&&!!prepared.readingId&&existing?.phase==='held'))return;
   if(prepared.verified)throw Error('PAYMENT_NOT_VERIFIED');
   const sdk=await loadOfficialSdk();
   if(readMemberSession()?.user?.id!==owner)throw Error('SESSION');
   const redirectUrl=new URL('/reading-trial.html',location.origin);
   redirectUrl.searchParams.set('product',product.id);redirectUrl.searchParams.set('trialPaymentId',p.paymentId);
   try{await sdk.requestPayment({...p,redirectUrl:redirectUrl.href});}catch{/* provider verification is authoritative */}
   if(!await settle(p.paymentId,owner))setNotice('포트원 테스트 결제가 완료되지 않았습니다. 결제 완료 후 다시 확인해 주세요.');
  }catch(e){setNotice(e instanceof Error&&e.message==='PORTONE_TEST_CHANNEL_UNVERIFIED'?'포트원 테스트 채널을 확인하지 못했습니다. 실제 결제창은 열지 않았습니다.':'포트원 테스트 결제 또는 발급 확인에 실패했습니다. 다시 시도해 주세요.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <div className="saju-existing-checkout" data-ui-react-owned>
  {state.kind==='loading'&&<p role="status">출생 정보 확인 중</p>}
  {state.kind==='login'&&<a href="auth.html?next=reading-trial.html">로그인</a>}
  {state.kind==='error'&&<p role="alert">출생 정보 또는 기록을 불러오지 못했습니다.</p>}
  {state.kind==='ready'&&<p>{state.birth?'저장된 출생 정보 확인 완료':'출생 정보가 필요합니다.'} · <a href="birth.html?trial=1">출생 정보 확인</a></p>}
  {existing&&existing.phase!=='held'?<a className="official-report-return" href={detail(existing.readingId)}>{existing.phase==='ready'?'해설 읽기':'발급 상태 보기'}</a>:state.kind==='ready'&&state.birth&&(baseReady?<button className="saju-design-product-test-button" data-testid="rehearsal-buy-base" disabled={busy} onClick={()=>setConfirm(true)}>{product.kind==='deep'?'심화 해설 테스트 결제':'테스트 결제 (실제 청구 없음)'}</button>:<p>기본 해설 발급 후 추가 해설을 신청할 수 있습니다.</p>)}
  {confirm&&(!existing||existing.phase==='held')&&<div role="dialog" aria-label="테스트 결제 확인" className="saju-design-card"><h3>결제 확인</h3><p>{product.title}</p><p>{(getEditorialApprovedSinglePriceKrwV2(product.id)??4900).toLocaleString('ko-KR')}원 · 실제 청구 없음</p><p>발급 완료일부터 1년간 온라인 보관 · 무료 PDF 다운로드</p><p>일반 카드사 공식 테스트 결제 성공 후 해설이 자동 생성됩니다. 카카오페이 머니 등 간편결제는 테스트에서도 실제 출금될 수 있어 제외했습니다.</p><label>테스트 카드사 <select value={cardCompany} onChange={e=>setCardCompany(e.target.value)} disabled={busy}><option value="">카드사 선택</option>{DIRECT_TRIAL_CARDS.map(card=><option key={card.id} value={card.id}>{card.label}</option>)}</select></label><button className="saju-design-product-test-button" disabled={busy||!isDirectTrialCard(cardCompany)} onClick={()=>void purchase()}>포트원 테스트 결제창 열기</button><button disabled={busy} onClick={()=>setConfirm(false)}>취소</button></div>}
  {notice&&<p role="alert">{notice}</p>}
 </div>
}

