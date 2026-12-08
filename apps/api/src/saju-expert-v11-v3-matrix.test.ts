import { describe,it,expect } from 'vitest';
import { generateKeyPairSync,randomUUID,randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { SAJU_EXPERT_V11_PRODUCTS } from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import { admitExpertV11Product,consumeExpertV11V3,type ExpertV11Product } from './saju-expert-v11-consumption.js';
import { ExpertV11V3Archive } from './saju-expert-v11-v3-archive.js';
import { executeV3Child,loadPinnedExpertV11V3,v3Trust,v3TemporaryRoot,v3Cleanup,EXPERT_V11_V3_REQUEST,type V3Scope } from './saju-expert-v11-v3-adapter.js';
import { planExpertV11Narrative,writeExpertV11SyntheticNarrative,expertV11NarrativeBindings } from './saju-expert-v11-narrative.js';
import { createSajuNarrativeEnvironmentKeyProviderV1,SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1 as keyEnv } from './saju-narrative-keyring-v1.js';
const enabled=process.env.MYEONGHA_EXPERT_V11_V3_MATRIX==='explicit-local-only';
const products:ExpertV11Product[]=[...new Set(SAJU_EXPERT_V11_PRODUCTS.map(x=>x.domain))].map(domain=>({domain,chapterId:null}));
products.push(...SAJU_EXPERT_V11_PRODUCTS.map(x=>({domain:x.domain,chapterId:x.id})));
describe('isolated V3 real engine product consumption matrix',()=>{
 it('retains exactly nine base and 34 chapter products',()=>{
  expect(products.filter(x=>x.chapterId===null)).toHaveLength(9);
  expect(products.filter(x=>x.chapterId!==null)).toHaveLength(34);
  expect(products.some(x=>x.chapterId==='romance.reunion' as string)).toBe(false);
 });
 it.skipIf(!enabled).each(products)('real signed delivery and synthetic writer $domain / $chapterId',async product=>{
  const engine=loadPinnedExpertV11V3(),ek=generateKeyPairSync('ed25519'),rk=generateKeyPairSync('ed25519'),ik=generateKeyPairSync('ed25519');
  const trust=v3Trust(ek.publicKey,rk.publicKey),issuer={id:'isolated-myeongha-v3-service',signingKey:ik.privateKey,verificationKey:ik.publicKey};
  const key=Buffer.from(randomBytes(32)).toString('base64'),archive=new ExpertV11V3Archive(createSajuNarrativeEnvironmentKeyProviderV1({[keyEnv.activeKeyRef]:'synthetic-matrix',[keyEnv.keyringJson]:JSON.stringify({'synthetic-matrix':key})}));
  const subjectId=randomUUID(),birthRevisionId=randomUUID(),attemptId=randomUUID();
  const period={startMonth:{year:2026,month:12},monthCount:1},referenceDateTime='2026-12-01T00:00:00.000Z';
  const rows=admitExpertV11Product(product);
  const scope:V3Scope={product,binding:{subjectId,birthRevisionId,attemptId,readingId:randomUUID(),grantId:randomUUID(),specialtyId:product.domain,target:product.chapterId===null?{kind:'base'}:{kind:'chapter',chapterId:product.chapterId},referenceDateTime,period},purchase:{recordId:randomUUID(),intentId:randomUUID(),receiptId:randomUUID(),editionRef:'synthetic-matrix',userId:randomUUID(),counterpartConsentId:null},request:{version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',requestId:randomUUID(),attemptId,requesterRef:subjectId,referenceDateTime,period,subject:{personRef:subjectId,birthRevisionId,birth:{calendarType:'solar',date:{year:1974,month:2,day:6},time:{known:true,hour:4,minute:30},sexForTraditionalCalculation:'male'}},domains:[product.domain],chapters:rows.map(x=>x.id)}};
  const authorization=engine.authorizeServiceRequest(scope.request,trust,rk.privateKey),root=v3TemporaryRoot(),directory=join(root,'delivery'),cache=join(root,'selection');
  try{
   const metrics=await executeV3Child({operation:'generate',directory,request:scope.request,authorization},{trust,engineSigningKey:ek.privateKey,heartbeat:async()=>{}});
   const ctx={scope,engine,trust,issuer};
   const {header}=await archive.prepare({...ctx,directory,metrics,authorization});
   const delivery=engine.openStoredServiceDelivery(directory);
   await mkdir(cache);
   const {value,selectedPackets}=await consumeExpertV11V3(ctx,header,cache,async h=>delivery.packets.get(h));
   const plan=planExpertV11Narrative(value),body=writeExpertV11SyntheticNarrative(value,plan);
   expect(expertV11NarrativeBindings(value,plan,body).artifactHash).toMatch(/^[a-f0-9]{64}$/);
   expect(body.authority).toBe('preview_only');
   if(product.chapterId===null)expect(body.sections).toHaveLength(7);
   else expect(value.units.some(x=>x.limits.includes(rows[0]!.limit))).toBe(true);
   console.log('V3_MATRIX_PASS '+JSON.stringify({product,units:value.units.length,evidence:value.evidence.length,states:value.units.map(x=>x.state),selectedPackets,sourceBytes:Buffer.byteLength(JSON.stringify(value)),outputBytes:Buffer.byteLength(JSON.stringify(body)),maxPacketBytes:metrics.maxPacketBytes}));
  }finally{v3Cleanup(root)}
 },240000);
});