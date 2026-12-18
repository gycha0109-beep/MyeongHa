import { useCallback, useEffect, useRef, useState } from 'react';
import { MyeongHaApiClientV1, MyeongHaApiClientErrorV1, readCurrentBirthProfileV1, readSajuNarrativeCatalogV1, readSajuNarrativeArtifactV1, readSajuNarrativeJobStatusV1, requestSajuNarrativeGenerationV1, readNarrativeLibrary, NARRATIVE_SPECIALTIES, NARRATIVE_SECTIONS, narrativeName, narrativeSectionName, narrativeSpecialty, narrativeCanPurchase, narrativeChapters, narrativeTarget, narrativeActiveJob, narrativeGenerationKey, projectNarrativeReader, type NarrativeOwnedItem, type NarrativeSpecialty, type SajuNarrativeCatalogV1, type CurrentBirthProfileV1 } from '../../../../packages/api-client/src/index.js';
import { getActiveBearer, readMemberSession, PRODUCT_AUTH_STORAGE_V1 } from '../../product-auth.js';
import { findReaderPresentation } from '../../reader-presentation-catalog.js';
import { resolveCharacterDisplayNameV1 } from '../../character-display-locale.js';
import { getUiLocale, translateStaticUi } from '../../ui-i18n.js';
import { narrativeRehearsal, type NarrativePairOptions } from '../../../../packages/api-client/src/narrative-rehearsal.js';
import { narrativeUiCopy, narrativeDescription, narrativeChapterCopy } from '../../../../packages/api-client/src/narrative-localization.js';
import { downloadNarrativePdf,narrativeRetentionDays,READING_RETENTION_DISCLOSURE,READING_RETENTION_REMINDER } from '../../../../packages/api-client/src/saju-narrative-surface.js';
import { SAJU_EDITORIAL_PRODUCTS_V2, type EditorialProductV2 } from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import {IndependentNarrativePanel} from './IndependentNarrativePanel.js';
import {independentProductId} from '../../../../packages/api-client/src/saju-independent-editorial-surface.js';
import './narrative.css';
type Load = 'loading'|'ready'|'error'|'login';
type Section = ReturnType<typeof projectNarrativeReader>[number];
const baseUrl='narrative.html';
const link=(params:Record<string,string>)=>baseUrl+'?'+new URLSearchParams(params).toString();
const statusCopy:Record<NarrativeOwnedItem['status'],string>={purchased:"구매 완료",waiting_source:"생성 준비",queued:"생성 요청 접수",leased:"해설 생성 중",generating:"해설 생성 중",validating:"결과 확인 중",ready:"열람 가능",retryable_failed:"재시도 가능",held:"확인이 필요한 문제",terminal_failed:"생성 실패",revoked:"권한 없음",deleted:"권한 없음"};
const client=()=>new MyeongHaApiClientV1({origin:window.location.origin});
const denied=(e:unknown)=>e instanceof MyeongHaApiClientErrorV1&&(e.status===401||e.status===403||e.status===404);
export function NarrativeSurface({home=false}: {home?:boolean}={}) {
 const params=new URLSearchParams(location.search);
 const mode=home?'catalog':params.get('view')??'catalog';
 const requestedProductId=home?null:params.get('product');
 const editorialProduct=requestedProductId===null?undefined:SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===requestedProductId);
 const specialty=requestedProductId===null?narrativeSpecialty(params.get('specialty')):narrativeSpecialty(editorialProduct?.domain);
 const editorialTarget=(editorialProduct?.route==='specialist'||editorialProduct?.route==='seasonal')&&specialty!==null
  ? {specialtyId:specialty,chapterId:editorialProduct.kind==='base'?null:editorialProduct.id}
  : null;
 const independentId=independentProductId(requestedProductId);
 const readingId=params.get('reading');
 const chapter=params.get('chapter');
 const [locale,setLocale]=useState(getUiLocale);
 const t=(s:string)=>narrativeUiCopy(s,locale,x=>translateStaticUi(x,locale));
 const [catalog,setCatalog]=useState<SajuNarrativeCatalogV1|null>(null);
 const [catalogState,setCatalogState]=useState<Load>('loading');
 const [personal,setPersonal]=useState<Load>('loading');
 const [items,setItems]=useState<readonly NarrativeOwnedItem[]>([]);
 const [birth,setBirth]=useState<CurrentBirthProfileV1|null>(null);
 const [sections,setSections]=useState<Section[]|null>(null);
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [pair,setPair]=useState<NarrativePairOptions|null>(null);
 const epoch=useRef(0);
 const editorialOwned=editorialTarget?items.filter(x=>x.editorialProductId===editorialProduct?.id&&x.specialtyId===editorialTarget.specialtyId&&x.chapterId===editorialTarget.chapterId):[];
 const selected=items.find(x=>x.readingId===readingId&&x.specialtyId===specialty&&x.chapterId===chapter);
 const reloadCatalog=useCallback(async()=>{setCatalogState('loading');try{setCatalog(await readSajuNarrativeCatalogV1(client()));setCatalogState('ready')}catch{setCatalog(null);setCatalogState('error')}},[]);
 const reloadPersonal=useCallback(async()=>{
  const n=++epoch.current;setPersonal('loading');setItems([]);setBirth(null);setSections(null);setPair(null);setNotice('');setBusy(false);
  let owner:string|null|undefined;try{owner=readMemberSession()?.user?.id}catch{setPersonal('error');return}
  if(!owner){setPersonal('login');return}
  const current=()=>{try{return n===epoch.current&&readMemberSession()?.user?.id===owner}catch{return false}};
  try{
   const bearer=await getActiveBearer();if(!current())return;
   if(bearer?.kind!=='member'){setPersonal('login');return}
   const api=client();const [library,profile,pairOptions]=await Promise.all([readNarrativeLibrary(api,bearer.token),mode==='detail'?readCurrentBirthProfileV1(api,bearer.token):Promise.resolve(null),specialty==='romance'&&narrativeRehearsal.pairOptions?narrativeRehearsal.pairOptions(api,bearer.token):Promise.resolve(null)]);
   if(!current())return;
   setItems(library);setBirth(profile);setPair(pairOptions);setPersonal('ready');
   const item=library.find(x=>x.readingId===readingId&&x.specialtyId===specialty&&x.chapterId===chapter);
   if(mode==='reader'&&item?.status==='ready'){
    try{const content=await readSajuNarrativeArtifactV1(api,bearer.token,item.readingId,item.specialtyId,narrativeTarget(item.chapterId));if(current())setSections(narrativeRehearsal.enabled?narrativeRehearsal.project(content,item):projectNarrativeReader(content,item))}
    catch(e){if(current())setNotice(denied(e)?"열람 권한을 확인할 수 없습니다.":"해설을 불러오지 못했습니다.")}
   }
  }catch(e){if(current()){setPersonal(denied(e)?'login':'error');setItems([]);setBirth(null);setSections(null)}}
 },[mode,readingId,specialty,chapter]);
 useEffect(()=>{void reloadCatalog();const cb=()=>setLocale(getUiLocale());document.addEventListener('myeongha:localechange',cb);return()=>document.removeEventListener('myeongha:localechange',cb)},[reloadCatalog]);
 useEffect(()=>{void reloadPersonal();const change=()=>void reloadPersonal();window.addEventListener('storage',change);window.addEventListener(PRODUCT_AUTH_STORAGE_V1.changedEvent,change);window.addEventListener('pageshow',change);window.addEventListener('focus',change);const visibility=()=>{if(document.visibilityState==='visible')void reloadPersonal();else{epoch.current++;setItems([]);setBirth(null);setPair(null);setSections(null);setPersonal('loading')}};document.addEventListener('visibilitychange',visibility);return()=>{epoch.current++;window.removeEventListener('storage',change);window.removeEventListener(PRODUCT_AUTH_STORAGE_V1.changedEvent,change);window.removeEventListener('pageshow',change);window.removeEventListener('focus',change);document.removeEventListener('visibilitychange',visibility)}},[reloadPersonal]);
 useEffect(()=>{if(mode!=='reader'||!selected||selected.status!=='ready')return;let cancelled=false;let pending=false;const owner=readMemberSession()?.user?.id;const n=epoch.current;const timer=window.setInterval(async()=>{if(cancelled||pending||document.visibilityState!=='visible')return;pending=true;try{const bearer=await getActiveBearer();if(bearer?.kind!=='member'||readMemberSession()?.user?.id!==owner)throw Error('OWNER_CHANGED');const rows=await readNarrativeLibrary(client(),bearer.token);if(!cancelled&&n===epoch.current&&(!rows.some(i=>i.readingId===selected.readingId&&i.specialtyId===selected.specialtyId&&i.chapterId===selected.chapterId&&i.jobId===selected.jobId&&i.status==='ready'&&i.engineVersion===selected.engineVersion&&i.editorialProductId===selected.editorialProductId))){setSections(null);setItems(rows);setNotice('Access is no longer available.')}}catch{if(!cancelled&&n===epoch.current){setSections(null);setItems([]);setPersonal('error')}}finally{pending=false}},10000);return()=>{cancelled=true;window.clearInterval(timer)}},[mode,selected]);
 const active=mode!=='catalog'&&items.some(x=>narrativeActiveJob(x.status)&&(mode!=='reader'||x===selected));
 useEffect(()=>{if(!active)return;const timer=window.setTimeout(()=>{if(document.visibilityState==='visible')void reloadPersonal()},10000);return()=>window.clearTimeout(timer)},[active,items,reloadPersonal]);
 async function generate(item:NarrativeOwnedItem){
  if(busy||(!narrativeRehearsal.enabled&&catalog?.release.officialIssuanceEnabled!==true)||!['purchased','retryable_failed'].includes(item.status))return;
  const n=epoch.current;const owner=readMemberSession()?.user?.id;setBusy(true);
  try{const bearer=await getActiveBearer();if(bearer?.kind!=='member'||n!==epoch.current||!owner||readMemberSession()?.user?.id!==owner)return;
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
 async function pairAction(accept:boolean){
  if(!narrativeRehearsal.enabled||!narrativeRehearsal.pairConsent||busy||personal!=='ready')return;
  const n=epoch.current;setBusy(true);
  try{const bearer=await getActiveBearer();if(bearer?.kind!=='member'||n!==epoch.current)return;await narrativeRehearsal.pairConsent(client(),bearer.token,accept);if(n===epoch.current)void reloadPersonal()}
  catch{if(n===epoch.current)setNotice('Consent action failed.')}finally{if(n===epoch.current)setBusy(false)}
 }
 const readerFor=(id:NarrativeSpecialty)=>findReaderPresentation(NARRATIVE_SPECIALTIES.find(x=>x[0]===id)?.[1]??'');
 const character=(id:NarrativeSpecialty)=>{const r=readerFor(id);return r?resolveCharacterDisplayNameV1(r.key,locale)??r.name:''};
 const title=(id:NarrativeSpecialty)=>narrativeName(id,locale);
 const chapterTitle=(id:NarrativeSpecialty,c:string|null)=>c===null?t("기본 해설"):narrativeChapterCopy(c,narrativeChapters(catalog,id).find(x=>x.id===c)?.title??t("심화 해설"),locale);
 const sectionTitle=(s:Section,id:NarrativeSpecialty,c:string|null)=>narrativeSectionName(s.id,locale)??(s.perspective==='subject_to_target'?t('Subject to counterpart'):s.perspective==='target_to_subject'?t('Counterpart to subject'):s.id===c?chapterTitle(id,c):s.title??chapterTitle(id,c));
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
 const retentionControls=(item:NarrativeOwnedItem)=>item.retention&&<div className="narrative-retention">
  <p>{t('발급일')}: {new Date(item.retention.issuedAt).toLocaleDateString(locale,{timeZone:'Asia/Seoul'})} · {t('보관 만료일')}: {new Date(item.retention.expiresAt).toLocaleDateString(locale,{timeZone:'Asia/Seoul'})}</p>
  {item.retention.expired?<p role="status">{t('온라인 보관기간 종료')}</p>:<><p>{t('남은 보관기간')}: {narrativeRetentionDays(item.retention)}{t('일')}</p>{(item.retention.notices.length>0||narrativeRetentionDays(item.retention)<=30)&&<p>{t(READING_RETENTION_REMINDER)}</p>}{item.retention.pdfAvailable&&item.status==='ready'&&<button data-testid="narrative-pdf-download" className="narrative-action" disabled={busy} onClick={()=>void download(item)}>{t('PDF 무료 다운로드')}</button>}</>}
 </div>;
 const editorialLink=(p:EditorialProductV2)=>narrativeRehearsal.enabled&&!narrativeRehearsal.editorialEnabled&&p.kind==='base'&&p.domain?link({view:'detail',specialty:p.domain}):link({view:'detail',product:p.id});
 const editorialCard=(p:EditorialProductV2)=><a key={p.id} className="narrative-chapter" data-editorial-product={p.id} href={editorialLink(p)}><strong lang="ko">{p.title}</strong><span>{resolveCharacterDisplayNameV1(p.character,locale)??findReaderPresentation(p.character)?.name??''} · {p.sections.length} {t('개 구성')}</span></a>;
 const jobCard=(item:NarrativeOwnedItem)=><article className="narrative-card" key={item.readingId+':'+(item.chapterId??'base')}><h3>{item.editorialProductId?SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===item.editorialProductId)?.title:<>{title(item.specialtyId)} · {chapterTitle(item.specialtyId,item.chapterId)}</>}</h3><p>{character(item.specialtyId)} · {new Date(item.purchasedAt).toLocaleDateString(locale)}</p><p>{t(item.engineVersion==='expert_v11_preview'?'V1.1 · Preview only':'V1 · Existing record')}</p><p role="status">{t(item.retention?.expired?'온라인 보관기간 종료':statusCopy[item.status])}</p>{retentionControls(item)}{item.status==='ready'&&!item.retention?.expired?<a className="narrative-action" href={itemUrl(item)}>{t("해설 읽기")}</a>:['purchased','retryable_failed'].includes(item.status)?<button className="narrative-action" disabled={busy||(!narrativeRehearsal.enabled&&catalog?.release.officialIssuanceEnabled!==true)} onClick={()=>void generate(item)}>{t(item.status==='purchased'?"해설 생성 요청":"다시 시도")}</button>:null}</article>;
 return <div className="narrative-shell" data-ui-react-owned>
 {narrativeRehearsal.enabled&&<p role="status" className="narrative-card">ISOLATED REHEARSAL · SYNTHETIC PURCHASE / PREVIEW ONLY</p>}
 <header className="narrative-heading"><span className="narrative-kicker">MYEONGHA · SPECIALIST READINGS</span><h1>{mode==='library'?t("내 해설 보관함"):mode==='reader'&&independentId&&editorialProduct?editorialProduct.title:mode==='reader'&&specialty?title(specialty):mode==='detail'&&editorialProduct?editorialProduct.title:mode==='detail'&&specialty?title(specialty):t("당신의 삶을 읽는 아홉 가지 시선")}</h1><p>{t("전문 분야를 선택하고, 나만의 해설을 기록으로 남기세요.")}</p><nav aria-label={t("해설 메뉴")} className="narrative-links"><a href="reading.html#saju-design-products-title">{t("사주 해설 보기")}</a><a href={link({view:'library'})}>{t("내 해설 보관함")}</a><a href="records.html">{t("기존 기록")}</a><a href="reading.html">{t("내 사주")}</a></nav></header>
 {catalogState==='error'&&<p role="alert">{t("상품 상태를 불러오지 못했습니다.")} <button onClick={()=>void reloadCatalog()}>{t("다시 시도")}</button></p>}
 {mode==='catalog'&&<><div className="narrative-grid">{SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='base').map(p=>{const r=findReaderPresentation(p.character);return <a className="narrative-character" key={p.id} data-editorial-product={p.id} href={editorialLink(p)}>{r&&<img src={r.portrait} alt="" loading="eager"/>}<div><span className="narrative-kicker">{resolveCharacterDisplayNameV1(p.character,locale)??r?.name??''}</span><h2 lang="ko">{p.title}</h2><p>{narrativeDescription(narrativeSpecialty(p.domain)!,locale)}</p><small>{p.sections.length} {t('개 구성')}</small></div></a>})}</div><section className="narrative-card"><h2>{t('심화 해설')}</h2>{SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='base').map(base=><div key={base.id}><h3 lang="ko">{base.title}</h3>{SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='deep'&&p.domain===base.domain).map(editorialCard)}</div>)}</section><section className="narrative-card"><h2>{t('독립 해설')}</h2>{SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='separate').map(editorialCard)}</section></>}
 {mode==='detail'&&requestedProductId!==null&&!editorialProduct&&<p role="alert">{t('상품을 찾을 수 없습니다.')}</p>}
 {mode==='detail'&&editorialProduct&&<><section className="narrative-detail"><img src={findReaderPresentation(editorialProduct.character)?.portrait} alt=""/><div><h2 lang="ko">{editorialProduct.title}</h2><p>{resolveCharacterDisplayNameV1(editorialProduct.character,locale)??findReaderPresentation(editorialProduct.character)?.name??''}</p><p>{t(READING_RETENTION_DISCLOSURE)}</p></div></section><section className="narrative-card"><h2>{t('해설 구성')}</h2><ol>{editorialProduct.sections.map(s=><li key={s.id} lang="ko">{s.title}</li>)}</ol></section><section className="narrative-card"><h2>{t('출생 정보 및 구매 상태')}</h2>{personalState}{personal==='ready'&&<><p>{birth?t('저장된 출생 정보 확인 완료'):t('출생 정보가 필요합니다.')}</p><a href="birth.html">{t(birth?'출생 정보 확인':'출생 정보 등록')}</a></>}<p>{t('신규 상품 판매 및 해설 발급은 준비 중입니다.')}</p>{editorialProduct.route==='pair'&&<p>{t('두 사람의 출생 정보가 필요합니다.')}</p>}{editorialProduct.route==='temporal'&&<a href={'reading-detail.html?scope='+editorialProduct.id}>{t('기존 기간별 운세 열기')}</a>}{editorialTarget&&narrativeRehearsal.editorialEnabled&&<>{editorialTarget.chapterId===null&&personal==='ready'&&birth&&!editorialOwned.length&&<button data-testid="rehearsal-buy-base" disabled={busy} onClick={()=>void purchase(editorialTarget.specialtyId,null,null)}>{t('Rehearsal purchase (no payment)')}</button>}{editorialTarget.chapterId!==null&&personal==='ready'&&(editorialTarget.chapterId==='health.seasonal'||narrativeChapters(catalog,editorialTarget.specialtyId).some(c=>c.id===editorialTarget.chapterId&&!c.unavailable))&&items.filter(x=>x.editorialProductId===editorialTarget.specialtyId+'.base'&&x.specialtyId===editorialTarget.specialtyId&&x.chapterId===null&&x.status==='ready'&&!x.retention?.expired&&!editorialOwned.some(y=>y.readingId===x.readingId)&&x.engineVersion==='expert_v11_preview').map(x=><button key={x.readingId} data-testid="rehearsal-buy-chapter" data-chapter-id={editorialTarget.chapterId} disabled={busy} onClick={()=>void purchase(editorialTarget.specialtyId,editorialTarget.chapterId,x.readingId)}>{t('Rehearsal chapter purchase')} · {new Date(x.purchasedAt).toLocaleDateString(locale)}</button>)}</>}</section>{editorialOwned.length>0&&<section className="narrative-card"><h2>{t('구매한 해설')}</h2>{editorialOwned.map(jobCard)}</section>}{editorialProduct.kind==='base'&&<section className="narrative-card"><h2>{t('심화 해설')}</h2>{SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='deep'&&p.domain===editorialProduct.domain).map(editorialCard)}</section>}</>}
 {mode==='detail'&&requestedProductId===null&&specialty&&<><section className="narrative-detail"><img src={readerFor(specialty)?.portrait} alt=""/><div><h2>{character(specialty)} · {title(specialty)}</h2><p>{narrativeDescription(specialty,locale)}</p><p>{t("독립 기본 해설 · 7개 구성")}</p><p>{t("가격 및 판매 준비 중")}</p><p>{t(READING_RETENTION_DISCLOSURE)}</p></div></section><section className="narrative-card"><h2>{t("기본 해설 구성")}</h2><ol>{NARRATIVE_SECTIONS.map(s=><li key={s[0]}>{narrativeSectionName(s[0],locale)}</li>)}</ol></section><section className="narrative-card"><h2>{t("출생 정보 및 구매 상태")}</h2>{personalState}{personal==='ready'&&<><p>{birth?t("저장된 출생 정보 확인 완료"):t("출생 정보가 필요합니다.")}</p>{birth&&<p>{birth.currentRevision.input.birthDate} · {birth.currentRevision.input.birthTime??t("시간 정보 없음")}</p>}<a href="birth.html">{t(birth?"출생 정보 확인":"출생 정보 등록")}</a><p>{items.some(x=>x.specialtyId===specialty&&x.chapterId===null)?t("구매한 해설이 있습니다."):t("구매 전")}</p></>}<p>{t(READING_RETENTION_DISCLOSURE)}</p><button className="narrative-action" disabled>{t("현재 구매할 수 없습니다.")}</button>{narrativeRehearsal.enabled&&personal==='ready'&&birth&&!items.some(x=>x.specialtyId===specialty&&x.chapterId===null)&&<button data-testid="rehearsal-buy-base" disabled={busy} onClick={()=>void purchase(specialty,null,null)}>{t('Rehearsal purchase (no payment)')}</button>}<p>{t("신규 상품 판매 및 해설 발급은 준비 중입니다.")}</p></section>{narrativeRehearsal.enabled&&specialty==='romance'&&pair&&(pair.canConsent||pair.canRevoke)&&<section className="narrative-card"><h2>{t('Synthetic counterpart consent')}</h2><p>{t('Romantic partner · two existing birth revisions · preview only')}</p>{pair.canConsent?<button data-testid="v11-pair-consent" disabled={busy} onClick={()=>void pairAction(true)}>{t('Accept synthetic pair invitation')}</button>:<button data-testid="v11-pair-revoke" disabled={busy} onClick={()=>void pairAction(false)}>{t('Revoke synthetic pair consent')}</button>}</section>}{items.filter(x=>x.specialtyId===specialty&&x.chapterId===null).map(jobCard)}<section className="narrative-card"><h2>{t("심화 챕터")}</h2>{narrativeChapters(catalog,specialty).map(c=><div className="narrative-chapter" key={c.id}><strong>{narrativeChapterCopy(c.id,c.title,locale)}</strong><span>{c.meaningSupport?.includes('bounded')&&<>{t('Bounded support')} ? </>}{t(c.unavailable?"현재 제공하지 않음":"제공 준비 중")}</span>{c.meaningLimit&&<small><span>{t('Source text · Korean')}: </span><span lang="ko">{c.meaningLimit}</span></small>}</div>)}{['romance','marriage','interpersonal'].includes(specialty)&&<p>{t("궁합 · 두 사람의 출생 정보 필요")} · {t("제공 준비 중")}</p>}</section></>}
 {mode==='library'&&<>{personalState}{personal==='ready'&&(items.length?items.map(jobCard):<p>{t("구매한 전문 해설이 없습니다.")}</p>)}<section className="narrative-card"><h2>{t("기존 해설 및 기록")}</h2><p>{t("이전에 구매한 해설은 기존 기록에서 그대로 열람할 수 있습니다.")}</p><a href="records.html">{t("기존 기록 열기")}</a></section></>}
 {mode==='reader'&&!independentId&&<>{personalState}{personal==='ready'&&!selected&&<p role="alert">{t("열람 권한을 확인할 수 없습니다.")}</p>}{selected&&<><section className="narrative-card"><h2>{character(selected.specialtyId)} · {chapterTitle(selected.specialtyId,selected.chapterId)}</h2><p>{t(selected.engineVersion==='expert_v11_preview'?'V1.1 · Preview only':'V1 · Existing record')}</p><p role="status">{t(selected.retention?.expired?'온라인 보관기간 종료':statusCopy[selected.status])}</p>{selected.status==='ready'?retentionControls(selected):jobCard(selected)}</section>{sections&&<article className="narrative-reader">{selected.engineVersion==='expert_v11_preview'&&<p>{t('Preview content is in Korean.')}</p>}<nav aria-label={t("목차")}><h2>{t("목차")}</h2>{sections.map((s,i)=><a key={s.id} href={'#narrative-section-'+i}>{sectionTitle(s,selected.specialtyId,selected.chapterId)}</a>)}</nav>{sections.map((s,i)=><section key={s.id} id={'narrative-section-'+i}><h2>{sectionTitle(s,selected.specialtyId,selected.chapterId)}</h2>{s.state&&<p data-source-state={s.state}>{t('Source state: '+s.state)} ? {t('Evidence references')}: {s.evidenceCount}</p>}{s.summary&&<p className="narrative-editorial-summary" lang="ko">{s.summary}</p>}{s.paragraphs.map((p,j)=><p key={j} lang={selected.engineVersion==='expert_v11_preview'?'ko':undefined}>{p}</p>)}{s.keyPoint&&s.keyPoint!==s.summary&&<p className="narrative-editorial-key" lang="ko">{s.keyPoint}</p>}{s.reflectionQuestion&&<p className="narrative-editorial-reflection" lang="ko">{s.reflectionQuestion}</p>}</section>)}</article>}{selected.chapterId!==null&&<a href={link({view:'reader',specialty:selected.specialtyId,reading:selected.readingId})}>{t("기본 해설")}</a>}<section className="narrative-card"><h2>{t("심화 챕터")}</h2>{narrativeChapters(catalog,selected.specialtyId).map(c=>{const owned=items.find(x=>x.readingId===selected.readingId&&x.specialtyId===selected.specialtyId&&x.chapterId===c.id);return <div key={c.id} className="narrative-chapter"><strong>{narrativeChapterCopy(c.id,c.title,locale)}</strong>{owned?<a href={itemUrl(owned)}>{t(statusCopy[owned.status])}</a>:<>{<span>{c.meaningSupport?.includes('bounded')&&<>{t('Bounded support')} ? </>}{t(c.unavailable?"현재 제공하지 않음":"제공 준비 중")}</span>}{narrativeRehearsal.enabled&&selected.chapterId===null&&selected.status==='ready'&&!c.unavailable&&(selected.engineVersion==='expert_v11_preview'||selected.specialtyId==='wealth'&&c.id==='wealth.acquire')&&<button data-testid="rehearsal-buy-chapter" data-chapter-id={c.id} disabled={busy} onClick={()=>void purchase(selected.specialtyId,c.id,selected.readingId)}>{t('Rehearsal chapter purchase')}</button>}{narrativeRehearsal.enabled&&selected.engineVersion==='expert_v11_preview'&&selected.chapterId===null&&selected.status==='ready'&&c.id==='romance.develop'&&pair?.consentId&&<button data-testid="v11-pair-purchase" disabled={busy} onClick={()=>void purchase(selected.specialtyId,c.id,selected.readingId,pair.consentId!)}>{t('Purchase pair preview · romantic partner')}</button>}</>}</div>})}</section></>}<a href={link({view:'library'})}>{t("보관함으로 돌아가기")}</a></>}
 {mode==='reader'&&independentId&&!narrativeRehearsal.independent&&<p role="alert">{t('열람 권한을 확인할 수 없습니다.')}</p>}
 {narrativeRehearsal.independent&&(mode==='library'||(mode==='detail'||mode==='reader')&&independentId)&&<IndependentNarrativePanel port={narrativeRehearsal.independent} mode={mode==='library'?'library':mode==='reader'?'reader':'detail'} productId={independentId} readingId={readingId} birthReady={personal==='ready'&&!!birth}/>}
 {notice&&<p role="alert">{t(notice)} <button onClick={()=>void reloadPersonal()}>{t("다시 시도")}</button></p>}
 </div>;
}
