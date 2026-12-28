import { BirthTimeFields, BirthPrivacyConsent } from '../birth/BirthInputFields.js';
import { getUiLocale } from '../../ui-i18n.js';
import { birthDateIssue, birthDateError, birthInputCopy, birthTimeCanonical } from '../../birth-input.js';
import { useEffect,useState } from 'react';
import { createMyRuntimeClient, MyRuntimeError } from '../../my-runtime-client.js';
import type { BirthInput,BirthPayload } from './MyPage.js';
import { SAJU_EDITORIAL_PRODUCTS_V2 } from '../../../../packages/domain/src/saju-editorial-products-v2.js';
type T=(s:string)=>string;
type BirthProfile=NonNullable<BirthPayload['birthProfile']>;
export function BirthEditor({profile,onSaved,t}:{profile:BirthProfile;onSaved:(data:BirthPayload)=>void;t:T}){
 const [editing,setEditing]=useState(false);
 const [draft,setDraft]=useState<BirthInput>(profile.currentRevision.input);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 function update(p:Partial<BirthInput>){setDraft(d=>({...d,...p}));}
 async function save(form:HTMLFormElement){
  if(busy)return;
  if(draft.sex!=='male'&&draft.sex!=='female'){setMessage('성별 입력을 확인해 주세요.');return;}
  const data=new FormData(form);
  const birthTime=draft.timeKnown?birthTimeCanonical(String(data.get('birthPeriod')??''),String(data.get('birthHour')??''),String(data.get('birthMinute')??'')):null;
  if(draft.timeKnown&&!birthTime){setMessage(birthInputCopy(getUiLocale()).timeError);return;}
  const issue=birthDateIssue(...draft.birthDate.split('-'),draft.calendarType);
  if(issue){setMessage(birthDateError(issue,getUiLocale()));return;}
  if(!data.has('birthPrivacyConsent')){setMessage(birthInputCopy(getUiLocale()).consentError);return;}
  setBusy(true);setMessage('');
  const client=createMyRuntimeClient();
  try{
   await client.editBirthProfile({expectedRevisionId:profile.currentRevision.revisionId,input:{...draft,birthTime,isLeapMonth:draft.calendarType==='lunar'&&draft.isLeapMonth}});
   const data=await client.readBirthProfile() as BirthPayload;
   onSaved(data);setEditing(false);setMessage('출생 정보를 저장했습니다. 이후 사주 계산에 반영됩니다.');
  }catch(e){setMessage(e instanceof MyRuntimeError&&e.status===409?'다른 화면에서 출생 정보가 변경되었습니다. 새로고침 후 다시 수정해 주세요.':e instanceof MyRuntimeError&&e.status===400?'생년월일과 출생 시간을 확인해 주세요.':'저장 상태를 확인하지 못했습니다. 새로고침 후 확인해 주세요.');}
  finally{setBusy(false);}
 }
 return <div className="my-birth-editor">
  {!editing?<button className="my-detail-link" type="button" onClick={()=>{setDraft({...profile.currentRevision.input,birthTime:profile.currentRevision.input.birthTime?.slice(0,5)??null});setMessage('');setEditing(true);}}>{t('출생 정보 수정')}</button>:
  <form onSubmit={e=>{e.preventDefault();void save(e.currentTarget);}}>
   <fieldset disabled={busy} className="my-birth-fields">
    <label>{t('생년월일')}<input type="date" required value={draft.birthDate} onChange={e=>update({birthDate:e.target.value})}/></label>
    <label>{t('달력 기준')}<select value={draft.calendarType} onChange={e=>update({calendarType:e.target.value as BirthInput['calendarType'],isLeapMonth:false})}><option value="solar">{t('양력')}</option><option value="lunar">{t('음력')}</option></select></label>
    {draft.calendarType==='lunar'&&<label className="my-birth-check"><input type="checkbox" checked={draft.isLeapMonth} onChange={e=>update({isLeapMonth:e.target.checked})}/>{t('윤달')}</label>}
    <label>{t('출생 시간')}<BirthTimeFields prefix="my-birth-time" initialTime={draft.birthTime} disabled={!draft.timeKnown}/></label>
    <label>{t('성별')}<select required value={draft.sex==='male'||draft.sex==='female'?draft.sex:''} onChange={e=>{const sex=e.target.value;if(sex==='male'||sex==='female')update({sex});}}><option value="" disabled hidden>{t('성별 입력')}</option><option value="male">{t('남성')}</option><option value="female">{t('여성')}</option></select></label>
    <label className="my-birth-check"><input type="checkbox" checked={!draft.timeKnown} onChange={e=>update({timeKnown:!e.target.checked,birthTime:draft.birthTime})}/>{t('시간 모름')}</label>
    <BirthPrivacyConsent id="my-birth-privacy-consent" />
   </fieldset>
   <p>{t('수정된 정보는 이후 사주 계산에 적용되며 기존 해설서는 유지됩니다.')}</p>
   <div className="my-form-actions"><button className="my-detail-link" type="submit" disabled={busy}>{t(busy?'저장 중…':'저장')}</button><button className="my-detail-link" type="button" disabled={busy} onClick={()=>{setEditing(false);setMessage('');}}>{t('취소')}</button></div>
  </form>}
  {message&&<p role="status" className="my-detail-hint">{t(message)}</p>}
 </div>;
}
type Purchase={id:string;productKey:string|null;status:string;amount:string|null;currency:string|null;date:string};
type Pass={id:string;key:string;scope:string|null;status:string;validUntil:string|null;date:string};
type HistoryEvent={id:string;key:string;event:string;date:string};
type Credits={id:string;issued:number;remaining:number;date:string;validUntil:string|null;status:string};
export type History={purchases:Purchase[];passes:Pass[];events:HistoryEvent[];credits:Credits[];usage:{id:string;credits:number;date:string}[];hasMore:boolean};
function productName(key:string|null,t:T){
 if(!key)return t('상품명 미확인');
 const normalized=key.replace(/^standard\.(.+)$/,'$1.base').replace(/^saju\.(.+)$/,'$1.base');
 return t(SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===key||p.id===normalized)?.title??key);
}
function dateText(value:string|null,t:T){return value?new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeZone:'Asia/Seoul'}).format(new Date(value)):t('기한 없음');}
export function CommerceHistory({mode,t,initial,onLoaded,booting}:{mode:'orders'|'passes';t:T;initial:History|null;onLoaded:(data:History)=>void;booting:boolean}){
 const [data,setData]=useState<History|null>(initial);
 const [error,setError]=useState(false);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;setError(false);
  if(booting)return;
  if(initial&&retry===0){setData(initial);return;}
  setData(null);
  createMyRuntimeClient().readCommerceHistory().then((v:History)=>{if(active){setData(v);onLoaded(v);setRetry(0);}}).catch(()=>{if(active)setError(true);});
  return()=>{active=false;};
 },[retry,booting,initial,onLoaded]);
 if(error)return <p role="alert">{t('조회하지 못했습니다.')} <button type="button" className="my-detail-link" onClick={()=>setRetry(n=>n+1)}>{t('다시 시도')}</button></p>;
 if(!data)return <p role="status">{t('내역을 확인하는 중입니다…')}</p>;
 return <div className="my-history">
  {mode==='orders'? data.purchases.length===0?<p>{t('저장된 결제 내역이 없습니다.')}</p>:data.purchases.map(p=><div className="my-history-row" key={p.id}><strong>{productName(p.productKey,t)}</strong><span>{dateText(p.date,t)}</span><span>{p.status==='revoked'?t('결제 취소 또는 권한 회수'):t('결제 확인')}</span><strong>{p.amount!==null&&p.currency==='KRW'?Number(p.amount).toLocaleString('ko-KR')+'원':p.amount!==null?p.amount+' '+(p.currency??''):t('금액 미확인')}</strong></div>):
  <>
   {data.passes.length+data.credits.length===0?<p>{t('저장된 이용권이 없습니다.')}</p>:null}
   {data.passes.map(p=><div className="my-history-row" key={p.id}><strong>{productName(p.key,t)}</strong><span>{t(p.status==='active'?'이용 가능':'이용 종료')}</span><span>{t('유효기간')} {dateText(p.validUntil,t)}</span></div>)}
   {data.credits.map(p=><div className="my-history-row" key={p.id}><strong>{t('대화 이용권')}</strong><span>{t('발급')} {p.issued} / {t('잔여')} {p.remaining}</span><span>{t(p.status==='expired'?'만료':'유효기간')} {dateText(p.validUntil,t)}</span></div>)}
   {data.usage.length>0&&<h4>{t('대화 이용권 사용 내역')}</h4>}
   {data.usage.map(u=><div className="my-history-row" key={u.id}><strong>{t('대화 사용')}</strong><span>{u.credits} {t('차감')}</span><span>{dateText(u.date,t)}</span></div>)}
   {data.events.length>0&&<h4>{t('이용권 변경 내역')}</h4>}
   {data.events.map(e=><div className="my-history-row" key={e.id}><strong>{productName(e.key,t)}</strong><span>{t(({granted:'발급',renewed:'갱신',expired:'만료',revoked:'회수',restored:'복구',adjusted:'변경'} as Record<string,string>)[e.event]??e.event)}</span><span>{dateText(e.date,t)}</span></div>)}
  </>}
  {data.hasMore&&<p>{t('최근 100건을 표시합니다.')}</p>}
 </div>;
}
