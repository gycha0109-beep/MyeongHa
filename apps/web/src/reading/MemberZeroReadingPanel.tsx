import {useEffect,useState} from 'react';
import {getActiveBearer,PRODUCT_AUTH_STORAGE_V1,readMemberSession} from '../../product-auth.js';
import {getEditorialProductV2} from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import type {NarrativeReaderSection} from '../../../../packages/api-client/src/saju-narrative-surface.js';
import {PremiumReportReader} from './PremiumReportReader.js';
import {directTrialHeaders} from './direct-trial-access.js';

type Report={readingId:string;productId:string;phase:'queued'|'generating'|'held'|'ready';sections?:NarrativeReaderSection[];pdfAvailable?:true};
const allowed=new Set(['wealth.base','business.base','romance.base']);
export function MemberZeroReadingPanel({readingId}:{readingId:string}){
 const trial=typeof window!=='undefined'&&window.location.pathname==='/reading-trial-detail.html';
 const url=(trial?'/api/saju/trial/member-order/':'/api/saju/narrative/member-order/')+encodeURIComponent(readingId);
 const [state,setState]=useState<{owner:string;report:Report}|null>(null);
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const actor=()=>readMemberSession()?.user?.id;
 useEffect(()=>{
  let disposed=false,pending=false;
  let owner=actor();
  const sync=()=>{
   if(disposed)return;
   const next=actor();
   if(next!==owner){owner=next;setState(null);setNotice('');}
   if(!owner){setNotice('로그인 후 다시 열어 주세요.');return;}
   if(pending||document.visibilityState!=='visible')return;
   const start=owner;pending=true;
   void (async()=>{
    try{
     const bearer=await getActiveBearer();
     if(bearer?.kind!=='member'||actor()!==start)return;
     const r=await fetch(url,{headers:{authorization:'Bearer '+bearer.token,...(trial?directTrialHeaders():{})},cache:'no-store'});
     const value=await r.json() as Report;
     if(disposed||actor()!==start)return;
     if(!r.ok||!allowed.has(value.productId)||value.readingId!==readingId||
      !['queued','generating','held','ready'].includes(value.phase)){
      setState(null);setNotice('이 계정에서 열 수 있는 해설이 없습니다.');return;
     }
     if(value.phase==='ready'&&(!Array.isArray(value.sections)||value.sections.length!==getEditorialProductV2(value.productId).sections.length))throw Error();
     setState({owner:start,report:value});setNotice('');
    }catch{if(!disposed&&actor()===start){setState(null);setNotice('해설을 불러오지 못했습니다.');}}
    finally{pending=false;}
   })();
  };
  sync();const timer=window.setInterval(sync,7000);
  const visibility=()=>{if(document.visibilityState==='visible')sync();else setState(null);};
  window.addEventListener('storage',sync);window.addEventListener(PRODUCT_AUTH_STORAGE_V1.changedEvent,sync);
  document.addEventListener('visibilitychange',visibility);
  return()=>{disposed=true;window.clearInterval(timer);window.removeEventListener('storage',sync);
   window.removeEventListener(PRODUCT_AUTH_STORAGE_V1.changedEvent,sync);document.removeEventListener('visibilitychange',visibility);};
 },[url,readingId]);
 const report=state?.owner===actor()?state?.report:null;
 const pdf=async()=>{
  const owner=actor();if(!owner||busy||report?.phase!=='ready')return;setBusy(true);setNotice('');
  try{
   const bearer=await getActiveBearer();if(bearer?.kind!=='member'||actor()!==owner)return;
   const r=await fetch(url+'/pdf',{headers:{authorization:'Bearer '+bearer.token,...(trial?directTrialHeaders():{})},cache:'no-store'});
   if(!r.ok||r.headers.get('content-type')!=='application/pdf')throw Error();
   const data=await r.blob();if(actor()!==owner||document.visibilityState!=='visible')return;
   const objectUrl=URL.createObjectURL(data),a=document.createElement('a');a.href=objectUrl;a.download='myeongha-reading.pdf';a.click();
   window.setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
  }catch{if(actor()===owner)setNotice('PDF를 내려받지 못했습니다.');}
  finally{setBusy(false);}
 };
 if(report?.phase==='ready'&&report.sections)return <PremiumReportReader
  title={getEditorialProductV2(report.productId).title} productId={report.productId} status="ready"
  sections={report.sections} notice={notice||undefined} busy={busy}
  actions={report.pdfAvailable===true?<button type="button" className="pr-pdf" disabled={busy} onClick={()=>void pdf()}>PDF 다운로드</button>:null}/>;
 return <section className="saju-design-products" aria-label="사주 해설"><a href={trial?"reading-trial.html":"reading.html"}>← 내 사주로 돌아가기</a>
  <p role="status">{notice||(report?.phase==='held'?'해설 발급을 확인 중입니다.':report?'해설을 준비 중입니다.':'해설을 확인 중입니다.')}</p></section>;
}
