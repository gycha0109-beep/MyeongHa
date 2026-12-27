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
  ['ko-KR','아이디 찾기','가입할 때 사용한 이메일이 아이디입니다. 가입 안내 메일을 확인해 주세요.','소셜 계정으로 로그인'],
  ['en-US','Find your account','Your account ID is the email you used to sign up. Check your welcome email.','Sign in with a social account'],
  ['ja-JP','アカウントを探す','登録時のメールアドレスがIDです。登録案内メールをご確認ください。','ソーシャルアカウントでログイン'],
  ['zh-CN','找回账号','注册时使用的邮箱就是账号。请查看注册确认邮件。','使用社交账号登录'],
  ['zh-TW','找回帳號','註冊時使用的電子郵件就是帳號。請查看註冊確認郵件。','使用社群帳號登入'],
 ])('renders concise ID guidance in %s with no lookup', (lang,title,note,link)=>{
   const p=open('https://example.test/recover.html?mode=id&lang='+lang);
   expect(p.document.documentElement.lang).toBe(lang);
   expect(p.nodes.get('recovery-title').textContent).toBe(title);
   expect(p.nodes.get('recovery-note').textContent).toBe(note);
   expect(p.nodes.get('provider-note').hidden).toBe(true);
   expect(p.nodes.get('provider-link').textContent).toBe(link);
   expect(p.nodes.get('recovery-password-link').hidden).toBe(false);
   expect(p.nodes.get('recovery-form').hidden).toBe(true);
   expect(p.nodes.get('provider-link').hidden).toBe(false);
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
