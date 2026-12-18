-- Candidate only. An empty installation does not admit requests, and nothing
-- here enables live issuance or changes catalog prices / paid checkout.
begin;
create schema saju_zero_checkout_private;
revoke all on schema saju_zero_checkout_private from public, anon, authenticated, service_role, myeongha_api_executor;
create table saju_zero_checkout_private.campaign (
 id uuid primary key,
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 issuer_ready_until timestamptz not null,
 budget_micro_usd bigint not null check (budget_micro_usd between 1 and 100000000),
 reserved_micro_usd bigint not null default 0 check (reserved_micro_usd between 0 and budget_micro_usd),
 enabled boolean not null default false,
 check (ends_at > starts_at and ends_at <= starts_at + interval '48 hours')
);
create unique index zero_checkout_one_enabled on saju_zero_checkout_private.campaign(enabled) where enabled;
create table saju_zero_checkout_private.offer (
 campaign_id uuid not null references saju_zero_checkout_private.campaign(id),
 product_id text not null check (product_id in ('wealth.base','business.base','romance.base')),
 max_cost_micro_usd integer not null check (max_cost_micro_usd between 1 and 250000),
 primary key (campaign_id,product_id)
);
create table saju_zero_checkout_private.orders (
 campaign_id uuid not null references saju_zero_checkout_private.campaign(id),
 subject_id uuid not null references public.subjects(id) on delete cascade,
 birth_revision_id uuid not null,
 product_id text not null,
 reading_id uuid not null unique references saju_family_pilot_private.invites(reading_id) on delete cascade,
 ordered_at timestamptz not null,
 amount_krw integer not null default 0 check (amount_krw = 0),
 reserved_micro_usd integer not null check (reserved_micro_usd between 1 and 250000),
 primary key(campaign_id,subject_id,birth_revision_id,product_id),
 foreign key (campaign_id,product_id) references saju_zero_checkout_private.offer(campaign_id,product_id)
);
alter table saju_zero_checkout_private.campaign enable row level security;
alter table saju_zero_checkout_private.offer enable row level security;
alter table saju_zero_checkout_private.orders enable row level security;
revoke all on all tables in schema saju_zero_checkout_private from public, anon, authenticated, service_role, myeongha_api_executor;

-- Read only product availability, never budget, subject IDs, or order metadata.
create function public.qry_saju_member_zero_offers_v1()
returns table(product_id text,ready_until timestamptz)
language sql stable security definer set search_path = ''
as $$
 select o.product_id,least(c.issuer_ready_until,c.ends_at)
 from saju_zero_checkout_private.campaign c join saju_zero_checkout_private.offer o on o.campaign_id=c.id
 where c.enabled and c.starts_at<=statement_timestamp() and c.ends_at>statement_timestamp()
 and c.issuer_ready_until>statement_timestamp() and c.issuer_ready_until<=statement_timestamp()+interval '5 minutes'
 and o.max_cost_micro_usd <= c.budget_micro_usd-c.reserved_micro_usd
 order by o.product_id
$$;
revoke all on function public.qry_saju_member_zero_offers_v1() from public, anon, authenticated, service_role, myeongha_api_executor;

