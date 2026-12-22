import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const manifest=JSON.parse(readFileSync('/app/direct-trial-catalog.json','utf8'));
const keys=Object.keys(manifest);
if(keys.length!==41||!keys.every(k=>/^[a-z]+\.[a-z]+$/.test(k)&&Array.isArray(manifest[k])&&manifest[k].length))throw Error('INVALID_CATALOG');
const oldKeys= ['wealth.base','business.base','romance.base'];
const oldMap=/(const (?:products|CHAPTERS|chapterOrder)\s*=\s*)\{\s*'wealth\.base':\s*\[[^\]]+\],\s*'business\.base':\s*\[[^\]]+\],\s*'romance\.base':\s*\[[^\]]+\],?\s*\}/;
const oldList=/\[\s*'wealth\.base',\s*'business\.base',\s*'romance\.base'\s*\]/;
function patch(file,pattern,replacement){
 const s=readFileSync(file,'utf8');if(!pattern.test(s))throw Error('TRIAL_PIN_MISMATCH:'+file);writeFileSync(file,s.replace(pattern,replacement));
}
for(const file of ['/app/dist/production/family-pilot-native-request-v1.js','/app/dist/production/family-pilot-engine-proof-producer-v1.js','/saju-native-2831/scripts/expert-v11-service-delivery-v3.mjs'])patch(file,oldMap,(_,prefix)=>prefix+JSON.stringify(manifest));
for(const file of ['/app/dist/production/family-pilot-prepared-source-proof-v1.js','/app/scripts/pilot-runtime/member-zero-authority.mjs'])patch(file,oldList,JSON.stringify(keys));
// Pin the freshly built current writer; the compiled native engine remains unchanged.
const source='/app/scripts/family-pilot-private-source.mjs';
const app=process.env.APP;
if(!/^[a-f0-9]{40}$/.test(app))throw Error('APP_PIN');
const hash=createHash('sha256').update(readFileSync('/app/dist/pilot-editorial.mjs')).digest('hex');
patch(source,/1a85aa8b29df60399a91d2af65160994d55d50bc/g,app);
patch(source,/57afe9e9bdc28dae181457950fd6f4f746fb88c27d9edef6de1bf357414c39be/g,hash);
console.log('Direct specialist catalogue:',keys.length,'writer',app,hash);
