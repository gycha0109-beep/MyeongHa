import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SAJU_EXPERT_V11_COMMIT, SAJU_EXPERT_V11_PRODUCTS } from '../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import { verifiedExpertV11ConsumptionHash, type VerifiedExpertV11Consumption } from '../../apps/api/src/saju-expert-v11-consumption.js';
import type { ExpertV11Narrative } from '../../apps/api/src/saju-expert-v11-narrative.js';

export function exportExpertV11EvaluationFixture(source:VerifiedExpertV11Consumption,body:ExpertV11Narrative,caseId:string){
  if(process.env.MYEONGHA_EXPERT_V11_EVAL_OUTPUT!=='explicit-local-only')return;
  if(process.env.NODE_ENV==='production'||process.env.MYEONGHA_EXPERT_V11_VALIDATION!=='explicit-local-only'||!/^synthetic-/u.test(source.requestId)||
    !source.charts.every(c=>/^synthetic-/u.test(c.personRef)&&/^synthetic-/u.test(c.birthRevisionId))||!/^[a-z.-]+$/u.test(caseId))throw Error('EXPERT_V11_EVALUATION_SYNTHETIC_ONLY');
  const sourceHash=verifiedExpertV11ConsumptionHash(source);
  const aliases=new Map(source.evidence.map((e,i)=>[e.id,'E'+(i+1)]));
  const scope=SAJU_EXPERT_V11_PRODUCTS.filter(p=>p.domain===source.product.domain&&(source.product.chapterId===null||p.id===source.product.chapterId));
  const review={version:'expert-v11-offline-evaluation-fixture-v1',synthetic:true,caseId,engineCommit:SAJU_EXPERT_V11_COMMIT,sourceHash,
    product:source.product,scope:source.scope,relationshipContext:source.relationshipContext,requestedPeriod:source.requestedPeriod,
    constraints:source.authorityConstraints,chapterLimits:scope.map(p=>({id:p.id,limit:p.limit})),
    sections:source.units.map(u=>({id:u.id,title:u.title,perspective:u.perspective,state:u.state,sourceState:u.sourceState,reason:u.reason,
      limits:u.limits,sourceText:u.sourceText,evidence:u.evidenceIds.map(id=>aliases.get(id)),unitRefs:u.unitRefs})),
    evidence:source.evidence.map(e=>({alias:aliases.get(e.id),role:e.person.role,claimType:e.claimType,state:e.state,polarity:e.polarity,
      subject:e.subject,predicate:e.predicate,methodology:e.methodology,path:e.ref.path,observation:e.ref.observation,
      exactReference:{id:e.id,ref:e.ref,archiveHash:e.archiveHash,sourceRefs:e.sourceRefs,factRefs:e.factRefs,upstreamClaimRefs:e.upstreamClaimRefs,rules:e.rules}})),
    syntheticComparison:body,reviewStatus:'not_evaluated',providerCalls:0};
  // Local review material only. No external payload is constructed or transmitted.
  const dir=resolve('docs/operations/evidence/saju-expert-v11-user-integration-20261204/ai-evaluation');
  mkdirSync(dir,{recursive:true});
  writeFileSync(resolve(dir,caseId+'.json'),JSON.stringify(review,null,2),'utf8');
}