-- A normal signed-in customer chooses the existing product. An internal queue
-- row is a job, not an invitation: there is no user code or ID allowlist.
create function public.cmd_saju_member_zero_checkout_v1(p_subject uuid,p_birth uuid,p_product text)
returns table(reading_id uuid, product_id text, phase text, amount_krw integer)
language plpgsql security definer set search_path = ''
as $$
declare
 t timestamptz := statement_timestamp();
 c saju_zero_checkout_private.campaign%rowtype;
 cost integer;
 next_reading uuid;
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 if not exists(select 1 from public.subjects s where s.id=p_subject and s.kind='member'
    and s.status='active' and s.merged_into_subject_id is null for share) then return; end if;
 if not exists(select 1 from public.birth_profiles p where p.subject_id=p_subject and p.profile_kind='self'
    and p.current_revision_id=p_birth and p.archived_at is null for share) then return; end if;
 -- Replay remains read-only even if the campaign expires. Never creates a
 -- card-payment fallback or returns any other member's purchase.
 return query
  select i.reading_id,i.product_id,i.phase,o.amount_krw
  from saju_zero_checkout_private.orders o join saju_family_pilot_private.invites i on i.reading_id=o.reading_id
  where o.subject_id=p_subject and o.birth_revision_id=p_birth and o.product_id=p_product
    and i.subject_id=p_subject and i.revoked_at is null order by o.ordered_at desc limit 1;
 if found then return; end if;

 -- Serializes the quota, and the second read closes concurrent same-member
 -- replays that were not visible before the campaign lock.
 select * into c from saju_zero_checkout_private.campaign w
 where w.enabled and w.starts_at<=t and t<w.ends_at and t<w.issuer_ready_until
 and w.issuer_ready_until <= t+interval '5 minutes' for update;
 if not found then return; end if;
 return query
  select i.reading_id,i.product_id,i.phase,o.amount_krw
  from saju_zero_checkout_private.orders o join saju_family_pilot_private.invites i on i.reading_id=o.reading_id
  where o.campaign_id=c.id and o.subject_id=p_subject and o.birth_revision_id=p_birth and o.product_id=p_product
    and i.subject_id=p_subject and i.revoked_at is null;
 if found then return; end if;
 if exists(select 1 from saju_zero_checkout_private.orders o where o.campaign_id=c.id and
   o.subject_id=p_subject and o.birth_revision_id=p_birth and o.product_id=p_product) then return; end if;

 select o.max_cost_micro_usd into cost from saju_zero_checkout_private.offer o
  where o.campaign_id=c.id and o.product_id=p_product for share;
 if not found or cost > c.budget_micro_usd-c.reserved_micro_usd then return; end if;
 next_reading := pg_catalog.gen_random_uuid();
 update saju_zero_checkout_private.campaign w set reserved_micro_usd=w.reserved_micro_usd+cost where w.id=c.id;
 insert into saju_family_pilot_private.invites(invite_hash,subject_id,product_id,created_at,redeem_until,claimed_at,
   reading_id,birth_revision_id,phase,release_ref)
 values (pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(next_reading::text,'UTF8')),'hex'),
   p_subject,p_product,t,t+interval '1 hour',t,next_reading,p_birth,'queued','member-zero-v1:'||next_reading::text);
 insert into saju_zero_checkout_private.orders values(c.id,p_subject,p_birth,p_product,next_reading,t,0,cost);
 return query select next_reading,p_product,'queued'::text,0::integer;
end $$;

-- The existing QA job must never pick up a normal order. The public issuer,
-- which has a separate login and must verify this exact order, is not granted here.
create or replace function public.internal_saju_family_pilot_claim_v1()
returns table(subject_id uuid,reading_id uuid,birth_revision_id uuid,product_id text,attempt_id uuid)
language sql security definer set search_path = ''
as $$
 with next as (
  select i.invite_hash from saju_family_pilot_private.invites i
   join public.subjects s on s.id=i.subject_id and s.kind='member' and s.status='active'
   where i.phase='queued' and i.revoked_at is null and i.claimed_at>=statement_timestamp()-interval '1 hour'
    and (i.release_ref is null or i.release_ref not like 'member-zero-v1:%')
   order by i.claimed_at,i.invite_hash for update of i skip locked limit 1
 )
 update saju_family_pilot_private.invites i
 set phase='generating', attempt_id=pg_catalog.gen_random_uuid(),attempt_at=statement_timestamp()
 from next where i.invite_hash=next.invite_hash
 returning i.subject_id,i.reading_id,i.birth_revision_id,i.product_id,i.attempt_id
$$;

create function public.internal_saju_member_zero_claim_v1()
returns table(subject_id uuid,reading_id uuid,birth_revision_id uuid,product_id text,attempt_id uuid,
 release_ref text,provider_budget_micro_usd integer)
language sql security definer set search_path = ''
as $$
 with next as (
  select i.invite_hash,o.reserved_micro_usd from saju_family_pilot_private.invites i
   join saju_zero_checkout_private.orders o on o.reading_id=i.reading_id and o.subject_id=i.subject_id
     and o.product_id=i.product_id and o.birth_revision_id=i.birth_revision_id
   join public.subjects s on s.id=i.subject_id and s.kind='member' and s.status='active' and s.merged_into_subject_id is null
   join public.birth_profiles b on b.subject_id=i.subject_id and b.current_revision_id=i.birth_revision_id
     and b.archived_at is null and b.profile_kind='self'
   where i.phase='queued' and i.revoked_at is null and i.redeem_until>statement_timestamp()
     and i.release_ref='member-zero-v1:'||i.reading_id::text
   order by i.claimed_at,i.invite_hash for update of i skip locked limit 1
 )
 update saju_family_pilot_private.invites i
 set phase='generating', attempt_id=pg_catalog.gen_random_uuid(),attempt_at=statement_timestamp()
 from next where i.invite_hash=next.invite_hash
 returning i.subject_id,i.reading_id,i.birth_revision_id,i.product_id,i.attempt_id,i.release_ref,next.reserved_micro_usd
