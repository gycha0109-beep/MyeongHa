import {createHash,randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {acquireProductionMemberSmokeSession} from './production-member-smoke-session.mjs';

const origin='https://myeongha.gycha0109.workers.dev';
const sealed=String(process.env.MYEONGHA_FAMILY_QA_RETEST_SCOPE_V1??'').trim().split('|');
const [pinnedDigest,pinnedRelease,pinnedPrevious]=sealed;
const validPin=sealed.length===3&&/^[a-f0-9]{64}$/u.test(pinnedDigest)&&[pinnedRelease,pinnedPrevious].every(x=>/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/u.test(x))&&pinnedRelease!==pinnedPrevious;
const qaId=process.env.MYEONGHA_PRODUCTION_MEMBER_EXPECTED_SUBJECT_ID;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u;
const sha=x=>createHash('sha256').update(x,'utf8').digest('hex');
const need=condition=>{if(!condition)throw Error('PILOT_QA_PRECHECK');};
async function main(){
 need(process.env.GITHUB_REPOSITORY==='gycha0109-beep/MyeongHa'&&process.env.GITHUB_REF==='refs/heads/main');
 need(validPin&&uuid.test(qaId??'')&&sha(qaId)===pinnedDigest&&process.env.PGHOST==='aws-0-ap-southeast-1.pooler.supabase.com');
 const {accessToken}=await acquireProductionMemberSmokeSession();
 const res=await fetch(origin+'/api/me',{headers:{Authorization:'Bearer '+accessToken,Accept:'application/json'},
  redirect:'error',signal:AbortSignal.timeout(15000)});
 need(res.status===200&&(res.headers.get('cache-control')??'').includes('no-store'));
 const me=await res.json();
 need(me.ok===true&&me.data?.subjectId===qaId);
 const pieces=accessToken.split('.');
 need(pieces.length===3&&pieces[1].length<8192);
 const authId=JSON.parse(Buffer.from(pieces[1],'base64url').toString('utf8')).sub;
 need(uuid.test(authId??''));
 const hash=sha(randomBytes(32).toString('base64url'));
 const sql=`begin;
 set local statement_timeout='8s';
 set local lock_timeout='4s';
 lock table saju_family_pilot_private.invites in share row exclusive mode;
 do $qa$ begin
 if (select count(*) from saju_family_pilot_private.invites)<>1 or not exists(select 1 from saju_family_pilot_private.invites where subject_id='${qaId}'::uuid and release_ref='${pinnedPrevious}' and product_id='wealth.base' and phase='held' and attempt_id is not null and release_consumed_at is not null and ciphertext is null) then raise exception 'QA_NOT_EMPTY'; end if;
 if (select count(*) from public.subjects s join public.birth_profiles p on p.subject_id=s.id and p.profile_kind='self' and p.archived_at is null where s.id='${qaId}'::uuid and s.status='active' and s.kind='member' and p.current_revision_id is not null)<>1 then raise exception 'QA_SCOPE'; end if;
 end $qa$;
 insert into saju_family_pilot_private.invites(invite_hash,subject_id,product_id,redeem_until,release_ref)
 values ('${hash}','${qaId}'::uuid,'wealth.base',statement_timestamp()+interval '35 minutes','${pinnedRelease}');
 -- Pinned one-shot QA runs as protected database operator. Invoke the real scoped RPCs without any role grant.
 do $qa$ declare resolved uuid; revision uuid; result record;
 begin
 select subject_id into strict resolved from public.begin_member_subject_context_v1('${authId}'::uuid) where subject_kind='member';
 if resolved is distinct from '${qaId}'::uuid then raise exception 'QA_TOKEN_SCOPE'; end if;
 select current_revision_id into strict revision from public.qry_self_birth_profile_current_v1(resolved);
 select * into strict result from public.cmd_saju_family_pilot_redeem_v1(resolved,revision,'${hash}');
 if result.phase is distinct from 'queued' or result.product_id is distinct from 'wealth.base' or result.reading_id is null then raise exception 'QA_REDEEM'; end if;
 end $qa$;
 commit;`;
 const run=spawnSync('psql',['-X','-q','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],{input:sql,encoding:'utf8',timeout:17000,
  env:{...process.env,PGUSER:'postgres.cnsfpcdiyofqvhpcegfc',PGDATABASE:'postgres',PGPORT:'5432',PGSSLMODE:'verify-full',PGCONNECT_TIMEOUT:'7'}});
 if(run.status!==0){
  // Allow only this fixed diagnostic code, never SQL text, service output, or IDs.
  const code=(run.stderr??'').match(/\b(QA_NOT_EMPTY|QA_SCOPE|QA_TOKEN_SCOPE|QA_REDEEM)\b/u)?.[1]??'DB_TRANSACTION_REJECTED';
  const sqlState=(run.stderr??'').match(/(?:ERROR|FATAL):\s+([0-9A-Z]{5}):/u)?.[1];
  if(sqlState) console.error('QA_SQLSTATE:'+sqlState);
  throw Error(code);
 }
 console.log('QA_ONLY_0_KRW_REDEEM_COMMITTED_NO_MODEL_OR_PAYMENT');
}
main().catch(e=>{const allowed=['PILOT_QA_PRECHECK','QA_NOT_EMPTY','QA_SCOPE','QA_TOKEN_SCOPE','QA_REDEEM','DB_TRANSACTION_REJECTED'];
 console.error(allowed.includes(e?.message)?e.message:'QA_AUTH_OR_TRANSACTION_FAILED');process.exitCode=1;});
