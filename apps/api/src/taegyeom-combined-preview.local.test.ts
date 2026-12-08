import {it,expect} from 'vitest';
import {randomUUID,generateKeyPairSync} from 'node:crypto';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {getSajuNarrativeCharacterPolicyV1} from '../../../packages/domain/src/saju-narrative-product-policy-v1.js';
import {loadPinnedExpertV11V3,v3Trust,executeV3Child,v3TemporaryRoot,v3Cleanup,EXPERT_V11_V3_REQUEST,type V3Request} from './saju-expert-v11-v3-adapter.js';
import type {ChapterId} from './saju-expert-v11-service-adapter.js';
import {assembleEditorialPlanV2} from './saju-expert-v11-editorial-plan-v2.js';
import {projectCustomerBusinessPartnerSourceV1,BUSINESS_PARTNER_ROLES} from './saju-customer-independent-reading-source-v1.js';
it.skipIf(process.env.MYEONGHA_CHARACTER_PREVIEW_REAL !== 'explicit-local-only')('exports actual matching base and partner readings',async()=>{
 const subject={personRef:'business-a',birth:{calendarType:'solar' as const,date:{year:1971,month:1,day:31},time:{known:true as const,hour:9,minute:30},sexForTraditionalCalculation:'male' as const}};
 const target={personRef:'business-b',birth:{calendarType:'solar' as const,date:{year:1986,month:1,day:13},time:{known:true as const,hour:5,minute:30},sexForTraditionalCalculation:'female' as const}};
 const period={startMonth:{year:2026,month:12},monthCount:12},referenceDateTime='2026-12-01T00:00:00.000Z';
 const p=getEditorialProductV2('business.base'),engine=loadPinnedExpertV11V3(),ek=generateKeyPairSync('ed25519'),rk=generateKeyPairSync('ed25519'),trust=v3Trust(ek.publicKey,rk.publicKey);
 const request:V3Request={version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',requestId:randomUUID(),attemptId:randomUUID(),requesterRef:'taegyeom-synthetic-preview',referenceDateTime,period,subject:{...subject,birthRevisionId:randomUUID()},domains:['business'],chapters:[...p.engineIds] as ChapterId[]};
 const auth=engine.authorizeServiceRequest(request,trust,rk.privateKey),root=v3TemporaryRoot(),directory=join(root,'delivery');
 const outputDirectory=process.env.MYEONGHA_CHARACTER_PREVIEW_OUTPUT;
 if(!outputDirectory)throw Error('MYEONGHA_CHARACTER_PREVIEW_OUTPUT_REQUIRED');
 const out=join(outputDirectory,'taegyeom-combined-20261209');
 try{
 const pair=projectCustomerBusinessPartnerSourceV1({subject,target,period,referenceDateTime,requestId:randomUUID(),roles:[{personRef:subject.personRef,roles:BUSINESS_PARTNER_ROLES},{personRef:target.personRef,roles:BUSINESS_PARTNER_ROLES}],resourceArrangement:'shared'});
 writeFileSync(out+'-pair.json',JSON.stringify(pair),'utf8');
 console.log('PAIR_EXPORTED');
 await executeV3Child({operation:'generate',directory,request,authorization:auth},{trust,engineSigningKey:ek.privateKey,heartbeat:async()=>{}});
 const {archive,delivery}=engine.openStoredServiceArchive(directory);
 const reader=engine.openVerifiedServiceDelivery(delivery.receipt,delivery.packets,archive,request,trust,auth);
 const base=assembleEditorialPlanV2(p,{domain:'business',chapterId:null},request,delivery.receipt.payload.nativeGraphHash,reader);
 expect(base.sections.length+pair.sections.length).toBe(13);
 writeFileSync(out+'-base.json',JSON.stringify({base,frames:reader.periodFrames('subject'),character:getSajuNarrativeCharacterPolicyV1('business'),subject,target,period}),'utf8');
 console.log('BASE_EXPORTED '+JSON.stringify(base.coverageSummary));
 }finally{v3Cleanup(root)}
},600000);

