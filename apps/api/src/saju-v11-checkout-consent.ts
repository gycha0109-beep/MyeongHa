import {createHash,randomBytes} from 'node:crypto';
import type {Pool} from 'pg';
import {ExpertV11FoundationPostgres} from './saju-expert-v11-foundation-postgres.js';
import {READING_RETENTION_DISCLOSURE} from '../../../packages/api-client/src/saju-narrative-surface.js';
const revision='saju-v11-retention-20261206';
const hash=(s:string)=>createHash('sha256').update(s,'utf8').digest('hex');
const noticeHash=hash(revision+'\n'+READING_RETENTION_DISCLOSURE);
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
type Actor={userId:string;subjectId:string};
/** Local checkout boundary only; production routes remain disabled. */
export function createIsolatedV11CheckoutConsent(pool:Pool,authenticate:(request:Request)=>Promise<Actor|null>){
 const db=new ExpertV11FoundationPostgres(pool,'admin_fixture');
 return async(request:Request)=>{
  const url=new URL(request.url);
  const reply=(status:number,data:unknown)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
  if(!['127.0.0.1','localhost'].includes(url.hostname)||request.method!=='POST'||!['/isolated/v11/notice/present','/isolated/v11/notice/confirm'].includes(url.pathname))return reply(404,{});
  const actor=await authenticate(request);
  if(!actor)return reply(401,{});
  try{
   const text=await request.text();if(text.length>4096)return reply(413,{});
   const b=JSON.parse(text);if(!uuid.test(b.purchaseIntentId??'')||!uuid.test(actor.subjectId)||!uuid.test(actor.userId))return reply(400,{});
   return await db.transaction(async c=>{
    const owner=await c.query("select 1 from public.subjects where id=$1 and auth_user_id=$2 and kind='member' and status='active'",[actor.subjectId,actor.userId]);
    if(owner.rowCount!==1)return reply(403,{});
    if(url.pathname.endsWith('/present')){
     if(Object.keys(b).length!==1)return reply(400,{});
     const challenge=randomBytes(32).toString('hex');
     const {rows:[r]}=await c.query('select commerce_saju_private.present_v11_retention_notice_v1($1,$2,$3,$4) ok',[b.purchaseIntentId,actor.subjectId,noticeHash,hash(challenge)]);
     if(!r?.ok)return reply(409,{});
     return reply(200,{purchaseIntentId:b.purchaseIntentId,revision,notice:READING_RETENTION_DISCLOSURE,challenge});
    }
    if(b.accepted!==true||b.revision!==revision||typeof b.challenge!=='string'||!/^[a-f0-9]{64}$/u.test(b.challenge)||Object.keys(b).sort().join('|')!=='accepted|challenge|purchaseIntentId|revision')return reply(400,{});
    await c.query('select commerce_saju_private.confirm_v11_retention_notice_v1($1,$2,$3,$4)',[b.purchaseIntentId,actor.subjectId,noticeHash,hash(b.challenge)]);
    return reply(200,{accepted:true,purchaseIntentId:b.purchaseIntentId,revision});
   });
  }catch{return reply(409,{code:'V11_NOTICE_DENIED'})}
 };
}
