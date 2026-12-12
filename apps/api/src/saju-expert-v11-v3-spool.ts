import { mkdirSync,writeFileSync,readFileSync,lstatSync,readdirSync,existsSync,rmSync,mkdtempSync,realpathSync,renameSync } from 'node:fs';
import { basename,dirname,join } from 'node:path';
import { tmpdir } from 'node:os';
import { requireExpertV11 } from './saju-expert-v11-consumption.js';

const prefix='myeongha-v3-job-';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const namePattern=/^myeongha-v3-job-([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})-([A-Za-z0-9]{6})$/u;
type Owner={version:1;jobId:string;pid:number};
function guard(){
 requireExpertV11(process.env.NODE_ENV!=='production'&&(process.env.MYEONGHA_EXPERT_V11_V3_VALIDATION==='explicit-local-only'||process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE==='explicit-local-only'&&process.env.MYEONGHA_EXPERT_V11_DB==='explicit-local-only'),'EXPERT_V11_V3_SPOOL_ISOLATED_ONLY');
}
function pid(x:unknown):x is number{return Number.isSafeInteger(x)&&typeof x==='number'&&x>0}
function alive(n:number){
 try{process.kill(n,0);return true}catch(e){return (e as NodeJS.ErrnoException).code!=='ESRCH'}
}
function safeDir(dir:string,jobId:string){
 requireExpertV11(uuid.test(jobId)&&namePattern.exec(basename(dir))?.[1]===jobId&&realpathSync(dirname(dir))===realpathSync(tmpdir()),'EXPERT_V11_V3_SPOOL_SCOPE');
 const st=lstatSync(dir);requireExpertV11(st.isDirectory()&&!st.isSymbolicLink(),'EXPERT_V11_V3_SPOOL_SCOPE');
}
function regularJson(dir:string,name:string){
 const path=join(dir,name),st=lstatSync(path);
 requireExpertV11(st.isFile()&&!st.isSymbolicLink()&&st.size<=4096,'EXPERT_V11_V3_SPOOL_MARKER');
 return JSON.parse(readFileSync(path,'utf8'));
}
export function createV3JobSpool(jobId:string){
 guard();requireExpertV11(uuid.test(jobId),'EXPERT_V11_V3_SPOOL_SCOPE');
 const root=mkdtempSync(join(tmpdir(),prefix+jobId+'-'));
 try{writeFileSync(join(root,'owner.json'),JSON.stringify({version:1,jobId,pid:process.pid} satisfies Owner),{flag:'wx',mode:0o600});return root}
 catch(e){rmSync(root,{recursive:true,force:true});throw e}
}
export function recordV3EnginePid(root:string,jobId:string,enginePid:number){
 guard();safeDir(root,jobId);
 const owner=regularJson(root,'owner.json') as Owner;
 requireExpertV11(owner.version===1&&owner.jobId===jobId&&owner.pid===process.pid&&pid(enginePid),'EXPERT_V11_V3_SPOOL_OWNER');
 writeFileSync(join(root,'engine.json'),JSON.stringify({pid:enginePid}),{flag:'wx',mode:0o600});
}
/** Caller holds the isolated DB worker slot and a current job lease. Never scans/deletes another job's spool. */
export function recoverV3JobSpool(jobId:string){
 guard();requireExpertV11(uuid.test(jobId),'EXPERT_V11_V3_SPOOL_SCOPE');
 const found=readdirSync(tmpdir(),{withFileTypes:true}).filter(e=>namePattern.exec(e.name)?.[1]===jobId);
 const removable:string[]=[];
 for(const e of found){
  const dir=join(tmpdir(),e.name);
  safeDir(dir,jobId);
  const owner=regularJson(dir,'owner.json') as Owner;
  requireExpertV11(owner.version===1&&owner.jobId===jobId&&pid(owner.pid),'EXPERT_V11_V3_SPOOL_OWNER');
  requireExpertV11(!alive(owner.pid),'EXPERT_V11_V3_SPOOL_OWNER_ACTIVE');
  if(existsSync(join(dir,'engine.json'))){
   const child=regularJson(dir,'engine.json');
   requireExpertV11(pid(child.pid)&&!alive(child.pid),'EXPERT_V11_V3_SPOOL_ENGINE_ACTIVE');
  }
  removable.push(dir);
 }
 for(const dir of removable){rmSync(dir,{recursive:true,force:true,maxRetries:3,retryDelay:100});requireExpertV11(!existsSync(dir),'EXPERT_V11_V3_TEMP_CLEANUP')}
 return removable.length;
}

function handoffGuard(){
 guard();requireExpertV11(process.env.MYEONGHA_V3_DURABLE_HANDOFF_TRIAL==='explicit-local-only'&&process.env.MYEONGHA_V3_CAPACITY_TRIAL==='explicit-local-only','EXPERT_V11_HANDOFF_TRIAL_ONLY');
}
/** Only the current owner may release a completed engine spool. No source data
 * is copied or retained outside the existing protected temporary directory. */
export function releaseV3ComputedSpool(root:string,jobId:string,manifestHash:string){
 handoffGuard();safeDir(root,jobId);
 const owner=regularJson(root,'owner.json') as Owner;
 requireExpertV11(owner.version===1&&owner.jobId===jobId&&owner.pid===process.pid&&/^[a-f0-9]{64}$/u.test(manifestHash),'EXPERT_V11_V3_SPOOL_OWNER');
 const child=regularJson(root,'engine.json');
 requireExpertV11(pid(child.pid)&&!alive(child.pid),'EXPERT_V11_V3_SPOOL_ENGINE_ACTIVE');
 writeFileSync(join(root,'released.json'),JSON.stringify({jobId,manifestHash,pid:owner.pid}),{flag:'wx',mode:0o600});
}
/** Current DB lease and worker gate required. Same-host process failure only;
 * the signed DB manifest remains authoritative, never this local marker. */
export function adoptV3ComputedSpool(jobId:string,manifestHash:string){
 handoffGuard();requireExpertV11(uuid.test(jobId)&&/^[a-f0-9]{64}$/u.test(manifestHash),'EXPERT_V11_V3_SPOOL_SCOPE');
 const found=readdirSync(tmpdir(),{withFileTypes:true}).filter(e=>namePattern.exec(e.name)?.[1]===jobId);
 requireExpertV11(found.length===1,'EXPERT_V11_HANDOFF_SPOOL_MISSING');
 const root=join(tmpdir(),found[0]!.name);safeDir(root,jobId);
 const owner=regularJson(root,'owner.json') as Owner;
 const released=regularJson(root,'released.json');
 const child=regularJson(root,'engine.json');
 requireExpertV11(owner.version===1&&owner.jobId===jobId&&pid(owner.pid)&&released.jobId===jobId&&released.manifestHash===manifestHash&&pid(released.pid)&&pid(child.pid)&&!alive(child.pid),'EXPERT_V11_HANDOFF_SPOOL_INVALID');
 // After adoption the release is no longer valid for a live storage owner.
 const adopted=existsSync(join(root,'storage-adopted.json'));
 requireExpertV11(adopted?!alive(owner.pid):owner.pid===released.pid,'EXPERT_V11_V3_SPOOL_OWNER_ACTIVE');
 if(!adopted)writeFileSync(join(root,'storage-adopted.json'),JSON.stringify({jobId}),{flag:'wx',mode:0o600});
 const temp=join(root,'owner-next-'+process.pid+'.json');
 writeFileSync(temp,JSON.stringify({version:1,jobId,pid:process.pid} satisfies Owner),{flag:'wx',mode:0o600});
 renameSync(temp,join(root,'owner.json'));
 return root;
}
