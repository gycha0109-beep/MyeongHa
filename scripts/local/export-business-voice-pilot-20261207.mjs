import {generateKeyPairSync,randomUUID} from 'node:crypto';
import {writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {loadPinnedExpertV11V3,v3Trust,v3TemporaryRoot,v3Cleanup,executeV3Child,validateV3Selection,EXPERT_V11_V3_REQUEST,EXPERT_V11_V3_PIN} from '../../dist/apps/api/src/saju-expert-v11-v3-adapter.js';
import {expertV11Digest} from '../../dist/apps/api/src/saju-expert-v11-service-adapter.js';
if(process.env.NODE_ENV==='production'||process.env.MYEONGHA_EXPERT_V11_V3_VALIDATION!=='explicit-local-only'||process.env.MYEONGHA_BAEKHEON_EDITORIAL_TEST!=='explicit-local-only')throw Error('LOCAL_SYNTHETIC_ONLY');
const out='docs/operations/evidence/saju-expert-v11-voice-pilot-business-20261207';
const file=join(out,'verified-source-local.json');
assert.ok(!existsSync(file),'PRESERVE_PREVIOUS');
const engine=loadPinnedExpertV11V3(),ek=generateKeyPairSync('ed25519'),rk=generateKeyPairSync('ed25519');
const trust=v3Trust(ek.publicKey,rk.publicKey);
const id=randomUUID(),chapters=['business.aptitude','business.start','business.manage','business.partner','business.expand'];
const q={version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',requestId:randomUUID(),attemptId:randomUUID(),requesterRef:id,referenceDateTime:'2026-12-01T00:00:00.000Z',period:{startMonth:{year:2026,month:12},monthCount:1},subject:{personRef:id,birthRevisionId:randomUUID(),birth:{calendarType:'solar',date:{year:1974,month:2,day:6},time:{known:true,hour:4,minute:30},sexForTraditionalCalculation:'male'}},domains:['business'],chapters};
const root=v3TemporaryRoot(),directory=join(root,'delivery');
try{
 const authorization=engine.authorizeServiceRequest(q,trust,rk.privateKey);
 const metrics=await executeV3Child({operation:'generate',directory,request:q,authorization},{trust,engineSigningKey:ek.privateKey,heartbeat:async()=>{}});
 const {archive,delivery}=engine.openStoredServiceArchive(directory);
 const reader=engine.openVerifiedServiceDelivery(delivery.receipt,delivery.packets,archive,q,trust,authorization);
 const sections=[],panels=[],values=new Map();
 for(const chapter of chapters){
  const {selected,evidence}=validateV3Selection(q,reader,chapter);
  const refId=r=>expertV11Digest(r);
  for(const [id,{ref,metadata}] of evidence){
   if(values.has(id))continue;
   const resolved=reader.resolve(chapter,ref);
   assert.equal(expertV11Digest(resolved.metadata),expertV11Digest(metadata));
   values.set(id,{chapter,ref,metadata,value:resolved.value});
  }
  const panel=p=>({id:p.id,title:p.title,state:p.state,meaningState:p.meaningState,paragraphs:p.paragraphs,claims:p.claimRefs.map(refId),children:p.children.map(panel)});
  panels.push({chapter,panel:panel(selected.panel)});
  sections.push({chapter,sections:selected.sections.map(s=>({id:s.sectionId,state:s.state,reason:s.reason,sourceFields:s.sourceFields.map(refId),contextRefs:s.contextRefs.map(refId),limits:s.limits.map(l=>({text:l.text,claims:l.claimRefs.map(refId)}))}))});
 }
 const frames=reader.periodFrames('subject');
 const result={syntheticOnly:true,engineCommit:EXPERT_V11_V3_PIN,period:q.period,archiveHash:delivery.receipt.payload.nativeGraphHash,receiptHash:expertV11Digest(delivery.receipt),panels,sections,values:Object.fromEntries(values),frames,providerCalls:0};
 mkdirSync(out,{recursive:true});
 writeFileSync(file,JSON.stringify(result,null,2),{flag:'wx'});
 console.log(JSON.stringify({verified:true,chapters:chapters.length,fields:values.size,panels:panels.map(p=>({chapter:p.chapter,state:p.panel.meaningState,paragraphs:p.panel.paragraphs?.length})),bytes:Buffer.byteLength(JSON.stringify(result)),metrics:{generatedMs:metrics.generatedMs,verifiedMs:metrics.verifiedMs},providerCalls:0}));
}finally{v3Cleanup(root)}
