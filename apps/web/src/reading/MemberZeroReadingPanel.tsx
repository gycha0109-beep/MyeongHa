import {useEffect,useState} from 'react';
import {useSajuEditorialLocale,sajuUi} from './saju-editorial-locale.js';
import {getActiveBearer,PRODUCT_AUTH_STORAGE_V1,readMemberSession} from '../../product-auth.js';
import {getEditorialProductV2} from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import type {NarrativeReaderSection} from '../../../../packages/api-client/src/saju-narrative-surface.js';
import {PremiumReportReader} from './PremiumReportReader.js';
import {directTrialHeaders,isDirectTrialPage,directTrialPageHref} from './direct-trial-access.js';
import {reportLocaleOrKorean,type SajuReportLocale} from '../../../../packages/domain/src/saju-report-locale.js';

type Report={readingId:string;productId:string;phase:'queued'|'generating'|'held'|'ready';sections?:NarrativeReaderSection[];pdfAvailable?:true;reportLocale?:SajuReportLocale};
import {DIRECT_TRIAL_PRODUCT_IDS as allowed} from '../../../../packages/domain/src/saju-direct-trial-products.js';
const statusText={queued:'생성 대기 중',generating:'해설 생성 중',held:'생성 실패',ready:'ready'} as const;
const actor=()=>{try{return readMemberSession()?.user?.id}catch{return undefined}};
async function bounded<T>(promise:Promise<T>,ms=15000):Promise<T>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([promise,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('TIMEOUT')),ms)})]);}
 finally{if(timer)clearTimeout(timer)}
}
export function MemberZeroReadingPanel({readingId}:{readingId:string}){
 const locale=useSajuEditorialLocale();const t=(source:string)=>sajuUi(source,locale);
 const trial=isDirectTrialPage();
 const url=(trial?'/api/saju/trial/member-order/':'/api/saju/narrative/member-order/')+encodeURIComponent(readingId);
 const records=trial?directTrialPageHref('records'):'records.html';
 const hub=trial?directTrialPageHref('reading'):'reading.html';
 const [state,setState]=useState<{owner:string;report:Report}|null>(null);
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [refresh,setRefresh]=useState(0);
 useEffect(()=>{
  let disposed=false,pending:object|null=null;
  let owner=actor();
  const sync=()=>{
   if(disposed)return;
   const next=actor();
   if(next!==owner){owner=next;pending=null;setState(null);setNotice('');}
   if(!owner){setNotice('로그인 후 다시 열어 주세요.');return;}
   if(pending||document.visibilityState!=='visible')return;
   const start=owner;const lease={};pending=lease;
   const current=()=>!disposed&&pending===lease&&actor()===start;
   void (async()=>{
    let responseReceived=false;
    try{
     const bearer=await bounded(getActiveBearer());
     if(!current())return;
     if(bearer?.kind!=='member'){setState(null);setNotice('로그인 세션이 만료되었습니다. 다시 로그인해 주세요.');return;}
     const r=await fetch(url,{headers:{authorization:'Bearer '+bearer.token,...(trial?directTrialHeaders():{})},cache:'no-store',signal:AbortSignal.timeout(20000)});
     if(!current())return;
     responseReceived=true;
     if(!r.ok){if(r.status===401||r.status===403||r.status===404)setState(null);setNotice(r.status===401?'로그인 후 다시 열어 주세요.':r.status===404?'이 계정에서 열 수 있는 해설이 없습니다.':'해설 상태를 불러오지 못했습니다. 다시 확인해 주세요.');return;}
     const value=await r.json() as Report;
     if(!current())return;
     if(!allowed.has(value.productId)||value.readingId!==readingId||!['queued','generating','held','ready'].includes(value.phase))throw Error('INVALID_REPORT');
     if(value.phase==='ready'&&(!Array.isArray(value.sections)||value.sections.length!==getEditorialProductV2(value.productId).sections.length))throw Error('INVALID_REPORT_SECTIONS');
     setState({owner:start,report:value});setNotice('');
    }catch{if(current()){if(responseReceived)setState(null);setNotice('해설 상태를 불러오지 못했습니다. 다시 확인해 주세요.');}}
    finally{if(pending===lease)pending=null;}
   })();
  };
  sync();const timer=window.setInterval(sync,7000);
  const visibility=()=>sync();
  window.addEventListener('storage',sync);window.addEventListener(PRODUCT_AUTH_STORAGE_V1.changedEvent,sync);
  window.addEventListener('focus',sync);document.addEventListener('visibilitychange',visibility);
  return()=>{disposed=true;window.clearInterval(timer);window.removeEventListener('storage',sync);
   window.removeEventListener(PRODUCT_AUTH_STORAGE_V1.changedEvent,sync);window.removeEventListener('focus',sync);document.removeEventListener('visibilitychange',visibility);};
 },[url,readingId,refresh,trial]);
 const report=state?.owner===actor()?state?.report:null;
 const pdf=async()=>{
  const owner=actor();if(!owner||busy||report?.phase!=='ready')return;setBusy(true);setNotice('');
  try{
   const bearer=await bounded(getActiveBearer());if(bearer?.kind!=='member'||actor()!==owner)throw Error();
   const r=await fetch(url+'/pdf',{headers:{authorization:'Bearer '+bearer.token,...(trial?directTrialHeaders():{})},cache:'no-store',signal:AbortSignal.timeout(30000)});
   if(!r.ok||!r.headers.get('content-type')?.startsWith('application/pdf'))throw Error();
   const data=await r.blob();if(actor()!==owner||document.visibilityState!=='visible')return;
   const objectUrl=URL.createObjectURL(data),a=document.createElement('a');a.href=objectUrl;a.download='myeongha-reading.pdf';a.click();
   window.setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
  }catch{if(actor()===owner)setNotice('PDF를 내려받지 못했습니다.');}
  finally{setBusy(false);}
 };
 const retry=async()=>{
  const owner=actor();if(!owner||busy||!trial||report?.phase!=='held')return;
  setBusy(true);setNotice('');
  try{
   const bearer=await bounded(getActiveBearer());if(bearer?.kind!=='member'||actor()!==owner)throw Error();
   const r=await fetch('/api/saju/trial/checkout',{method:'POST',headers:{Authorization:'Bearer '+bearer.token,'Content-Type':'application/json',...directTrialHeaders()},body:JSON.stringify({productId:report.productId}),cache:'no-store',signal:AbortSignal.timeout(25000)});
   if(!r.ok)throw Error();
   const data=await r.json();if(data?.data?.readingId!==readingId||!['queued','generating','ready'].includes(data?.data?.phase))throw Error();
   if(actor()===owner){setState({owner,report:{readingId,productId:report.productId,phase:data.data.phase}});setRefresh(n=>n+1)}
  }catch{if(actor()===owner)setNotice('다시 생성하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');}
  finally{setBusy(false)}
 };
 if(report)return <PremiumReportReader title={getEditorialProductV2(report.productId).title} productId={report.productId} reportLocale={report.phase==='ready'?reportLocaleOrKorean(report.reportLocale):undefined}
  status={t(statusText[report.phase])} sections={report.sections??null} busy={busy}
  recordsHref={records}
  actions={report.phase==='ready'&&report.pdfAvailable?<button type="button" className="pr-pdf" disabled={busy} onClick={()=>void pdf()}>{t('PDF 다운로드')}</button>:
   report.phase==='held'&&trial?<button type="button" className="pr-pdf" disabled={busy} onClick={()=>void retry()}>{t('무료 재시도')}</button>:null}
  notice={<>{report.phase==='held'&&<p className="pr-loading" role="alert">{t('해설 생성에 실패했습니다. 추가 결제 없이 다시 생성할 수 있습니다.')}</p>}
   {['queued','generating'].includes(report.phase)&&<p className="pr-loading" role="status">{t('해설을 준비하고 있습니다. 완료된 해설은 기록 페이지에서 열 수 있습니다.')}</p>}
   {notice&&<p role="alert">{t(notice)}</p>}</>}/>;
 return <section className="reading-route-state" aria-label={t("사주 해설")}>
  <a className="reading-back-to-hub" href={records}>{t('← 기록으로 돌아가기')}</a>
  <h1>{t(notice?'해설을 확인하지 못했습니다.':'해설 상태를 확인하고 있습니다.')}</h1>
  <p role="status">{t(notice||'잠시 기다려 주세요. 완료된 해설은 기록 페이지에서도 확인할 수 있습니다.')}</p>
  {notice&&<button className="reading-route-action" onClick={()=>setRefresh(n=>n+1)}>{t('다시 확인')}</button>} <a className="reading-route-action" href={hub}>{t('사주 해설 둘러보기')}</a>
 </section>;
}
