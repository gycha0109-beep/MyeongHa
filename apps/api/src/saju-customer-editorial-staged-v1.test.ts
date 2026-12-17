import {describe,it,expect,vi} from 'vitest';
import {planEditorialStages,admitEditorialStageNotes} from './saju-customer-editorial-staged-v1.js';
import {createIsolatedCustomerEditorialOpenRouterProvider,CUSTOMER_EDITORIAL_MODEL} from './saju-customer-editorial-openrouter-v1.js';
function input(){
 const a=Array.from({length:900},(_,i)=>({i,state:'conditional',value:'x'.repeat(600),condition:'조건'+i}));
 return {system:'집필 지침',promptHash:'a'.repeat(64),user:JSON.stringify({product:{id:'month'},sections:[{id:'s',evidenceIds:['E1']}],context:{a:1},evidence:[{id:'E1',data:{$sharedEvidence:'D1'}}],sharedEvidence:{D1:{a}}})};
}
describe('bounded staged editorial preview',()=>{
 it('covers every evidence item and shared value, with no truncation or unknown citation',()=>{
  const x=input(),p=planEditorialStages(x,500000);
  expect(p.batches.length).toBeGreaterThan(1);
  const fragments=p.batches.flatMap(b=>JSON.parse(b.user).fragments);
  const d=fragments.filter(f=>f.root==='D1');
  expect(d.map(f=>f.path)).toEqual(Array.from({length:900},(_,i)=>['a',i]));
  expect(d.map(f=>f.value)).toEqual(JSON.parse(x.user).sharedEvidence.D1.a);
  expect(d.every(f=>f.evidenceIds.length===1&&f.evidenceIds[0]==='E1')).toBe(true);
  expect(p.batches.every(b=>Buffer.byteLength(b.system)+Buffer.byteLength(b.user)+4096<=500000)).toBe(true);
  expect(()=>planEditorialStages(x,100)).toThrow('EDITORIAL_PROVIDER_BUDGET_LIMIT');
  expect(()=>admitEditorialStageNotes({notes:[{evidenceIds:['E2'],text:'outside'}]},['E1'])).toThrow('EDITORIAL_STAGE_NOTES');
 });
 it('passes the entire oversized input directly once under the existing report budget',async()=>{
  const names=['MYEONGHA_CUSTOMER_EDITORIAL_UI','MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE','MYEONGHA_EXPERT_V11_DB','MYEONGHA_MANUAL_EDITORIAL_UI'];
  const old=names.map(n=>process.env[n]);
  for(const n of names)process.env[n]='explicit-local-only';
  try{
   const x=input();
   expect(Buffer.byteLength(x.user)).toBeGreaterThan(500000);
   let count=0;const observe=vi.fn();
   const provider=createIsolatedCustomerEditorialOpenRouterProvider({apiKey:'test-not-a-real-key',budgetMicroUsd:500000,observe,transport:async(_url,init)=>{
    const b=JSON.parse(String(init?.body));count++;
    expect(b.provider.zdr).toBe(true);expect(b.provider.data_collection).toBe('deny');expect(b.provider.allow_fallbacks).toBe(false);
    expect(b.model).toBe(CUSTOMER_EDITORIAL_MODEL);
    expect(b.response_format.type).toBe('json_schema');expect(b.response_format.json_schema.strict).toBe(true);expect(b.response_format.json_schema.schema.additionalProperties).toBe(false);
    expect(b.messages).toEqual([{role:'system',content:x.system},{role:'user',content:x.user}]);
    const out={sections:[{id:'s'}]};
    return Response.json({model:CUSTOMER_EDITORIAL_MODEL,usage:{cost:.0001},choices:[{finish_reason:'stop',message:{content:JSON.stringify(out)}}]});
   }});
   expect(await provider(x)).toEqual({sections:[{id:'s'}]});
   expect(count).toBe(1);expect(observe).toHaveBeenCalledTimes(1);
   const blocked=vi.fn();
   const over=createIsolatedCustomerEditorialOpenRouterProvider({apiKey:'test-not-a-real-key',budgetMicroUsd:500000,observe,transport:blocked});
   const p=JSON.parse(x.user);p.sharedEvidence.D1.a[0].value='x'.repeat(1100000);
   await expect(over({...x,user:JSON.stringify(p)})).rejects.toThrow('EDITORIAL_PROVIDER_INPUT_LIMIT');
   expect(blocked).not.toHaveBeenCalled();
   const lowBudget=createIsolatedCustomerEditorialOpenRouterProvider({apiKey:'test-not-a-real-key',budgetMicroUsd:100,observe,transport:blocked});
   await expect(lowBudget(x)).rejects.toThrow('EDITORIAL_PROVIDER_BUDGET_LIMIT');
   expect(blocked).not.toHaveBeenCalled();
   await expect(provider(x)).rejects.toThrow('EDITORIAL_PROVIDER_ALREADY_DISPATCHED');
  }finally{names.forEach((n,i)=>{if(old[i]===undefined)delete process.env[n];else process.env[n]=old[i]});}
 });
});
