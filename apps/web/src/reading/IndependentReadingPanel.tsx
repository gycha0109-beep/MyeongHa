import {useCallback,useEffect,useRef,useState} from 'react';
import {MyeongHaApiClientV1} from '../../../../packages/api-client/src/http.js';
import {type IndependentNarrativePort,type IndependentProductId,type IndependentOwnedItem,type IndependentOptions} from '../../../../packages/api-client/src/saju-independent-editorial-surface.js';
import {narrativeActiveJob,narrativeRetentionDays,type NarrativeReaderSection} from '../../../../packages/api-client/src/saju-narrative-surface.js';
import {getEditorialProductV2,getEditorialApprovedSinglePriceKrwV2} from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import {getActiveBearer,readMemberSession,PRODUCT_AUTH_STORAGE_V1} from '../../product-auth.js';

import {PremiumReportReader} from './PremiumReportReader.js';
import {ReportLibraryCard} from './ReportLibraryCard.js';
import {readingProductHref} from './reading-product-routes.js';
import {startConfirmedReading} from './checkout-auto-generation.js';
const url=(id:IndependentProductId,readingId:string)=>readingProductHref({view:'reader',product:id,reading:readingId});
const statuses:Record<IndependentOwnedItem['status'],string>={purchased:'구매 완료',waiting_source:'생성 준비',queued:'생성 요청 접수',leased:'해설 생성 중',generating:'해설 생성 중',validating:'결과 확인 중',ready:'열람 가능',retryable_failed:'재시도 가능',held:'확인이 필요한 문제',terminal_failed:'생성 실패',revoked:'권한 없음',deleted:'온라인 보관기간 종료'};
export function IndependentReadingPanel({port,mode,productId,readingId,birthReady,manualReview=false,showEmpty=false}:{port:IndependentNarrativePort;mode:'detail'|'reader'|'library';productId:IndependentProductId|null;readingId:string|null;birthReady:boolean;manualReview?:boolean;showEmpty?:boolean}){
 const [rows,setRows]=useState<IndependentOwnedItem[]>([]),[options,setOptions]=useState<IndependentOptions|null>(null),[sections,setSections]=useState<NarrativeReaderSection[]|null>(null),[state,setState]=useState<'loading'|'ready'|'login'|'error'>('loading'),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [confirmPurchase,setConfirmPurchase]=useState(false);
 const epoch=useRef(0);
 const selected=rows.find(r=>r.readingId===readingId&&r.productId===productId);
 const reload=useCallback(async()=>{
  const n=++epoch.current;
  setRows([]);setOptions(null);setSections(null);setNotice('');setBusy(false);setState('loading');
  const owner=readMemberSession()?.user?.id;
  if(!owner){setState('login');return}
  const current=()=>n===epoch.current&&readMemberSession()?.user?.id===owner&&document.visibilityState!=='hidden';
  try{
   const bearer=await getActiveBearer();if(!current())return;if(bearer?.kind!=='member'){setState('login');return}
   const api=new MyeongHaApiClientV1({origin:location.origin});
   const [items,pair]=await Promise.all([port.library(api,bearer.token),mode==='detail'&&productId&&(productId==='relationship'||productId==='compatibility')?port.options(api,bearer.token,productId):Promise.resolve(null)]);
   if(!current())return;setRows(items);setOptions(pair);setState('ready');
   const item=items.find(r=>r.readingId===readingId&&r.productId===productId);
   if(mode==='reader'&&item?.status==='ready'&&!item.retention?.expired){const content=await port.read(api,bearer.token,item);if(current())setSections(content)}
  }catch{if(current()){setRows([]);setSections(null);setState('error')}}
 },[port,mode,productId,readingId]);
 useEffect(()=>{void reload();const change=()=>void reload(),visibility=()=>{if(document.visibilityState==='visible')change();else{epoch.current++;setRows([]);setSections(null);setOptions(null);setState('loading')}};window.addEventListener('storage',change);window.addEventListener(PRODUCT_AUTH_STORAGE_V1.changedEvent,change);window.addEventListener('focus',change);window.addEventListener('pageshow',change);document.addEventListener('visibilitychange',visibility);return()=>{epoch.current++;window.removeEventListener('storage',change);window.removeEventListener(PRODUCT_AUTH_STORAGE_V1.changedEvent,change);window.removeEventListener('focus',change);window.removeEventListener('pageshow',change);document.removeEventListener('visibilitychange',visibility)}},[reload]);
 const active=rows.some(r=>narrativeActiveJob(r.status));
 useEffect(()=>{if(!active||busy)return;const timer=window.setTimeout(()=>void reload(),5000);return()=>window.clearTimeout(timer)},[active,busy,rows,reload]);
 useEffect(()=>{if(mode!=='reader'||!selected||selected.status!=='ready'||selected.retention?.expired)return;const owner=readMemberSession()?.user?.id,n=epoch.current;let pending=false;const timer=window.setInterval(async()=>{if(pending||document.visibilityState!=='visible')return;pending=true;try{const bearer=await getActiveBearer();if(!owner||readMemberSession()?.user?.id!==owner||bearer?.kind!=='member')throw Error('OWNER_CHANGED');const items=await port.library(new MyeongHaApiClientV1({origin:location.origin}),bearer.token);if(n===epoch.current&&!items.some(x=>x.readingId===selected.readingId&&x.productId===selected.productId&&x.jobId===selected.jobId&&x.status==='ready'&&!x.retention?.expired))void reload()}catch{if(n===epoch.current){setSections(null);setRows([]);setState('error')}}finally{pending=false}},10000);return()=>window.clearInterval(timer)},[selected,mode,port,reload]);
 async function action(fn:(api:MyeongHaApiClientV1,bearer:string)=>Promise<void>,refresh=true){
  if(busy)return;const n=epoch.current,owner=readMemberSession()?.user?.id;setBusy(true);setNotice('');
  try{const bearer=await getActiveBearer();if(n!==epoch.current||!owner||readMemberSession()?.user?.id!==owner||bearer?.kind!=='member')return;await fn(new MyeongHaApiClientV1({origin:location.origin}),bearer.token);if(n===epoch.current&&refresh)void reload()}
  catch{if(n===epoch.current)setNotice('요청을 확인하지 못했습니다. 구매권과 현재 동의를 확인해 주세요.')}
  finally{if(n===epoch.current)setBusy(false)}
 }
 function download(item:IndependentOwnedItem){const n=epoch.current,owner=readMemberSession()?.user?.id;void action(async(api,bearer)=>{const bytes=await port.pdf(api,bearer,item);if(epoch.current!==n||readMemberSession()?.user?.id!==owner||document.visibilityState!=='visible')return;const href=URL.createObjectURL(new Blob([Uint8Array.from(bytes)],{type:'application/pdf'}));const a=document.createElement('a');a.href=href;a.download='myeongha-reading.pdf';a.click();window.setTimeout(()=>URL.revokeObjectURL(href),1000)},false)}
 async function purchaseAndStart(id:IndependentProductId,consentId?:string){
  const n=epoch.current,owner=readMemberSession()?.user?.id;
  await action(async(api,bearer)=>{await port.purchase(api,bearer,id,consentId);if(n!==epoch.current||readMemberSession()?.user?.id!==owner)return;const owned=await port.library(api,bearer);await startConfirmedReading(owned,x=>x.productId===id,()=>n===epoch.current&&readMemberSession()?.user?.id===owner,item=>port.generate(api,bearer,item));});
 }
 const card=(item:IndependentOwnedItem)=><article key={item.readingId} className={mode==='library'?'records-reading-card':mode==='reader'?'official-report-head':'saju-design-card'}><h3>{getEditorialProductV2(item.productId).title}</h3><p role="status">{item.retention?.expired?'온라인 보관기간 종료':statuses[item.status]}</p>{item.retention&&<p>보관 만료일: {new Date(item.retention.expiresAt).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})} · 남은 보관기간 {narrativeRetentionDays(item.retention)}일</p>}{item.status==='ready'&&!item.retention?.expired&&<>{mode!=='reader'&&<a className={mode==='detail'?'saju-design-product-test-button':'official-report-return'} href={url(item.productId,item.readingId)}>해설 읽기</a>}{item.retention?.pdfAvailable&&<button className={mode==='detail'?'saju-design-product-test-button':'official-report-return'} data-testid="independent-pdf-download" disabled={busy} onClick={()=>download(item)}>PDF 무료 다운로드</button>}</>}{['purchased','retryable_failed'].includes(item.status)&&<button data-testid="independent-generate" className={mode==='detail'?'saju-design-product-test-button':'official-report-return'} disabled={busy} onClick={()=>void action((api,bearer)=>port.generate(api,bearer,item))}>{item.status==='retryable_failed'?'무료 재시도':'해설 생성 요청'}</button>}</article>;
 if(state==='login')return <p>로그인이 필요합니다. <a href="auth.html">로그인</a></p>;
 if(state==='loading')return <p role="status">확인 중</p>;
 if(state==='error')return <p role="alert">정보 또는 열람 권한을 확인하지 못했습니다. <button onClick={()=>void reload()}>다시 시도</button></p>;
 const owned=rows.filter(r=>r.productId===productId);
 const panelClass=mode==='library'?'records-reading-card':mode==='reader'?'official-report-head':'saju-design-card';
 return <>
 {mode==='detail'&&productId&&<section className={panelClass}><h2>독립 해설 구매</h2>{options&&<><p>두 사람의 출생 정보와 관계에 대한 상대방의 동의가 필요합니다.</p>{options.canConsent&&<button data-testid="independent-consent" disabled={busy} onClick={()=>void action((api,bearer)=>port.consent(api,bearer,productId,true))}>합성 검증용 상대방 동의</button>}{options.canRevoke&&<button data-testid="independent-revoke" disabled={busy} onClick={()=>void action((api,bearer)=>port.consent(api,bearer,productId,false))}>동의 철회</button>}</>}{birthReady&&!owned.length&&((productId==='year'||productId==='month')||options?.consentId)&&<button data-testid="independent-buy" disabled={busy} onClick={()=>{if(manualReview)setConfirmPurchase(true);else void purchaseAndStart(productId,options?.consentId??undefined)}}>테스트 결제 (실제 청구 없음)</button>}{confirmPurchase&&productId&&!owned.length&&<div role="dialog" aria-label="테스트 결제 확인"><h3>결제 확인</h3><p>{getEditorialProductV2(productId).title} · {getEditorialApprovedSinglePriceKrwV2(productId)?.toLocaleString('ko-KR')??'가격 미확정'}{getEditorialApprovedSinglePriceKrwV2(productId)!==null?'원':''}</p><p>실제 카드 청구 없음. 발급 후 1년 온라인 보관, PDF 무료 다운로드. 결제 확정 후 자동 생성됩니다. 실제 AI 비용 한도 0.50달러.</p><button disabled={busy} className={mode==='detail'?'saju-design-product-test-button':'official-report-return'} onClick={()=>{setConfirmPurchase(false);void purchaseAndStart(productId,options?.consentId??undefined)}}>테스트 결제 확정</button><button disabled={busy} onClick={()=>setConfirmPurchase(false)}>취소</button></div>}{owned.map(card)}</section>}
 {mode==='library'&&showEmpty&&!rows.length&&<p className="mh-library-empty">구매한 독립 해설서가 없습니다.</p>}
 {mode==='library'&&rows.map(item=><ReportLibraryCard key={item.readingId} productId={item.productId} title={getEditorialProductV2(item.productId).title} status={item.status} retention={item.retention} purchasedAt={item.purchasedAt}>{item.status==='ready'&&!item.retention?.expired&&<><a className="mh-library-primary" href={url(item.productId,item.readingId)}>해설서 읽기 →</a>{item.retention?.pdfAvailable&&<button data-testid="independent-pdf-download" disabled={busy} onClick={()=>download(item)}>PDF 다운로드</button>}</>}{['purchased','retryable_failed'].includes(item.status)&&<button className="mh-library-primary" data-testid="independent-generate" disabled={busy} onClick={()=>void action((api,bearer)=>port.generate(api,bearer,item))}>{item.status==='purchased'?'해설 생성':'무료 재시도'}</button>}</ReportLibraryCard>)}
 {mode==='reader'&&(selected?<PremiumReportReader title={getEditorialProductV2(selected.productId).title} productId={selected.productId} status={selected.status} retention={selected.retention} sections={sections} busy={busy} onPdf={()=>download(selected)} actions={['purchased','retryable_failed'].includes(selected.status)?<button className="pr-pdf" data-testid="independent-generate" disabled={busy} onClick={()=>void action((api,bearer)=>port.generate(api,bearer,selected))}>{selected.status==='purchased'?'해설 생성 요청':'무료 재시도'}</button>:null}/>:<p role="alert">열람 권한을 확인할 수 없습니다.</p>)}

 {notice&&<p role="alert">{notice}</p>}
 </>;
}
