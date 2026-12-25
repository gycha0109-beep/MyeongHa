export const SAJU_REPORT_LOCALES=['ko-KR','en-US','ja-JP','zh-CN','zh-TW'] as const;
export type SajuReportLocale=typeof SAJU_REPORT_LOCALES[number];
export function isSajuReportLocale(value:unknown):value is SajuReportLocale{return typeof value==='string'&&(SAJU_REPORT_LOCALES as readonly string[]).includes(value);}
export function reportLocaleOrKorean(value:unknown):SajuReportLocale{return isSajuReportLocale(value)?value:'ko-KR';}
export const SAJU_REPORT_LANGUAGE:Record<SajuReportLocale,string>={'ko-KR':'Korean','en-US':'English (US)','ja-JP':'Japanese','zh-CN':'Simplified Chinese','zh-TW':'Traditional Chinese (Taiwan)'};
export function localizedReportMonth(title:string,locale:SajuReportLocale){
 if(locale==='ko-KR')return title;
 const m=/^(\d{4})년\s*(\d{1,2})월$/u.exec(title);
 if(!m)return title;
 return new Intl.DateTimeFormat(locale,{year:'numeric',month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(Number(m[1]),Number(m[2])-1,1)));
}
