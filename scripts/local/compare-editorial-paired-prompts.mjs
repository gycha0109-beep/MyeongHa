import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, realpath, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const IDS=['business.base','career.base','romance.base','wealth.base'];
const PIN='1645af4aa896337d53aab88da3ff325182b4a9e0';
const digest=s=>createHash('sha256').update(s).digest('hex');
const json=x=>JSON.stringify(x);
const bytes=x=>Buffer.byteLength(typeof x==='string'?x:json(x),'utf8');

function checkPlan(bundle, productId, plan){
  assert.equal(plan.product?.id,productId);
  assert.equal(plan.sourceHash,bundle.sourceHash);
  assert.equal(plan.engineCommit,PIN);
  assert.equal(plan.authority,'isolated_test_only');
  assert.equal(plan.maySell,false);
}
export function checkPlanBundle(bundle){
  assert.ok(['editorial-paired-plan-v1','editorial-paired-plan-v2'].includes(bundle?.version));
  assert.equal(bundle.syntheticOnly,true);
  assert.equal(bundle.providerCalls,0);
  assert.equal(bundle.engineCommit,PIN);
  assert.match(bundle.sourceHash,/^[a-f0-9]{64}$/);
  assert.equal(bundle.period?.monthCount,12);
  if(bundle.version==='editorial-paired-plan-v1'){
    assert.deepEqual(bundle.plans.map(x=>x.productId).sort(),IDS);
    for(const {productId,plan} of bundle.plans)checkPlan(bundle,productId,plan);
  }else assert.deepEqual([...bundle.productIds].sort(),IDS);
  return bundle;
}
function contract(prepared){
  const body=JSON.parse(prepared.user);
  const schemaContext=body.sections.map(s=>[s.id,s.title,s.mode,s.monthOutline??null]);
  const sourceReferences=body.sections.map(s=>[s.id,[...new Set(
    [...(prepared.references.get(s.id)?.values()??[])].flat()
  )].sort()]);
  return {product:body.product,scope:body.scope,period:body.period,schemaContext,sourceReferences};
}
function trackedGit(root,args){
  const proc=spawnSync('git',['-C',root,...args],{encoding:'utf8',windowsHide:true});
  assert.equal(proc.status,0,'Expected a Git checkout');
  return proc.stdout.trim();
}
async function checkout(rootArg){
  const root=await realpath(rootArg);
  assert.equal(trackedGit(root,['status','--porcelain','--untracked-files=normal']),'','Expected a clean checkout; build again after choosing exact commits');
  const load=file=>import(pathToFileURL(join(root,'dist','apps/api/src',file)).href);
  const [writer,source,preview,wire]=await Promise.all([
    load('saju-customer-editorial-writer-v1.js'),load('saju-customer-reading-source-v1.js'),
    load('saju-customer-character-writing-v1.js'),load('saju-customer-editorial-openrouter-v1.js'),
  ]);
  return {commit:trackedGit(root,['rev-parse','HEAD']),root,writer,source,preview,wire};
}
function makeRow(side,productId,plan){
  const make=()=>{
    const source=side.source.projectCustomerSpecialistPlanV1(plan,'single');
    const preview=side.preview.buildCustomerCharacterFirstPreviewV1(source);
    const spec=side.designs.get(productId);
    assert.ok(spec,'Expected a customer writing design for '+productId);
    return side.writer.prepareCustomerEditorialPrompt(preview,spec);
  };
  const hashes=new Set(), samples=[];
  let prepared;
  for(let i=0;i<6;i++){
    const start=performance.now();
    prepared=make();
    if(i!==0)samples.push(performance.now()-start); // first run warms the process
    hashes.add(prepared.promptHash);
  }
  assert.equal(hashes.size,1,'Prompt is not deterministic for '+productId);
  const responseFormat=side.wire.structuredFormat(prepared.user);
  const systemBytes=bytes(prepared.system), userBytes=bytes(prepared.user), schemaBytes=bytes(responseFormat);
  return {prepared,contract:contract(prepared),responseFormat,metrics:{
    promptHash:prepared.promptHash,providerPayloadHash:digest(json([prepared.system,prepared.user,responseFormat])),
    systemBytes,userBytes,schemaBytes,inputBytes:systemBytes+userBytes+schemaBytes,
    prepareMedianMs:samples.sort((a,b)=>a-b)[2],...prepared.evidenceMetrics
  }};
}

