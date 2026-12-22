import {readFileSync,writeFileSync} from 'node:fs';
const ids=Object.keys(JSON.parse(readFileSync('/app/direct-trial-catalog.json')));
for(const file of ['/app/dist/production/family-pilot-prepared-source-proof-v1.js','/app/dist/production/family-pilot-release-authorizer-v1.js','/app/scripts/pilot-runtime/member-zero-authority.mjs']){
 const old=/\[\s*'wealth\.base',\s*'business\.base',\s*'romance\.base'\s*\]/;
 const s=readFileSync(file,'utf8');if(!old.test(s))throw Error('RELEASE_PIN');writeFileSync(file,s.replace(old,JSON.stringify(ids)));
}
