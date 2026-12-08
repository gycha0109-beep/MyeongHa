import {describe,it,expect} from 'vitest';
import {generateKeyPairSync,randomUUID} from 'node:crypto';
import {loadPinnedExpertV11,pinnedExpertV11Root,issueExpertV11Isolated,reopenExpertV11Isolated,verifyExpertV11DeliveryForContract,verifyExpertV11Field,expertV11Digest,type ExpertV11Binding} from './saju-expert-v11-service-adapter.js';
import {SAJU_EXPERT_V11_PRODUCTS,SAJU_EXPERT_V11_COMMIT} from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import type {BirthProfileReadResponseV1} from './birth-profile-read.js';
import type {SajuNarrativeGrantResolverV1} from './saju-narrative-grant-resolver-v1.js';
const enabled=process.env.MYEONGHA_EXPERT_V11_VALIDATION==='explicit-local-only';
const fixture=(subjectId:string,kind:'self'|'target',birthDate:string,birthTime:string,sex:'male'|'female')=>({subjectId,profile:{birthProfileId:randomUUID(),profileKind:kind,label:null,archivedAt:null,currentRevision:{revisionId:randomUUID(),revisionNo:1,input:{calendarType:'solar',birthDate,birthTime,timeKnown:true,isLeapMonth:null,sex}},revisions:[]} satisfies BirthProfileReadResponseV1});
describe('Pinned expert V1.1 product policy',()=>{
 it('keeps semantic support separate from official issue and sale',()=>{
  expect(SAJU_EXPERT_V11_PRODUCTS).toHaveLength(34);expect(new Set(SAJU_EXPERT_V11_PRODUCTS.map(x=>x.id)).size).toBe(34);
  expect(new Set(SAJU_EXPERT_V11_PRODUCTS.map(x=>x.domain)).size).toBe(9);
  expect(SAJU_EXPERT_V11_PRODUCTS.filter(x=>x.approval==='existing')).toHaveLength(19);
  expect(SAJU_EXPERT_V11_PRODUCTS.filter(x=>x.approval==='bounded')).toHaveLength(8);
  expect(SAJU_EXPERT_V11_PRODUCTS.every(x=>!x.officialIssueAuthorized&&!x.productReleaseAuthorized)).toBe(true);
  expect(SAJU_EXPERT_V11_PRODUCTS.some(x=>String(x.id)==='romance.reunion')).toBe(false);
 });
});
describe.skipIf(!enabled)('Real pinned engine V1.1 service delivery',()=>{
 const keys=generateKeyPairSync('ed25519'),service=generateKeyPairSync('ed25519');
 const trust={issuer:'saju-engine-synthetic',audience:'myeongha-adapter-synthetic',keyId:'synthetic-test',engineCommit:SAJU_EXPERT_V11_COMMIT,verificationKey:keys.publicKey};
 const issuer={keyId:'isolated-test',verificationKey:service.publicKey,signingKey:service.privateKey};
 const subjectId=randomUUID(),person=fixture(subjectId,'self','1974-02-06','04:30','male'),counterpart=fixture(subjectId,'target','1987-05-29','22:30','female');
 const base={subjectId,readingId:randomUUID(),grantId:randomUUID(),attemptId:randomUUID(),specialtyId:'wealth',target:{kind:'chapter',chapterId:'wealth.invest'},birthRevisionId:person.profile.currentRevision.revisionId,referenceDateTime:'2026-12-01T00:00:00.000Z',period:{startMonth:{year:1986,month:2},monthCount:1}} satisfies ExpertV11Binding;
 let active=true;
 const grants={resolve:async (input)=>active&&input.subjectId===base.subjectId&&input.readingId===base.readingId&&input.originatingGrantId===base.grantId?{grantId:base.grantId,source:'existing_entitlement_grant' as const}:null,resolveBaseGrant:async()=>null,resolveChapterGrant:async()=>null} satisfies SajuNarrativeGrantResolverV1;
 it('generates real selected source, binds exact purchase and rejects altered delivery',async()=>{
  const engine=loadPinnedExpertV11(pinnedExpertV11Root());
  const args={engine,binding:base,person,grants,engineTrust:trust,engineSigningKey:keys.privateKey,issuer};
  const {stored,projection,metrics}=await issueExpertV11Isolated(args);
  expect(projection).toHaveLength(1);expect(projection[0]!.chapter.approval.approval).toBe('bounded');
  expect(projection[0]!.chapter.sections).toHaveLength(7);
  expect(projection[0]!.sources.length).toBeGreaterThan(0);
  const ref=projection[0]!.chapter.panel.claimRefs[0]!;
  const {field,result}=verifyExpertV11Field({engine,stored,trust,signingKey:keys.privateKey,chapterId:'wealth.invest',ref});
  expect(result.metadata.claimId).toBe(ref.claimId);
  expect(result.value).not.toBeUndefined();
  expect(()=>engine.readVerifiedField({...field.receipt,signature:'A'.repeat(86)},h=>field.packets.get(h),stored.delivery.receipt,h=>stored.delivery.packets.get(h),stored.request,trust,'wealth.invest',ref)).toThrow();
  expect(()=>engine.readVerifiedField(field.receipt,()=>undefined,stored.delivery.receipt,h=>stored.delivery.packets.get(h),stored.request,trust,'wealth.invest',ref)).toThrow();
  const invalid=[{...args,stored:{...stored,signature:'A'.repeat(86)}},{...args,binding:{...base,attemptId:randomUUID()},stored},{...args,binding:{...base,birthRevisionId:randomUUID()},stored},{...args,binding:{...base,period:{...base.period,monthCount:12}},stored},{...args,engineTrust:{...trust,engineCommit:'0'.repeat(40)},stored},{...args,issuer:{...issuer,verificationKey:generateKeyPairSync('ed25519').publicKey},stored},{...args,binding:{...base,readingId:randomUUID()},stored},{...args,stored:{...stored,delivery:{...stored.delivery,packets:new Map([...stored.delivery.packets].slice(1))}}}];
  for(const a of invalid)await expect(reopenExpertV11Isolated(a)).rejects.toThrow();
  const packet=new Map(stored.delivery.packets);const first=packet.keys().next().value!;packet.set(first,{...packet.get(first),tampered:true});
  for(const altered of [{...stored,delivery:{...stored.delivery,packets:packet}},{...stored,issue:{...stored.issue,version:'wrong-version'}},{...stored,delivery:{...stored.delivery,receipt:{...stored.delivery.receipt,signature:'A'.repeat(86)}}}])await expect(reopenExpertV11Isolated({...args,stored:altered as typeof stored})).rejects.toThrow();
  expect(()=>engine.readVerifiedField(field.receipt,h=>field.packets.get(h),stored.delivery.receipt,h=>stored.delivery.packets.get(h),stored.request,trust,'wealth.acquire',ref)).toThrow();
  await expect(issueExpertV11Isolated({...args,binding:{...base,target:{kind:'chapter',chapterId:'romance.reunion'},specialtyId:'romance'}})).rejects.toThrow('EXPERT_V11_PRODUCT_UNAVAILABLE');
  active=false;await expect(reopenExpertV11Isolated({...args,stored})).rejects.toThrow('EXPERT_V11_CURRENT_GRANT_REQUIRED');active=true;
  console.log('EXPERT_V11_SELECTED_METRICS',JSON.stringify({...metrics,fieldPackets:field.packets.size,maxFieldPacketBytes:Math.max(...[...field.packets.values()].map(p=>Buffer.byteLength(JSON.stringify(p))))}));
 },180000);
 for(const pair of [false,true])it('verifies all 34 actual '+(pair?'pair':'single')+' selections and 63 base section references',()=>{
  const engine=loadPinnedExpertV11(pinnedExpertV11Root());
  const request={mode:'synthetic_validation' as const,requestId:'synthetic-full-'+(pair?'pair':'single'),referenceDateTime:base.referenceDateTime,period:base.period,subject:{personRef:'synthetic-first',birthRevisionId:'synthetic-revision-first',birth:{calendarType:'solar' as const,date:{year:1974,month:2,day:6},time:{known:true as const,hour:4,minute:30},sexForTraditionalCalculation:'male' as const}},...(pair?{target:{personRef:'synthetic-second',birthRevisionId:'synthetic-revision-second',relationshipContext:'romantic_partner',birth:{calendarType:'solar' as const,date:{year:1987,month:5,day:29},time:{known:true as const,hour:22,minute:30},sexForTraditionalCalculation:'female' as const}}}:{}),chapters:SAJU_EXPERT_V11_PRODUCTS.map(x=>x.id)};
  const r=verifyExpertV11DeliveryForContract(engine,request,trust,keys.privateKey);
  expect(r.chapters).toHaveLength(34);
  const sections=new Set(r.chapters.flatMap(x=>x.chapter.sections.filter(s=>s.sourceFields.length+s.contextRefs.length>0||s.limits.some(l=>l.limit.length>0&&l.claimRefs.length>0)).map(s=>s.domainId+':'+s.sectionId)));
  expect(sections.size).toBe(63);
  expect(r.chapters.filter(c=>c.chapter.approval.approval==='bounded')).toHaveLength(8);
  console.log('EXPERT_V11_ALL',JSON.stringify({pair,chapters:r.chapters.map(x=>({id:x.chapter.chapterId,approval:x.chapter.approval.approval,meaningState:x.chapter.panel.meaningState,refs:x.sources.length,sections:x.chapter.sections.map(s=>({id:s.sectionId,state:s.state,refs:s.sourceFields.length+s.contextRefs.length}))})),baseSections:sections.size,generatedMs:r.generatedMs,verifiedMs:r.verifiedMs,archiveBytes:r.archive.raw.length,packets:r.delivery.packets.size,maxPacketBytes:Math.max(...[...r.delivery.packets.values()].map(p=>Buffer.byteLength(JSON.stringify(p)))),maxRssKiB:process.resourceUsage().maxRSS}));
 },180000);
});
