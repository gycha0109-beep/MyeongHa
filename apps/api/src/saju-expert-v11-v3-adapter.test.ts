import { describe,it,expect } from 'vitest';
import { SAJU_EDITORIAL_PRODUCTS_V2 } from '../../../packages/domain/src/saju-editorial-products-v2.js';
import { admitV3Spec } from './saju-expert-v11-v3-postgres.js';
import type { ExpertV11Spec } from './saju-expert-v11-foundation-postgres.js';
import { generateKeyPairSync,randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { executeV3Child,loadPinnedExpertV11V3,v3Trust,v3TemporaryRoot,v3Cleanup,validateV3Selection,v3PeriodPolicy,
  EXPERT_V11_V3_PIN,EXPERT_V11_V3_REQUEST,EXPERT_V11_V3_VERSION,type V3Request } from './saju-expert-v11-v3-adapter.js';

const enabled=process.env.MYEONGHA_EXPERT_V11_V3_VALIDATION==='explicit-local-only';
function fixture(pair:boolean):V3Request {
  return {version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',requestId:randomUUID(),attemptId:randomUUID(),
    requesterRef:'fixture-member',referenceDateTime:'2026-12-01T00:00:00.000Z',
    period:{startMonth:{year:2026,month:12},monthCount:1},
    subject:{personRef:'fixture-a',birthRevisionId:'fixture-rev-a',birth:{calendarType:'solar',date:{year:1974,month:2,day:6},
      time:{known:true,hour:4,minute:30},sexForTraditionalCalculation:'male'}},
    ...(pair?{target:{personRef:'fixture-b',birthRevisionId:'fixture-rev-b',relationshipContext:'married_couple' as const,
      birth:{calendarType:'solar' as const,date:{year:1987,month:5,day:29},time:{known:true as const,hour:22,minute:30},sexForTraditionalCalculation:'female' as const}}}:{}),
    domains:[pair?'marriage':'wealth'],chapters:[pair?'marriage.conjugal':'wealth.invest']};
}
describe('v3 service isolated adapter',()=>{
  it('separates input, representative technical candidates and sales policy',()=>{
    expect(v3PeriodPolicy({domain:'wealth',chapterId:'wealth.invest'},undefined,120)).toEqual({engineInput:true,isolatedCandidate:true,productionAllowed:false,maySell:false});
    expect(v3PeriodPolicy({domain:'wealth',chapterId:'wealth.acquire'},undefined,12).isolatedCandidate).toBe(false);
    expect(v3PeriodPolicy({domain:'marriage',chapterId:'marriage.conjugal'},'married_couple',36).isolatedCandidate).toBe(true);
    expect(()=>v3PeriodPolicy({domain:'marriage',chapterId:'marriage.conjugal'},'romantic_partner',1)).toThrow();
    expect(v3PeriodPolicy({domain:'wealth',chapterId:null},undefined,12).isolatedCandidate).toBe(true);
    expect(v3PeriodPolicy({domain:'wealth',chapterId:null},undefined,3).isolatedCandidate).toBe(false);
  });
  it('admits the exact 41 verified single-person editorial products without changing historical period policy',()=>{
    const products=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.route==='specialist'||p.route==='seasonal');
    expect(products).toHaveLength(41);
    for(const p of products){
      const target=p.kind==='base'?{kind:'base' as const}:{kind:'chapter' as const,chapterId:p.id};
      const spec={deliveryVersion:EXPERT_V11_V3_VERSION,readingId:randomUUID(),grantId:randomUUID(),specialtyId:p.domain as ExpertV11Spec['specialtyId'],target,birthRevisionId:randomUUID(),referenceDateTime:'2026-12-01T00:00:00.000Z',period:{startMonth:{year:2026,month:12},monthCount:12},editorialProductId:p.id};
      const engine=admitV3Spec(spec);
      expect(v3PeriodPolicy(engine,undefined,12,p.id)).toMatchObject({isolatedCandidate:true,productionAllowed:false,maySell:false});
      expect(()=>admitV3Spec({...spec,period:{...spec.period,monthCount:1}})).toThrow();
      expect(()=>admitV3Spec({...spec,editorialProductId:'relationship'})).toThrow();
    }
    expect(v3PeriodPolicy({domain:'wealth',chapterId:'wealth.acquire'},undefined,12).isolatedCandidate).toBe(false);
  });
  it.skipIf(!enabled)('uses the pinned real disk engine and verifies single and married pair receipts',async()=>{
    const engine=loadPinnedExpertV11V3(),source=generateKeyPairSync('ed25519'),request=generateKeyPairSync('ed25519');
    const trust=v3Trust(source.publicKey,request.publicKey);
    expect(trust.engineCommit).toBe(EXPERT_V11_V3_PIN);
    for(const pair of [false,true]){
      const q=fixture(pair),a=engine.authorizeServiceRequest(q,trust,request.privateKey),root=v3TemporaryRoot();
      try{
        const directory=join(root,'delivery');
        let checks=0;
        const metrics=await executeV3Child({operation:'generate',directory,request:q,authorization:a},{
          trust,engineSigningKey:source.privateKey,heartbeat:async()=>{checks++}});
        const stored=engine.openStoredServiceDelivery(directory);
        expect(engine.verifyServiceReceipt(stored.receipt,q,trust,a)).toBe(true);
        expect(engine.verifyServiceReceipt(stored.receipt,{...q,attemptId:randomUUID()},trust,a)).toBe(false);
        const reader=engine.openServiceDeliveryReader(stored.receipt,q,trust,a,h=>stored.packets.get(h));
        const selected=validateV3Selection(q,reader,q.chapters[0]!);
        expect(selected.selected.sections).toHaveLength(7);
        expect(metrics.maxPacketBytes).toBeLessThanOrEqual(131072);
        expect(checks).toBeGreaterThan(0);
        const reopened=engine.openStoredServiceArchive(directory);
        const meta=[...selected.evidence.values()][0]?.metadata;
        console.log('V3_ADAPTER_SMOKE',JSON.stringify({pair,metrics,checks,chapters:q.chapters,
          evidence:selected.evidence.size,panel:{id:selected.selected.panel.id,state:selected.selected.panel.state,meaning:selected.selected.panel.meaningState,
            children:selected.selected.panel.children.map(p=>({id:p.id,state:p.state,roles:p.pairEvidence.map(e=>e.personRef)})),roles:selected.selected.panel.pairEvidence.map(e=>e.personRef)},
          charts:reopened.archive.readerSource.charts,metadataKeys:Object.keys(meta??{}),
          compatibility:(reopened.archive.readerSource.compatibility as {id:string;children:{id:string}[]}[]).map(p=>({id:p.id,children:p.children.map(c=>c.id)})),
          domains:(reopened.archive.readerSource.domains as {id:string;state:string;coverage:string;claimRefs:unknown[]}[]).map(p=>({id:p.id,state:p.state,coverage:p.coverage,refs:p.claimRefs.length}))}));
      }finally{v3Cleanup(root);expect(existsSync(root)).toBe(false)}
    }
  },360000);
});
