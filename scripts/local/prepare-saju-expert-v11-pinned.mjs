import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {resolve,dirname} from 'node:path';
import {existsSync,writeFileSync,readFileSync} from 'node:fs';
const SHA='f60bc9b43cef4bae609bce3f5f0d4dc25c06d800';
const root=resolve(process.argv.slice(2).find(a=>!a.startsWith('--'))??resolve(dirname(process.cwd()),'Saju-Expert-V11-Service-Pinned-20261203'));
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',timeout:180000,env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'Never'}}).trim();
if(!existsSync(root)){
 git('clone','--no-checkout','--filter=blob:none','--single-branch','--branch','codex/saju-expert-v11-product-integration-20261203','https://github.com/gycha0109-beep/Saju.git',root);
 git('-C',root,'checkout','--detach',SHA);
}
if(git('-C',root,'rev-parse','HEAD')!==SHA||git('-C',root,'status','--porcelain','--untracked-files=normal'))throw Error('PINNED_ENGINE_DIRTY_OR_MISMATCH');
if(process.versions.node.split('.')[0]!=='24')throw Error('NODE_24_REQUIRED');
const npm=process.platform==='win32'?'npm.cmd':'npm';
if(process.argv.includes('--build')){
 for(const args of [['ci','--ignore-scripts','--no-audit','--no-fund'],['run','build'],['run','typecheck']])execFileSync(npm,args,{cwd:root,stdio:'inherit',shell:process.platform==='win32',timeout:300000});
}
const r=createRequire(resolve(root,'package.json'));
const {expertProductChapterRegistry}=r('myeonghwa-saju-engine/expert-v11-product');
const rows=expertProductChapterRegistry().map(({id,domain,title,approval,limit,officialIssueAuthorized,productReleaseAuthorized})=>({id,domain,title,approval,limit,officialIssueAuthorized,productReleaseAuthorized}));
if(rows.length!==34||rows.some(x=>x.officialIssueAuthorized!==false||x.productReleaseAuthorized!==false)||rows.filter(x=>x.approval==='bounded').length!==8)throw Error('ENGINE_REGISTRY_MISMATCH');
const target=resolve('packages/domain/src/saju-expert-v11-product-registry.generated.ts');
const output='// Generated from pinned engine public registry; do not edit by hand.\nexport const SAJU_EXPERT_V11_COMMIT = '+JSON.stringify(SHA)+' as const;\nexport const SAJU_EXPERT_V11_PRODUCTS = '+JSON.stringify(rows,null,2)+' as const;\n';
if(process.argv.includes('--write-registry')){if(existsSync(target))throw Error('REGISTRY_ALREADY_EXISTS');writeFileSync(target,output)}else if(!existsSync(target)||requireRegistry()!==output)throw Error('PINNED_REGISTRY_GENERATED_FILE_MISMATCH');
function requireRegistry(){return readFileSync(target,'utf8')}
console.log(JSON.stringify({root,commit:SHA,tree:git('-C',root,'rev-parse','HEAD^{tree}'),products:rows.length,existing:rows.filter(x=>x.approval==='existing').length,bounded:rows.filter(x=>x.approval==='bounded').length,official:0}));
