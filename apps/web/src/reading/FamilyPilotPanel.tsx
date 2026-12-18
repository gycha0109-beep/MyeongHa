import {useCallback,useEffect,useRef,useState} from 'react';
import {getActiveBearer,readMemberSession} from '../../product-auth.js';
import {getEditorialProductV2} from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import type {NarrativeReaderSection} from '../../../../packages/api-client/src/saju-narrative-surface.js';
import {PremiumReportReader} from './PremiumReportReader.js';

const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
const api='/api/saju/family-pilot';
const titles=new Set(['business.base','romance.base','wealth.base']);
type Reading={readingId:string;productId:string;phase:string;pdfAvailable?:true;sections?:readonly NarrativeReaderSection[]};
export function isFamilyPilotLocation(search:string){return new URLSearchParams(search).get('familyPilot')==='1';}
function parseReading(v:unknown):Reading|null{
 if(!v||typeof v!=='object')return null;
 const x=v as Partial<Reading>;
 if(typeof x.readingId!=='string'||!uuid.test(x.readingId)||typeof x.productId!=='string'||!titles.has(x.productId)||!x.phase||
    !['queued','generating','ready','held'].includes(x.phase))return null;
 if(x.phase==='ready'&&(!Array.isArray(x.sections)||x.sections.length!==getEditorialProductV2(x.productId).sections.length))return null;
 return x as Reading;
}
export function FamilyPilotPanel({readerOnly=false}:{readerOnly?:boolean}){
 const [code,setCode]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[report,setReport]=useState<Reading|null>(null),[available,setAvailable]=useState(false);
 const active=useRef(0),inFlight=useRef<number|null>(null);
 const run=useCallback(async(path:string,inviteCode?:string,quiet=false)=>{
  if(inFlight.current!==null)return;
  if(!readMemberSession()?.user?.id){setMessage('로그인한 뒤 다시 열어 주세요.');return;}
  const owner=readMemberSession()?.user?.id;const n=++active.current;inFlight.current=n;
  if(!quiet){setBusy(true);setMessage('');}
  const current=()=>active.current===n&&readMemberSession()?.user?.id===owner;
  try{
   const bearer=await getActiveBearer();
   if(!current())return;
   if(bearer?.kind!=='member'){setMessage('로그인한 뒤 다시 열어 주세요.');return;}
   const response=await fetch(api+path,{
    method:inviteCode?'POST':'GET',cache:'no-store',headers:{Authorization:'Bearer '+bearer.token,...(inviteCode?{'Content-Type':'application/json'}:{})},
    ...(inviteCode?{body:JSON.stringify({inviteCode})}:{}),
   });
   const value:unknown=await response.json().catch(()=>null);
   if(!current())return;
   if(!response.ok){
    if(response.status===401||response.status===404)setReport(null);
    if(quiet&&response.status>=500)return;
    setMessage(response.status===409?'사주 화면에서 출생 정보를 먼저 저장해 주세요.':response.status===404?'이 계정에서 이용 가능한 해설이 없습니다.':'지금 해설을 열 수 없습니다. 결제된 금액은 없습니다.');
    return;
   }
   if(path==='/availability'){
    if(value&&typeof value==='object'&&'amountKrw' in value&&value.amountKrw===0)setAvailable(true);
    return;
   }
   const parsed=parseReading(value);if(!parsed){setMessage('해설 상태를 확인하지 못했습니다.');return;}
   if(inviteCode){setCode('');window.location.assign('reading-detail.html?familyPilot=1&reading='+encodeURIComponent(parsed.readingId));return;}
   setReport(parsed);
  }catch{if(current()&&!quiet)setMessage('연결을 확인하고 다시 눌러 주세요.');}
  finally{if(inFlight.current===n)inFlight.current=null;if(active.current===n&&!quiet)setBusy(false);}
 },[]);
 const readingId=readerOnly?new URLSearchParams(window.location.search).get('reading'):null;
 useEffect(()=>{
  if(readingId&&uuid.test(readingId))void run('/readings/'+readingId);
  if(!readerOnly)void run('/availability');
  let owner=readMemberSession()?.user?.id;
  const check=()=>{const next=readMemberSession()?.user?.id;if(next===owner)return;owner=next;active.current++;inFlight.current=null;setReport(null);setAvailable(false);setCode('');setBusy(false);setMessage('로그인한 계정에서 다시 열어 주세요.');};
  window.addEventListener('storage',check);document.addEventListener('visibilitychange',check);
  return()=>{active.current++;inFlight.current=null;window.removeEventListener('storage',check);document.removeEventListener('visibilitychange',check);};
 },[readingId,readerOnly,run]);
 const download=async()=>{
  const owner=readMemberSession()?.user?.id;
  if(!owner||!readingId||!uuid.test(readingId)||busy)return;
  const current=()=>readMemberSession()?.user?.id===owner;
  setBusy(true);setMessage('');
  try{
   const member=await getActiveBearer();
   if(member?.kind!=='member'||!current())return;
   const r=await fetch(api+'/readings/'+readingId+'/pdf',{cache:'no-store',headers:{Authorization:'Bearer '+member.token}});
   if(!r.ok||r.headers.get('content-type')!=='application/pdf')throw Error('FAMILY_PILOT_PDF_UNAVAILABLE');
   const blob=await r.blob();if(!current())return;
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='myeongha-reading.pdf';a.click();
   window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{if(current())setMessage('PDF를 내려받지 못했습니다. 다시 시도해 주세요.');}
  finally{if(current())setBusy(false);}
 };
 const phase=report?.phase;
 useEffect(()=>{
  if(!readerOnly||!readingId||!uuid.test(readingId)||!(phase==='queued'||phase==='generating'))return;
  const owner=readMemberSession()?.user?.id;
  if(!owner)return;
  let stopped=false;
  let timer:number;
  const deadline=Date.now()+5*60*1000;
  const poll=async()=>{
   if(stopped||Date.now()>=deadline||readMemberSession()?.user?.id!==owner)return;
   if(document.visibilityState==='visible')await run('/readings/'+readingId,undefined,true);
   if(!stopped)timer=window.setTimeout(poll,5000);
  };
  timer=window.setTimeout(poll,5000);
  return()=>{stopped=true;window.clearTimeout(timer);};
 },[phase,readerOnly,readingId,run]);
 if(readerOnly&&report?.phase==='ready'&&report.sections){
  return <PremiumReportReader title={getEditorialProductV2(report.productId).title} productId={report.productId} status="ready" sections={report.sections} busy={busy} notice={message||undefined}
    actions={report.pdfAvailable===true?<button className="pr-pdf" data-testid="family-pilot-pdf-download" disabled={busy} onClick={()=>void download()}>PDF 다운로드</button>:null}/>;
 }
 return <section className="saju-design-products" aria-label="초대 해설">
  {!readerOnly&&available&&<form onSubmit={e=>{e.preventDefault();if(/^[A-Za-z0-9_-]{43}$/u.test(code)&&!busy)void run('/redeem',code);}}>
   <p>결제 금액 0원</p><label>초대 코드 <input type="password" autoComplete="off" value={code} onChange={e=>setCode(e.target.value)} maxLength={43}/></label>
   <button type="submit" disabled={busy||!/^[A-Za-z0-9_-]{43}$/u.test(code)}>해설 신청</button>
  </form>}
  {readerOnly&&readingId&&uuid.test(readingId)&&<button type="button" disabled={busy} onClick={()=>void run('/readings/'+readingId)}>해설 상태 확인</button>}
  <p role="status">{message||(busy?'확인 중입니다.':report?.phase==='held'?'해설 발급을 확인 중입니다.':report?'해설을 준비 중입니다.':'')}</p>
 </section>;
}
