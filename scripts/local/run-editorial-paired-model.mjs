import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';

const MODEL='z-ai/glm-5.3-flash', PROVIDER='wafer/us';
const PRODUCT_IDS=['business.base','career.base','romance.base','wealth.base'];
const MAX_TOKENS=16000, CONTEXT=1048576, MAX_BUDGET=500000;
const PRICE={prompt:0.042,completion:0.184};
const API='https://openrouter.ai/api/v1';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const assertIds=rows=>assert.deepEqual(rows.map(x=>x.productId).sort(),PRODUCT_IDS);

export function planPairedEditorial({report,artifacts}={},budget=MAX_BUDGET) {
  assert.equal(report.version,'editorial-paired-prompt-results-v1');
  assert.equal(report.syntheticOnly,true);
  assert.equal(report.providerCalls,0);
  assert.equal(report.reviewedProse,false);
  assert.match(report.sourceHash,/^[a-f0-9]{64}$/);
  assert.match(report.baseline,/^[a-f0-9]{40}$/);
  assert.match(report.candidate,/^[a-f0-9]{40}$/);
  assert.notEqual(report.baseline,report.candidate);
  assert.ok(Number.isInteger(budget)&&budget>0&&budget<=MAX_BUDGET);
  assertIds(report.pairs);assertIds(artifacts);
  const cases=[];
  for(const p of report.pairs) {
    assert.ok(['sectionsAndMonths','metadata','selectedSourceReferences','providerSchemaUnchanged'].every(x=>p.checks[x]===true));
    const sourceHash=p.sourceHash??report.sourceHash;
    assert.match(sourceHash,/^[a-f0-9]{64}$/);
    const pair=artifacts.find(x=>x.productId===p.productId);
    for(const side of ['baseline','candidate']) {
      const {system,user,responseFormat}=pair[side];
      assert.equal(sha([system,user,responseFormat]),p[side].providerPayloadHash);
      const parsed=JSON.parse(user);
      assert.equal(parsed.product.id,p.productId);
      assert.equal(parsed.scope,'single');
      assert.equal(parsed.period.monthCount,12);
      assert.equal(responseFormat.json_schema.strict,true);
      const bound=Buffer.byteLength(system)+Buffer.byteLength(user)+Buffer.byteLength(JSON.stringify(responseFormat))+4096;
      assert.ok(bound+MAX_TOKENS<=CONTEXT,'Request exceeds conservative context budget');
      cases.push({productId:p.productId,sourceHash,side,system,user,responseFormat,promptHash:p[side].promptHash,
        cap:Math.ceil(bound*PRICE.prompt+MAX_TOKENS*PRICE.completion)});
    }
  }
  const totalCap=cases.reduce((sum,row)=>sum+row.cap,0);
  assert.ok(totalCap<=budget,'Batch exceeds confirmed test budget');
  return {cases,totalCap,report};
}
function gitHead(root) {
  const r=spawnSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8',windowsHide:true});
  assert.equal(r.status,0);return r.stdout.trim();
}
async function loadWriter(root,expected) {
  assert.equal(gitHead(root),expected);
  const here=resolve(root,'dist/apps/api/src');
  const load=file=>import(pathToFileURL(join(here,file)).href);
  return Promise.all([load('saju-customer-editorial-writer-v1.js'),load('saju-customer-editorial-openrouter-v1.js')]);
}
async function providerJson(path,options) {
  const r=await fetch(API+path,{...options,redirect:'error',signal:AbortSignal.timeout(180000)});
  assert.ok(r.ok,'OpenRouter HTTP '+r.status);
  const reader=r.body.getReader();let size=0;const chunks=[];
  try {for(;;){const x=await reader.read();if(x.done)break;size+=x.value.byteLength;if(size>2000000){await reader.cancel();throw Error('Response exceeds limit');}chunks.push(x.value);}}
  finally {reader.releaseLock();}
  return JSON.parse(Buffer.concat(chunks,size).toString('utf8'));
}
export function makePairedBody(c) {
  return {model:MODEL,seed:20261220,temperature:0.7,max_tokens:MAX_TOKENS,stream:false,
    messages:[{role:'system',content:c.system},{role:'user',content:c.user}],response_format:c.responseFormat,
    reasoning:{effort:'low',exclude:true},
    provider:{only:[PROVIDER],allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:true,max_price:PRICE}};
}
async function main() {
  const [input,base,candidate,out,approval,...rest]=process.argv.slice(2);
  assert.ok(input&&base&&candidate&&out&&!rest.length);
  assert.ok(process.env.NODE_ENV!=='production'&&!process.env.OPENROUTER_API_KEY);
  const {cases,report,totalCap}=planPairedEditorial(JSON.parse(await readFile(input,'utf8')));
  if(approval!=='--execute-confirmed-usd-0.50') {
    assert.equal(approval,undefined);
    console.log(JSON.stringify({requests:cases.length,model:MODEL,provider:PROVIDER,upperBoundMicroUsd:totalCap,networkCalls:0}));
    return;
  }
  const key=process.env.MYEONGHA_EDITORIAL_AB_TEST_KEY?.trim();
  assert.match(key??'',/^sk-or-v1-[a-f0-9]{64}$/);
  const headers={authorization:'Bearer '+key,'content-type':'application/json'};
  const {data}=await providerJson('/key',{headers});
  assert.ok(Number.isFinite(data.limit)&&data.limit<=0.5&&data.limit>0,'Use a dedicated key capped at $0.50');
  assert.ok(data.limit_remaining>=totalCap/1e6,'Insufficient dedicated test allowance');
  const writer={baseline:await loadWriter(base,report.baseline),candidate:await loadWriter(candidate,report.candidate)};
  await mkdir(out,{mode:0o700}); // Require a new private directory; never reuse a partially charged run.
  const blind=[],metrics=[],mapping=[];
  let paid=0;
  const save=(name,data)=>writeFile(join(out,name),JSON.stringify(data,null,2),{flag:'wx',mode:0o600});
  const orderOffset=randomBytes(1)[0]&1;
  for(const [i,productId] of PRODUCT_IDS.entries()) {
    const order=(i+orderOffset)%2?['candidate','baseline']:['baseline','candidate'];

    for(const [j,side] of order.entries()) {
      const c=cases.find(x=>x.productId===productId&&x.side===side);
      assert.ok(paid+c.cap<=MAX_BUDGET,'No remaining authorized test spend');
      await save(productId+'-'+j+'-attempt.json',{productId,side,started:new Date().toISOString()});
      const started=performance.now();
      const r=await providerJson('/chat/completions',{method:'POST',headers,body:JSON.stringify(makePairedBody(c))});
      const ms=performance.now()-started;
      assert.equal(r.model,MODEL);assert.equal(r.provider,'Wafer');
      assert.ok(Number.isFinite(r.usage?.cost)&&r.usage.cost>=0,'Unknown usage; do not retry');
      const cost=Math.ceil(r.usage.cost*1e6);
      assert.ok(cost<=c.cap,'Observed spend exceeded request cap');
      paid+=cost;
      const code=productId+'-'+String.fromCharCode(65+j);
      const [gate,wire]=writer[side];
      const text=r.choices?.[0]?.message?.content;
      let manuscript=null, failure=null;
      try {
        assert.equal(r.choices?.length,1);assert.equal(r.choices[0].finish_reason,'stop');
        const parsed=JSON.parse(c.user);
        const allowed=new Map(parsed.sections.map(x=>[x.id,x.evidenceIds]));
        const references=new Map(parsed.sections.map(x=>[x.id,new Map(x.evidenceIds.map(y=>[y,[y]]))]));
        const request={productId,source:{sourceHash:c.sourceHash}};
        manuscript=gate.admitCustomerEditorialOutput(request,{...c,allowed,references},wire.normalizeEditorialProviderOutput(c.user,JSON.parse(text)));
      }catch(e){const reason=String(e?.message??'');failure=/^EDITORIAL_OUTPUT_[A-Z_]+$/.test(reason)?reason:'STRUCTURED_OUTPUT_REJECTED';}
      const row={code,costMicroUsd:cost,latencyMs:Math.round(ms),inputTokens:r.usage.prompt_tokens,outputTokens:r.usage.completion_tokens,admitted:!!manuscript,failure};
      metrics.push(row);mapping.push({code,productId,side});
      const output={code,productId,sections:manuscript?.sections??null};
      blind.push(output);
      await save(code+'.json',{metrics:row,output,...(!manuscript&&typeof text==='string'?{unadmittedForPrivateDiagnosticOnly:text}:{})});
    }
  }
  await save('blind-prose.json',blind);await save('variant-map-private.json',mapping);
  await save('metrics.json',{model:MODEL,provider:PROVIDER,paidMicroUsd:paid,metrics,qualityReviewed:false});
  console.log(JSON.stringify({requests:metrics.length,paidMicroUsd:paid,validated:metrics.filter(x=>x.admitted).length}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main().catch(e=>{
 const msg=String(e?.message??'');
 console.error(/^(?:OpenRouter HTTP \d+|Unknown usage; do not retry|Use a dedicated key capped at \$0\.50|Insufficient dedicated test allowance|Request exceeds conservative context budget|Batch exceeds confirmed test budget)$/.test(msg)?msg:'Paired editorial run stopped without retry. Check the private output directory.');
 process.exitCode=1;
});
