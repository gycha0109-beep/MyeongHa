import {describe,it,expect} from 'vitest';
import {memberZeroIssuerDbLoginV1} from './production-saju-member-zero-job-main-v1.js';
describe('ordinary member issuer database login',()=>{
 it('uses the exact existing Supabase session-pooler tenant login',()=>{
  expect(memberZeroIssuerDbLoginV1('aws-0-ap-southeast-1.pooler.supabase.com')).toBe('myeongha_family_pilot_issuer_v1.cnsfpcdiyofqvhpcegfc');
 });
 it('retains the direct role and refuses an unapproved pooler',()=>{
  expect(memberZeroIssuerDbLoginV1('db.cnsfpcdiyofqvhpcegfc.supabase.co')).toBe('myeongha_family_pilot_issuer_v1');
  expect(()=>memberZeroIssuerDbLoginV1('aws-0-ap-northeast-2.pooler.supabase.com')).toThrow('FAMILY_PILOT_JOB_CONFIGURATION');
 });
});
