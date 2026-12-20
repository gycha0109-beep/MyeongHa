import {createMemberZeroPublicWrapProviderV1} from './saju-member-zero-envelope-key-v1.js';
import {createPublicKey, type KeyObject} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {assembleProductionMemberZeroJobV1} from './production-saju-member-zero-job-assembly-v1.js';
import type {PostgresTransactionQueryV1} from './postgres-subject-execution.js';
import type {FamilyPilotSourceTrustV1} from './saju-family-pilot-prepared-proof-v1.js';
import type {SajuNarrativeArtifactKeyProviderV1} from './saju-narrative-artifact-crypto-v1.js';

const role='myeongha_family_pilot_issuer_v1';
const approvedPooler='aws-0-ap-southeast-1.pooler.supabase.com';
export function memberZeroIssuerDbLoginV1(host:string){
 if(host.endsWith('.pooler.supabase.com')&&host!==approvedPooler)throw Error('FAMILY_PILOT_JOB_CONFIGURATION');
 return host===approvedPooler?role+'.cnsfpcdiyofqvhpcegfc':role;
}
const meta='http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity';
const token=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/u;
const arn=/^member-zero-[a-z0-9-]{1,56}$/u;
function need(v:unknown):asserts v{if(!v)throw Error('FAMILY_PILOT_JOB_CONFIGURATION');}
function env(e:NodeJS.ProcessEnv,key:string,regex?:RegExp){
 const v=e[key];need(typeof v==='string'&&v.length>0&&v.length<=20000&&(!regex||regex.test(v)));return v;
}
function key(s:string):KeyObject{
 need(/^[A-Za-z0-9+/]{59}=$/u.test(s));
 const bytes=Buffer.from(s,'base64');
 need(bytes.toString('base64')===s);
 const v=createPublicKey({key:bytes,format:'der',type:'spki'});need(v.asymmetricKeyType==='ed25519');
 return v;
}
export function productionMemberZeroJobSettingsV1(e:NodeJS.ProcessEnv){
 need(e.NODE_ENV==='production'&&e.MYEONGHA_MEMBER_ZERO_ISSUER_MODE==='private-ordinary-checkout-v1');
 need(e.CLOUD_RUN_JOB==='myeongha-family-pilot-issuer'&&e.CLOUD_RUN_TASK_INDEX==='0'&&
    e.CLOUD_RUN_TASK_COUNT==='1'&&e.CLOUD_RUN_TASK_ATTEMPT==='0');
 const sourceUrl=env(e,'MYEONGHA_MEMBER_ZERO_SOURCE_URL'),url=new URL(sourceUrl);
 need(url.protocol==='https:'&&url.hostname.endsWith('.run.app')&&url.pathname==='/internal/family-pilot/source/v1'&&!url.port&&!url.search&&!url.hash&&!url.password&&!url.username);
 const trust:Omit<FamilyPilotSourceTrustV1,'releaseRef'>={
  audience:'myeongha-member-zero-live-v1',
  engineCommit:env(e,'MYEONGHA_MEMBER_ZERO_ENGINE_COMMIT',/^[a-f0-9]{40}$/u),engineVersion:env(e,'MYEONGHA_MEMBER_ZERO_ENGINE_VERSION',token),
  engine:{issuer:env(e,'MYEONGHA_MEMBER_ZERO_ENGINE_ISSUER',token),keyId:env(e,'MYEONGHA_MEMBER_ZERO_ENGINE_KEY_ID',token),verificationKey:key(env(e,'MYEONGHA_MEMBER_ZERO_ENGINE_PUBLIC_KEY'))},
  release:{issuer:env(e,'MYEONGHA_MEMBER_ZERO_RELEASE_ISSUER',token),keyId:env(e,'MYEONGHA_MEMBER_ZERO_RELEASE_KEY_ID',token),verificationKey:key(env(e,'MYEONGHA_MEMBER_ZERO_RELEASE_PUBLIC_KEY'))},
 };
 need(trust.engine.issuer!==trust.release.issuer&&trust.engine.keyId!==trust.release.keyId&&
  !trust.engine.verificationKey.equals(trust.release.verificationKey));
 const keyRef=env(e,'MYEONGHA_MEMBER_ZERO_ARTIFACT_KEY_ID',arn);
 let artifactKeys:SajuNarrativeArtifactKeyProviderV1;
 if(e.MYEONGHA_MEMBER_ZERO_ARTIFACT_PUBLIC_JWK!==undefined){
  if(e.MYEONGHA_MEMBER_ZERO_ARTIFACT_KEY!==undefined)throw Error('FAMILY_PILOT_JOB_CONFIGURATION');
  artifactKeys=createMemberZeroPublicWrapProviderV1(keyRef,env(e,'MYEONGHA_MEMBER_ZERO_ARTIFACT_PUBLIC_JWK'));
 }else{
  const c=env(e,'MYEONGHA_MEMBER_ZERO_ARTIFACT_KEY',/^[A-Za-z0-9+/]{43}=$/u),k=Buffer.from(c,'base64');
  need(k.length===32&&k.toString('base64')===c);
  artifactKeys={async getKey({identity,keyRef:requested}){
   need(identity.editionRef.startsWith('member-zero-v1:')&&(requested===undefined||requested===keyRef));
   return {keyRef,keyBytes:Buffer.from(k)};
  }};
 }
 return {sourceUrl,trust,artifactKeys,dedicatedEditorialApiKey:env(e,'MYEONGHA_MEMBER_ZERO_MODEL_KEY'),
  host:env(e,'MYEONGHA_MEMBER_ZERO_DB_HOST',/^(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/u),
  database:env(e,'MYEONGHA_MEMBER_ZERO_DB_NAME',/^[a-z][a-z0-9_]{0,62}$/u),
  password:env(e,'MYEONGHA_MEMBER_ZERO_DB_PASSWORD')};
}
async function sourceIdToken(audience:string){
 const url=new URL(meta);url.searchParams.set('audience',audience);url.searchParams.set('format','full');
 const r=await fetch(url,{headers:{'Metadata-Flavor':'Google'},redirect:'error',signal:AbortSignal.timeout(5000)});
 need(r.ok&&r.headers.get('metadata-flavor')==='Google');
 return r.text();
}
export async function executeProductionMemberZeroJobMainV1(){
 const c=productionMemberZeroJobSettingsV1(process.env);
 const font=await readFile('/app/pilot-font/NotoSansCJKkr-Regular.otf');
 const ca=await readFile('/var/run/secrets/myeongha-db-ca/ca.pem','utf8');
 const pool=new pg.Pool({host:c.host,database:c.database,user:memberZeroIssuerDbLoginV1(c.host),password:c.password,port:5432,
  ssl:{ca,rejectUnauthorized:true},max:1,idleTimeoutMillis:1000,connectionTimeoutMillis:5000,statement_timeout:10000});
 const executeIssuer=async <T>(f:(db:PostgresTransactionQueryV1)=>Promise<T>)=>{
  const session=await pool.connect();
  let healthy=true;
  try{
   await session.query('begin');
   const check=await session.query<{who:string;privileged:boolean}>(
    "select current_user::text as who, (r.rolsuper or r.rolbypassrls or r.rolcreaterole or r.rolcreatedb) as privileged from pg_catalog.pg_roles r where r.rolname=current_user");
   need(check.rows.length===1&&check.rows[0]?.who===role&&check.rows[0].privileged===false);
   const r=await f({async query<Row=Record<string,unknown>>(q:string,values?:readonly unknown[]){
    return {rows:(await session.query(q,values?[...values]:undefined)).rows as Row[]};
   }});
   await session.query('commit');return r;
  }catch(e){try{await session.query('rollback');}catch{healthy=false;}throw e;}
  finally{session.release(!healthy);}
 };
 try{
  const run=assembleProductionMemberZeroJobV1({sourceUrl:c.sourceUrl,trust:c.trust,artifactKeys:c.artifactKeys,
   dedicatedEditorialApiKey:c.dedicatedEditorialApiKey,pdfFont:font,
   executeIssuer,identityTokenForSource:sourceIdToken,observeCost:cost=>{console.log(JSON.stringify({event:'member-zero-model-charge',costMicroUsd:cost}));}});
  const result=await run();console.log(JSON.stringify({event:'member-zero-job',result}));
  return result==='held'?1:0;
 }finally{await pool.end();}
}
