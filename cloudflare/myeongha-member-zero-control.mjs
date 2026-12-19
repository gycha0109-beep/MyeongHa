import {WorkerEntrypoint} from 'cloudflare:workers';
import pg from 'pg';
import {createExactGoogleWakeTransportV1,createMemberZeroControlCoreV1} from '../workers/cloudflare-saju-member-zero-control-core.mjs';

const noStore={'Cache-Control':'private, no-store'};
const contract='myeongha-member-zero-issuer-v1';
const httpsOrigin='https://member-zero-issuer.internal';
const disabled=()=>new Response(null,{status:404,headers:noStore});
export default {fetch:disabled};

export class MemberZeroControl extends WorkerEntrypoint{
 async fetch(request){
  const u=new URL(request.url);
  if(u.origin!==httpsOrigin||u.search||request.body!==null||request.headers.has('Authorization')||
    request.headers.has('Cookie')||!((u.pathname==='/offers'&&request.method==='GET')||
    (u.pathname==='/wake'&&request.method==='POST')))return disabled();
  const e=this.env;
  if(e.MEMBER_ZERO_CONTROL_MODE!==contract||typeof e.MEMBER_ZERO_CONTROL_DB?.connectionString!=='string')
   return new Response(null,{status:503,headers:noStore});
  const query=async sql=>{
   const c=new pg.Client({connectionString:e.MEMBER_ZERO_CONTROL_DB.connectionString,
    connectionTimeoutMillis:1200,query_timeout:1200,statement_timeout:1000});
   try{
    await c.connect();
    const {rows}=await c.query("select current_user as name, (rolsuper or rolcreaterole or rolcreatedb or rolbypassrls) as elevated from pg_roles where rolname=current_user");
    if(rows.length!==1||rows[0].name!=='myeongha_family_pilot_control_v1'||rows[0].elevated!==false)throw Error();
    return (await c.query(sql)).rows;
   }finally{try{await c.end();}catch{/* no credential diagnostics */}}
  };
  try{
   const control=createMemberZeroControlCoreV1({
    readOfferWindow:async()=>{
     const rows=await query('select * from public.qry_saju_member_zero_offers_v1()');
     return rows.length?{until:Math.min(...rows.map(r=>new Date(r.ready_until).getTime())),productIds:rows.map(r=>r.product_id)}:null;
    },
    reserveWake:async()=>{
     const rows=await query('select public.internal_saju_member_zero_reserve_wake_v1() as state');
     return rows.length===1?rows[0].state:null;
    },
    executeJob:createExactGoogleWakeTransportV1({project:e.GOOGLE_PROJECT,projectNumericId:e.GOOGLE_PROJECT_NUMBER,
     pool:e.GOOGLE_WIF_POOL,provider:e.GOOGLE_WIF_PROVIDER,controlServiceAccount:e.GOOGLE_WAKE_SERVICE_ACCOUNT,
     issuer:e.GOOGLE_WIF_ISSUER,keyId:e.GOOGLE_WIF_KEY_ID,oidcPrivateJwk:e.MEMBER_ZERO_OIDC_SIGNING_JWK,
     region:'asia-southeast1',job:'myeongha-family-pilot-issuer'}),
   });
   if(u.pathname==='/wake')return new Response(null,{status:await control.wake(),headers:{...noStore,'X-Myeongha-Issuer-Contract':contract}});
   const offers=await control.offers();
   if(!offers)return new Response(null,{status:503,headers:noStore});
   return Response.json(offers.productIds,{headers:{...noStore,'X-Myeongha-Issuer-Contract':contract,
    'X-Myeongha-Ready-Until':new Date(offers.until).toUTCString()}});
  }catch{return new Response(null,{status:503,headers:noStore});}
 }
}
