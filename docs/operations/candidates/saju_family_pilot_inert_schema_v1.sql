begin;
set local lock_timeout = '2s';
set local statement_timeout = '20s';
do $pilot_preflight$
begin
 if pg_catalog.to_regnamespace('saju_family_pilot_private') is not null
   or exists(select 1 from pg_catalog.pg_proc where proname like '%saju_family_pilot%')
   or not exists(select 1 from pg_catalog.pg_roles where rolname = 'myeongha_api_executor')
 then raise exception 'PILOT_SCHEMA_NOT_VACANT'; end if;
end
$pilot_preflight$;
-- Review-only, not an automatic production migration. No changes to paid receipts,
-- prices, ordinary entitlements, existing reports or global release flags.

create schema saju_family_pilot_private;
revoke all on schema saju_family_pilot_private from public, anon, authenticated, service_role, myeongha_api_executor;
create table saju_family_pilot_private.invites (
  invite_hash text primary key check (invite_hash ~ '^[a-f0-9]{64}$'),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  product_id text not null check (product_id in ('business.base','romance.base','wealth.base')),
  created_at timestamptz not null default statement_timestamp(),
  redeem_until timestamptz not null,
  revoked_at timestamptz,
  claimed_at timestamptz,
  reading_id uuid unique,
  birth_revision_id uuid,
  phase text check (phase in ('queued','generating','ready','held')),
  -- Encrypted by the same private issuer service before persisting it.
  ciphertext bytea,
  attempt_id uuid,
  attempt_at timestamptz,
  source_hash text check (source_hash ~ '^[a-f0-9]{64}$'),
  check (redeem_until > created_at and redeem_until <= created_at + interval '48 hours'),
  check ((reading_id is null and claimed_at is null and birth_revision_id is null and phase is null)
      or (reading_id is not null and claimed_at is not null and birth_revision_id is not null and phase is not null)),
  check ((phase = 'ready') is not true or (source_hash is not null and ciphertext is not null and octet_length(ciphertext) between 1 and 1400000)),
  check ((attempt_id is null) = (attempt_at is null)),
  check ((phase in ('generating','ready','held')) is not true or attempt_id is not null)
);
alter table saju_family_pilot_private.invites enable row level security;
revoke all on saju_family_pilot_private.invites from public, anon, authenticated, service_role, myeongha_api_executor;

-- The guarded applicant and allowlisted product are provisioned server-side.
-- Only the same verified member can atomically consume this invitation.
create function public.cmd_saju_family_pilot_redeem_v1(p_subject uuid,p_birth uuid,p_hash text)
returns table(reading_id uuid,product_id text,phase text)
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.assert_myeongha_subject_context_v1(p_subject);
  if not exists (select 1 from public.subjects s where s.id=p_subject and s.kind='member' and s.status='active') then return; end if;
  if not exists (select 1 from public.birth_profiles p where p.subject_id=p_subject and p.profile_kind='self'
                 and p.archived_at is null and p.current_revision_id=p_birth for share) then return; end if;
  -- The single locked row is also the issuer's outbox. An exact replay never
  -- creates a new reading, repeats the model call or changes the birth revision.
  return query
  update saju_family_pilot_private.invites i set
    reading_id=coalesce(i.reading_id,pg_catalog.gen_random_uuid()),
    birth_revision_id=coalesce(i.birth_revision_id,p_birth),
    claimed_at=coalesce(i.claimed_at,statement_timestamp()),
    phase=coalesce(i.phase,'queued')
  where i.invite_hash=p_hash and i.subject_id=p_subject and i.revoked_at is null
    and ((i.reading_id is null and i.redeem_until>statement_timestamp()) or i.birth_revision_id=p_birth)
  returning i.reading_id,i.product_id,i.phase;
end; $$;

