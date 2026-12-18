import test from 'node:test';
import assert from 'node:assert/strict';
import {createExactGoogleWakeTransportV1,createMemberZeroControlCoreV1} from './cloudflare-saju-member-zero-control-core.mjs';
const time=Date.UTC(2026,11,19,1);
test('ready products must have short recorded readiness and supported offers',async()=>{
 for(const window of [null,{until:time-1,productIds:['wealth.base']},{until:time+500000,productIds:['wealth.base']},
  {until:time+240000,productIds:['another-product']}]) {
  const c=createMemberZeroControlCoreV1({now:()=>time,readOfferWindow:async()=>window});
  assert.equal(await c.offers(),null);
 }
 const c=createMemberZeroControlCoreV1({now:()=>time,readOfferWindow:async()=>({until:time+60000,productIds:['wealth.base']})});
 assert.deepEqual(await c.offers(),{contract:'myeongha-member-zero-issuer-v1',until:time+60000,productIds:['wealth.base']});
});
test('a wake reserves once even if the last order exhausted the checkout budget; ambiguous dispatch is not retried',async()=>{
 let pending=true,dispatches=0;
 const c=createMemberZeroControlCoreV1({now:()=>time,readOfferWindow:async()=>null,
  reserveWake:async()=>{if(!pending)return 'empty';pending=false;return 'reserved';},executeJob:async()=>{dispatches++;throw Error();}});
 assert.equal(await c.offers(),null);assert.equal(await c.wake(),503);assert.equal(await c.wake(),202);assert.equal(dispatches,1);
});
test('federates, impersonates the dedicated control identity and runs exactly one fixed job with no customer payload',async()=>{
 const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const key={...await crypto.subtle.exportKey('jwk',pair.privateKey),kid:'one'};
 const calls=[];
 const cfg={project:'myeongha',projectNumericId:'12345678910',pool:'member-zero-wake',provider:'worker-oidc',
  region:'asia-southeast1',job:'myeongha-member-zero-issuer',issuer:'https://member-control.test.workers.dev',
  controlServiceAccount:'myeongha-member-zero-wake@myeongha.iam.gserviceaccount.com',keyId:'one',oidcPrivateJwk:key};
 const transport=async(url,opt)=>{
  calls.push({url,method:opt.method,body:JSON.parse(opt.body),auth:opt.headers.authorization,redirect:opt.redirect});
  if(url.includes('sts.'))return Response.json({access_token:'federated-token-'.repeat(3)});
  if(url.includes('iamcredentials.'))return Response.json({accessToken:'delegate-token-'.repeat(3),expireTime:new Date(time+600000).toISOString()});
  return Response.json({ignored:true});
 };
 await createExactGoogleWakeTransportV1(cfg,transport,()=>time)();
 assert.equal(calls.length,3);assert.ok(calls.every(x=>x.method==='POST'&&x.redirect==='error'));
 assert.equal(calls[0].auth,undefined);
 assert.equal(calls[1].auth,'Bearer '+'federated-token-'.repeat(3));
 assert.equal(calls[2].auth,'Bearer '+'delegate-token-'.repeat(3));
 assert.equal(calls[2].url,'https://run.googleapis.com/v2/projects/myeongha/locations/asia-southeast1/jobs/myeongha-member-zero-issuer:run');
 assert.deepEqual(calls[2].body,{});
 const [header,body,signature]=calls[0].body.subjectToken.split('.');
 const jwt=JSON.parse(Buffer.from(body,'base64url'));assert.equal(jwt.sub,'myeongha-member-zero-wake');assert.equal(jwt.exp-jwt.iat,90);
 assert.ok(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',pair.publicKey,Buffer.from(signature,'base64url'),new TextEncoder().encode(header+'.'+body)));
 assert.throws(()=>createExactGoogleWakeTransportV1({...cfg,job:'saju-production'},transport,()=>time));
 assert.throws(()=>createExactGoogleWakeTransportV1({...cfg,controlServiceAccount:'production-admin@myeongha.iam.gserviceaccount.com'},transport,()=>time));
});
