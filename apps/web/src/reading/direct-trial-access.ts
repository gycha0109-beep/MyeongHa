// Direct URL carries access transparently; existing account authentication is separate.
const storageKey='myeongha.directTrialKey.v1';
export function directTrialHeaders():Record<string,string>{
 if(typeof window==='undefined')return {};
 const url=new URL(window.location.href);
 const provided=url.searchParams.get('access');
 if(provided&&/^[a-f0-9]{64}$/u.test(provided)){
   localStorage.setItem(storageKey,provided);
   url.searchParams.delete('access');
   window.history.replaceState(null,'',url.pathname+url.search+url.hash);
 }
 const value=localStorage.getItem(storageKey);
 return value&&/^[a-f0-9]{64}$/u.test(value)?{'X-Myeongha-Trial-Key':value}:{};
}
