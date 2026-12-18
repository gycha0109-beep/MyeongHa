-- Review-only, not an automatic production migration. No changes to paid receipts,
-- prices, ordinary entitlements, existing reports or global release flags.
begin;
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
grant execute on function public.cmd_saju_family_pilot_redeem_v1(uuid,uuid,text) to myeongha_api_executor;
grant execute on function public.qry_saju_family_pilot_read_v1(uuid,uuid) to myeongha_api_executor;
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
grant execute on function public.qry_saju_family_pilot_artifact_v1(uuid,uuid,text) to myeongha_api_executor;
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
grant execute on function public.qry_saju_family_pilot_available_v1(uuid) to myeongha_api_executor;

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
commit;