create function public.qry_saju_family_pilot_read_v1(p_subject uuid,p_reading uuid)
returns table(reading_id uuid,product_id text,phase text)
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.assert_myeongha_subject_context_v1(p_subject);
  return query select i.reading_id,i.product_id,i.phase from saju_family_pilot_private.invites i
   join public.subjects s on s.id=i.subject_id and s.kind='member' and s.status='active'
   where i.subject_id=p_subject and i.reading_id=p_reading and i.revoked_at is null;
end; $$;

revoke all on function public.cmd_saju_family_pilot_redeem_v1(uuid,uuid,text) from public,anon,authenticated,service_role;
revoke all on function public.qry_saju_family_pilot_read_v1(uuid,uuid) from public,anon,authenticated,service_role;


create function public.internal_saju_family_pilot_claim_v1()
returns table(subject_id uuid,reading_id uuid,birth_revision_id uuid,product_id text,attempt_id uuid)
language sql security definer set search_path = ''
as $$
 with next as (
  select i.invite_hash from saju_family_pilot_private.invites i
   join public.subjects s on s.id=i.subject_id and s.kind='member' and s.status='active'
   where i.phase='queued' and i.revoked_at is null
    and i.claimed_at>=statement_timestamp()-interval '1 hour'
   order by i.claimed_at,i.invite_hash
   for update of i skip locked limit 1
 )
 update saju_family_pilot_private.invites i
 set phase='generating', attempt_id=pg_catalog.gen_random_uuid(),attempt_at=statement_timestamp()
 from next where i.invite_hash=next.invite_hash
 returning i.subject_id,i.reading_id,i.birth_revision_id,i.product_id,i.attempt_id;
$$;
-- The private issuer may read exactly the current leased self revision. It
-- cannot browse profiles, select a subject, or supply arbitrary birth input.
-- Deploy only after an approved production source and purpose-scoped role exist.
create function public.internal_saju_family_pilot_birth_for_lease_v1(
 p_reading uuid,p_attempt uuid,p_subject uuid,p_birth uuid,p_product text
)
returns table(calendar_type text,birth_date text,birth_time text,time_known boolean,is_leap_month boolean,sex text)
language sql stable security definer set search_path = ''
as $$
 select r.calendar_type,
        pg_catalog.to_char(r.birth_date::timestamp,'YYYY-MM-DD'),
        r.birth_time::text,r.time_known,r.is_leap_month,r.sex
 from saju_family_pilot_private.invites i
 join public.subjects s on s.id=i.subject_id and s.kind='member' and s.status='active' and s.merged_into_subject_id is null
 join public.birth_profile_revisions r on r.id=i.birth_revision_id and r.subject_id=i.subject_id
 join public.birth_profiles b on b.id=r.birth_profile_id and b.subject_id=r.subject_id
                           and b.profile_kind='self' and b.archived_at is null and b.current_revision_id=r.id
 where i.reading_id=p_reading and i.attempt_id=p_attempt and i.subject_id=p_subject
   and i.birth_revision_id=p_birth and i.product_id=p_product
   and i.phase='generating' and i.revoked_at is null
   and i.attempt_at>=statement_timestamp()-interval '10 minutes';
$$;
revoke all on function public.internal_saju_family_pilot_birth_for_lease_v1(uuid,uuid,uuid,uuid,text)
 from public,anon,authenticated,service_role,myeongha_api_executor;

create function public.internal_saju_family_pilot_finish_v1(p_reading uuid,p_attempt uuid,p_hash text,p_ciphertext bytea)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
 update saju_family_pilot_private.invites i set phase='ready',source_hash=p_hash,ciphertext=p_ciphertext
 where i.reading_id=p_reading and i.attempt_id=p_attempt and i.phase='generating'
 and i.revoked_at is null and p_hash ~ '^[a-f0-9]{64}$' and octet_length(p_ciphertext) between 1 and 1400000
 and exists (select 1 from public.subjects s where s.id=i.subject_id and s.kind='member' and s.status='active' for share);
 return found;
