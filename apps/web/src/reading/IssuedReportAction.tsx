import './issued-report-action.css';

export function IssuedReportAction({href,label='발급된 해설서가 있습니다.',readLabel='해설서 읽기'}:{href:string;label?:string;readLabel?:string}){
 return <div className="mh-issued-report-action" data-issued-report="ready">
  <div className="mh-issued-report-status" role="status">
   <span className="mh-issued-report-icon" aria-hidden="true"><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5.5C8.5 3.4 5.7 3.5 3 4.8v13.8c3.1-1.4 6-1.2 9 .8 3-2 5.9-2.2 9-.8V4.8c-2.7-1.3-5.5-1.4-9 .7Z"/><path d="M12 5.5v13.9"/></svg></span>
   <span>{label}</span>
  </div>
  <a className="mh-issued-report-read" href={href}>{readLabel}<span aria-hidden="true">→</span></a>
 </div>;
}
