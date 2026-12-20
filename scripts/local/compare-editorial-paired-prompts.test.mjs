import {test} from 'vitest';
import assert from 'node:assert/strict';
import { checkPlanBundle } from './compare-editorial-paired-prompts.mjs';

const engineCommit='1645af4aa896337d53aab88da3ff325182b4a9e0';
const sourceHash='a'.repeat(64);
const make=()=>({version:'editorial-paired-plan-v1',syntheticOnly:true,providerCalls:0,engineCommit,sourceHash,
  period:{monthCount:12},plans:['wealth.base','business.base','career.base','romance.base'].map(productId=>({
    productId,plan:{product:{id:productId},engineCommit,sourceHash,authority:'isolated_test_only',maySell:false},
  }))});

test('admits the pinned synthetic four-product bundle',()=>{
  const bundle=make();
  assert.equal(checkPlanBundle(bundle),bundle);
});

test('refuses wrong product, non-synthetic input, billable dispatch, changed engine and unbound plan',()=>{
  const invalidate=[
    b=>{b.plans[3]=b.plans[1];},
    b=>{b.plans[3].plan.product.id='health.base';},
    b=>{b.syntheticOnly=false;},
    b=>{b.providerCalls=1;},
    b=>{b.engineCommit='0'.repeat(40);},
    b=>{b.plans[0].plan.sourceHash='b'.repeat(64);},
    b=>{b.plans[0].plan.maySell=true;},
    b=>{b.period.monthCount=1;},
  ];
  for(const edit of invalidate){
    const bundle=make();edit(bundle);
    assert.throws(()=>checkPlanBundle(bundle),{name:'AssertionError'});
  }
});

test('admits only the four exact product filenames in a split synthetic manifest',()=>{
  const {plans,...head}=make();
  const manifest={...head,version:'editorial-paired-plan-v2',productIds:plans.map(p=>p.productId)};
  assert.equal(checkPlanBundle(manifest),manifest);
  assert.throws(()=>checkPlanBundle({...manifest,productIds:[...manifest.productIds.slice(0,3),'../anything']}),{name:'AssertionError'});
});