end; $$;
create function public.internal_saju_family_pilot_hold_v1(p_reading uuid,p_attempt uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
 update saju_family_pilot_private.invites i set phase='held'
 where i.reading_id=p_reading and i.attempt_id=p_attempt and i.phase='generating';
 return found;
end; $$;
create function public.qry_saju_family_pilot_artifact_v1(p_subject uuid,p_reading uuid,p_product text)
returns table(source_hash text,ciphertext bytea)
language plpgsql security definer set search_path = ''
as $$
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 return query select i.source_hash,i.ciphertext from saju_family_pilot_private.invites i
  join public.subjects s on s.id=i.subject_id and s.kind='member' and s.status='active'
  where i.subject_id=p_subject and i.reading_id=p_reading and i.product_id=p_product
  and i.revoked_at is null and i.phase='ready';
end; $$;
revoke all on function public.internal_saju_family_pilot_claim_v1() from public,anon,authenticated,service_role,myeongha_api_executor;
revoke all on function public.internal_saju_family_pilot_finish_v1(uuid,uuid,text,bytea) from public,anon,authenticated,service_role,myeongha_api_executor;
revoke all on function public.internal_saju_family_pilot_hold_v1(uuid,uuid) from public,anon,authenticated,service_role,myeongha_api_executor;
revoke all on function public.qry_saju_family_pilot_artifact_v1(uuid,uuid,text) from public,anon,authenticated,service_role;

-- The distinct issuance-role grants are intentionally not applied by this
-- candidate. Add only during a verified deployment to the dedicated issuer.
create function public.qry_saju_family_pilot_available_v1(p_subject uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 return exists(select 1 from saju_family_pilot_private.invites i
 join public.subjects s on s.id=i.subject_id and s.kind='member' and s.status='active'
 where i.subject_id=p_subject and i.revoked_at is null and (i.reading_id is not null or i.redeem_until>statement_timestamp()));
end; $$;
revoke all on function public.qry_saju_family_pilot_available_v1(uuid) from public,anon,authenticated,service_role;

-- Review-only; queue-control role may receive this one function after approval.
-- Retry after the short deadline only while the same request is still queued.
alter table saju_family_pilot_private.invites add column wake_reserved_until timestamptz;
create function public.internal_saju_family_pilot_reserve_wake_v1()
returns boolean
language sql security definer set search_path=pg_catalog
as $$
  with picked as (
    select i.invite_hash
    from saju_family_pilot_private.invites i
    where i.phase='queued' and i.revoked_at is null
      and i.redeem_until>statement_timestamp()
      and (i.wake_reserved_until is null or i.wake_reserved_until<=statement_timestamp())
    order by i.reading_id
    for update skip locked limit 1
  ),
  marked as (
    update saju_family_pilot_private.invites i
    set wake_reserved_until=statement_timestamp()+interval '1 minute'
    from picked p where p.invite_hash=i.invite_hash
    returning true
  ) select exists(select 1 from marked);
$$;
revoke all on function public.internal_saju_family_pilot_reserve_wake_v1()
 from public,anon,authenticated,service_role,myeongha_api_executor;

-- Apply only after the pilot base migration. This creates no login or grants.

alter table saju_family_pilot_private.invites
 add column source_request_hash text check (source_request_hash ~ '^[a-f0-9]{64}$'),
 add column source_build_reserved_at timestamptz,
 add column source_prepared_hash text check (source_prepared_hash ~ '^[a-f0-9]{64}$'),
 add column source_native_hash text check (source_native_hash ~ '^[a-f0-9]{64}$'),
 add column source_proof_expires_at timestamptz,
 add constraint family_source_build_complete check (
   (source_request_hash is null) = (source_build_reserved_at is null)
 ),
 add constraint family_source_proof_complete check (
   (source_prepared_hash is null and source_native_hash is null and source_proof_expires_at is null) or
   (source_build_reserved_at is not null and source_prepared_hash is not null
     and source_native_hash is not null and source_proof_expires_at is not null)
 );
create function public.internal_saju_family_pilot_reserve_source_v1(
 p_reading uuid,p_attempt uuid,p_subject uuid,p_birth uuid,p_product text,p_request_hash text
) returns boolean language plpgsql security definer set search_path = ''
as $$
begin
 update saju_family_pilot_private.invites i
 set source_request_hash=p_request_hash,source_build_reserved_at=statement_timestamp()
 where i.reading_id=p_reading and i.attempt_id=p_attempt and i.subject_id=p_subject
   and i.birth_revision_id=p_birth and i.product_id=p_product
   and i.phase='generating' and i.revoked_at is null and i.source_request_hash is null
   and p_request_hash ~ '^[a-f0-9]{64}$'
   and i.redeem_until>statement_timestamp()
   and i.attempt_at>=statement_timestamp()-interval '10 minutes'
   and exists (select 1 from public.subjects s where s.id=p_subject
     and s.kind='member' and s.status='active' and s.merged_into_subject_id is null for share)
   and exists (select 1 from public.birth_profiles b where b.subject_id=p_subject
     and b.profile_kind='self' and b.current_revision_id=p_birth and b.archived_at is null for share);
 return found;
end; $$;
revoke all on function public.internal_saju_family_pilot_reserve_source_v1(uuid,uuid,uuid,uuid,text,text)
 from public,anon,authenticated,service_role,myeongha_api_executor;
create function public.internal_saju_family_pilot_reserve_engine_proof_v1(
 p_reading uuid,p_attempt uuid,p_subject uuid,p_birth uuid,p_product text,p_request_hash text,
 p_prepared_hash text,p_native_hash text,p_expires timestamptz
) returns boolean language plpgsql security definer set search_path = ''
as $$
begin
 update saju_family_pilot_private.invites i
 set source_prepared_hash=p_prepared_hash,source_native_hash=p_native_hash,source_proof_expires_at=p_expires
 where i.reading_id=p_reading and i.attempt_id=p_attempt and i.subject_id=p_subject
   and i.birth_revision_id=p_birth and i.product_id=p_product and i.source_request_hash=p_request_hash
   and i.phase='generating' and i.revoked_at is null and i.source_prepared_hash is null
   and p_prepared_hash ~ '^[a-f0-9]{64}$' and p_native_hash ~ '^[a-f0-9]{64}$'
   and i.redeem_until>statement_timestamp()
   and i.attempt_at>=statement_timestamp()-interval '10 minutes'
   and p_expires>statement_timestamp() and p_expires<=i.attempt_at+interval '10 minutes'
   and exists (select 1 from public.subjects s where s.id=p_subject
     and s.kind='member' and s.status='active' and s.merged_into_subject_id is null for share)
   and exists (select 1 from public.birth_profiles b where b.subject_id=p_subject
     and b.profile_kind='self' and b.current_revision_id=p_birth and b.archived_at is null for share);
 return found;
end; $$;
revoke all on function public.internal_saju_family_pilot_reserve_engine_proof_v1(uuid,uuid,uuid,uuid,text,text,text,text,timestamptz)
 from public,anon,authenticated,service_role,myeongha_api_executor;

-- Review-only additive candidate. Run only after the pilot base and native reservation migrations.
-- Explicit allowlist: only an operator can bind a release ref to a single invite.

alter table saju_family_pilot_private.invites
 add column release_ref text unique check (release_ref ~ '^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$'),
 add column release_proof_hash text check (release_proof_hash ~ '^[a-f0-9]{64}$'),
 add column release_consumed_at timestamptz,
 add constraint family_pilot_release_receipt_complete check (
   (release_proof_hash is null and release_consumed_at is null) or
   (release_ref is not null and release_proof_hash is not null and release_consumed_at is not null)
 );
create function public.internal_saju_family_pilot_consume_release_v1(
 p_subject uuid,p_reading uuid,p_attempt uuid,p_birth uuid,p_product text,
 p_release_ref text,p_engine_proof_hash text,p_proof_expires_at timestamptz
) returns timestamptz language sql security definer set search_path = ''
as $$
 update saju_family_pilot_private.invites i
 set release_proof_hash=p_engine_proof_hash,release_consumed_at=statement_timestamp()
 where i.subject_id=p_subject and i.reading_id=p_reading and i.attempt_id=p_attempt
   and i.birth_revision_id=p_birth and i.product_id=p_product and i.release_ref=p_release_ref
   and i.phase='generating' and i.revoked_at is null and i.release_consumed_at is null
   and p_engine_proof_hash ~ '^[a-f0-9]{64}$'
   and i.redeem_until>statement_timestamp()
   and i.attempt_at>=statement_timestamp()-interval '10 minutes'
   and i.source_prepared_hash is not null and i.source_native_hash is not null
   and i.source_proof_expires_at=p_proof_expires_at
   and p_proof_expires_at>statement_timestamp()
   and p_proof_expires_at<=statement_timestamp()+interval '10 minutes'
   and exists (select 1 from public.subjects s where s.id=p_subject
     and s.kind='member' and s.status='active' and s.merged_into_subject_id is null for share)
   and exists (select 1 from public.birth_profiles b where b.subject_id=p_subject
     and b.profile_kind='self' and b.current_revision_id=p_birth and b.archived_at is null for share)
 returning least(i.redeem_until,p_proof_expires_at,i.attempt_at+interval '10 minutes')
$$;
revoke all on function public.internal_saju_family_pilot_consume_release_v1(uuid,uuid,uuid,uuid,text,text,text,timestamptz)
 from public,anon,authenticated,service_role,myeongha_api_executor;
-- Publishing requires prior authorization from the independent release role.
-- Replace under the same transaction; existing restricted function ACLs stay intact.
create or replace function public.internal_saju_family_pilot_finish_v1(
 p_reading uuid,p_attempt uuid,p_hash text,p_ciphertext bytea
) returns boolean language plpgsql security definer set search_path = ''
as $$
begin
 update saju_family_pilot_private.invites i set phase='ready',source_hash=p_hash,ciphertext=p_ciphertext
 where i.reading_id=p_reading and i.attempt_id=p_attempt and i.phase='generating'
   and i.revoked_at is null and p_hash ~ '^[a-f0-9]{64}$' and octet_length(p_ciphertext) between 1 and 1400000
   and i.release_ref is not null and i.release_proof_hash is not null and i.release_consumed_at>=i.attempt_at
   and i.redeem_until>statement_timestamp()
   and i.attempt_at>=statement_timestamp()-interval '10 minutes'
   and exists (select 1 from public.subjects s where s.id=i.subject_id
     and s.kind='member' and s.status='active' and s.merged_into_subject_id is null for share)
   and exists (select 1 from public.birth_profiles b where b.subject_id=i.subject_id
     and b.profile_kind='self' and b.current_revision_id=i.birth_revision_id and b.archived_at is null for share);
 return found;
end; $$;
revoke all on function public.internal_saju_family_pilot_finish_v1(uuid,uuid,text,bytea)
 from public,anon,authenticated,service_role,myeongha_api_executor;
-- Deployment grants EXECUTE only to the scoped release consumer, not the web,
-- engine, or generation job. No CREATE ROLE or grants to existing users here.

do $pilot_postflight$
begin
 if (select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname like '%saju_family_pilot%') <> 12
 then raise exception 'PILOT_FUNCTION_COUNT'; end if;
 if exists(select 1 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
    cross join (values ('anon'),('authenticated'),('service_role'),('myeongha_api_executor')) x(role_name)
    where n.nspname='public' and p.proname like '%saju_family_pilot%'
    and pg_catalog.has_function_privilege(x.role_name,p.oid,'EXECUTE'))
 then raise exception 'PILOT_ACL_NOT_CLOSED'; end if;
 if not exists(select 1 from pg_catalog.pg_class c where c.oid='saju_family_pilot_private.invites'::regclass and c.relrowsecurity)
   or exists(select 1 from saju_family_pilot_private.invites)
 then raise exception 'PILOT_TABLE_NOT_EMPTY_OR_RLS_OFF'; end if;
end
$pilot_postflight$;
commit;
