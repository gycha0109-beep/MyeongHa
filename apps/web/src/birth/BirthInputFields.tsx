import { useEffect, useRef, useState } from 'react';
import { getUiLocale } from '../../ui-i18n.js';
import { birthInputCopy, birthTimeParts } from '../../birth-input.js';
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

export function BirthTimeFields({prefix, disabled = false, initialTime = null}: {prefix:string; disabled?:boolean; initialTime?:string|null}) {
  const t = useBirthCopy();
  const initial = birthTimeParts(initialTime);
  return <div className="mh-birth-time-controls" role="group" data-ui-react-owned>
    <select id={`${prefix}-period`} name="birthPeriod" aria-label={t.period} defaultValue={initial.period} disabled={disabled} required={!disabled}><option value="" disabled>{t.period}</option><option value="am">{t.am}</option><option value="pm">{t.pm}</option></select>
    <select id={`${prefix}-hour`} name="birthHour" aria-label={t.hour} defaultValue={initial.hour} disabled={disabled} required={!disabled}><option value="" disabled>{t.hour}</option>{Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select>
    <input id={`${prefix}-minute`} name="birthMinute" type="text" inputMode="numeric" autoComplete="off" aria-label={t.minute} placeholder="00" maxLength={2} pattern="(?:[0-5]?[0-9])" defaultValue={initial.minute} disabled={disabled} required={!disabled} onInput={e=>{ const el=e.currentTarget; el.setCustomValidity(el.value && !/^(?:[0-5]?[0-9])$/u.test(el.value)?t.timeError:''); }} />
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
