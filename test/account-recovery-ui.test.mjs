import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
const src=readFileSync(new URL('../apps/web/recover.js',import.meta.url),'utf8');
function open(url, result={ok:true,data:{status:'requested'}}){
 const nodes=new Map();const location=new URL(url);const replaceState=vi.fn();const fetcher=vi.fn(async()=>({ok:result.ok,json:async()=>result}));
 const document={documentElement:{lang:''},getElementById(id){if(!nodes.has(id))nodes.set(id,{value:'',addEventListener(type,fn){this[type]=fn}});return nodes.get(id);}};
 runInNewContext(src,{URLSearchParams,location,history:{replaceState},document,localStorage:{getItem:()=>null},fetch:fetcher,encodeURIComponent});
 return {nodes,document,replaceState,fetcher};
}
describe('recovery interface',()=>{
 it.each([
  ['ko-KR','비밀번호 찾기'],
  ['en-US','Reset password'],
  ['ja-JP','パスワードの再設定'],
  ['zh-CN','重设密码'],
  ['zh-TW','重設密碼'],
 ])('normalizes obsolete ID links to the localized password form in %s', (lang,title)=>{
   const p=open('https://example.test/recover.html?mode=id&lang='+lang);
   expect(p.document.documentElement.lang).toBe(lang);
   expect(p.nodes.get('recovery-title').textContent).toBe(title);
   expect(p.replaceState.mock.calls[0][2]).toBe('/recover.html?mode=password&lang='+lang);
   expect(p.nodes.get('recovery-form').hidden).toBe(false);
   expect(p.nodes.get('provider-link').hidden).toBe(false);
   expect(p.nodes.get('recovery-email').required).toBe(true);
   expect(p.nodes.has('id-email-heading')).toBe(false);
   expect(p.fetcher).not.toHaveBeenCalled();
 });
 it('requests reset email without a client-selected recipient redirect',async()=>{
   const p=open('https://example.test/recover.html?mode=password&lang=en-US&redirect=https://evil.test');
   expect(p.nodes.get('provider-note').hidden).toBe(false);
   expect(p.nodes.get('provider-link').textContent).toBe('Sign in with your original social account');
   p.nodes.get('recovery-email').value='a@example.test';
   await p.nodes.get('recovery-form').submit({preventDefault(){}});
   expect(p.fetcher.mock.calls[0][0]).toBe('/api/auth/recover-password');
   expect(JSON.parse(p.fetcher.mock.calls[0][1].body)).toEqual({email:'a@example.test'});
   expect(p.nodes.get('recovery-status').textContent).toContain('If registered');
 });
 it('clears secret from the address and submits only token+password; confirmation mismatch does not call server',async()=>{
   const secret='a'.repeat(64); const p=open('https://example.test/recover.html#token_hash='+secret,{ok:true,data:{status:'reset'}});
   expect(p.replaceState.mock.calls[0][2]).not.toContain(secret);
   expect(p.nodes.get('provider-note').hidden).toBe(true);
   expect(p.nodes.get('provider-link').hidden).toBe(true);
   p.nodes.get('recovery-password').value='valid-secret';p.nodes.get('recovery-confirm').value='different';
   await p.nodes.get('recovery-form').submit({preventDefault(){}}); expect(p.fetcher).not.toHaveBeenCalled();
   p.nodes.get('recovery-confirm').value='valid-secret';
   await p.nodes.get('recovery-form').submit({preventDefault(){}});
   expect(p.fetcher.mock.calls[0][0]).toBe('/api/auth/reset-password');
   expect(JSON.parse(p.fetcher.mock.calls[0][1].body)).toEqual({tokenHash:secret,password:'valid-secret'});
   expect(p.nodes.get('recovery-password').value).toBe('');expect(p.nodes.get('password-fields').hidden).toBe(true);
 });
});
