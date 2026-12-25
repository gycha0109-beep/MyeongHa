import {describe,it,expect,vi} from 'vitest';
import {bindPersonalReadLifecycle} from '../apps/web/src/reading/personal-read-lifecycle.js';
function event(name,attrs={}){return Object.assign(new Event(name),attrs);}
describe('personal read lifecycle',()=>{
 it('coalesces mount and foreground events only while exact session request is pending',async()=>{
  const win=new EventTarget(),doc=Object.assign(new EventTarget(),{visibilityState:'visible'});
  let key='member-a',resolve;const reload=vi.fn(()=>new Promise(r=>{resolve=r;}));const clear=vi.fn();
  const stop=bindPersonalReadLifecycle({reload,clear,currentKey:()=>key,authEvent:'changed',storageKey:'member',win,doc});
  win.dispatchEvent(event('pageshow',{persisted:false}));win.dispatchEvent(event('focus'));win.dispatchEvent(event('storage',{key:'unrelated'}));expect(reload).toHaveBeenCalledTimes(1);
  resolve();await Promise.resolve();await Promise.resolve();
  win.dispatchEvent(event('focus'));expect(reload).toHaveBeenCalledTimes(2);
  key='member-b';win.dispatchEvent(event('changed'));expect(reload).toHaveBeenCalledTimes(3);
  doc.visibilityState='hidden';doc.dispatchEvent(event('visibilitychange'));expect(clear).toHaveBeenCalledTimes(1);
  doc.visibilityState='visible';doc.dispatchEvent(event('visibilitychange'));expect(reload).toHaveBeenCalledTimes(4);
  stop();win.dispatchEvent(event('focus'));expect(reload).toHaveBeenCalledTimes(4);
 });
 it('keeps the same-owner content on repeated focus and hidden/visible events but clears immediately on owner change',async()=>{
  const win=new EventTarget(),doc=Object.assign(new EventTarget(),{visibilityState:'visible'});
  let owner='A',key='A:token',resolve;
  const reload=vi.fn(()=>new Promise(r=>{resolve=r;})),clear=vi.fn();
  const stop=bindPersonalReadLifecycle({reload,clear,currentKey:()=>key,foregroundOwner:()=>owner,authEvent:'changed',storageKey:'member',win,doc});
  expect(reload).toHaveBeenLastCalledWith(true);resolve();await Promise.resolve();await Promise.resolve();
  doc.visibilityState='hidden';doc.dispatchEvent(event('visibilitychange'));expect(clear).not.toHaveBeenCalled();
  doc.visibilityState='visible';doc.dispatchEvent(event('visibilitychange'));win.dispatchEvent(event('focus'));expect(reload).toHaveBeenCalledTimes(2);
  doc.visibilityState='hidden';doc.dispatchEvent(event('visibilitychange'));owner='B';key='B:token';win.dispatchEvent(event('storage',{key:'member'}));
  expect(clear).toHaveBeenCalledTimes(1);expect(reload).toHaveBeenCalledTimes(2);
  doc.visibilityState='visible';doc.dispatchEvent(event('visibilitychange'));expect(reload).toHaveBeenCalledTimes(3);
  owner=null;key=null;win.dispatchEvent(event('changed'));expect(clear).toHaveBeenCalledTimes(2);
  stop();
 });
});
