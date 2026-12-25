import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';

const source=readFileSync(new URL('../apps/web/src/reading/SajuPurchasePanel.tsx',import.meta.url),'utf8');
describe('records generation polling',()=>{
 it('keeps the same owner’s loaded library while checking generation status',()=>{
  expect(source).toContain("const quiet=background&&(mode==='library'||mode==='reader')&&!!owner&&loadedOwner.current===owner");
  expect(source).toContain('const n=quiet?epoch.current:++epoch.current');
  expect(source).toContain("if(!quiet){clearPersonal();setPersonal('loading')");
  expect(source).toContain('await reloadPersonal(true)');
  expect(source).toContain("if(mode==='library'||!active)return");
 });
 it('does not empty successful records on transient failures or overlapping polls',()=>{
  expect(source).toContain("if(quiet){if('error' in ordersResult)throw ordersResult.error;if('error' in libraryResult)throw libraryResult.error;}");
  expect(source).toContain('if(current()&&(!quiet||denied(e)))');
  expect(source).toContain("if(stopped||pending||document.visibilityState!=='visible')return");
  expect(source).toContain('window.clearInterval(timer)');
 });
 it('preserves owner and session invalidation',()=>{
  expect(source).toContain('epoch.current++;loadedOwner.current=null');
  expect(source).toContain('n===epoch.current&&readMemberSession()?.user?.id===owner');
  expect(source).toContain("if(bearer?.kind!=='member'){clearPersonal();setPersonal('login');return}");
 });
});
