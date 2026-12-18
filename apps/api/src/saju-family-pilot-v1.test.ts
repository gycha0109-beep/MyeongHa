import {describe,it,expect,vi} from 'vitest';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {createSajuFamilyPilotV1,type SajuFamilyPilotPortsV1} from './saju-family-pilot-v1.js';
const owner='11111111-1111-1111-1111-111111111111',other='22222222-2222-2222-2222-222222222222';
const birth='33333333-3333-3333-3333-333333333333',id='44444444-4444-4444-4444-444444444444';
const code='abc'.repeat(14)+'A';
function request(path:string,token:string|null,body?:unknown){
 const headers=new Headers();if(token)headers.set('Authorization','Bearer '+token);
 if(body!==undefined)headers.set('Content-Type','application/json');
 return new Request('https://example.invalid/api/saju/family-pilot/'+path,{headers,method:body===undefined?'GET':'POST',...(body===undefined?{}:{body:JSON.stringify(body)})});
}
const job={readingId:id,productId:'wealth.base',phase:'queued'} as const;
function fixture(){
 const redeem=vi.fn<SajuFamilyPilotPortsV1['store']['redeem']>(async({subjectId})=>subjectId===owner?job:null);
 const read=vi.fn<SajuFamilyPilotPortsV1['store']['read']>(async({subjectId})=>subjectId===owner?{...job,phase:'ready'}:null);
 const issuerAvailable=vi.fn(async()=>true);
 const readArtifact=vi.fn<SajuFamilyPilotPortsV1['readArtifact']>(async()=>({subjectId:owner,readingId:id,productId:'wealth.base',sections:getEditorialProductV2('wealth.base').sections.map(s=>({id:s.id,title:s.title,paragraphs:['stored'],basis:'일을 마무리할 때 강점이 드러난다고 읽었습니다.',evidenceIds:['internal-only'],native:{chart:'do not expose'}}))}));
 const ports={issuerAvailable,store:{redeem,read,canRedeem:async (s:string)=>s===owner},readArtifact,verifiedMember:async(r:Request)=>r.headers.get('Authorization')==='Bearer one'?{subjectId:owner,birthRevisionId:birth}:r.headers.get('Authorization')==='Bearer two'?{subjectId:other,birthRevisionId:birth}:null};
 return {route:createSajuFamilyPilotV1(ports),ports,redeem,readArtifact,issuerAvailable};
}
describe('family pilot: no-payment scoped customer path',()=>{
 it('requires a verified member and the exact pre-bound invite',async()=>{
  const h=fixture();
  expect((await h.route(request('redeem',null,{inviteCode:code})))?.status).toBe(401);
  expect((await h.route(request('redeem','two',{inviteCode:code})))?.status).toBe(404);
  expect((await h.route(request('redeem','one',{inviteCode:code,amountKrw:123})))?.status).toBe(400);
  expect(h.redeem).toHaveBeenCalledTimes(1);
 });
 it('only shows the 0 won action to the invited member while an issuer is ready',async()=>{
  const h=fixture();
  expect((await h.route(request('availability','two')))?.status).toBe(404);
  expect(await (await h.route(request('availability','one')))?.json()).toEqual({amountKrw:0});
  h.issuerAvailable.mockResolvedValue(false);
  expect((await h.route(request('availability','one')))?.status).toBe(404);
 });
 it('uses a hash, the current revision, a real job and a server-owned 0 won amount',async()=>{
  const h=fixture();
  const r=await h.route(request('redeem','one',{inviteCode:code}));
  expect(r?.status).toBe(202);expect(await r?.json()).toEqual({...job,amountKrw:0});
  expect(h.redeem).toHaveBeenCalledWith({subjectId:owner,birthRevisionId:birth,inviteHash:expect.stringMatching(/^[a-f0-9]{64}$/)});
  expect(JSON.stringify(h.redeem.mock.calls)).not.toContain(code);
 });
 it('won’t accept a claim before a live issuer is connected',async()=>{
  const h=fixture();h.issuerAvailable.mockResolvedValue(false);
  expect((await h.route(request('redeem','one',{inviteCode:code})))?.status).toBe(503);
  expect(h.redeem).not.toHaveBeenCalled();
 });
 it('reopens an already-issued report only for the same member, and never caches it',async()=>{
  const h=fixture();const a=await h.route(request('readings/'+id,'two'));
  expect(a?.status).toBe(404);expect(h.readArtifact).not.toHaveBeenCalled();
  for(let i=0;i<2;i++){const r=await h.route(request('readings/'+id,'one'));expect(r?.headers.get('cache-control')).toContain('no-store');expect((await r?.json()).sections).toHaveLength(8);}
  h.readArtifact.mockResolvedValue({subjectId:other,readingId:id,productId:'wealth.base',sections:[]});
  expect((await h.route(request('readings/'+id,'one')))?.status).toBe(503);
 });
 it('returns only customer prose, including a plain basis, and rejects drifted section identity',async()=>{
  const h=fixture();
  const ok=await h.route(request('readings/'+id,'one'));
  expect(ok?.status).toBe(200);
  const view=await ok?.json();
  const s=getEditorialProductV2('wealth.base').sections[0]!;
  expect(view.sections[0]).toEqual({id:s.id,title:s.title,paragraphs:['stored'],basis:'일을 마무리할 때 강점이 드러난다고 읽었습니다.'});
  expect(JSON.stringify(view)).not.toMatch(/evidenceIds|internal-only|do not expose/);
  const original=await h.readArtifact({subjectId:owner,readingId:id,productId:'wealth.base'});
  h.readArtifact.mockResolvedValue(original&&{...original,sections:[{id:'wrong',title:s.title,paragraphs:['stored']},...original.sections.slice(1)]});
  expect((await h.route(request('readings/'+id,'one')))?.status).toBe(503);
 });
 it('downloads only the original same-owner PDF with no caching',async()=>{
  const h=fixture(),bytes=Buffer.from('%PDF-1.7\nexample\n%%EOF\n');
  const bound=await h.readArtifact({subjectId:owner,readingId:id,productId:'wealth.base'});
  expect(bound).not.toBeNull();h.readArtifact.mockResolvedValue({...bound!,pdf:bytes});
  expect((await h.route(request('readings/'+id+'/pdf','two')))?.status).toBe(404);
  expect((await h.route(request('readings/'+id+'/pdf',null)))?.status).toBe(401);
  const view=await (await h.route(request('readings/'+id,'one')))?.json();
  expect(view.pdfAvailable).toBe(true);expect(view.pdf).toBeUndefined();
  const pdf=await h.route(request('readings/'+id+'/pdf','one'));
  expect(pdf?.status).toBe(200);expect(pdf?.headers.get('cache-control')).toContain('no-store');
  expect(pdf?.headers.get('content-type')).toBe('application/pdf');
  expect(Buffer.from(await pdf!.arrayBuffer()).equals(bytes)).toBe(true);
 });
 it('leaves the original paid routes untouched',async()=>{
  const h=fixture();expect(await h.route(new Request('https://example.invalid/api/saju/narrative/checkout',{method:'POST'}))).toBeUndefined();
 });
});
