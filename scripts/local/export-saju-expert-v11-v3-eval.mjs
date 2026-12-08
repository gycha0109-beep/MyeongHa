import { generateKeyPairSync,randomUUID,randomBytes,createHash } from 'node:crypto';
import { mkdirSync,writeFileSync,existsSync } from 'node:fs';
import { join } from 'node:path';
import { consumeExpertV11V3 } from '../../dist/apps/api/src/saju-expert-v11-consumption.js';
import { ExpertV11V3Archive } from '../../dist/apps/api/src/saju-expert-v11-v3-archive.js';
import { executeV3Child,loadPinnedExpertV11V3,v3Trust,v3TemporaryRoot,v3Cleanup,EXPERT_V11_V3_REQUEST,EXPERT_V11_V3_PIN } from '../../dist/apps/api/src/saju-expert-v11-v3-adapter.js';
import { planExpertV11Narrative,writeExpertV11SyntheticNarrative,expertV11NarrativeBindings } from '../../dist/apps/api/src/saju-expert-v11-narrative.js';
import { createSajuNarrativeEnvironmentKeyProviderV1,SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1 as keyEnv } from '../../dist/apps/api/src/saju-narrative-keyring-v1.js';
if(process.env.NODE_ENV==='production'||process.env.MYEONGHA_EXPERT_V11_V3_VALIDATION!=='explicit-local-only'||process.env.MYEONGHA_V3_EVAL_OUTPUT!=='explicit-local-only')throw Error('V3_OFFLINE_SYNTHETIC_EVAL_ONLY');
const out='docs/operations/evidence/saju-expert-v11-v3-final-service-integration-20261204/ai-evaluation',name='wealth.invest-12months.json';
if(existsSync(join(out,name))||existsSync(join(out,'manifest.json')))throw Error('V3_EVAL_ALREADY_EXISTS');
const engine=loadPinnedExpertV11V3(),ek=generateKeyPairSync('ed25519'),rk=generateKeyPairSync('ed25519'),ik=generateKeyPairSync('ed25519');
const trust=v3Trust(ek.publicKey,rk.publicKey),issuer={id:'isolated-myeongha-v3-service',signingKey:ik.privateKey,verificationKey:ik.publicKey};
const archive=new ExpertV11V3Archive(createSajuNarrativeEnvironmentKeyProviderV1({[keyEnv.activeKeyRef]:'synthetic-v3-eval',[keyEnv.keyringJson]:JSON.stringify({'synthetic-v3-eval':randomBytes(32).toString('base64')})}));
const subjectId=randomUUID(),birthRevisionId=randomUUID(),attemptId=randomUUID(),referenceDateTime='2026-12-01T00:00:00.000Z',period={startMonth:{year:2026,month:12},monthCount:12};
const product={domain:'wealth',chapterId:'wealth.invest'},scope={product,binding:{subjectId,birthRevisionId,attemptId,readingId:randomUUID(),grantId:randomUUID(),specialtyId:'wealth',target:{kind:'chapter',chapterId:'wealth.invest'},referenceDateTime,period},purchase:{recordId:randomUUID(),intentId:randomUUID(),receiptId:randomUUID(),editionRef:'synthetic-v3-eval',userId:randomUUID(),counterpartConsentId:null},request:{version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',requestId:randomUUID(),attemptId,requesterRef:subjectId,referenceDateTime,period,subject:{personRef:subjectId,birthRevisionId,birth:{calendarType:'solar',date:{year:1974,month:2,day:6},time:{known:true,hour:4,minute:30},sexForTraditionalCalculation:'male'}},domains:['wealth'],chapters:['wealth.invest']}};
const root=v3TemporaryRoot(),directory=join(root,'delivery'),cache=join(root,'selection'),authorization=engine.authorizeServiceRequest(scope.request,trust,rk.privateKey);
try{
 const metrics=await executeV3Child({operation:'generate',directory,request:scope.request,authorization},{trust,engineSigningKey:ek.privateKey,heartbeat:async()=>{}});
 const ctx={scope,engine,trust,issuer},{header}=await archive.prepare({...ctx,directory,metrics,authorization}),delivery=engine.openStoredServiceDelivery(directory);
 mkdirSync(cache);
 const {value}=await consumeExpertV11V3(ctx,header,cache,async h=>delivery.packets.get(h)),plan=planExpertV11Narrative(value),body=writeExpertV11SyntheticNarrative(value,plan),bindings=expertV11NarrativeBindings(value,plan,body);
 const payload={version:'myeongha-v3-offline-evaluation-v1',synthetic:true,caseId:'wealth.invest-12months',engineCommit:EXPERT_V11_V3_PIN,source:value,bindings,syntheticComparison:body,providerCalls:0,reviewStatus:'not_evaluated'};
 const data=JSON.stringify(payload,null,2),sha256=createHash('sha256').update(data).digest('hex'),result={file:name,sha256,bytes:Buffer.byteLength(data),sourceBytes:Buffer.byteLength(JSON.stringify(value)),syntheticOutputBytes:Buffer.byteLength(JSON.stringify(body)),providerCalls:0,period};
 mkdirSync(out,{recursive:true});writeFileSync(join(out,name),data,{flag:'wx'});writeFileSync(join(out,'manifest.json'),JSON.stringify({syntheticOnly:true,engineCommit:EXPERT_V11_V3_PIN,caseCount:1,cases:[result]},null,2),{flag:'wx'});
 console.log('V3_LONG_EVAL_EXPORTED '+JSON.stringify(result));
}finally{v3Cleanup(root)}