async function run(){
  const [planPath, baselineRoot, candidateRoot, artifactFlag, artifactPath, ...extra]=process.argv.slice(2);
  assert.ok(planPath&&baselineRoot&&candidateRoot&&!extra.length&&
    (!artifactFlag&&!artifactPath||artifactFlag==='--prompt-artifacts'&&artifactPath),
    'Usage: node scripts/local/compare-editorial-paired-prompts.mjs PLAN baseline-build candidate-build [--prompt-artifacts NEW_JSON]');
  assert.ok(process.env.NODE_ENV!=='production'&&!process.env.OPENROUTER_API_KEY,'Offline synthetic comparison only');
  const directory=(await stat(planPath)).isDirectory();
  const manifests=new Map();
  const bundle=directory ? await (async()=>{
    for(const productId of IDS){
      const file=join(planPath,productId+'.json');
      const v=JSON.parse(await readFile(file,'utf8'));
      assert.equal(v.version,'editorial-paired-plan-v2');
      assert.equal(v.syntheticOnly,true);assert.equal(v.providerCalls,0);
      assert.equal(v.engineCommit,PIN);assert.deepEqual(v.productIds,[productId]);
      assert.equal(v.period?.monthCount,12);assert.match(v.sourceHash,/^[a-f0-9]{64}$/);
      assert.ok(v.fixture&&v.referenceDateTime,'Finite synthetic fixture and reference required');
      manifests.set(productId,{file,manifest:v});
    }
    const items=[...manifests.values()].map(x=>x.manifest);
    assert.ok(items.every(v=>json([v.period,v.fixture,v.referenceDateTime])===json([items[0].period,items[0].fixture,items[0].referenceDateTime])),'Individual domains must use the same synthetic birth and period');
    return {version:'editorial-paired-plan-v2',sourceHash:digest(json(items.map(x=>x.sourceHash))),engineCommit:PIN};
  })() : checkPlanBundle(JSON.parse(await readFile(planPath,'utf8')));
  const baseline=await checkout(baselineRoot), candidate=await checkout(candidateRoot);
  assert.notEqual(baseline.commit,candidate.commit,'Expected different commits for the two builds');
  for(const side of [baseline,candidate])side.designs=side.writer.loadCustomerEditorialQuestions(side.root);
  const pairs=[],artifacts=[];
  for(const productId of IDS){
    const manifest=manifests.get(productId);
    const plan=bundle.version==='editorial-paired-plan-v1'
      ?bundle.plans.find(x=>x.productId===productId).plan
      :JSON.parse(await readFile((manifest?.file??planPath)+'.'+productId+'.json','utf8'));
    checkPlan(manifest?.manifest??bundle,productId,plan);
    const a=makeRow(baseline,productId,plan), b=makeRow(candidate,productId,plan);
    const checks={
      sectionsAndMonths:json(a.contract.schemaContext)===json(b.contract.schemaContext),
      metadata:json(a.contract.product)===json(b.contract.product)&&a.contract.scope===b.contract.scope&&json(a.contract.period)===json(b.contract.period),
      selectedSourceReferences:json(a.contract.sourceReferences)===json(b.contract.sourceReferences),
      providerSchemaUnchanged:json(a.responseFormat)===json(b.responseFormat),
    };
    pairs.push({productId,sourceHash:plan.sourceHash,checks,baseline:a.metrics,candidate:b.metrics,inputBytesDelta:b.metrics.inputBytes-a.metrics.inputBytes});
    if(artifactFlag)artifacts.push({productId,baseline:{system:a.prepared.system,user:a.prepared.user,responseFormat:a.responseFormat},
      candidate:{system:b.prepared.system,user:b.prepared.user,responseFormat:b.responseFormat}});
  }
  const report={version:'editorial-paired-prompt-results-v1',syntheticOnly:true,providerCalls:0,reviewedProse:false,
    engineCommit:bundle.engineCommit,sourceHash:bundle.sourceHash,baseline:baseline.commit,candidate:candidate.commit,pairs};
  if(artifactFlag)await writeFile(artifactPath,json({report,artifacts}),{encoding:'utf8',flag:'wx',mode:0o600});
  console.log(JSON.stringify(report,null,2));
  // Changes to wire schema can be legitimate; outline, product, and evidence require investigation.
  if(pairs.some(x=>!x.checks.sectionsAndMonths||!x.checks.metadata||!x.checks.selectedSourceReferences))process.exitCode=1;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run();
