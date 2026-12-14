import {randomUUID,generateKeyPairSync} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {getEditorialProductV2} from '../dist/packages/domain/src/saju-editorial-products-v2.js';
import {loadPinnedExpertV11V3,v3Trust,executeV3Child,v3TemporaryRoot,v3Cleanup,EXPERT_V11_V3_REQUEST} from '../dist/apps/api/src/saju-expert-v11-v3-adapter.js';
import {assembleEditorialPlanV2} from '../dist/apps/api/src/saju-expert-v11-editorial-plan-v2.js';
import {projectCustomerSpecialistPlanV1} from '../dist/apps/api/src/saju-customer-reading-source-v1.js';
const id=process.env.MYEONGHA_BATCH_PRODUCT,output=process.env.MYEONGHA_BATCH_OUTPUT;
if(process.env.MYEONGHA_BATCH_PREVIEW!=='explicit-synthetic-only'||!['wealth.base','business.base','career.base','academic.base','romance.base','marriage.base','family.base','health.base'].includes(id)||!output)throw Error('SYNTHETIC_BATCH_SCOPE');
const p=getEditorialProductV2(id);
const birth={calendarType:'solar',date:{year:1974,month:2,day:6},time:{known:true,hour:4,minute:30},sexForTraditionalCalculation:'male'};
const request={version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',requestId:randomUUID(),attemptId:randomUUID(),requesterRef:'eight-base-synthetic-preview',referenceDateTime:'2026-12-14T22:33:35.231Z',period:{startMonth:{year:2026,month:12},monthCount:12},subject:{personRef:'synthetic-base-a',birthRevisionId:randomUUID(),birth},domains:[p.domain],chapters:[...p.engineIds]};
const engine=loadPinnedExpertV11V3(),ek=generateKeyPairSync('ed25519'),rk=generateKeyPairSync('ed25519'),trust=v3Trust(ek.publicKey,rk.publicKey),authorization=engine.authorizeServiceRequest(request,trust,rk.privateKey);
const root=v3TemporaryRoot(undefined,request),directory=join(root,'delivery');
try{
 await executeV3Child({operation:'generate',directory,request,authorization},{trust,engineSigningKey:ek.privateKey,heartbeat:async()=>{}});
 const {archive,delivery}=engine.openStoredServiceArchive(directory);
 if(!engine.verifyServiceReceipt(delivery.receipt,request,trust,authorization))throw Error('SOURCE_VERIFICATION');
 const reader=engine.openVerifiedServiceDelivery(delivery.receipt,delivery.packets,archive,request,trust,authorization);
 const plan=assembleEditorialPlanV2(p,{domain:p.domain,chapterId:null},request,delivery.receipt.payload.nativeGraphHash,reader);
 const source=projectCustomerSpecialistPlanV1(plan,'single');
 mkdirSync(output,{recursive:true});
 const bytes=gzipSync(JSON.stringify(source),{level:6});
 writeFileSync(join(output,id+'.json.gz'),bytes);
 console.log('VERIFIED_SOURCE_READY',id,bytes.length);
}finally{v3Cleanup(root);}
