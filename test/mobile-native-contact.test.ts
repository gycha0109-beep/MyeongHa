import {describe,it,expect,vi} from 'vitest';
import {sendMobileContact,validateContact} from '../apps/mobile/src/features/my/mobile-contact-service.js';
const valid={category:'service',name:'테스트',email:'test@example.com',subject:'테스트 문의',message:'실제 메일은 발송하지 않는 단위 테스트입니다.',consent:true};
const id='11111111-1111-4111-8111-111111111111';
describe('mobile native contact',()=>{
 it('requires consent, correct email and supported category',()=>{
  expect(validateContact(valid)).toBeNull();
  expect(validateContact({...valid,consent:false})).not.toBeNull();
  expect(validateContact({...valid,email:'invalid'})).not.toBeNull();
  expect(validateContact({...valid,category:'wrong'})).not.toBeNull();
 });
 it('sends the existing authenticated endpoint contract, accepts only confirmed SENT',async()=>{
  const req=vi.fn(async()=>Response.json({ok:true,code:'SENT'},{status:200}));
  expect((await sendMobileContact('https://example.invalid','test-bearer',valid,id,req as typeof fetch)).sent).toBe(true);
  expect(req).toHaveBeenCalledWith('https://example.invalid/api/contact',expect.objectContaining({method:'POST',body:expect.stringContaining(id)}));
  const no=vi.fn(async()=>Response.json({ok:true,code:'ACCEPTED'},{status:200}));
  expect((await sendMobileContact('https://example.invalid','test-bearer',valid,id,no as typeof fetch)).sent).toBe(false);
 });
 it('never sends invalid details; preserves retry status',async()=>{
  const req=vi.fn(async()=>Response.json({ok:false,code:'MAIL_DELIVERY_FAILED'},{status:502}));
  expect((await sendMobileContact('https://example.invalid','test-bearer',{...valid,consent:false},id,req as typeof fetch)).sent).toBe(false);
  expect(req).not.toHaveBeenCalled();
  expect((await sendMobileContact('https://example.invalid','test-bearer',valid,id,req as typeof fetch)).sent).toBe(false);
 });
});