$$;
-- Private Saju workers must bind release scope to this exact leased order,
-- not to values asserted in the request. Authorize at entry and before signing.
create function public.internal_saju_member_zero_authority_v1(
 p_subject uuid,p_reading uuid,p_attempt uuid,p_birth uuid,p_product text)
returns table(release_ref text,provider_budget_micro_usd integer)
language sql stable security definer set search_path = ''
as $$
 select q.release_ref,o.reserved_micro_usd
 from saju_zero_checkout_private.orders o
 join saju_family_pilot_private.invites q on q.reading_id=o.reading_id and q.subject_id=o.subject_id
  and q.birth_revision_id=o.birth_revision_id and q.product_id=o.product_id
 join public.subjects s on s.id=o.subject_id and s.kind='member' and s.status='active' and s.merged_into_subject_id is null
 join public.birth_profiles b on b.subject_id=o.subject_id and b.current_revision_id=o.birth_revision_id
  and b.profile_kind='self' and b.archived_at is null
 where o.subject_id=p_subject and o.reading_id=p_reading and o.birth_revision_id=p_birth and o.product_id=p_product
  and q.attempt_id=p_attempt and q.phase='generating' and q.revoked_at is null and q.redeem_until>statement_timestamp()
  and q.attempt_at>=statement_timestamp()-interval '10 minutes' and q.release_ref='member-zero-v1:'||q.reading_id::text
$$;
revoke all on function public.internal_saju_member_zero_authority_v1(uuid,uuid,uuid,uuid,text)
 from public, anon, authenticated, service_role, myeongha_api_executor;

-- Control Worker identity has only the aggregate quote and this reservation.
-- Never returns order/subject details or asks Cloud Run to target a supplied ID.
create function public.internal_saju_member_zero_reserve_wake_v1()
returns text language sql security definer set search_path = ''
as $$
 with next as (
  select i.invite_hash from saju_family_pilot_private.invites i
  join saju_zero_checkout_private.orders o on o.reading_id=i.reading_id and o.subject_id=i.subject_id
  where i.phase='queued' and i.revoked_at is null and i.redeem_until>statement_timestamp()
   and i.release_ref='member-zero-v1:'||i.reading_id::text
   and i.wake_reserved_until is null
  order by i.claimed_at,i.invite_hash for update of i skip locked limit 1
 ), reserved as (
  update saju_family_pilot_private.invites i set wake_reserved_until=i.redeem_until
  from next where i.invite_hash=next.invite_hash returning 1
 )
 select case when exists(select 1 from reserved) then 'reserved' else 'empty' end
$$;
revoke all on function public.internal_saju_member_zero_reserve_wake_v1()
 from public, anon, authenticated, service_role, myeongha_api_executor;

-- After a campaign ends this reads only the existing owner's retained order.
create function public.qry_saju_member_zero_reading_v1(p_subject uuid,p_reading uuid)
returns table(product_id text,phase text,source_hash text,ciphertext bytea)
language plpgsql security definer set search_path = ''
as $$
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 return query select i.product_id,i.phase,i.source_hash,i.ciphertext
 from saju_zero_checkout_private.orders o
 join saju_family_pilot_private.invites i on i.reading_id=o.reading_id and i.subject_id=o.subject_id
 join public.subjects s on s.id=o.subject_id and s.kind='member' and s.status='active' and s.merged_into_subject_id is null
 where o.subject_id=p_subject and o.reading_id=p_reading and i.revoked_at is null;
end $$;
revoke all on function public.qry_saju_member_zero_reading_v1(uuid,uuid) from public, anon, authenticated, service_role, myeongha_api_executor;

revoke all on function public.internal_saju_member_zero_claim_v1() from public, anon, authenticated, service_role, myeongha_api_executor;

revoke all on function public.cmd_saju_member_zero_checkout_v1(uuid,uuid,text) from public, anon, authenticated, service_role, myeongha_api_executor;
-- No EXECUTE grant or campaign record in this file. The activation change must
-- first prove official signed generation, the owner-only reader and PDF, and
-- the same job's quota enforcement. The old QA-only worker is not an activator.
commit;
