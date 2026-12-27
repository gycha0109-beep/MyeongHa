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
  ['ko-KR','아이디 찾기','가입할 때 사용한 이메일이 명하 아이디입니다. 기억나지 않으시면 이메일함에서 명하의 가입 인증 메일을 찾아보세요.','소셜 계정으로 로그인','Google·카카오·네이버로 가입하셨다면 가입할 때 이용한 계정으로 로그인해 주세요.'],
  ['en-US','Find your account','Your MyeongHa account ID is the email you used to sign up. If you have forgotten it, look for MyeongHa’s signup verification email in your inbox.','Sign in with a social account','If you signed up using Google, Kakao or Naver, sign in with the same account you used then.'],
  ['ja-JP','アカウントを探す','登録時のメールアドレスが命河のIDです。思い出せない場合は、受信箱で命河の登録認証メールを探してください。','ソーシャルアカウントでログイン','Google・Kakao・Naverで登録した場合は、登録時に利用したアカウントでログインしてください。'],
  ['zh-CN','找回账号','注册时使用的邮箱就是命河账号。如果忘记了，请在收件箱中查找命河的注册验证邮件。','使用社交账号登录','如果您通过 Google、Kakao 或 Naver 注册，请使用注册时的账号登录。'],
  ['zh-TW','找回帳號','註冊時使用的電子郵件就是命河帳號。如果忘記了，請在收件匣中尋找命河的註冊驗證郵件。','使用社群帳號登入','如果您透過 Google、Kakao 或 Naver 註冊，請使用註冊時的帳號登入。'],
 ])('renders concise ID guidance in %s with no lookup', (lang,title,note,link,socialNote)=>{
   const p=open('https://example.test/recover.html?mode=id&lang='+lang);
   expect(p.document.documentElement.lang).toBe(lang);
   expect(p.nodes.get('recovery-title').textContent).toBe(title);
   expect(p.nodes.get('recovery-note').textContent).toBe(note);
   expect(p.nodes.get('provider-note').hidden).toBe(false);
   expect(p.nodes.get('provider-note').textContent).toBe(socialNote);
   expect(p.nodes.get('id-email-heading').hidden).toBe(false);
   expect(p.nodes.get('id-social-heading').hidden).toBe(false);
   expect(p.nodes.get('id-email-heading').textContent.length).toBeGreaterThan(0);
   expect(p.nodes.get('id-social-heading').textContent.length).toBeGreaterThan(0);
   expect(p.nodes.get('recovery-card').className).toContain('recovery-id-mode');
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
   expect(p.nodes.get('id-email-heading').hidden).toBe(true);
   expect(p.nodes.get('id-social-heading').hidden).toBe(true);
   expect(p.nodes.get('recovery-card').className).not.toContain('recovery-id-mode');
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
