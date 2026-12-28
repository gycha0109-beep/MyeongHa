import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
const source=readFileSync(new URL('../apps/mobile/src/features/reading/MobileEditorialCatalog.tsx',import.meta.url),'utf8');
describe('mobile catalog price and archive entry boundaries',()=>{
 it('shows no prices in list cards and preserves detail prices',()=>{
  expect(source).not.toContain('{price(p)}  ↗');
  expect(source).toContain('{price(chosen)}');
  expect(source).toContain('{price(p)}</Text>');
 });
 it('checks exact authoritative issued product identity, state, and expiry',()=>{
  expect(source).toContain('x.id===row.editorialProductId');
  expect(source).toContain('p.domain===row.specialtyId');
  expect(source).toContain("row.chapterId===(p.kind==='base'?null:p.id)");
  expect(source).toContain("row.status==='ready'&&!row.retention?.expired");
  expect(source).toContain("order.phase==='ready')ids.add(order.productId)");
  expect(source).not.toContain('LOCAL_REPORT_PREVIEW');
 });
 it('clears old subject ownership and only permits explicit verified navigation',()=>{
  expect(source).toContain('subscribeMobileSubjectCredentialChangesV1(()=>{clear();choose(null);})');
  expect(source).toContain("if(!current()||!session?.user.id)return");
  expect(source).toContain("next?.user.id!==owner");
  expect(source).toContain("next?.user.id===owned.owner");
  expect(source).toContain('issued?.ids.has(chosen.id)&&');
  expect(source).toContain('issued?.ids.has(p.id)&&');
  expect(source.match(/router.push\('\/records'\)/g)?.length).toBe(1);
 });
});