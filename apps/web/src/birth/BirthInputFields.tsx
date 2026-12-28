import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { getUiLocale } from '../../ui-i18n.js';
import { birthInputCopy, birthTimeParts, birthDateIssue, birthTimeCanonical } from '../../birth-input.js';
import { PRODUCT_AUTH_STORAGE_V1, readMemberSession } from '../../product-auth.js';
import './birth-input-fields.css';

function useBirthCopy() {
  const [locale, setLocale] = useState(getUiLocale);
  useEffect(() => {
    const refresh = () => setLocale(getUiLocale());
    document.addEventListener('myeongha:localechange', refresh);
    return () => document.removeEventListener('myeongha:localechange', refresh);
  }, []);
  return birthInputCopy(locale);
}

const pickerText={
 'ko-KR':['달력에서 선택','시계로 선택','생년월일 선택','출생시간 선택','연도','월','취소','확인','남성','여성','양력','음력','윤달'],
 'en-US':['Choose from calendar','Choose from clock','Choose birth date','Choose birth time','Year','Month','Cancel','Confirm','Male','Female','Solar','Lunar','Leap month'],
 'ja-JP':['カレンダーから選択','時計から選択','生年月日を選択','出生時刻を選択','年','月','キャンセル','確認','男性','女性','新暦','旧暦','閏月'],
 'zh-TW':['從日曆選擇','從時鐘選擇','選擇出生日期','選擇出生時間','年','月','取消','確認','男性','女性','國曆','農曆','閏月'],
 'zh-CN':['从日历选择','从时钟选择','选择出生日期','选择出生时间','年','月','取消','确认','男性','女性','公历','农历','闰月'],
} as const;
function usePickerText(){
 const [locale,setLocale]=useState(getUiLocale);
 useEffect(()=>{const update=()=>setLocale(getUiLocale());document.addEventListener('myeongha:localechange',update);return()=>document.removeEventListener('myeongha:localechange',update);},[]);
 return pickerText[locale]??pickerText['ko-KR'];
}
function PickerDialog({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=dialog.current;const previous=document.activeElement as HTMLElement|null;el?.showModal();return()=>{el?.close();previous?.focus();};},[]);
 return createPortal(<dialog ref={dialog} className="mh-birth-picker" aria-label={title} onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}} data-ui-react-owned><div className="mh-birth-picker-inner"><h2>{title}</h2>{children}</div></dialog>,document.body);
}
const dateValue=(year:number,month:number,day:number)=>[String(year),String(month).padStart(2,'0'),String(day).padStart(2,'0')].join('-');
export function BirthDatePicker({calendar,readValue,readLeap=()=>false,onSelect,displayValue='',displayCalendar='solar',displayLeap=false,disabled=false}:{calendar:()=> 'solar'|'lunar';readValue:()=>string;readLeap?:()=>boolean;onSelect:(date:string,kind:'solar'|'lunar',leap:boolean)=>void;displayValue?:string;displayCalendar?:'solar'|'lunar';displayLeap?:boolean;disabled?:boolean}){
 const t=usePickerText();
 const [open,setOpen]=useState(false),[kind,setKind]=useState<'solar'|'lunar'>('solar'),[leap,setLeap]=useState(false);
 const now=new Date(),[year,setYear]=useState(now.getFullYear()-30),[month,setMonth]=useState(1),[day,setDay]=useState(0);
 function launch(){
  const kind=calendar(),[y=0,m=0,d=0]=readValue().split('-').map(Number);
  const validYear=y>=1800&&y<=now.getFullYear(),validMonth=m>=1&&m<=12;
  const nextYear=validYear?y:now.getFullYear()-30,nextMonth=validMonth?m:1;
  setKind(kind);setLeap(kind==='lunar'&&readLeap());setYear(nextYear);setMonth(nextMonth);setDay(birthDateIssue(String(nextYear),String(nextMonth),String(d),kind)?0:d);setOpen(true);
 }
 const max=kind==='lunar'?30:new Date(year,month,0).getDate();
 const valid=day>0&&!birthDateIssue(String(year),String(month),String(day),kind);
 return <><button className="mh-picker-trigger" type="button" disabled={disabled} onClick={launch}><span aria-hidden="true">▦</span>{displayValue?displayValue+' · '+t[displayCalendar==='lunar'?11:10]+(displayLeap?' · '+t[12]:''):t[0]}</button>{open&&<PickerDialog title={t[2]} close={()=>setOpen(false)}>
  <div className="mh-clock-period">{(['solar','lunar'] as const).map((v,i)=><button type="button" key={v} aria-pressed={kind===v} onClick={()=>{setKind(v);setDay(0);setLeap(false);}}>{t[10+i]}</button>)}</div>
  <div className="mh-calendar-selects"><label>{t[4]}<select value={year} onChange={e=>{setYear(Number(e.target.value));setDay(0);}}>{Array.from({length:now.getFullYear()-1799},(_,i)=>now.getFullYear()-i).map(y=><option value={y} key={y}>{y}</option>)}</select></label><label>{t[5]}<select value={month} onChange={e=>{setMonth(Number(e.target.value));setDay(0);}}>{Array.from({length:12},(_,i)=>i+1).map(m=><option value={m} key={m}>{m}</option>)}</select></label></div>
  {kind==='solar'&&<div className="mh-calendar-weekdays" aria-hidden="true">{Array.from({length:7},(_,i)=><span key={i}>{new Intl.DateTimeFormat(getUiLocale(),{weekday:'short'}).format(new Date(2024,0,7+i))}</span>)}</div>}
  <div className="mh-calendar-days">{kind==='solar'&&Array.from({length:new Date(year,month-1,1).getDay()},(_,i)=><span key={'empty'+i}/>)}{Array.from({length:max},(_,i)=>i+1).map(d=><button type="button" key={d} aria-pressed={day===d} disabled={Boolean(birthDateIssue(String(year),String(month),String(d),kind))} onClick={()=>setDay(d)}>{d}</button>)}</div>
  {kind==='lunar'&&<label className="mh-calendar-leap"><input type="checkbox" checked={leap} onChange={e=>setLeap(e.target.checked)}/>{t[12]}</label>}
  <div className="mh-picker-actions"><button type="button" onClick={()=>setOpen(false)}>{t[6]}</button><button type="button" className="mh-picker-confirm" disabled={!valid} onClick={()=>{onSelect(dateValue(year,month,day),kind,kind==='lunar'&&leap);setOpen(false);}}>{t[7]}</button></div>
 </PickerDialog>}</>;
}
export function BirthDateField({id,name,calendar,leap=false,value,onChange,onCalendarChange}:{id:string;name?:string;calendar:'solar'|'lunar';leap?:boolean;value?:string;onChange?:(date:string)=>void;onCalendarChange?:(kind:'solar'|'lunar',leap:boolean)=>void}){
 const [local,setLocal]=useState(value??'');const current=value??local;
 const update=(date:string,kind:'solar'|'lunar',leap:boolean)=>{setLocal(date);onChange?.(date);onCalendarChange?.(kind,leap);};
 return <div className="mh-birth-date-field" data-ui-react-owned><input id={id} name={name} type="hidden" value={current} /><BirthDatePicker calendar={()=>calendar} readLeap={()=>leap} readValue={()=>current} displayValue={current} displayCalendar={calendar} displayLeap={leap} onSelect={update}/></div>;
}
export function BirthSexFields({id,name,value,onChange}:{id:string;name:string;value?:string;onChange?:(sex:'male'|'female')=>void}){
 const t=usePickerText();
 return <div className="mh-birth-sex-controls" id={id} role="group" data-ui-react-owned>{(['male','female'] as const).map((sex,i)=><label key={sex}><input type="radio" name={name} value={sex} required {...(value!==undefined?{checked:value===sex,onChange:()=>onChange?.(sex)}:{})}/>{t[8+i]}</label>)}</div>;
}
export function BirthTimeFields({prefix, disabled = false, initialTime = null}: {prefix:string; disabled?:boolean; initialTime?:string|null}) {
 const t=useBirthCopy(),p=usePickerText(),initial=birthTimeParts(initialTime);
 const periodRef=useRef<HTMLSelectElement>(null),hourRef=useRef<HTMLSelectElement>(null),minuteRef=useRef<HTMLInputElement>(null);
 const [isDisabled,setIsDisabled]=useState(disabled),[open,setOpen]=useState(false),[period,setPeriod]=useState(''),[hour,setHour]=useState(''),[minute,setMinute]=useState(''),[minuteMode,setMinuteMode]=useState(false),[display,setDisplay]=useState(initial.period&&initial.hour?{...initial}:null);
 useEffect(()=>{const el=periodRef.current;if(!el)return;const update=()=>{setIsDisabled(el.disabled);if(el.disabled)setOpen(false);};const watcher=new MutationObserver(update);watcher.observe(el,{attributes:true,attributeFilter:['disabled']});update();return()=>watcher.disconnect();},[disabled]);
 const valid=Boolean(birthTimeCanonical(period,hour,minute));
 const handAngle=minuteMode?(minute!==''&&/^\d{1,2}$/.test(minute)&&Number(minute)<60?Number(minute)*6:null):(hour?Number(hour)%12*30:null);
 function launch(){if(periodRef.current?.disabled)return;setPeriod(periodRef.current?.value??'');setHour(hourRef.current?.value??'');setMinute(minuteRef.current?.value??'');setMinuteMode(false);setOpen(true);}
 function apply(){if(!valid||periodRef.current?.disabled||!periodRef.current||!hourRef.current||!minuteRef.current)return;periodRef.current.value=period;hourRef.current.value=hour;minuteRef.current.value=String(Number(minute)).padStart(2,'0');minuteRef.current.setCustomValidity('');setDisplay({period,hour,minute:String(Number(minute)).padStart(2,'0')});setOpen(false);}
 return <div className="mh-birth-time-controls" role="group" data-ui-react-owned>
  <select className="mh-hidden-control" tabIndex={-1} aria-hidden="true" ref={periodRef} id={prefix+'-period'} name="birthPeriod" aria-label={t.period} defaultValue={initial.period} disabled={disabled} required={!disabled}><option value="" disabled>{t.period}</option><option value="am">{t.am}</option><option value="pm">{t.pm}</option></select>
  <select className="mh-hidden-control" tabIndex={-1} aria-hidden="true" ref={hourRef} id={prefix+'-hour'} name="birthHour" aria-label={t.hour} defaultValue={initial.hour} disabled={disabled} required={!disabled}><option value="" disabled>{t.hour}</option>{Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select>
  <input className="mh-hidden-control" tabIndex={-1} aria-hidden="true" ref={minuteRef} id={prefix+'-minute'} name="birthMinute" type="text" inputMode="numeric" autoComplete="off" aria-label={t.minute} placeholder="00" maxLength={2} pattern="(?:[0-5]?[0-9])" defaultValue={initial.minute} disabled={disabled} required={!disabled} onInput={e=>{ const el=e.currentTarget; el.setCustomValidity(el.value && !/^(?:[0-5]?[0-9])$/u.test(el.value)?t.timeError:''); }} />
  <button type="button" className="mh-picker-trigger mh-time-picker-trigger" disabled={isDisabled} onClick={launch}><span aria-hidden="true">◷</span>{display?(display.period==='am'?t.am:t.pm)+' '+display.hour+':'+display.minute:p[1]}</button>
  {open&&<PickerDialog title={p[3]} close={()=>setOpen(false)}>
   <div className="mh-clock-period">{['am','pm'].map(v=><button type="button" key={v} aria-pressed={period===v} onClick={()=>setPeriod(v)}>{v==='am'?t.am:t.pm}</button>)}</div>
   <div className="mh-clock-mode"><button type="button" aria-pressed={!minuteMode} onClick={()=>setMinuteMode(false)}>{t.hour} {hour||'--'}</button><button type="button" aria-pressed={minuteMode} onClick={()=>setMinuteMode(true)}>{t.minute} {minute||'--'}</button></div><div className="mh-clock-face" role="group" aria-label={minuteMode?t.minute:t.hour}>{handAngle!==null&&<span className="mh-clock-hand" aria-hidden="true" style={{transform:`rotate(${handAngle}deg)`}}/>}{[12,...Array.from({length:11},(_,i)=>i+1)].map(h=><button key={h} type="button" className={'mh-clock-hour mh-clock-h'+h} aria-pressed={minuteMode?minute!==''&&Number(minute)===(h%12)*5:hour===String(h)} onClick={()=>{if(minuteMode)setMinute(String((h%12)*5).padStart(2,'0'));else{setHour(String(h));setMinuteMode(true);}}}>{minuteMode?String((h%12)*5).padStart(2,'0'):h}</button>)}<span className="mh-clock-center" aria-hidden="true">•</span></div>
   <label className="mh-clock-minute">{t.minute}<input aria-label={t.minute} inputMode="numeric" maxLength={2} placeholder="00" value={minute} onChange={e=>setMinute(e.target.value)} /></label>
   <div className="mh-picker-actions"><button type="button" onClick={()=>setOpen(false)}>{p[6]}</button><button type="button" className="mh-picker-confirm" disabled={!valid} onClick={apply}>{p[7]}</button></div>
  </PickerDialog>}
 </div>;
}
export function BirthPrivacyConsent({id}:{id:string}) {
  const t = useBirthCopy();
  const checkbox=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    const context=()=>{try{return readMemberSession()?.user?.id??sessionStorage.getItem(PRODUCT_AUTH_STORAGE_V1.guestBearer)??null;}catch{return null;}};
    let previous=context();
    const reset=()=>{const next=context();if(next!==previous&&checkbox.current)checkbox.current.checked=false;previous=next;};
    window.addEventListener('storage',reset);
    window.addEventListener(PRODUCT_AUTH_STORAGE_V1.changedEvent,reset);
    return ()=>{window.removeEventListener('storage',reset);window.removeEventListener(PRODUCT_AUTH_STORAGE_V1.changedEvent,reset);};
  },[]);
  return <div className="mh-birth-consent" data-ui-react-owned><label><input ref={checkbox} id={id} name="birthPrivacyConsent" type="checkbox" required /> <span>{t.consent}</span></label><small className="mh-birth-consent-items">{t.items}</small><a href="/privacy.html" target="_blank" rel="noopener noreferrer">{t.privacy}</a></div>;
}
