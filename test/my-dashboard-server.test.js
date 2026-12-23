import {beforeEach,describe,expect,it,vi} from 'vitest';
const h=vi.hoisted(()=>({
 verify:vi.fn(),transaction:vi.fn(),profile:vi.fn(),birth:vi.fn(),query:vi.fn(),
}));
vi.mock('../apps/api/src/production-request-identity-verifier.js',()=>({createProductionRequestIdentityVerifierV1:()=>({verifyRequestIdentity:h.verify})}));
vi.mock('../apps/api/src/production-user-data-runtime-config.js',()=>({parseProductionUserDataRuntimeConfigV1:()=>({})}));
vi.mock('../apps/api/src/postgres-subject-execution.js',()=>({executePostgresSubjectTransactionV1:h.transaction}));
vi.mock('../apps/api/src/current-subject-profile-http.js',()=>({readCurrentSubjectProfileInTransactionV1:h.profile}));
vi.mock('../apps/api/src/current-subject-birth-profile-http.js',()=>({readCurrentSelfBirthInTransactionV1:h.birth}));
import {handleMyAccountRequest} from '../apps/api/src/my-account-http.js';
const subject='d058466a-4fe6-4ca8-9f4b-34253a58ad01';
const account={subjectId:subject,subjectKind:'member',subjectStatus:'active',profile:null};
const history={purchases:[],passes:[],events:[],credits:[],usage:[],hasMore:false};
const client={query:h.query};
const req=()=>new Request('https://myeongha.example/api/me/dashboard');
describe('dashboard single authority transaction',()=>{
 beforeEach(()=>{
  vi.clearAllMocks();h.verify.mockResolvedValue({kind:'member',authUserId:'member'});h.profile.mockResolvedValue(account);h.birth.mockResolvedValue(null);h.query.mockResolvedValue({rows:[{history}]});
  h.transaction.mockImplementation(async({execute})=>execute({resolvedSubject:{subjectId:subject},client}));
 });
 it('shares the existing profile/birth authorities and history within one verified transaction',async()=>{
  const r=await handleMyAccountRequest({request:req(),env:{},pool:{}});
  expect(r.status).toBe(200);expect(r.headers.get('cache-control')).toBe('no-store');expect((await r.json()).data).toEqual({account,birth:{birthProfile:null},history});
  expect(h.verify).toHaveBeenCalledTimes(1);expect(h.transaction).toHaveBeenCalledTimes(1);
  expect(h.profile).toHaveBeenCalledWith(client,subject);expect(h.birth).toHaveBeenCalledWith(client,subject);
  expect(h.query).toHaveBeenCalledWith('select public.qry_my_commerce_history_v1($1::uuid) as history',[subject]);
 });
 it('does not access database when identity is missing',async()=>{
  h.verify.mockResolvedValue(null);const r=await handleMyAccountRequest({request:req(),env:{},pool:{}});expect(r.status).toBe(401);expect(h.transaction).not.toHaveBeenCalled();
 });
 it('does not fetch birth input when subject deletion is pending',async()=>{
  h.profile.mockResolvedValue({...account,subjectStatus:'deletion_pending'});
  const r=await handleMyAccountRequest({request:req(),env:{},pool:{}});expect(r.status).toBe(200);expect(h.birth).not.toHaveBeenCalled();
 });
});
