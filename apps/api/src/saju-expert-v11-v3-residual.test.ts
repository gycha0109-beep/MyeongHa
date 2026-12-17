import {describe,it,expect,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {SAJU_EXPERT_V11_PRODUCTS} from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import {expertV11Digest,type FieldRef} from './saju-expert-v11-service-adapter.js';
import {assertV3ProjectedRoleBindings,type V3ProjectedSource} from './saju-expert-v11-v3-consumption.js';
import {v3PeriodPolicy,EXPERT_V11_V3_VERSION} from './saju-expert-v11-v3-adapter.js';
import {createExpertV11VersionedHttp} from './saju-expert-v11-versioned-http.js';
type Source=Parameters<typeof assertV3ProjectedRoleBindings>[0];
function paired():Source{
 const charts=([
  {role:'subject',personRef:'a',birthRevisionId:'revision-a',snapshotId:'snapshot-a',calculationHash:'a'.repeat(64),birthTimeKnown:true},
  {role:'target',personRef:'b',birthRevisionId:'revision-b',snapshotId:'snapshot-b',calculationHash:'b'.repeat(64),birthTimeKnown:true}
 ] as const).map(x=>({...x}));
 const archiveHash='c'.repeat(64);
 const evidence=charts.map(person=>{
  const ref:FieldRef={role:person.role,claimId:'same-claim-label',path:['value'],nativeClaimIndex:0,tokenHash:'d'.repeat(64),metadataHash:'e'.repeat(64)};
  return {id:expertV11Digest(ref),ref,archiveHash,person,claimType:'fixture',scenarioRef:null,state:'withheld',polarity:null,subject:null,predicate:null,methodology:null,sourceRefs:[],factRefs:[],rules:[],upstreamClaimRefs:[]};
 });
 const units:V3ProjectedSource['units']=[
  {id:'subject',title:'subject',perspective:'subject',origin:'chapter',state:'conditional',sourceState:'conditional',reason:null,evidenceIds:[evidence[0]!.id],unitRefs:[],limits:[],sourceText:[]},
  {id:'pair',title:'pair',perspective:'pair',origin:'chapter',state:'withheld',sourceState:'withheld',reason:null,evidenceIds:evidence.map(x=>x.id),unitRefs:[],limits:[],sourceText:[]},
  ...(['subject_to_target','target_to_subject'] as const).map((perspective,i)=>({id:perspective,title:perspective,perspective,origin:'chapter',state:'withheld' as const,sourceState:'withheld',reason:'independent direction not established',evidenceIds:[evidence[i]!.id],unitRefs:[],limits:[],sourceText:[]}))
 ];
 return {scope:'pair',charts,evidence,units,archiveHash};
}
describe('v3 residual role isolation',()=>{
 it('keeps the same claim label on two distinct birth revisions separate',()=>{const s=paired();expect(s.evidence[0]!.id).not.toEqual(s.evidence[1]!.id);expect(()=>assertV3ProjectedRoleBindings(s)).not.toThrow()});
 it.each([0,2,3])('rejects cross-person evidence in unit %s',i=>{
  const s=paired();s.units[i]!.evidenceIds=[s.evidence[i===3?0:1]!.id];expect(()=>assertV3ProjectedRoleBindings(s)).toThrow('EXPERT_V11_V3_CROSS_ROLE');
 });
 it('rejects a reference with another birth revision or snapshot',()=>{
  const s=paired();s.evidence[1]!.person={...s.charts[0]!};expect(()=>assertV3ProjectedRoleBindings(s)).toThrow('EXPERT_V11_V3_ROLE_EVIDENCE');
 });
 it('rejects fabricated established directional judgment and lost direction',()=>{
  const s=paired();s.units[2]!.state='established';expect(()=>assertV3ProjectedRoleBindings(s)).toThrow('EXPERT_V11_V3_DIRECTION_UNSUPPORTED');
  const t=paired();t.units.pop();expect(()=>assertV3ProjectedRoleBindings(t)).toThrow('EXPERT_V11_V3_DIRECTION_MISSING');
 });
 it('allows distinct people with the same calculated snapshot',()=>{const s=paired();s.charts[1]!.snapshotId=s.charts[0]!.snapshotId;s.evidence[1]!.person=s.charts[1]!;expect(()=>assertV3ProjectedRoleBindings(s)).not.toThrow()});
 it('rejects the duplicate chart revision even when other chart fields differ',()=>{
  const s=paired();s.charts[1]!.birthRevisionId=s.charts[0]!.birthRevisionId;expect(()=>assertV3ProjectedRoleBindings(s)).toThrow('EXPERT_V11_V3_ROLE_CHARTS');
 });
});
it('keeps production disabled for all 43 single products and allowed pair contexts across period candidates',()=>{
 const rows=[...SAJU_EXPERT_V11_PRODUCTS.map(({domain,id})=>({domain,chapterId:id})),...[...new Set(SAJU_EXPERT_V11_PRODUCTS.map(x=>x.domain))].map(domain=>({domain,chapterId:null}))];
 const durations=[1,3,6,12,36,60,120];
 let n=0;
 for(const product of rows)for(const months of durations){
  const policy=v3PeriodPolicy(product,undefined,months);
  expect(policy.productionAllowed).toBe(false);expect(policy.maySell).toBe(false);
  expect(policy.isolatedCandidate).toBe(months===1||product.chapterId==='wealth.invest'||product.chapterId===null&&months===12);n++;
 }
 for(const [domain,chapterId,context] of [['business','business.partner','colleague'],['romance','romance.develop','romantic_partner'],['romance','romance.develop','married_couple'],['marriage','marriage.conjugal','married_couple']] as const)for(const months of durations){
  const p=v3PeriodPolicy({domain,chapterId},context,months);expect(p.productionAllowed||p.maySell).toBe(false);expect(p.isolatedCandidate).toBe(months===1||chapterId==='marriage.conjugal'&&[12,36,60,120].includes(months));n++;
 }
 expect(n).toBe(329);
});
describe('v3 mixed record routing contract (stubbed database only)',()=>{
 const owner={userId:randomUUID(),subjectId:randomUUID()},id=randomUUID(),readingId=randomUUID(),grantId=randomUUID();
 const endpoint='http://127.0.0.1/isolated/expert-v11/jobs';
 function setup(version:string|null|undefined){
  const c={query:vi.fn(async(sql:string)=>({rows:sql.includes('set_config')?[]:version===undefined?[]:[{version}]}))};
  const v2={enqueue:vi.fn(async()=>({jobId:id,state:'ready'})),owned:vi.fn(async()=>({job:{state:'ready'}}))};
  const v3={enqueue:vi.fn(async()=>({jobId:id,state:'queued'})),owned:vi.fn(async()=>({job:{state:'ready'}})),transaction:vi.fn(async(fn:(client:unknown)=>Promise<unknown>)=>fn(c))};
  const v2Reader={read:vi.fn(async()=>({version:'historical-v2'}))},v3Reader={read:vi.fn(async()=>({version:'v3'}))};
  const authenticate=vi.fn(async()=>owner);
  const http=createExpertV11VersionedHttp({v2:v2 as never,v3:v3 as never,v2Reader:v2Reader as never,v3Reader:v3Reader as never,authenticate});
  return {http,v2,v3,v2Reader,v3Reader,authenticate};
 }
 it('reads old v2 without a v3 regeneration, and routes existing v3 to v3 only',async()=>{
  vi.stubEnv('MYEONGHA_EXPERT_V11_DB','explicit-local-only');
  try{
   const a=setup(null),b=setup(EXPERT_V11_V3_VERSION);
   expect(await(await a.http(new Request(endpoint+'/'+id+'/reader'))).json()).toEqual({version:'historical-v2'});
   expect(a.v3Reader.read).not.toHaveBeenCalled();expect(a.v3.enqueue).not.toHaveBeenCalled();
   expect(await(await b.http(new Request(endpoint+'/'+id+'/reader'))).json()).toEqual({version:'v3'});
   expect(b.v2Reader.read).not.toHaveBeenCalled();
  }finally{vi.unstubAllEnvs()}
 });
 it('new jobs use v3, old grant stays v2, client downgrade is rejected',async()=>{
  vi.stubEnv('MYEONGHA_EXPERT_V11_DB','explicit-local-only');
  try{
   const old=setup(null),fresh=setup(undefined);
   const post=(x:Record<string,unknown>)=>new Request(endpoint,{method:'POST',body:JSON.stringify({readingId,grantId,...x})});
   expect((await old.http(post({}))).status).toBe(202);expect(old.v2.enqueue).toHaveBeenCalledTimes(1);expect(old.v3.enqueue).not.toHaveBeenCalled();
   expect((await fresh.http(post({}))).status).toBe(202);expect(fresh.v3.enqueue).toHaveBeenCalledWith(owner,expect.objectContaining({deliveryVersion:EXPERT_V11_V3_VERSION}));
   expect((await fresh.http(post({deliveryVersion:'v2'}))).status).toBe(400);expect(fresh.v3.enqueue).toHaveBeenCalledTimes(1);
  }finally{vi.unstubAllEnvs()}
 });
 it('unknown record and production are rejected without reading or generating',async()=>{
  vi.stubEnv('MYEONGHA_EXPERT_V11_DB','explicit-local-only');
  try{
   const a=setup('unknown');
   expect((await a.http(new Request(endpoint+'/'+id+'/reader'))).status).toBe(404);
   expect(a.v2Reader.read).not.toHaveBeenCalled();expect(a.v3Reader.read).not.toHaveBeenCalled();
   vi.stubEnv('NODE_ENV','production');const b=setup(null);
   expect((await b.http(new Request(endpoint+'/'+id+'/reader'))).status).toBe(503);expect(b.authenticate).not.toHaveBeenCalled();expect(b.v3.transaction).not.toHaveBeenCalled();
  }finally{vi.unstubAllEnvs()}
 });
});
