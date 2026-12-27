import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const source=resolve(process.argv[2]??'');
const pin='e6d6ddc560bfb4c70669b51afcb4b55d3f091d44';
const git=(args)=>execFileSync('git',['-C',source,...args],{encoding:'utf8'}).trim();
if(!process.argv[2]||git(['rev-parse','HEAD'])!==pin||git(['status','--porcelain','--untracked-files=no','--','src','package-lock.json']))throw Error('Use the exact checked-out Saju commit with clean source and npm ci dependencies: '+pin);
const dir=mkdtempSync(join(tmpdir(),'mh-free-chat-engine-'));
try{
 const path=join(dir,'entry.ts');
 const sourcePath=join(source,'src').replaceAll('\\','/');
 const template=readFileSync(new URL('./free-chat-engine-entry.template.txt',import.meta.url),'utf8');
 writeFileSync(path,template.replaceAll('__SAJU_SOURCE__',sourcePath));
 const output=fileURLToPath(new URL('../../workers/free-chat-engine-pinned.mjs',import.meta.url));
 const npx=process.platform==='win32'?'npx.cmd':'npx';
 execFileSync(npx,['--yes','esbuild@0.25.12',path,'--bundle','--platform=node','--format=esm','--target=node20','--minify','--outfile='+output],{stdio:'inherit',shell:process.platform==='win32'});
}finally{rmSync(dir,{recursive:true,force:true})}