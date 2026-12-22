import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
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
for(const file of ['/app/dist/production/family-pilot-prepared-source-proof-v1.js','/app/dist/production/family-pilot-release-authorizer-v1.js','/app/scripts/pilot-runtime/member-zero-authority.mjs'])patch(file,oldList,JSON.stringify(keys));
// Pin the freshly built current writer; the compiled native engine remains unchanged.
const source='/app/scripts/family-pilot-private-source.mjs';
const app=process.env.APP;
if(!/^[a-f0-9]{40}$/.test(app))throw Error('APP_PIN');
const hash=createHash('sha256').update(readFileSync('/app/dist/pilot-editorial.mjs')).digest('hex');
patch(source,/a4f7c9ccc7365da1dd16c31428a3006e1bd4277b/g,app);
patch(source,/f2407ae24f1ad71a1b190060da6a1a087a15cea7c262c9265faf2e8864ab72a2/g,hash);
const dirHash=dir=>{const h=createHash('sha256');for(const f of readdirSync(dir).sort())h.update(f).update(createHash('sha256').update(readFileSync(dir+'/'+f)).digest());return h.digest('hex')};
patch(source,/nativeReader:view\.reader\}/g,"nativeReader:view.reader,subject:q.subject,referenceDateTime:q.referenceDateTime,verifiedNativeRoot:'/saju-native-2831'}");
const engineScriptsHash=dirHash('/saju-native-2831/scripts');
const questionsHash=dirHash('/myeongha-pilot-3460/docs/architecture/saju-editorial-questions-v1');
patch(source,/72a443132f960207cfe5a13cfdfa45c584e9c080b3396da9605129a0e26a18e6/g,engineScriptsHash);
patch(source,/b30ed80296a00fb00483311f276b6927aad137f43ca5912b1df62638ad0cb776/g,questionsHash);
console.log('Direct specialist catalogue:',keys.length,'writer',app,hash);

