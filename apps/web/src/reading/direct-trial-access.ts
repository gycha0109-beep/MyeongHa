// Direct URL carries access transparently; existing account authentication is separate.
const storageKey='myeongha.directTrialKey.v1';
export function directTrialHeaders():Record<string,string>{
 if(typeof window==='undefined')return {};
 const url=new URL(window.location.href);
 const provided=url.searchParams.get('access');
 if(provided&&/^[a-f0-9]{64}$/u.test(provided)){
   try{localStorage.setItem(storageKey,provided);}catch{/* The issued same-origin cookie remains available. */}
   return {'X-Myeongha-Trial-Key':provided};
 }
 try{
   const value=localStorage.getItem(storageKey);
   return value&&/^[a-f0-9]{64}$/u.test(value)?{'X-Myeongha-Trial-Key':value}:{};
 }catch{return {};}
}

export function isDirectTrialPage():boolean {
 return typeof window!=='undefined'&&['/reading-trial.html','/reading-trial-detail.html','/records-trial.html'].includes(window.location.pathname);
}
export function directTrialPageHref(page:'reading'|'records'|'detail',query=''):string{
 return (page==='reading'?'reading-trial.html':page==='records'?'records-trial.html':'reading-trial-detail.html')+query;
}
/** Exact existing navigation, remapped only within the direct experience. */
export function installDirectTrialNavigation(){
 if(!isDirectTrialPage())return;
 directTrialHeaders();
 const update=()=>{
  document.querySelectorAll<HTMLAnchorElement>('a[href="reading.html"],a[href="records.html"]').forEach(a=>{
   const href=a.getAttribute('href');
   if(href==='reading.html')a.setAttribute('href',directTrialPageHref('reading'));
   else if(href==='records.html')a.setAttribute('href',directTrialPageHref('records'));
  });
 };
 update();
 new MutationObserver(update).observe(document.documentElement,{childList:true,subtree:true});
}
