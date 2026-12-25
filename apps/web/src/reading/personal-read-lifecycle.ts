/** Coalesce duplicate mount/focus/visibility events while one private read is
 * pending. Never share response data, never skip revalidation for a replaced
 * identity or restored/visible page, and never delay explicit mutation refreshes.
 */
export function bindPersonalReadLifecycle({reload,clear,currentKey,foregroundOwner,authEvent,storageKey,win=window,doc=document}:{
 reload:(background?:boolean)=>Promise<void>;clear:()=>void;currentKey:()=>string|null;foregroundOwner?:()=>string|null;authEvent:string;storageKey:string;win?:Window;doc?:Document;
}):()=>void{
 let active=true;
 let pending:{key:string|null}|null=null;
 let previousOwner:string|null=null;
 function owner(){try{return foregroundOwner?.()??null}catch{return null}}
 if(foregroundOwner)previousOwner=owner();
 function trigger(){
  if(!active)return;
  if(foregroundOwner){const next=owner();if(next!==previousOwner){previousOwner=next;pending=null;clear();}}
  if(doc.visibilityState==='hidden')return;
  let key:string|null=null;try{key=currentKey();}catch{/* reload fails closed */}
  if(pending?.key===key)return;
  const lease={key};pending=lease;
  const finish=()=>{if(pending===lease)pending=null;};
  void reload(!!foregroundOwner).then(finish,finish);
 }
 function storage(e:StorageEvent){if(e.key===storageKey||e.key===null)trigger();}
 function pageshow(e:PageTransitionEvent){if(e.persisted)trigger();}
 function visibility(){if(doc.visibilityState==='visible')trigger();else if(foregroundOwner){trigger();}else{pending=null;clear();}}
 trigger();
 win.addEventListener('storage',storage);
 win.addEventListener(authEvent,trigger);
 win.addEventListener('pageshow',pageshow);
 win.addEventListener('focus',trigger);
 doc.addEventListener('visibilitychange',visibility);
 return()=>{active=false;pending=null;clear();win.removeEventListener('storage',storage);win.removeEventListener(authEvent,trigger);win.removeEventListener('pageshow',pageshow);win.removeEventListener('focus',trigger);doc.removeEventListener('visibilitychange',visibility);};
}
