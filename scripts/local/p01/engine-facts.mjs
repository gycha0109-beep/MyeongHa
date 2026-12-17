import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {editorialRealityMonthlyPlan,editorialRealityHighlights,NO_MONTH_EVENT,SAJU_REALITY_FRESH_WRITING_V2} from '../../../dist/apps/api/src/saju-reality-editorial-timing-v2.js';
import {SAJU_REALITY_READING_LANGUAGE_V1} from '../../../dist/apps/api/src/saju-reality-reading-language-v1.js';
import {editorialPanelSourceState} from '../../../dist/apps/api/src/saju-expert-v11-consumption.js';

export const system=[SAJU_REALITY_READING_LANGUAGE_V1,SAJU_REALITY_FRESH_WRITING_V2,
 '투자·연애는 서로 독립적이다. withheld이면 그 분야는 근거가 없는 이유를 한 줄로만 쓰고 결론·월별 사건은 만들지 않는다. mixed는 도움과 제약 중 어느 한쪽을 확정하지 않는다.',
 '같은 합충 접점이 여러 달에 걸쳐 있고 두 달 사이에 근거의 차이가 없다면 별개의 사건인 것처럼 반복 설명하지 않는다. 한쪽 달에 적용 구간을 설명하고, 다른 쪽에서는 명시된 근거가 있을 때만 이어지는 범위를 짚는다.',
 '한국어 JSON 한 개: {"months":[{"month":1,"text":"..."}],"investment":"...","romance":"..."}. 1월부터 12월까지 월 순서로 쓴다. 두 분야의 해당 월 사실이 모두 비어 있으면 text에는 정확히 “'+NO_MONTH_EVENT+'”만 쓴다. 생년월일이나 개인 식별자는 쓰지 않는다.'
].join('\n');

const days=Array.from({length:12},(_,i)=>({month:'2027년 '+(i+1)+'월',facts:[],highlight:false}));
const chapterIds=['wealth.invest','romance.develop'];
export async function verifiedInput(birth, engineRoot){
 const root=resolve(engineRoot);
 const e=await import(pathToFileURL(join(root,'scripts/expert-v11-service-delivery-v3.mjs')).href);
 const engineCommit=execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
 assert(!process.env.P01_ENGINE_COMMIT||engineCommit===process.env.P01_ENGINE_COMMIT);
 const dir=mkdtempSync(join(tmpdir(),'p01-signed-fixture-'));
 try {
  const ek=generateKeyPairSync('ed25519'),rk=generateKeyPairSync('ed25519');
  const t={mode:'isolated_test_only',issuer:'engine-test',audience:'service-test',keyId:'delivery-test',requestAuthorityId:'request-test',requestKeyId:'request-key-test',engineCommit,engineVersion:'expert-v11-product-integration.1',verificationKey:ek.publicKey,requestVerificationKey:rk.publicKey};
  const q={version:e.SERVICE_REQUEST_VERSION,mode:'isolated_service_delivery',requestId:'p01-sample-request',attemptId:'p01-sample-attempt',requesterRef:'sample-person',referenceDateTime:'2026-12-17T12:07:44.000Z',period:{startMonth:{year:2027,month:1},monthCount:12},subject:{personRef:'sample-person',birthRevisionId:'sample-revision',birth},domains:['wealth','romance'],chapters:chapterIds};
  const a=e.authorizeServiceRequest(q,t,rk.privateKey);
  const {delivery}=await e.generateStoredServiceDelivery(q,t,a,ek.privateKey,()=>true,join(dir,'delivery'));
  assert(e.verifyServiceReceipt(delivery.receipt,q,t,a));
  const reader=e.openServiceDeliveryReader(delivery.receipt,q,t,a,h=>delivery.packets.get(h));
  assert(reader.periodFrames('subject').scenarios.every(p=>p.fullCoverage));
  const exact=e.openVerifiedServiceDelivery(delivery.receipt,delivery.packets,delivery.archive,q,t,a);
  const domains=chapterIds.map(chapter=>{
   const p=reader.selectChapter(chapter).panel;
   for(const ref of p.claimRefs)assert(reader.resolveMetadata(chapter,ref).indexVerified);
   const claim=exact.resolve(chapter,exact.selectChapter(chapter).panel.claimRefs[0]).value;
   const state=editorialPanelSourceState(p);
   if(state==='withheld'){
    assert.equal(p.coverage,'withheld');assert.equal(claim.meaningState,'withheld');
    assert.deepEqual(claim.timing,[]);assert.deepEqual(claim.timingMonths,[]);
    assert(!p.paragraphs.some(s=>s.startsWith('[결론]')));
    return {chapter,state,limits:p.paragraphs,months:days,highlights:[]};
   }
   const months=editorialRealityMonthlyPlan(claim.timingMonths);
   const highlights=editorialRealityHighlights(claim.timing);
   const limits=p.paragraphs.filter(x=>x.startsWith('지원 범위 및 해석 한계:'));
   const supported=p.paragraphs.filter(x=>x.startsWith('[왜]')||x.startsWith('[주의]'));
   return {chapter,state,limits,supported,highlights,months:months.length?months:days};
  });
  return {engineCommit,input:{year:2027,scope:'singleChart',domains}};
 }finally{rmSync(dir,{recursive:true,force:true});}
}
