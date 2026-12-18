import {createCloudflareSubjectPoolV1} from './cloudflare-hyperdrive-subject-pool.mjs';
import {isCloudflareSajuKilledV1} from './cloudflare-saju-kill-switch.mjs';
import {approvedCloudflareAuthOriginV1,approvedCloudflareStage5HandoffV1,approvedCloudflarePostgresTargetV1,approvedCloudflareSameOriginPostV1} from './cloudflare-auth-db-api.mjs';
import {createProductionSajuFamilyPilotRuntimeV1} from '../apps/api/src/production-saju-family-pilot-runtime-v1.ts';
import {parseProductionUserDataRuntimeConfigV1} from '../apps/api/src/production-user-data-runtime-config.ts';
import {CLOUDFLARE_DIRECT_POSTGRES_CANDIDATE_LIMITS_V1} from '../apps/api/src/cloudflare-direct-postgres-candidate.ts';
import {Buffer} from 'node:buffer';

const PREFIX='/api/saju/family-pilot/';
const bindingHost='https://myeongha-family-issuer.internal';
const headers={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Vary':'Authorization'};
const off=()=>new Response(null,{status:404,headers});
const unready=()=>Response.json({error:'FAMILY_PILOT_ISSUER_UNAVAILABLE'},{status:503,headers});
/** For the private issuer-control binding only. It never sees a member request,
 * cookie, bearer token, invite code, or birth record. */
export function createFamilyPilotIssuerControlV1(service){
 const request=(path,method)=>service.fetch(new Request(bindingHost+path,{method,signal:AbortSignal.timeout(3000)}));
 return {
  async available(){
   try{
    const r=await request('/ready','GET');if(r.status!==204)return false;
    const until=Date.parse(r.headers.get('X-Family-Issuer-Ready-Until')??'');
    return r.headers.get('X-Family-Issuer-Contract')==='family-pilot-live-v1'&&until>Date.now()&&until<=Date.now()+300000;
   }catch{return false;}
  },
  async wake(){
   try{const r=await request('/wake','POST');return r.status===202&&r.headers.get('X-Family-Issuer-Contract')==='family-pilot-live-v1';}catch{return false;}
  },
 };
}
function parseKeyring(text){
 const config=JSON.parse(text);
 if(!config||typeof config.active!=='string'||!config.keys||typeof config.keys!=='object'||Array.isArray(config.keys))throw Error('PILOT_KEYRING_UNAVAILABLE');
 const keys=new Map();
 for(const [id,value] of Object.entries(config.keys)){
  if(!/^family-pilot-[a-z0-9-]{1,56}$/.test(id)||typeof value!=='string'||!/^[A-Za-z0-9+/]{43}=$/.test(value))throw Error('PILOT_KEYRING_UNAVAILABLE');
  const bytes=Buffer.from(value,'base64');if(bytes.length!==32)throw Error('PILOT_KEYRING_UNAVAILABLE');keys.set(id,bytes);
 }
 if(!keys.has(config.active)||keys.size>5)throw Error('PILOT_KEYRING_UNAVAILABLE');
 return {async getKey({identity,keyRef}){
  if(!identity.editionRef.startsWith('family-pilot-v1:'))throw Error('PILOT_KEY_SCOPE');
  const id=keyRef??config.active,bytes=keys.get(id);if(!bytes)throw Error('PILOT_KEY_SCOPE');
  return {keyRef:id,keyBytes:bytes};
 }};
}
export async function tryHandleCloudflareFamilyPilotV1(request,bindings){
 const url=new URL(request.url);
 if(!url.pathname.startsWith(PREFIX))return null;
 if(!/^\/api\/saju\/family-pilot\/(?:availability|redeem|readings\/[0-9a-f-]{36}(?:\/pdf)?)$/u.test(url.pathname)||url.search)return off();
 const mode=bindings?.MYEONGHA_CLOUDFLARE_FAMILY_PILOT_MODE;
 if(isCloudflareSajuKilledV1(bindings)||!['approved-family-pilot-v1','read-only-family-pilot-v1'].includes(mode))return off();
 const origin=approvedCloudflareAuthOriginV1(request,bindings);
 if(!origin||!approvedCloudflareStage5HandoffV1(bindings,origin,false))return off();
 const onlyRead=mode==='read-only-family-pilot-v1';
 const action=url.pathname.slice(PREFIX.length);
 if(onlyRead&&!action.startsWith('readings/'))return off();
 const method=action==='redeem'?'POST':'GET';
 if(request.method!==method)return new Response(null,{status:405,headers:{...headers,Allow:method}});
 if(method==='POST'&&!approvedCloudflareSameOriginPostV1(request,origin))return off();
 if(!request.headers.get('Authorization')?.startsWith('Bearer '))return new Response(null,{status:401,headers});
 let pool;
 try{
  const config=parseProductionUserDataRuntimeConfigV1(bindings);
  if(!approvedCloudflarePostgresTargetV1(config,bindings))return unready();
  const keyProvider=parseKeyring(bindings.MYEONGHA_FAMILY_PILOT_ARTIFACT_KEYRING);
  if(!onlyRead&&typeof bindings.MYEONGHA_FAMILY_PILOT_ISSUER_CONTROL?.fetch!=='function')return unready();
  const control=onlyRead?{available:async()=>false,wake:async()=>false}:createFamilyPilotIssuerControlV1(bindings.MYEONGHA_FAMILY_PILOT_ISSUER_CONTROL);
  pool=createCloudflareSubjectPoolV1(config,bindings,CLOUDFLARE_DIRECT_POSTGRES_CANDIDATE_LIMITS_V1);
  const run=createProductionSajuFamilyPilotRuntimeV1({env:bindings,pool,pilotEnabled:true,keyProvider,issuerAvailable:control.available,wakeIssuer:control.wake});
  return await run(request)??unready();
 }catch{return unready();}finally{try{await pool?.close();}catch{/* keep identity-bound result */}}
}
