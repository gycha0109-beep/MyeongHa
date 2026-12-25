import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import {expect,it} from 'vitest';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {createSajuMemberZeroIssuerJobV1,readMemberZeroCheckoutPromptV1} from './saju-member-zero-issuer-job-v1.js';
import {FAMILY_PILOT_ENGINE_SIGNING_DOMAIN_V1,FAMILY_PILOT_RELEASE_SIGNING_DOMAIN_V1,familyPilotProofDigestV1} from './saju-family-pilot-prepared-proof-v1.js';
const engine=generateKeyPairSync('ed25519'),release=generateKeyPairSync('ed25519');
const now=Date.UTC(2026,11,18,14);
const subjectId='33333333-2222-4222-8222-333333333333',readingId='44444444-2222-4222-8222-444444444444',attemptId='55555555-2222-4222-8222-555555555555',birthRevisionId='66666666-2222-4222-8222-666666666666',productId='wealth.base' as const;
const product=getEditorialProductV2(productId), sourceHash='a'.repeat(64), sourceRef='b'.repeat(64);
const lease={subjectId,readingId,attemptId,birthRevisionId,productId};
const trust={audience:'myeongha-member-zero-live-v1',releaseRef:'member-zero-v1:'+readingId,engineCommit:'c'.repeat(40),engineVersion:'candidate-1',engine:{issuer:'engine-live',keyId:'engine-1',verificationKey:engine.publicKey},release:{issuer:'business-release',keyId:'release-1',verificationKey:release.publicKey}};
const wire={version:'myeongha-family-pilot-approved-source-v1',productId,system:'쉬운 말로 작성하세요.',user:JSON.stringify({product:{id:productId},scope:'single',period:{monthCount:12},sections:product.sections.map(s=>({id:s.id,evidenceIds:['E1']}))}),chapters:product.sections.map(s=>({id:s.id,references:[['E1',[sourceRef]]]}))};
const sample=Buffer.from(JSON.stringify(wire));
const hash=(x:Uint8Array)=>createHash('sha256').update(x).digest('hex');
const envelope=(p:Record<string,unknown>,domain:string,key:typeof engine.privateKey)=>({payload:p,signature:sign(null,Buffer.from(domain+familyPilotProofDigestV1(p)),key).toString('base64url')});
function source(input:Uint8Array,changeAttempt=false){
 const bindingHash=familyPilotProofDigestV1({...lease,attemptId:changeAttempt?'77777777-2222-4222-8222-777777777777':attemptId,sourceRequestHash:hash(input)});
 const common={purpose:'owner-only-zero-krw-pilot',audience:trust.audience,releaseRef:trust.releaseRef,bindingHash,issuedAtMs:now,expiresAtMs:now+240000};
 const e=envelope({...common,version:'saju-family-pilot-engine-proof-v1',issuer:trust.engine.issuer,keyId:trust.engine.keyId,engineCommit:trust.engineCommit,engineVersion:trust.engineVersion,nativeSourceHash:sourceHash,preparedSourceHash:hash(sample)},FAMILY_PILOT_ENGINE_SIGNING_DOMAIN_V1,engine.privateKey);
 const r=envelope({...common,version:'saju-family-pilot-release-proof-v1',issuer:trust.release.issuer,keyId:trust.release.keyId,engineProofHash:familyPilotProofDigestV1({payloadDigest:familyPilotProofDigestV1(e.payload),signature:e.signature}),amountKrw:0,maxRecipients:1,maySell:false,mayPublish:false},FAMILY_PILOT_RELEASE_SIGNING_DOMAIN_V1,release.privateKey);
 return {preparedSourceBytes:sample,engineProof:e,releaseProof:r};
}
function setup(wrong=false,pdf=Buffer.from('%PDF-1.7\nfixture\n%%EOF\n'),budget=70000,reportLocale?:'en-US'){
 const keys={getKey:async()=>({keyRef:'member-zero-key',keyBytes:new Uint8Array(32).fill(2)})};
 let count=0,calls=0,held=0;let encrypted:string|undefined;
 const job=createSajuMemberZeroIssuerJobV1({
  claimOne:async()=>count++===0?{...lease,releaseRef:trust.releaseRef,providerBudgetMicroUsd:budget,...(reportLocale?{reportLocale}:{})}:null,
  trust,now:()=>now,fetchSignedSource:async(_,bytes)=>source(bytes,wrong),
  readExactLeasedBirth:async()=>({calendarType:'solar',birthDate:'1990-02-03',birthTime:null,timeKnown:false,isLeapMonth:null,sex:null}),
  providerForBudget:(limit,timeoutMs)=>async({user,system})=>{calls++;if(reportLocale){expect(JSON.parse(user).reportLocale).toBe(reportLocale);expect(system).toContain('English');}expect(limit).toBe(70000);expect(timeoutMs).toBe(225000);expect(user).not.toContain('1990-02-03');return {sections:product.sections.map(s=>({id:s.id,summary:'먼저 순서를 잡으세요.',keyPoint:'쓴 만큼을 먼저 정리하세요.',reflectionQuestion:'최근엔 어떤 선택을 하셨나요?',paragraphs:['들어온 돈과 남은 돈을 따로 보세요.'],evidenceIds:['E1']}))};},
  keyProvider:keys,renderPdf:async(_,timing)=>{expect(timing.reportLocale).toBe(reportLocale??'ko-KR');return pdf;},
  persist:async(_,x)=>{encrypted=JSON.stringify(x.encrypted);return true;},
  hold:async()=>{held++;},
 });
 return {job,keys,get stats(){return {calls,held,stored:encrypted};}};
}
it('issues one encrypted reading on two valid production proofs and never takes a second claim',async()=>{
 const x=setup();expect(await x.job()).toBe('ready');expect(await x.job()).toBe('idle');
 expect(x.stats.calls).toBe(1);expect(x.stats.held).toBe(0);
 expect(x.stats.stored).toContain('"ciphertextBase64"');expect(x.stats.stored).not.toContain('들어온 돈');
});
it('does not call the model when an otherwise authentic proof is bound to another attempt',async()=>{
 const x=setup(true);expect(await x.job()).toBe('held');expect(x.stats).toEqual({calls:0,held:1,stored:undefined});
});
it('does not accept missing chapter evidence references or a different product',()=>{
 expect(()=>readMemberZeroCheckoutPromptV1(Buffer.from(JSON.stringify({...wire,chapters:wire.chapters.slice(1)})),lease)).toThrow('FAMILY_PILOT_SOURCE_REJECTED');
 expect(()=>readMemberZeroCheckoutPromptV1(Buffer.from(JSON.stringify({...wire,productId:'romance.base'})),lease)).toThrow('FAMILY_PILOT_SOURCE_REJECTED');
});

it('holds invalid PDF and rejects a budget beyond the hard maximum',async()=>{
 const x=setup(false,Buffer.from('not pdf'));expect(await x.job()).toBe('held');expect(x.stats.stored).toBeUndefined();
 const y=setup(false,undefined,251000);expect(await y.job()).toBe('held');expect(y.stats.calls).toBe(0);
});

it('uses the immutable English checkout language through provider and PDF rendering',async()=>{const x=setup(false,undefined,70000,'en-US');expect(await x.job()).toBe('ready');expect(x.stats.calls).toBe(1);});
