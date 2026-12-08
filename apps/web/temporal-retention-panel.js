import {MyeongHaApiClientV1} from '../../packages/api-client/src/http.js';
import {readTemporalReadingRetentionV1,downloadTemporalReadingPdfV1} from '../../packages/api-client/src/saju-temporal-retention.js';

const client=()=>new MyeongHaApiClientV1({origin:window.location.origin});
export const temporalExpired=m=>m.state==='expired'||m.reportDeleted||(m.expiresAt!==null&&Date.parse(m.expiresAt)<=Date.now());
export const readTemporalRetention=(token,id)=>readTemporalReadingRetentionV1(client(),token,id);

export function mountTemporalRetention(meta,{readBearer,isCurrent,onExpired,onDenied}){
 const panel=document.querySelector('[data-temporal-retention]'),copy=document.querySelector('[data-temporal-retention-copy]'),button=document.querySelector('[data-temporal-pdf]'),notice=document.querySelector('[data-temporal-pdf-notice]');
 if(!panel||!copy||!button||!notice)return;
 let disposed=false,busy=false,refreshing=false,current=meta;
 const live=()=>!disposed&&isCurrent();
 const display=()=>{
  if(!live())return;
  if(temporalExpired(current)){onExpired();return}
  const date=current.expiresAt?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium'}).format(new Date(current.expiresAt)):null;
  copy.textContent=date?'온라인 열람 기한: '+date+' · 무료 PDF는 횟수 제한 없이 개인 소장 가능합니다.':'기존 구매 조건 유지 · 무료 PDF 개인 소장';
  if(current.notices.length)copy.textContent+=' · 만료 안내: PDF를 미리 저장해 주세요.';
  button.disabled=busy;
 };
 async function refresh(){
  if(!live()||refreshing)return;refreshing=true;
  try{const token=await readBearer();if(!live())return;const next=await readTemporalRetention(token,current.readingId);if(!live())return;current=next;display()}
  catch{if(live())onDenied()}finally{refreshing=false}
 }
 button.onclick=async()=>{
  if(busy||!live())return;busy=true;notice.textContent='';display();
  try{
   const token=await readBearer();if(!live())return;
   const latest=await readTemporalRetention(token,current.readingId);if(!live())return;
   if(temporalExpired(latest)){onExpired();return}
   const bytes=await downloadTemporalReadingPdfV1(client(),token,latest);if(!live())return;
   const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),a=document.createElement('a');
   a.href=url;a.download='myeongha-'+latest.component+'-'+latest.readingId+'.pdf';a.click();
   window.setTimeout(()=>URL.revokeObjectURL(url),30000);
   notice.textContent='PDF 다운로드를 요청했습니다.';
  }catch{if(live()){notice.textContent='PDF를 저장하지 못했습니다.';void refresh()}}
  finally{busy=false;if(live())display()}
 };
 panel.hidden=false;display();
 const timer=window.setInterval(()=>void refresh(),10000);
 const onVisible=()=>{if(document.visibilityState==='visible')void refresh()};
 document.addEventListener('visibilitychange',onVisible);
 return()=>{disposed=true;window.clearInterval(timer);document.removeEventListener('visibilitychange',onVisible);button.onclick=null;button.disabled=true;notice.textContent='';copy.textContent='';panel.hidden=true};
}
