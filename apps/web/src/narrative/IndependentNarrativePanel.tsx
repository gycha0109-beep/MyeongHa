import {useCallback,useEffect,useRef,useState} from 'react';
import {MyeongHaApiClientV1} from '../../../../packages/api-client/src/http.js';
import {type IndependentNarrativePort,type IndependentProductId,type IndependentOwnedItem,type IndependentOptions} from '../../../../packages/api-client/src/saju-independent-editorial-surface.js';
import {narrativeActiveJob,narrativeRetentionDays,type NarrativeReaderSection} from '../../../../packages/api-client/src/saju-narrative-surface.js';
import {getEditorialProductV2} from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import {getActiveBearer,readMemberSession,PRODUCT_AUTH_STORAGE_V1} from '../../product-auth.js';

const url=(id:IndependentProductId,readingId:string)=>'narrative.html?'+new URLSearchParams({view:'reader',product:id,reading:readingId});
const statuses:Record<IndependentOwnedItem['status'],string>={purchased:'구매 완료',waiting_source:'생성 준비',queued:'생성 요청 접수',leased:'해설 생성 중',generating:'해설 생성 중',validating:'결과 확인 중',ready:'열람 가능',retryable_failed:'재시도 가능',held:'확인이 필요한 문제',terminal_failed:'생성 실패',revoked:'권한 없음',deleted:'온라인 보관기간 종료'};
export function IndependentNarrativePanel({port,mode,productId,readingId,birthReady}:{port:IndependentNarrativePort;mode:'detail'|'reader'|'library';productId:IndependentProductId|null;readingId:string|null;birthReady:boolean}){
 const [rows,setRows]=useState<IndependentOwnedItem[]>([]),[options,setOptions]=useState<IndependentOptions|null>(null),[sections,setSections]=useState<NarrativeReaderSection[]|null>(null),[state,setState]=useState<'loading'|'ready'|'login'|'error'>('loading'),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const epoch=useRef(0);
 const selected=rows.find(r=>r.readingId===readingId&&r.productId===productId);
 const reload=useCallback(async()=>{
  const n=++epoch.current;
  setRows([]);setOptions(null);setSections(null);setNotice('');setBusy(false);setState('loading');
  const owner=readMemberSession()?.user?.id;
  if(!owner){setState('login');return}
  const current=()=>n===epoch.current&&readMemberSession()?.user?.id===owner&&document.visibilityState==='visible';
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
 const card=(item:IndependentOwnedItem)=><article key={item.readingId} className="narrative-card"><h3>{getEditorialProductV2(item.productId).title}</h3><p role="status">{item.retention?.expired?'온라인 보관기간 종료':statuses[item.status]}</p>{item.retention&&<p>보관 만료일: {new Date(item.retention.expiresAt).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})} · 남은 보관기간 {narrativeRetentionDays(item.retention)}일</p>}{item.status==='ready'&&!item.retention?.expired&&<>{mode!=='reader'&&<a className="narrative-action" href={url(item.productId,item.readingId)}>해설 읽기</a>}{item.retention?.pdfAvailable&&<button className="narrative-action" data-testid="independent-pdf-download" disabled={busy} onClick={()=>download(item)}>PDF 무료 다운로드</button>}</>}{item.status==='purchased'&&<button data-testid="independent-generate" className="narrative-action" disabled={busy} onClick={()=>void action((api,bearer)=>port.generate(api,bearer,item))}>해설 생성 요청</button>}</article>;
 if(state==='login')return <p>로그인이 필요합니다. <a href="auth.html">로그인</a></p>;
 if(state==='loading')return <p role="status">확인 중</p>;
 if(state==='error')return <p role="alert">정보 또는 열람 권한을 확인하지 못했습니다. <button onClick={()=>void reload()}>다시 시도</button></p>;
 const owned=rows.filter(r=>r.productId===productId);
 return <>
 {mode==='detail'&&productId&&<section className="narrative-card"><h2>독립 해설 구매</h2>{options&&<><p>두 사람의 출생 정보와 관계에 대한 상대방의 동의가 필요합니다.</p>{options.canConsent&&<button data-testid="independent-consent" disabled={busy} onClick={()=>void action((api,bearer)=>port.consent(api,bearer,productId,true))}>합성 검증용 상대방 동의</button>}{options.canRevoke&&<button data-testid="independent-revoke" disabled={busy} onClick={()=>void action((api,bearer)=>port.consent(api,bearer,productId,false))}>동의 철회</button>}</>}{birthReady&&!owned.length&&((productId==='year'||productId==='month')||options?.consentId)&&<button data-testid="independent-buy" disabled={busy} onClick={()=>void action((api,bearer)=>port.purchase(api,bearer,productId,options?.consentId??undefined))}>검증용 구매 (실제 결제 없음)</button>}{owned.map(card)}</section>}
 {mode==='library'&&rows.length>0&&<section className="narrative-card"><h2>독립 해설</h2>{rows.map(card)}</section>}
 {mode==='reader'&&<>{selected?card(selected):<p role="alert">열람 권한을 확인할 수 없습니다.</p>}{selected&&sections&&<article className="narrative-reader"><nav aria-label="목차"><h2>목차</h2>{sections.map((s,i)=><a key={s.id} href={'#narrative-section-'+i}>{s.title}</a>)}</nav>{sections.map((s,i)=><section key={s.id} id={'narrative-section-'+i}><h2>{s.title}</h2><p className="narrative-editorial-summary">{s.summary}</p>{s.paragraphs.map((p,j)=><p key={j}>{p}</p>)}{s.keyPoint!==s.summary&&<p className="narrative-editorial-key">{s.keyPoint}</p>}<p className="narrative-editorial-reflection">{s.reflectionQuestion}</p></section>)}</article>}<a href="narrative.html?view=library">보관함으로 돌아가기</a></>}
 {notice&&<p role="alert">{notice}</p>}
 </>;
}
