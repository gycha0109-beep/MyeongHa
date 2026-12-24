import {useEffect,useState} from 'react';
import {getUiLocale,formatStaticUi,translateStaticUi,type WebUiLocale} from '../../ui-i18n.js';

export function useSajuEditorialLocale(){
 const [locale,setLocale]=useState<WebUiLocale>(getUiLocale);
 useEffect(()=>{
  const update=()=>setLocale(getUiLocale());
  document.addEventListener('myeongha:localechange',update);
  update();
  return()=>document.removeEventListener('myeongha:localechange',update);
 },[]);
 return locale;
}

export function sajuUi(source:string,locale:WebUiLocale){return translateStaticUi(source,locale);}
export function sajuCount(source:string,count:number,locale:WebUiLocale){return formatStaticUi(source,{count:String(count)},locale);}
export function sajuWon(amount:number,locale:WebUiLocale){
 const value=amount.toLocaleString(locale);
 if(locale==='ko-KR')return value+'원';
 if(locale==='ja-JP')return value+'ウォン';
 if(locale==='zh-TW')return value+'韓元';
 if(locale==='zh-CN')return value+'韩元';
 return '₩'+value;
}
export function sajuPrice(amount:number|null|undefined,locale:WebUiLocale){return amount==null?sajuUi('가격 미확정',locale):sajuWon(amount,locale);}
