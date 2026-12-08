import {it,expect} from 'vitest';
import {randomUUID,generateKeyPairSync} from 'node:crypto';
import {join} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {buildCustomerCharacterFirstPreviewV1} from './saju-customer-character-writing-v1.js';
import {loadPinnedExpertV11V3,v3Trust,executeV3Child,v3TemporaryRoot,v3Cleanup,EXPERT_V11_V3_REQUEST,type V3Request} from './saju-expert-v11-v3-adapter.js';
import type {ChapterId} from './saju-expert-v11-service-adapter.js';
import {assembleEditorialPlanV2} from './saju-expert-v11-editorial-plan-v2.js';
import type {projectCustomerReadingSourceV1} from './saju-customer-reading-source-v1.js';

it.skipIf(process.env.MYEONGHA_NINE_BASE_PREVIEW!=='explicit-ci-only')('exports verified evidence and character prompt for one base product',async()=>{
 const id=process.env.MYEONGHA_NINE_BASE_PRODUCT;
 const output=process.env.MYEONGHA_NINE_BASE_OUTPUT;
 if(!id||!output)throw Error('PREVIEW_INPUT_REQUIRED');
 const p=getEditorialProductV2(id);
 if(p.kind!=='base'||p.route!=='specialist'||!p.domain)throw Error('BASE_PRODUCT_REQUIRED');
 const birth={calendarType:'solar' as const,date:{year:1971,month:1,day:31},time:{known:true as const,hour:9,minute:30},sexForTraditionalCalculation:'male' as const};
 const engine=loadPinnedExpertV11V3(),ek=generateKeyPairSync('ed25519'),rk=generateKeyPairSync('ed25519'),trust=v3Trust(ek.publicKey,rk.publicKey);
 const request:V3Request={version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',requestId:randomUUID(),attemptId:randomUUID(),requesterRef:'nine-base-synthetic-preview',referenceDateTime:'2026-12-01T00:00:00.000Z',period:{startMonth:{year:2026,month:12},monthCount:12},subject:{personRef:'synthetic-base-a',birthRevisionId:randomUUID(),birth},domains:[p.domain as V3Request['domains'][number]],chapters:[...p.engineIds] as ChapterId[]};
 const auth=engine.authorizeServiceRequest(request,trust,rk.privateKey);
 const root=v3TemporaryRoot(),directory=join(root,'delivery');
 try{
  await executeV3Child({operation:'generate',directory,request,authorization:auth},{trust,engineSigningKey:ek.privateKey,heartbeat:async()=>{}});
  const {archive,delivery}=engine.openStoredServiceArchive(directory);
  expect(engine.verifyServiceReceipt(delivery.receipt,request,trust,auth)).toBe(true);
  const reader=engine.openVerifiedServiceDelivery(delivery.receipt,delivery.packets,archive,request,trust,auth);
  const plan=assembleEditorialPlanV2(p,{domain:request.domains[0]!,chapterId:null},request,delivery.receipt.payload.nativeGraphHash,reader);
  const chapters=plan.sections.map((s,i)=>({id:s.id,title:s.title,order:i+1,mode:s.mode,engineTopics:s.topicCoverage.map(t=>t.engineChapter),sourceGroups:[...new Set(s.groupCoverage.map(g=>g.group))],evidenceIds:[...new Set([...s.fieldIds,...s.nativeTextIds])],missingSources:s.topicCoverage.flatMap(t=>t.missingGroups.map(g=>t.engineChapter+':'+g)),coverage:s.coverage==='source_available'?'linked' as const:s.coverage==='partial_source'?'partial' as const:'missing' as const,sourceStatus:s.coverage}));
  const source:ReturnType<typeof projectCustomerReadingSourceV1>={version:'myeongha-customer-reading-source-v1',productId:p.id,title:p.title,character:p.character,route:p.route,scope:'single',period:plan.period,engineCommit:plan.engineCommit,sourceHash:plan.sourceHash,chapters,coverageSummary:{totalChapters:chapters.length,linkedChapters:chapters.filter(s=>s.coverage==='linked').length,partialChapters:chapters.filter(s=>s.coverage==='partial').length,missingChapters:chapters.filter(s=>s.coverage==='missing').length},sourceData:{fields:plan.fields,nativeTexts:plan.nativeTexts},sourceAuthority:plan.authority,authority:'isolated_preview_only',officialIssueAuthorized:false,releaseAuthorized:false,maySell:false};
  const preview=buildCustomerCharacterFirstPreviewV1(source);
  expect(preview.source.sections.map(s=>s.id)).toEqual(p.sections.map(s=>s.id));
  const compact={productId:p.id,title:p.title,character:p.character,system:preview.system,birth,period:plan.period,engineCommit:plan.engineCommit,sourceHash:plan.sourceHash,coverage:source.coverageSummary,sections:chapters.map((s,i)=>({id:s.id,title:s.title,coverage:s.coverage,missingSources:s.missingSources,nativeTextIds:plan.sections[i]!.nativeTextIds,fieldIds:plan.sections[i]!.fieldIds})),nativeTexts:plan.nativeTexts.map(t=>({id:t.id,title:t.title,engineChapter:t.engineChapter,state:t.state,paragraphs:t.paragraphs})),providerCalls:0,previewOnly:true};
  mkdirSync(output,{recursive:true});
  writeFileSync(join(output,p.id+'.json'),JSON.stringify(compact,null,2),'utf8');
  console.log('NINE_BASE_SOURCE '+JSON.stringify(compact));
  console.log('NINE_BASE_DONE '+JSON.stringify({productId:p.id,coverage:source.coverageSummary,sourceHash:plan.sourceHash}));
 }finally{v3Cleanup(root);}
},900000);
