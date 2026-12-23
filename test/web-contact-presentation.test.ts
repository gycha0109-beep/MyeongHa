import {readFile} from 'node:fs/promises';
import {describe,expect,it} from 'vitest';
import {CONTACT_STATIC_COPY_V1} from '../apps/web/contact-i18n.js';

describe('contact heading presentation',()=>{
 it('uses a genuine break between the two independently localized sentences',async()=>{
  const doc=await readFile(new URL('../apps/web/contact.html',import.meta.url),'utf8');
  const sentences=['서비스 이용 중 궁금하신 점이나 불편한 점을 남겨주세요.','확인 후 입력하신 이메일로 답변드리겠습니다.'];
  expect(doc).toContain(`<p>${sentences[0]}<br>${sentences[1]}</p>`);
  for(const sentence of sentences){const row=CONTACT_STATIC_COPY_V1.find(r=>r[0]===sentence);expect(row).toHaveLength(5);expect(row?.every(s=>s.length>0)).toBe(true)}
 });
 it('sizes the one-line title to the contact column rather than the viewport',async()=>{
  const css=await readFile(new URL('../apps/web/contact.css',import.meta.url),'utf8');
  expect(css).toContain('.contact-intro {container-type:inline-size}');
  expect(css).toMatch(/\.contact-intro > h1 \{[^}]*white-space:nowrap[^}]*cqi/u);
 });
});

it('keeps actual constraints while removing redundant required marks and adding focused errors',async()=>{
 const [doc,js]=await Promise.all([readFile(new URL('../apps/web/contact.html',import.meta.url),'utf8'),readFile(new URL('../apps/web/contact.js',import.meta.url),'utf8')]);
 expect(doc).not.toContain('01 — 문의 접수');
 expect(doc).not.toContain('표시는 필수 입력 항목입니다.');
 expect(doc).not.toContain('<span>*</span>');
 expect(doc).not.toContain('(필수)');
 for(const id of ['contact-category','contact-name','contact-email','contact-subject','contact-message','contact-consent']){
  expect(doc).toMatch(new RegExp(`<(?:input|select|textarea)[^>]*id="${id}"[^>]*required`, 'u'));
 }
 expect(js).toContain("field.setAttribute('aria-invalid', 'true')");
 expect(js).toContain('field.focus({preventScroll:true})');
 expect(js).toContain('if (sending || !validateContactFields()) return;');
 expect(js).toContain('if (form) form.noValidate = true;');
});
