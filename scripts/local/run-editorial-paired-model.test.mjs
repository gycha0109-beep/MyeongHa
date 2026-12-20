import {test} from 'vitest';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {makePairedBody,planPairedEditorial} from './run-editorial-paired-model.mjs';
const products=['business.base','career.base','romance.base','wealth.base'];
const make=()=>{
  const pairs=[],artifacts=[];
  for(const productId of products){
    const input={system:'review',user:JSON.stringify({product:{id:productId},scope:'single',period:{monthCount:12}}),responseFormat:{json_schema:{strict:true}}};
    const hash=createHash('sha256').update(JSON.stringify([input.system,input.user,input.responseFormat])).digest('hex');
    const meta={providerPayloadHash:hash,promptHash:hash};
    pairs.push({productId,checks:{sectionsAndMonths:true,metadata:true,selectedSourceReferences:true,providerSchemaUnchanged:true},baseline:meta,candidate:meta});
    artifacts.push({productId,baseline:{...input},candidate:{...input}});
  }
  return {report:{version:'editorial-paired-prompt-results-v1',syntheticOnly:true,providerCalls:0,reviewedProse:false,
    sourceHash:'a'.repeat(64),baseline:'b'.repeat(40),candidate:'c'.repeat(40),pairs},artifacts};
};
test('plans eight calls with one strict zero-retention provider and no fallback',()=>{
  const r=planPairedEditorial(make());assert.equal(r.cases.length,8);
  const wire=makePairedBody(r.cases[0]);
  assert.equal(wire.model,'z-ai/glm-5.3-flash');assert.equal(wire.seed,20261220);
  assert.deepEqual(wire.provider.only,['wafer/us']);assert.equal(wire.provider.allow_fallbacks,false);assert.equal(wire.provider.zdr,true);
  assert.equal(wire.max_tokens,16000);assert.ok(r.totalCap>0&&r.totalCap<=500000);
});
test('rejects altered inputs, real-data claims, duplicate products, and unapproved spend',()=>{
  for(const edit of [
    a=>a.artifacts[0].candidate.system+=' changed',
    a=>a.report.syntheticOnly=false,
    a=>a.artifacts[3]=a.artifacts[0],
    a=>a.report.pairs[0].checks.selectedSourceReferences=false,
    a=>a.report.providerCalls=1,
  ]) {const a=make();edit(a);assert.throws(()=>planPairedEditorial(a));}
  assert.throws(()=>planPairedEditorial(make(),1),/exceeds confirmed test budget/);
  assert.throws(()=>planPairedEditorial(make(),500001));
});
