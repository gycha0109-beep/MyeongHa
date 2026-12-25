import { bindPersonalReadLifecycle } from './personal-read-lifecycle.js';
import { purchaseNarrativeProductV1 } from '../../../../packages/api-client/src/saju-narrative.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MyeongHaApiClientV1, MyeongHaApiClientErrorV1, readCurrentBirthProfileV1, readSajuNarrativeCatalogV1, readSajuNarrativeArtifactV1, readSajuNarrativeJobStatusV1, requestSajuNarrativeGenerationV1, readNarrativeLibrary, NARRATIVE_SPECIALTIES, NARRATIVE_SECTIONS, narrativeName, narrativeSectionName, narrativeSpecialty, narrativeChapters, narrativeTarget, narrativeActiveJob, narrativeGenerationKey, projectNarrativeReader, type NarrativeOwnedItem, type NarrativeSpecialty, type SajuNarrativeCatalogV1, type CurrentBirthProfileV1 } from '../../../../packages/api-client/src/index.js';
import { getActiveBearer, readMemberSession, PRODUCT_AUTH_STORAGE_V1 } from '../../product-auth.js';
import { findReaderPresentation } from '../../reader-presentation-catalog.js';
import { resolveCharacterDisplayNameV1 } from '../../character-display-locale.js';
import { getUiLocale, translateStaticUi } from '../../ui-i18n.js';
import { narrativeRehearsal, type NarrativePairOptions } from '../../../../packages/api-client/src/narrative-rehearsal.js';
import { narrativeUiCopy, narrativeChapterCopy } from '../../../../packages/api-client/src/narrative-localization.js';
import { downloadNarrativePdf,narrativeRetentionDays,READING_RETENTION_DISCLOSURE,READING_RETENTION_REMINDER } from '../../../../packages/api-client/src/saju-narrative-surface.js';
import { SAJU_EDITORIAL_PRODUCTS_V2, getEditorialApprovedSinglePriceKrwV2, getEditorialApprovedPriceKrwV2 } from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import {IndependentReadingPanel} from './IndependentReadingPanel.js';
import {independentProductId} from '../../../../packages/api-client/src/saju-independent-editorial-surface.js';
import {ReaderDeepCheckout} from './ReaderDeepCheckout.js';
import {readerDeepCheckoutProduct,findOwnedDeepReading,ownedDeepReaderHref,readerReportFamily} from './reader-deep-checkout.js';
import {PremiumReportReader} from './PremiumReportReader.js';
import {groupReportLibrary,reportGroupPages,selectedReportPage} from './report-library-groups.js';
import {ReportLibraryCard} from './ReportLibraryCard.js';
import {IssuedReportAction} from './IssuedReportAction.js';
import {sajuWon,sajuPrice,sajuCount} from './saju-editorial-locale.js';
import { isMemberOrderReadingId, memberOrderReadingHref, readingProductHref } from './reading-product-routes.js';
import {startConfirmedReading} from './checkout-auto-generation.js';
import {directTrialHeaders,isDirectTrialPage,directTrialPageHref} from './direct-trial-access.js';
type MemberOrder={readingId:string;productId:string;phase:'queued'|'generating'|'held'|'ready';orderedAt:string};
async function readMemberOrders(token:string):Promise<{items:MemberOrder[];available:boolean}>{
 const trial=isDirectTrialPage();
 const r=await fetch(trial?'/api/saju/trial/member-orders':'/api/saju/narrative/member-orders',{headers:{Authorization:'Bearer '+token,...(trial?directTrialHeaders():{})},cache:'no-store',credentials:trial?'same-origin':'omit',signal:AbortSignal.timeout(20000)});
 if(r.status===404&&!trial)return {items:[],available:false};
 if(!r.ok)throw new MyeongHaApiClientErrorV1('http','MEMBER_ORDER_LIBRARY_UNAVAILABLE','Member order library unavailable',r.status);
 const data=await r.json();
 if(!Array.isArray(data.items))throw Error('MEMBER_ORDER_LIBRARY_UNAVAILABLE');
 return {items:data.items.filter((item:MemberOrder)=>isMemberOrderReadingId(item?.readingId)&&
  SAJU_EDITORIAL_PRODUCTS_V2.some(p=>p.id===item.productId)&&['queued','generating','held','ready'].includes(item.phase)),available:true};
}
type Load = 'loading'|'ready'|'error'|'login';
type Section = ReturnType<typeof projectNarrativeReader>[number];
const link=(params:Record<string,string>)=>readingProductHref(params)+(params.view==='detail'?'#saju-product-detail':'');
const statusCopy:Record<NarrativeOwnedItem['status'],string>={purchased:"구매 완료",waiting_source:"생성 준비",queued:"생성 요청 접수",leased:"해설 생성 중",generating:"해설 생성 중",validating:"결과 확인 중",ready:"열람 가능",retryable_failed:"재시도 가능",held:"확인이 필요한 문제",terminal_failed:"생성 실패",revoked:"권한 없음",deleted:"권한 없음"};
const client=()=>new MyeongHaApiClientV1({origin:window.location.origin});
const denied=(e:unknown)=>e instanceof MyeongHaApiClientErrorV1&&(e.status===401||e.status===403||e.status===404);
export function SajuPurchasePanel({mode,productId,compact=false}: {mode:'detail'|'library'|'reader';productId?:string;compact?:boolean}) {
 const trial=isDirectTrialPage();
 const params=new URLSearchParams(typeof location==='undefined'?'':location.search);
 const requestedProductId=productId??params.get('product');
 const editorialProduct=requestedProductId===null?undefined:SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===requestedProductId);
 const specialty=requestedProductId===null?narrativeSpecialty(params.get('specialty')):narrativeSpecialty(editorialProduct?.domain);
 const editorialTarget=(editorialProduct?.route==='specialist'||editorialProduct?.route==='seasonal')&&specialty!==null
  ? {specialtyId:specialty,chapterId:editorialProduct.kind==='base'?null:editorialProduct.id}
  : null;
 const independentId=independentProductId(requestedProductId);
 const readingId=params.get('reading');
 const chapter=params.get('chapter');
 const [locale,setLocale]=useState(getUiLocale);
 const [libraryComplete,setLibraryComplete]=useState(false);
 const [libraryPages,setLibraryPages]=useState<Record<string,string|null>>({});
 const t=(s:string)=>narrativeUiCopy(s,locale,x=>translateStaticUi(x,locale));
 const [catalog,setCatalog]=useState<SajuNarrativeCatalogV1|null>(null);
 const [catalogState,setCatalogState]=useState<Load>('loading');
 const [personal,setPersonal]=useState<Load>('loading');
 const [memberOrders,setMemberOrders]=useState<MemberOrder[]>([]);
 const [items,setItems]=useState<readonly NarrativeOwnedItem[]>([]);
 const [birth,setBirth]=useState<CurrentBirthProfileV1|null>(null);
 const [sections,setSections]=useState<Section[]|null>(null);
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [checkout,setCheckout]=useState<{productId:string;readingId?:string}|null>(null);
 const [pair,setPair]=useState<NarrativePairOptions|null>(null);
 const epoch=useRef(0);
 const readSequence=useRef(0);
 const loadedOwner=useRef<string|null>(null);
 const checkoutLock=useRef(false);
 const editorialOwned=editorialTarget?items.filter(x=>x.editorialProductId===editorialProduct?.id&&x.specialtyId===editorialTarget.specialtyId&&x.chapterId===editorialTarget.chapterId):[];
 const selected=items.find(x=>x.readingId===readingId&&x.specialtyId===specialty&&x.chapterId===chapter);
 const reloadCatalog=useCallback(async()=>{setCatalogState('loading');try{setCatalog(await readSajuNarrativeCatalogV1(client()));setCatalogState('ready')}catch{setCatalog(null);setCatalogState('error')}},[]);
 const reloadPersonal=useCallback(async(background=false)=>{
  let owner:string|null|undefined;try{owner=readMemberSession()?.user?.id}catch{owner=null}
  const quiet=background&&(mode==='library'||mode==='reader')&&!!owner&&loadedOwner.current===owner;
  const n=quiet?epoch.current:++epoch.current;
  const sequence=++readSequence.current;
  const clearPersonal=()=>{loadedOwner.current=null;setLibraryComplete(false);setItems([]);setMemberOrders([]);setBirth(null);setSections(null);setPair(null);};
  if(!quiet){clearPersonal();setPersonal('loading');setNotice('');setBusy(false);}
  if(!owner){clearPersonal();setPersonal('login');return}
  const current=()=>{try{return sequence===readSequence.current&&n===epoch.current&&readMemberSession()?.user?.id===owner}catch{return false}};
  try{
   const bearer=await getActiveBearer();if(!current())return;
   if(bearer?.kind!=='member'){clearPersonal();setPersonal('login');return}
   const api=client();const [libraryResult,ordersResult,profile,pairOptions]=await Promise.all([
    trial&&mode==='library'?Promise.resolve({value:[] as NarrativeOwnedItem[]}):readNarrativeLibrary(api,bearer.token).then(value=>({value}),error=>({error})),
    mode==='reader'?Promise.resolve({value:{items:[] as MemberOrder[],available:true}}):readMemberOrders(bearer.token).then(value=>({value}),error=>({error})),mode==='detail'?readCurrentBirthProfileV1(api,bearer.token):Promise.resolve(null),specialty==='romance'&&narrativeRehearsal.pairOptions?narrativeRehearsal.pairOptions(api,bearer.token):Promise.resolve(null)]);
   if(!current())return;
   if(quiet){if('error' in ordersResult)throw ordersResult.error;if('error' in libraryResult)throw libraryResult.error;}
   if(trial&&mode==='library'&&'error' in ordersResult)throw ordersResult.error;
   if('error' in libraryResult&&('error' in ordersResult||mode==='reader'))throw libraryResult.error;
   const library='value' in libraryResult?libraryResult.value:[];
   setMemberOrders('value' in ordersResult?ordersResult.value.items:[]);
   setLibraryComplete('value' in libraryResult&&'value' in ordersResult&&ordersResult.value.available);
   loadedOwner.current=owner;setItems(library);setBirth(profile);setPair(pairOptions);setPersonal('ready');
   const item=library.find(x=>x.readingId===readingId&&x.specialtyId===specialty&&x.chapterId===chapter);
   if(mode==='reader'&&item?.status==='ready'&&!item.retention?.expired){
    try{const content=await readSajuNarrativeArtifactV1(api,bearer.token,item.readingId,item.specialtyId,narrativeTarget(item.chapterId));if(current())setSections(narrativeRehearsal.enabled?narrativeRehearsal.project(content,item):projectNarrativeReader(content,item))}
    catch(e){if(current()){if(denied(e))setSections(null);setNotice(denied(e)?"열람 권한을 확인할 수 없습니다.":"해설을 불러오지 못했습니다.")}}
   }else if(mode==='reader')setSections(null);
  }catch(e){if(current()&&(!quiet||denied(e))){clearPersonal();setPersonal(denied(e)?'login':'error');}}
 },[mode,readingId,specialty,chapter]);
 useEffect(()=>{void reloadCatalog();const cb=()=>setLocale(getUiLocale());document.addEventListener('myeongha:localechange',cb);return()=>document.removeEventListener('myeongha:localechange',cb)},[reloadCatalog]);
 useEffect(()=>bindPersonalReadLifecycle({
  reload:reloadPersonal,clear:()=>{epoch.current++;loadedOwner.current=null;setLibraryComplete(false);setItems([]);setMemberOrders([]);setBirth(null);setPair(null);setSections(null);setPersonal('loading')},
  ...(mode==='library'||mode==='reader'?{foregroundOwner:()=>readMemberSession()?.user?.id??null}:{}),
  currentKey:()=>{const current=readMemberSession();return current?.user?.id?current.user.id+':'+current.accessToken:null},
  authEvent:PRODUCT_AUTH_STORAGE_V1.changedEvent,storageKey:PRODUCT_AUTH_STORAGE_V1.memberSession,
 }),[reloadPersonal]);
 useEffect(()=>{if(mode!=='reader'||!selected||selected.status!=='ready')return;let cancelled=false;let pending=false;const owner=readMemberSession()?.user?.id;const n=epoch.current;const timer=window.setInterval(async()=>{if(cancelled||pending||document.visibilityState!=='visible')return;pending=true;try{const bearer=await getActiveBearer();if(bearer?.kind!=='member'||readMemberSession()?.user?.id!==owner)throw Error('OWNER_CHANGED');const rows=await readNarrativeLibrary(client(),bearer.token);if(!cancelled&&n===epoch.current&&(!rows.some(i=>i.readingId===selected.readingId&&i.specialtyId===selected.specialtyId&&i.chapterId===selected.chapterId&&i.jobId===selected.jobId&&i.status==='ready'&&i.engineVersion===selected.engineVersion&&i.editorialProductId===selected.editorialProductId))){setSections(null);setItems(rows);setNotice('Access is no longer available.')}}catch{if(!cancelled&&n===epoch.current){setSections(null);setItems([]);setPersonal('error')}}finally{pending=false}},10000);return()=>{cancelled=true;window.clearInterval(timer)}},[mode,selected]);
 const active=memberOrders.some(o=>o.phase==='queued'||o.phase==='generating')||items.some(x=>narrativeActiveJob(x.status)&&(mode!=='reader'||x===selected));
 useEffect(()=>{if(mode==='library'||!active)return;const timer=window.setTimeout(()=>{if(document.visibilityState==='visible')void reloadPersonal()},10000);return()=>window.clearTimeout(timer)},[mode,active,items,memberOrders,reloadPersonal]);
 useEffect(()=>{
  if(mode!=='library'||!active||personal!=='ready'||busy)return;
  let stopped=false,pending=false;
  const timer=window.setInterval(async()=>{
   if(stopped||pending||document.visibilityState!=='visible')return;
   pending=true;
   try{await reloadPersonal(true)}finally{pending=false}
  },10000);
  return()=>{stopped=true;window.clearInterval(timer)};
 },[mode,active,personal,busy,reloadPersonal]);
 async function generate(item:NarrativeOwnedItem){
  if(busy||(!narrativeRehearsal.enabled&&catalog?.release.officialIssuanceEnabled!==true)||!['purchased','retryable_failed'].includes(item.status))return;
  const n=epoch.current;const owner=readMemberSession()?.user?.id;setBusy(true);
  try{const bearer=await getActiveBearer();if(bearer?.kind!=='member'||n!==epoch.current||!owner||readMemberSession()?.user?.id!==owner)return;
   if(item.status==='retryable_failed'&&narrativeRehearsal.manualReview){
    await client().requestData({method:'POST',path:'/api/me?__myeongha_narrative_route=retry',bearer:bearer.token,body:{readingId:item.readingId,specialtyId:item.specialtyId,target:narrativeTarget(item.chapterId),jobId:item.jobId},credentials:'omit'});
    if(n===epoch.current)void reloadPersonal();return;
   }
   const receipt=await requestSajuNarrativeGenerationV1(client(),bearer.token,{readingId:item.readingId,specialtyId:item.specialtyId,target:narrativeTarget(item.chapterId),requestIdempotencyKey:narrativeGenerationKey(item)});
   if(n!==epoch.current)return;await readSajuNarrativeJobStatusV1(client(),bearer.token,receipt.jobId);if(n===epoch.current)void reloadPersonal();
  }catch{if(n===epoch.current)setNotice("요청을 확인하지 못했습니다. 구매권은 보존됩니다.")}
  finally{if(n===epoch.current)setBusy(false)}
 }
 async function purchase(id:NarrativeSpecialty,chapterId:string|null,readingId:string|null,consentId?:string){
  if(!narrativeRehearsal.enabled||busy||personal!=='ready')return;
  const n=epoch.current;setBusy(true);
  try{const bearer=await getActiveBearer();if(bearer?.kind!=='member'||n!==epoch.current)return;await narrativeRehearsal.purchase(client(),bearer.token,id,chapterId,readingId,consentId);if(n===epoch.current)void reloadPersonal();}
  catch{if(n===epoch.current)setNotice('Isolated purchase failed.')}
  finally{if(n===epoch.current)setBusy(false)}
 }
 function startCheckout(productId:string,readingId?:string){
  if(mode==='reader'||narrativeRehearsal.manualReview){setNotice('');setCheckout({productId,...(readingId?{readingId}:{})});}
  else void purchaseProduct(productId,readingId);
 }
 async function purchaseProduct(productId:string,reading?:string){
  const zero=catalog?.temporaryCheckout?.chargeKrw===0&&catalog.temporaryCheckout.productIds.includes(productId)&&reading===undefined&&!narrativeRehearsal.editorialEnabled;
  if(busy||checkoutLock.current||personal!=='ready'||(!zero&&!narrativeRehearsal.editorialEnabled&&catalog?.release.salesEnabled!==true))return;
  const base=mode==='reader'&&selected?readerReportFamily(items,selected).base:undefined;
  if(mode==='reader'&&(!base||reading!==base.readingId||!readerDeepCheckoutProduct(base,productId,narrativeChapters(catalog,base.specialtyId).some(c=>c.id===productId&&!c.unavailable&&(narrativeRehearsal.editorialEnabled||c.canPurchase)))))return;
  const n=epoch.current,owner=readMemberSession()?.user?.id;checkoutLock.current=true;setBusy(true);setNotice('');
  let confirmed=false;
  try{
   const bearer=await getActiveBearer();if(bearer?.kind!=='member'||!owner||n!==epoch.current||readMemberSession()?.user?.id!==owner)return;
   const api=client();
   if(base){
    // Reconcile an existing purchase before submitting checkout, including an interrupted previous response.
    const before=await readNarrativeLibrary(api,bearer.token);
    if(n!==epoch.current||readMemberSession()?.user?.id!==owner)return;
    const currentBase=before.find(x=>x.readingId===base.readingId&&x.specialtyId===base.specialtyId&&x.chapterId===null&&x.jobId===base.jobId);
    if(!currentBase||currentBase.status!=='ready'||currentBase.retention?.expired)throw Error('BASE_READING_NOT_AVAILABLE');
    let owned=findOwnedDeepReading(before,base,productId);
    if(!owned){await purchaseNarrativeProductV1(api,bearer.token,{productId,readingId:base.readingId,reportLocale:locale});confirmed=true;}
    if(n!==epoch.current||readMemberSession()?.user?.id!==owner)return;
    if(!owned)owned=findOwnedDeepReading(await readNarrativeLibrary(api,bearer.token),base,productId);
    if(n!==epoch.current||readMemberSession()?.user?.id!==owner)return;
    if(!owned||owned.status==='revoked'||owned.status==='deleted')throw Error('PURCHASE_NOT_CONFIRMED');
    if(narrativeRehearsal.enabled||catalog?.release.officialIssuanceEnabled===true)await startConfirmedReading([owned],()=>true,()=>n===epoch.current&&readMemberSession()?.user?.id===owner,item=>requestSajuNarrativeGenerationV1(api,bearer.token,{readingId:item.readingId,specialtyId:item.specialtyId,target:narrativeTarget(item.chapterId),requestIdempotencyKey:narrativeGenerationKey(item)}));
     if(n===epoch.current&&readMemberSession()?.user?.id===owner)window.location.assign(ownedDeepReaderHref(owned));return;
   }
   const receipt=await purchaseNarrativeProductV1(api,bearer.token,{productId,reportLocale:locale,...(reading?{readingId:reading}:{}),...(zero?{chargeMode:'zero-krw' as const}:{})});confirmed=true;setCheckout(null);
    if(n!==epoch.current||readMemberSession()?.user?.id!==owner)return;
    if(zero&&receipt){window.location.assign(memberOrderReadingHref(receipt.readingId));return;}
    if(narrativeRehearsal.enabled||catalog?.release.officialIssuanceEnabled===true){const rows=await readNarrativeLibrary(api,bearer.token);await startConfirmedReading(rows,x=>x.editorialProductId===productId&&(!reading||x.readingId===reading),()=>n===epoch.current&&readMemberSession()?.user?.id===owner,item=>requestSajuNarrativeGenerationV1(api,bearer.token,{readingId:item.readingId,specialtyId:item.specialtyId,target:narrativeTarget(item.chapterId),requestIdempotencyKey:narrativeGenerationKey(item)}));}
   if(n===epoch.current)void reloadPersonal();
  }catch{if(n===epoch.current){if(confirmed){await reloadPersonal();if(readMemberSession()?.user?.id===owner)setNotice('결제가 완료되었습니다. 자동 생성 요청을 확인하지 못한 경우 보관함에서 다시 요청할 수 있습니다.');}else setNotice('구매 요청을 처리하지 못했습니다. 구매 내역을 확인해 주세요.');}}
  finally{checkoutLock.current=false;if(n===epoch.current)setBusy(false)}
 }
 async function pairAction(accept:boolean){
  if(!narrativeRehearsal.enabled||!narrativeRehearsal.pairConsent||busy||personal!=='ready')return;
  const n=epoch.current;setBusy(true);
  try{const bearer=await getActiveBearer();if(bearer?.kind!=='member'||n!==epoch.current)return;await narrativeRehearsal.pairConsent(client(),bearer.token,accept);if(n===epoch.current)void reloadPersonal()}
  catch{if(n===epoch.current)setNotice('Consent action failed.')}finally{if(n===epoch.current)setBusy(false)}
 }
 const readerFor=(id:NarrativeSpecialty)=>findReaderPresentation(NARRATIVE_SPECIALTIES.find(x=>x[0]===id)?.[1]??'');
 const character=(id:NarrativeSpecialty)=>{const r=readerFor(id);return r?resolveCharacterDisplayNameV1(r.key,locale)??r.name:''};
 const title=(id:NarrativeSpecialty)=>narrativeName(id,locale);
 const chapterTitle=(id:NarrativeSpecialty,c:string|null)=>c===null?t("분야별 해설"):narrativeChapterCopy(c,narrativeChapters(catalog,id).find(x=>x.id===c)?.title??t("심화 해설"),locale);
 const sectionTitle=(s:Section,id:NarrativeSpecialty,c:string|null)=>narrativeSectionName(s.id,locale)??(s.perspective==='subject_to_target'?t('Subject to counterpart'):s.perspective==='target_to_subject'?t('Counterpart to subject'):s.id===c?chapterTitle(id,c):s.title?t(s.title):chapterTitle(id,c));
 const itemUrl=(item:NarrativeOwnedItem)=>link({view:'reader',specialty:item.specialtyId,reading:item.readingId,...(item.chapterId===null?{}:{chapter:item.chapterId})});
 const personalState=personal==='login'?<p>{t("로그인이 필요합니다.")} <a href="auth.html">{t("로그인")}</a></p>:personal==='loading'?<p role="status">{t("확인 중")}</p>:personal==='error'?<p role="alert">{t("정보를 불러오지 못했습니다.")} <button onClick={()=>void reloadPersonal()}>{t("다시 시도")}</button></p>:null;
 async function download(item:NarrativeOwnedItem){
  if(busy)return;const n=epoch.current,owner=readMemberSession()?.user?.id;setBusy(true);
  try{
   const bearer=await getActiveBearer();if(bearer?.kind!=='member'||!owner||epoch.current!==n)return;
   const bytes=await downloadNarrativePdf(client(),bearer.token,item);
   if(epoch.current!==n||readMemberSession()?.user?.id!==owner||document.visibilityState!=='visible')return;
   const url=URL.createObjectURL(new Blob([Uint8Array.from(bytes)],{type:'application/pdf'}));
   const a=document.createElement('a');a.href=url;a.download='myeongha-reading.pdf';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{if(epoch.current===n)setNotice('PDF를 다운로드하지 못했습니다. 현재 열람 권한을 확인해 주세요.')}
  finally{if(epoch.current===n)setBusy(false)}
 }

 const buttonClass=mode==='detail'?'saju-design-product-test-button':'official-report-return';
 const retention=(item:NarrativeOwnedItem)=>item.retention&&<div>
  <p>{t('발급일')}: {new Date(item.retention.issuedAt).toLocaleDateString(locale,{timeZone:'Asia/Seoul'})} · {t('보관 만료일')}: {new Date(item.retention.expiresAt).toLocaleDateString(locale,{timeZone:'Asia/Seoul'})}</p>
  {item.retention.expired?<p>{t('온라인 보관기간 종료')}</p>:<><p>{t('남은 보관기간')}: {narrativeRetentionDays(item.retention)}{t('일')}</p>{(item.retention.notices.length>0||narrativeRetentionDays(item.retention)<=30)&&<p>{t(READING_RETENTION_REMINDER)}</p>}{item.retention.pdfAvailable&&item.status==='ready'&&<button data-testid="narrative-pdf-download" className={buttonClass} disabled={busy} onClick={()=>void download(item)}>{t('PDF 무료 다운로드')}</button>}</>}
 </div>;
 const itemTitle=(i:NarrativeOwnedItem)=>{const p=SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===i.editorialProductId);return p?t(p.title):title(i.specialtyId)+' · '+chapterTitle(i.specialtyId,i.chapterId)};
 const itemControls=(i:NarrativeOwnedItem)=><>{retention(i)}{i.status==='ready'&&!i.retention?.expired&&mode!=='reader'?<a className={buttonClass} href={itemUrl(i)}>{t('해설 읽기')}</a>:['purchased','retryable_failed'].includes(i.status)?<button data-testid="saju-generate" className={buttonClass} disabled={busy||(!narrativeRehearsal.enabled&&catalog?.release.officialIssuanceEnabled!==true)} onClick={()=>void generate(i)}>{t(i.status==='purchased'?'해설 생성 요청':'다시 시도')}</button>:null}</>;
 const record=(i:NarrativeOwnedItem)=><article key={i.readingId+':'+(i.chapterId??'base')} className={mode==='library'?'records-reading-card':'saju-design-card'}><h3>{itemTitle(i)}</h3><p>{character(i.specialtyId)} · {new Date(i.purchasedAt).toLocaleDateString(locale)}</p><p role="status">{t(i.retention?.expired?'온라인 보관기간 종료':statusCopy[i.status])}</p>{itemControls(i)}</article>;
 const independent=narrativeRehearsal.independent&&(mode==='library'||independentId)&&<IndependentReadingPanel port={narrativeRehearsal.independent} mode={mode} productId={independentId} readingId={readingId} birthReady={personal==='ready'&&!!birth} manualReview={narrativeRehearsal.manualReview===true} showEmpty={false}/>;
 const confirm=checkout&&<div className="saju-design-card" role="dialog" aria-label={t('테스트 결제 확인')}><h3>{t('결제 확인')}</h3><p>{t(SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===checkout.productId)?.title??'')}</p><p>{sajuPrice(getEditorialApprovedSinglePriceKrwV2(checkout.productId),locale)} · {t('실제 청구 없음')}</p><p>{t(READING_RETENTION_DISCLOSURE)}</p><p>{t('결제 확정 후 해설이 자동 생성됩니다. 실제 AI 비용은 보고서당 최대 0.50달러입니다.')}</p><button className={buttonClass} disabled={busy} onClick={()=>void purchaseProduct(checkout.productId,checkout.readingId)}>{t('테스트 결제 확정')}</button><button disabled={busy} onClick={()=>setCheckout(null)}>{t('취소')}</button></div>;
 const downloadMemberOrder=async(order:MemberOrder)=>{
  if(busy||order.phase!=='ready')return;
  const owner=readMemberSession()?.user?.id;if(!owner)return;
  setBusy(true);setNotice('');
  try{
   const bearer=await getActiveBearer();if(bearer?.kind!=='member'||readMemberSession()?.user?.id!==owner)throw Error();
   const endpoint=(trial?'/api/saju/trial/member-order/':'/api/saju/narrative/member-order/')+encodeURIComponent(order.readingId)+'/pdf';
   const response=await fetch(endpoint,{headers:{Authorization:'Bearer '+bearer.token,...(trial?directTrialHeaders():{})},cache:'no-store',signal:AbortSignal.timeout(30000)});
   if(!response.ok||!response.headers.get('content-type')?.startsWith('application/pdf'))throw Error();
   const blob=await response.blob();if(readMemberSession()?.user?.id!==owner)return;
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='myeongha-reading.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{setNotice('PDF를 다운로드하지 못했습니다. 다시 시도해 주세요.');}finally{setBusy(false);}
 };
 const error=notice&&<p role="alert">{t(notice)} <button onClick={()=>void reloadPersonal()}>{t('다시 시도')}</button></p>;
 if(mode==='library'){
  const groups=groupReportLibrary(items);
  const canGenerate=narrativeRehearsal.enabled||catalog?.release.officialIssuanceEnabled===true;
  const libraryActions=(i:NarrativeOwnedItem)=><>
   {i.status==='ready'&&!i.retention?.expired&&<><a className="mh-library-primary" href={itemUrl(i)}>{t('해설서 읽기 →')}</a>{i.retention?.pdfAvailable&&<button data-testid="narrative-pdf-download" disabled={busy} onClick={()=>void download(i)}>{t('PDF 다운로드')}</button>}</>}
   {['purchased','retryable_failed'].includes(i.status)&&<button className="mh-library-primary" data-testid="saju-generate" disabled={busy||!canGenerate} onClick={()=>void generate(i)}>{t(i.status==='purchased'?'해설 생성':'무료 재시도')}</button>}
  </>;
  const total=personal==='ready'&&libraryComplete&&!narrativeRehearsal.independent?groups.length+memberOrders.length:null;
  const empty=personal==='ready'&&!groups.length&&!memberOrders.length&&!independent;
  const completeEmpty=empty&&libraryComplete;
  return <div className="mh-library" data-ui-react-owned><div className="mh-library-heading archive-card-head"><div><span className="archive-section-kicker">MY LIBRARY</span><h2>{t('내 해설서')}</h2><p>{t('구매한 해설서를 읽고 PDF로 소장하세요.')}</p></div>{total!==null&&<span className="archive-count" aria-live="polite"><b>{total}</b>{t('권')}</span>}</div>
   {personalState}
   <div className="mh-library-grid">{personal==='ready'&&groups.map(g=>{
    const pages=reportGroupPages(g);
    const index=selectedReportPage(g,libraryPages[g.key]);
    const i=pages[index];
    if(!i)return null;
    const selectPage=(n:number)=>{const page=pages[n];if(page)setLibraryPages(prev=>({...prev,[g.key]:page.chapterId}))};
    return <ReportLibraryCard key={g.key} productId={i.editorialProductId??i.chapterId??i.specialtyId+'.base'} title={itemTitle(i)} character={character(i.specialtyId)} status={i.status} retention={i.retention} purchasedAt={i.purchasedAt} queueReason={i.queueReason}
     navigation={pages.length>1&&<div className="mh-library-pager" role="group" aria-label={title(i.specialtyId)+' '+t('해설서 전환')}>
      <button type="button" aria-label={t('이전 해설서')} disabled={index===0} onClick={()=>selectPage(index-1)}>‹</button>
      <label><span className="mh-library-pager-label">{t('해설서 선택')}</span><select aria-label={t('해설서 선택')} value={String(index)} onChange={e=>selectPage(Number(e.target.value))}>{pages.map((p,n)=><option key={p.chapterId??'base'} value={n}>{t(p.chapterId===null?'기본':'심화')} · {itemTitle(p)}</option>)}</select></label>
      <span className="mh-library-page-count" aria-live="polite">{index+1}/{pages.length}</span>
      <button type="button" aria-label={t('다음 해설서')} disabled={index===pages.length-1} onClick={()=>selectPage(index+1)}>›</button>
     </div>}>
     {libraryActions(i)}
    </ReportLibraryCard>;
   })}{personal==='ready'&&memberOrders.map(order=><ReportLibraryCard key={order.readingId} productId={order.productId}
    title={t(SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===order.productId)?.title??'사주 해설')} status={order.phase} purchasedAt={order.orderedAt}>
    <a className="mh-library-primary" href={trial?directTrialPageHref('detail','?memberOrder='+encodeURIComponent(order.readingId)):memberOrderReadingHref(order.readingId)}>{t(order.phase==='ready'?'해설서 읽기 →':order.phase==='held'?'생성 실패 · 다시 시도 →':'발급 상태 보기 →')}</a>
    {order.phase==='ready'&&<button type="button" data-testid="narrative-pdf-download" disabled={busy} onClick={()=>void downloadMemberOrder(order)}>{t('PDF 다운로드')}</button>}
   </ReportLibraryCard>)}{independent}</div>
   {empty&&<div className="mh-library-empty archive-empty"><span className="archive-icon archive-icon-book" aria-hidden="true"/><div><h3>{t(completeEmpty?'아직 구매한 해설서가 없습니다.':'현재 해설서 보관함을 확인할 수 없습니다.')}</h3><p>{t(completeEmpty?'관심 있는 해설을 찾아 나만의 보관함을 채워보세요.':'구매 내역을 조회할 수 없는 상태입니다.')}</p></div><div className="archive-empty-actions"><a className="archive-action archive-primary" href={trial?directTrialPageHref('reading'):'reading.html#saju-design-products-title'}>{t('해설서 둘러보기')} <span aria-hidden="true">→</span></a>{!completeEmpty&&<button type="button" className="archive-action" onClick={()=>void reloadPersonal()}>{t('다시 시도')}</button>}</div></div>}
   {!empty&&personal==='ready'&&<a className="archive-action archive-library-more" href="reading.html#saju-design-products-title">{t('해설서 둘러보기')} →</a>}{error}</div>;
 }
 if(mode==='reader'){
  if(independentId)return <>{independent||<p role="alert">{t('열람 권한을 확인할 수 없습니다.')}</p>}</>;
   if(!selected)return <><a className="reading-back-to-hub" href="records.html">{t('← 기록으로 돌아가기')}</a>{personalState}{personal==='ready'&&<p role="alert">{t('열람 권한을 확인할 수 없습니다.')}</p>}{error}</>;
   const family=readerReportFamily(items,selected);
   const candidates=family.base?narrativeChapters(catalog,family.base.specialtyId).filter(c=>!findOwnedDeepReading(items,family.base!,c.id)&&readerDeepCheckoutProduct(family.base!,c.id,!c.unavailable&&(narrativeRehearsal.editorialEnabled||c.canPurchase))):[];
   const reportNavigation=(family.owned.length>1||candidates.length>0)&&<details className="pr-report-switcher" data-testid="reader-report-switcher">
    <summary><span className="pr-switcher-icon" aria-hidden="true">◇</span><span className="pr-switcher-caption">{t('다른 해설서')} <small>{sajuCount('{count}권 보유',family.owned.length,locale)}</small></span><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></summary>
    <div className="pr-report-options">
     {family.owned.map(i=><a key={i.chapterId??'base'} href={itemUrl(i)} aria-current={i.chapterId===selected.chapterId?'page':undefined}><span>{t(i.chapterId===null?'기본':'심화')} · {itemTitle(i)}</span><small>{t(i.chapterId===selected.chapterId?'현재':i.retention?.expired?'만료':statusCopy[i.status])}</small></a>)}
     {candidates.length>0&&<div className="pr-report-options-label">{t('추가 심화 해설')}</div>}
     {candidates.map(c=><button key={c.id} type="button" disabled={busy} onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');startCheckout(c.id,family.base!.readingId)}}><span>{narrativeChapterCopy(c.id,c.title,locale)}</span><small>{sajuPrice(getEditorialApprovedSinglePriceKrwV2(c.id),locale)} · {t('구매')}</small></button>)}
    </div>
   </details>;
   return <PremiumReportReader reportNavigation={reportNavigation} title={itemTitle(selected)} productId={selected.editorialProductId??selected.chapterId??selected.specialtyId+'.base'} characterKey={readerFor(selected.specialtyId)?.key} characterName={character(selected.specialtyId)} status={selected.status} retention={selected.retention} sections={sections?.map(s=>({...s,title:sectionTitle(s,selected.specialtyId,selected.chapterId)}))??null} busy={busy} onPdf={()=>void download(selected)} actions={['purchased','retryable_failed'].includes(selected.status)?<button data-testid="saju-generate" className="pr-pdf" disabled={busy||(!narrativeRehearsal.enabled&&catalog?.release.officialIssuanceEnabled!==true)} onClick={()=>void generate(selected)}>{t(selected.status==='purchased'?'해설 생성 요청':'무료 재시도')}</button>:null} notice={error}>
{selected.status==="ready"&&selected.chapterId===null&&!selected.retention?.expired&&<section className="official-report-reader-consultation"><h2>{t('심화 해설')}</h2>{narrativeChapters(catalog,selected.specialtyId).map(c=>{const owned=items.find(x=>x.readingId===selected.readingId&&x.specialtyId===selected.specialtyId&&x.chapterId===c.id);return <div key={c.id}><strong>{narrativeChapterCopy(c.id,c.title,locale)}</strong>{owned?<a className="official-report-return" href={itemUrl(owned)}>{t(owned.status==='ready'&&!owned.retention?.expired?'해설 읽기 →':owned.status==='purchased'?'해설 생성 →':statusCopy[owned.status])}</a>:readerDeepCheckoutProduct(selected,c.id,!c.unavailable&&(narrativeRehearsal.editorialEnabled||c.canPurchase))?<button type="button" className="pr-deep-buy" data-testid="reader-deep-buy" data-chapter-id={c.id} disabled={busy} onClick={()=>startCheckout(c.id,selected.readingId)}>{sajuPrice(getEditorialApprovedSinglePriceKrwV2(c.id),locale)} · {t('구성 및 구매')}</button>:!selected.editorialProductId&&narrativeRehearsal.enabled&&!c.unavailable&&(selected.engineVersion==="expert_v11_preview"||selected.specialtyId==="wealth"&&c.id==="wealth.acquire")?<button data-testid="rehearsal-buy-chapter" data-chapter-id={c.id} disabled={busy} onClick={()=>void purchase(selected.specialtyId,c.id,selected.readingId)}>{t('테스트 결제')}</button>:<span>{t('제공 준비 중')}</span>}{narrativeRehearsal.enabled&&selected.engineVersion==="expert_v11_preview"&&c.id==="romance.develop"&&pair?.consentId&&<button data-testid="v11-pair-purchase" disabled={busy} onClick={()=>void purchase(selected.specialtyId,c.id,selected.readingId,pair.consentId!)}>{t('상대 동의 기반 테스트 결제')}</button>}</div>})}</section>}
   {checkout&&(()=>{const p=SAJU_EDITORIAL_PRODUCTS_V2.find(x=>x.id===checkout.productId);return p?<ReaderDeepCheckout product={p} busy={busy} notice={notice} manual={narrativeRehearsal.manualReview===true} onConfirm={()=>void purchaseProduct(checkout.productId,checkout.readingId)} onCancel={()=>{if(!busy){setCheckout(null);setNotice('')}}}/>:null})()}
   {selected.chapterId!==null&&<div className="pr-footer"><a href={link({view:'reader',specialty:selected.specialtyId,reading:selected.readingId})}>{t('분야별 해설로 돌아가기')}</a></div>}</PremiumReportReader>;
 }
 const product=editorialProduct??(specialty?SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===specialty+'.base'):undefined);
 if(!product)return <p role="alert">{t('상품을 찾을 수 없습니다.')}</p>;
 const price=getEditorialApprovedPriceKrwV2(product.id);
 const zero=catalog?.temporaryCheckout?.chargeKrw===0&&catalog.temporaryCheckout.productIds.includes(product.id)&&!narrativeRehearsal.editorialEnabled;
 const issuedOrder=memberOrders.find(order=>order.productId===product.id&&order.phase==='ready');
 const issuedReading=[...editorialOwned,...(requestedProductId===null&&specialty?items.filter(x=>x.specialtyId===specialty&&x.chapterId===null):[])].find(x=>x.status==='ready'&&!x.retention?.expired);
 return <div className="saju-existing-checkout" data-ui-react-owned>
  {!compact&&<a className="saju-design-edit" href="reading.html#saju-design-products-title">{t('← 전체 상품 보기')}</a>}
  {!compact&&<h2>{t(product.title)}</h2>}
  {!compact&&<p>{resolveCharacterDisplayNameV1(product.character,locale)??product.character} · {price===null?t('가격 준비 중'):sajuWon(price,locale)}</p>}
  {!compact&&<><h3>{t('해설 구성')}</h3><ol>{requestedProductId===null?NARRATIVE_SECTIONS.map(s=><li key={s[0]}>{narrativeSectionName(s[0],locale)}</li>):product.sections.map(s=><li key={s.id}>{t(s.title)}</li>)}</ol>
  <p>{t(READING_RETENTION_DISCLOSURE)}</p></>}
  {personalState}{personal==='ready'&&(issuedReading||issuedOrder)?<IssuedReportAction href={issuedReading?itemUrl(issuedReading):memberOrderReadingHref(issuedOrder!.readingId)} label={t('발급된 해설서가 있습니다.')} readLabel={t('해설서 읽기')}/>:personal==='ready'&&!birth?<p>{t('출생 정보를 등록해 주세요.')} · <a href="birth.html">{t('출생 정보 등록')}</a></p>:null}
  {zero&&<p aria-live="polite">{t('결제 금액 0원')}</p>}
  {catalogState==='error'&&<p role="alert">{t('상품 상태를 불러오지 못했습니다.')} <button onClick={()=>void reloadCatalog()}>{t('다시 시도')}</button></p>}
  {editorialTarget&&(zero||narrativeRehearsal.editorialEnabled||catalog?.release.salesEnabled===true)&&personal==='ready'&&<>
    {editorialTarget.chapterId===null&&birth&&!issuedOrder&&!editorialOwned.length&&<button className={buttonClass} data-testid="rehearsal-buy-base" disabled={busy} onClick={()=>startCheckout(product.id)}>{t(narrativeRehearsal.editorialEnabled?'테스트 결제 (실제 청구 없음)':'구매하기')}</button>}
    {editorialTarget.chapterId!==null&&(editorialTarget.chapterId==='health.seasonal'||narrativeChapters(catalog,editorialTarget.specialtyId).some(c=>c.id===editorialTarget.chapterId&&!c.unavailable))&&items.filter(x=>x.editorialProductId===editorialTarget.specialtyId+'.base'&&x.specialtyId===editorialTarget.specialtyId&&x.chapterId===null&&x.status==='ready'&&!x.retention?.expired&&!editorialOwned.some(y=>y.readingId===x.readingId)&&x.engineVersion==='expert_v11_preview').map(x=><button className={buttonClass} key={x.readingId} data-testid="rehearsal-buy-chapter" data-chapter-id={editorialTarget.chapterId} disabled={busy} onClick={()=>startCheckout(product.id,x.readingId)}>{t('심화 해설')} {t(narrativeRehearsal.editorialEnabled?'테스트 결제':'구매하기')} · {new Date(x.purchasedAt).toLocaleDateString(locale)}</button>)}
  </>}
  {requestedProductId===null&&specialty&&narrativeRehearsal.enabled&&personal==='ready'&&birth&&!items.some(x=>x.specialtyId===specialty&&x.chapterId===null)&&<button className={buttonClass} data-testid="rehearsal-buy-base" disabled={busy} onClick={()=>void purchase(specialty,null,null)}>{t('테스트 결제 (실제 청구 없음)')}</button>}
  {requestedProductId===null&&specialty==='romance'&&pair&&(pair.canConsent||pair.canRevoke)&&<button data-testid={pair.canConsent?'v11-pair-consent':'v11-pair-revoke'} disabled={busy} onClick={()=>void pairAction(pair.canConsent)}>{t(pair.canConsent?'테스트 상대 동의':'동의 철회')}</button>}
  {confirm}{editorialOwned.filter(x=>!compact||x!==issuedReading).map(record)}{requestedProductId===null&&specialty&&items.filter(x=>x.specialtyId===specialty&&x.chapterId===null&&(!compact||x!==issuedReading)).map(record)}{independent}
  {!compact&&product.kind==='base'&&<div><h3>{t('심화 해설')}</h3><ul>{SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='deep'&&p.domain===product.domain).map(p=><li key={p.id}><a href={link({view:'detail',product:p.id})}>{t(p.title)}</a></li>)}</ul></div>}
  {error}
 </div>;
}
