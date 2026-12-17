import {describe,it,expect} from 'vitest';
import {generateKeyPairSync,randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {existsSync} from 'node:fs';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {readVerifiedSpecialistWritingV1} from './saju-customer-prepared-writing-v1.js';
import {executeV3Child,loadPinnedExpertV11V3,v3Trust,v3TemporaryRoot,v3Cleanup,validateV3Selection,V3_INDEXED_LOCAL,EXPERT_V11_V3_REQUEST,type V3Request} from './saju-expert-v11-v3-adapter.js';
describe('indexed local engine integration',()=>{
 it.skipIf(!V3_INDEXED_LOCAL||process.env.MYEONGHA_EXPERT_V11_V3_VALIDATION!=='explicit-local-only')('runs signed business generation with the actual worker child and reopens archival fallback',async()=>{
  const engine=loadPinnedExpertV11V3(),keys=generateKeyPairSync('ed25519'),requestKeys=generateKeyPairSync('ed25519'),trust=v3Trust(keys.publicKey,requestKeys.publicKey);
  const productId='business.base',engineProduct={domain:'business',chapterId:null} as const;
  const q:V3Request={version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',requestId:randomUUID(),attemptId:randomUUID(),requesterRef:'fixture',referenceDateTime:'2026-12-13T00:00:00.000Z',period:{startMonth:{year:2026,month:12},monthCount:12},subject:{personRef:'fixture',birthRevisionId:'fixture',birth:{calendarType:'solar',date:{year:1974,month:2,day:6},time:{known:true,hour:4,minute:30},sexForTraditionalCalculation:'male'}},domains:['business'],chapters:[...getEditorialProductV2(productId).engineIds] as V3Request['chapters']};
  const authorization=engine.authorizeServiceRequest(q,trust,requestKeys.privateKey),root=v3TemporaryRoot(undefined,q);
  try{
   const directory=join(root,'delivery');
   const m=await executeV3Child({operation:'generate',request:q,authorization,directory,editorialProduct:{id:productId,engineProduct}},{trust,engineSigningKey:keys.privateKey,heartbeat:async()=>{}});
   const {archive,delivery}=engine.openStoredServiceArchive(directory);
   expect(engine.verifyServiceReceipt(delivery.receipt,q,trust,authorization)).toBe(true);
   const reader=engine.openServiceDeliveryReader(delivery.receipt,q,trust,authorization,h=>delivery.packets.get(h));
   for(const id of q.chapters)expect(validateV3Selection(q,reader,id).selected.sections).toHaveLength(7);
   expect(m.preparedWriting).toBeDefined();
   const prepared=await readVerifiedSpecialistWritingV1({request:q,authorization,receipt:delivery.receipt,productId,engineProduct},join(root,'editorial-prepared.json'),m.preparedWriting!);
   expect(prepared.identity.source.sourceHash).toBe(delivery.receipt.payload.nativeGraphHash);
   expect(archive.raw.byteLength).toBe(m.rawBytes);
   // Reopen the complete archive through the original independent verification path.
   expect(engine.openVerifiedServiceDelivery(delivery.receipt,delivery.packets,archive,q,trust,authorization)).toBeDefined();
   console.log('INDEXED_ACTUAL_CHILD '+JSON.stringify({peakRssKiB:m.peakRssKiB,generatedMs:m.generatedMs,verifiedMs:m.verifiedMs,rawBytes:m.rawBytes,compressedRawBytes:m.compressedRawBytes,promptBytes:Buffer.byteLength(prepared.prompt.user)+Buffer.byteLength(prepared.prompt.system),packets:m.packets}));
  }finally{v3Cleanup(root);expect(existsSync(root)).toBe(false)}
 },240000);
});
