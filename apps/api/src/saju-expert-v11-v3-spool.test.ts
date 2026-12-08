import {describe,it,expect,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {existsSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createV3JobSpool,recordV3EnginePid,recoverV3JobSpool} from './saju-expert-v11-v3-spool.js';

describe('v3 job spool recovery',()=>{
 it('refuses a live owner, malformed marker and another job',()=>{
  vi.stubEnv('MYEONGHA_EXPERT_V11_V3_VALIDATION','explicit-local-only');
  const id=randomUUID(),other=randomUUID(),root=createV3JobSpool(id);
  try{
   expect(recoverV3JobSpool(other)).toBe(0);
   expect(()=>recoverV3JobSpool(id)).toThrow('EXPERT_V11_V3_SPOOL_OWNER_ACTIVE');
   expect(existsSync(root)).toBe(true);
   writeFileSync(join(root,'owner.json'),'{}');
   expect(()=>recoverV3JobSpool(id)).toThrow('EXPERT_V11_V3_SPOOL_OWNER');
  }finally{rmSync(root,{recursive:true,force:true});vi.unstubAllEnvs()}
 });
 it('does not remove files while the recorded engine remains alive; cleans after real termination',async()=>{
  vi.stubEnv('MYEONGHA_EXPERT_V11_V3_VALIDATION','explicit-local-only');
  const child=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'});
  const done=once(child,'exit');
  const owner=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'}),ownerDone=once(owner,'exit');
  const id=randomUUID(),root=createV3JobSpool(id);
  try{
   expect(child.pid&&owner.pid).toBeTruthy();
   recordV3EnginePid(root,id,child.pid!);
   writeFileSync(join(root,'owner.json'),JSON.stringify({version:1,jobId:id,pid:owner.pid}));
   writeFileSync(join(root,'unfinished.json'),'partial fixture');
   owner.kill('SIGKILL');await ownerDone;
   expect(()=>recoverV3JobSpool(id)).toThrow('EXPERT_V11_V3_SPOOL_ENGINE_ACTIVE');
   expect(existsSync(root)).toBe(true);
   child.kill('SIGKILL');await done;
   expect(recoverV3JobSpool(id)).toBe(1);
   expect(existsSync(root)).toBe(false);
   expect(recoverV3JobSpool(id)).toBe(0);
  }finally{if(owner.exitCode===null&&owner.signalCode===null)owner.kill();if(child.exitCode===null&&child.signalCode===null)child.kill();rmSync(root,{recursive:true,force:true});vi.unstubAllEnvs()}
 });
});
