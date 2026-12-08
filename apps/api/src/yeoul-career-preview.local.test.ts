import {it,expect} from 'vitest';
import {randomUUID,generateKeyPairSync} from 'node:crypto';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {getSajuNarrativeCharacterPolicyV1} from '../../../packages/domain/src/saju-narrative-product-policy-v1.js';
import {loadPinnedExpertV11V3,v3Trust,executeV3Child,v3TemporaryRoot,v3Cleanup,EXPERT_V11_V3_REQUEST,type V3Request} from './saju-expert-v11-v3-adapter.js';
import type {ChapterId} from './saju-expert-v11-service-adapter.js';
import {assembleEditorialPlanV2} from './saju-expert-v11-editorial-plan-v2.js';
it.skipIf(process.env.MYEONGHA_CHARACTER_PREVIEW_REAL !== 'explicit-local-only')('exports actual career reading',async()=>{
 const subject={personRef:'business-a',birth:{calendarType:'solar' as const,date:{year:1971,month:1,day:31},time:{known:true as const,hour:9,minute:30},sexForTraditionalCalculation:'male' as const}};
 const period={startMonth:{year:2026,month:12},monthCount:12},referenceDateTime='2026-12-01T00:00:00.000Z';
 const p=getEditorialProductV2('career.base'),engine=loadPinnedExpertV11V3(),ek=generateKeyPairSync('ed25519'),rk=generateKeyPairSync('ed25519'),trust=v3Trust(ek.publicKey,rk.publicKey);
 const request:V3Request={version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',requestId:randomUUID(),attemptId:randomUUID(),requesterRef:'yeoul-synthetic-preview',referenceDateTime,period,subject:{...subject,birthRevisionId:randomUUID()},domains:['career'],chapters:[...p.engineIds] as ChapterId[]};
 const auth=engine.authorizeServiceRequest(request,trust,rk.privateKey),root=v3TemporaryRoot(),directory=join(root,'delivery');
 const outputDirectory=process.env.MYEONGHA_CHARACTER_PREVIEW_OUTPUT;
 if(!outputDirectory)throw Error('MYEONGHA_CHARACTER_PREVIEW_OUTPUT_REQUIRED');
 const out=join(outputDirectory,'yeoul-career-20261209');
 try{
 await executeV3Child({operation:'generate',directory,request,authorization:auth},{trust,engineSigningKey:ek.privateKey,heartbeat:async()=>{}});
 const {archive,delivery}=engine.openStoredServiceArchive(directory);
 const reader=engine.openVerifiedServiceDelivery(delivery.receipt,delivery.packets,archive,request,trust,auth);
 const base=assembleEditorialPlanV2(p,{domain:'career',chapterId:null},request,delivery.receipt.payload.nativeGraphHash,reader);
 expect(base.sections.length).toBe(8);
 writeFileSync(out+'-base.json',JSON.stringify({base,frames:reader.periodFrames('subject'),character:getSajuNarrativeCharacterPolicyV1('career'),subject,period}),'utf8');
 console.log('BASE_EXPORTED '+JSON.stringify(base.coverageSummary));
 }finally{v3Cleanup(root)}
},600000);

