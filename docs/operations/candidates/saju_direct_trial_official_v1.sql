-- Temporary direct-only official Saju experience. Ordinary checkout stays closed.
-- The original per-order allowance, account ownership, exact birth, queue and archive are retained.
begin;
alter table saju_zero_checkout_private.campaign add column direct_trial boolean not null default false;
create function saju_zero_checkout_private.checkout_v1(p_subject uuid,p_birth uuid,p_product text,p_direct_trial boolean)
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
 -- Replay remains read-only even if the operator closes checkout. Never creates a
 -- card-payment fallback or returns any other member's purchase.
 return query
  select i.reading_id,i.product_id,i.phase,o.amount_krw
  from saju_zero_checkout_private.orders o join saju_family_pilot_private.invites i on i.reading_id=o.reading_id
  where o.subject_id=p_subject and o.birth_revision_id=p_birth and o.product_id=p_product
    and i.subject_id=p_subject and i.revoked_at is null order by o.ordered_at desc limit 1;
 if found then return; end if;

 -- Serializes admission, and the second read closes concurrent same-member
 -- replays that were not visible before the campaign lock.
 select * into c from saju_zero_checkout_private.campaign w
 where w.enabled and w.starts_at<=t and w.direct_trial=p_direct_trial
 and (w.direct_trial or (t<w.issuer_ready_until and w.issuer_ready_until<=t+interval '5 minutes')) for update;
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
 if not found then return; end if;
 next_reading := pg_catalog.gen_random_uuid();
 insert into saju_family_pilot_private.invites(invite_hash,subject_id,product_id,created_at,redeem_until,claimed_at,
   reading_id,birth_revision_id,phase,release_ref)
 values (pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(next_reading::text,'UTF8')),'hex'),
   p_subject,p_product,t,t+interval '1 hour',t,next_reading,p_birth,'queued','member-zero-v1:'||next_reading::text);
 insert into saju_zero_checkout_private.orders values(c.id,p_subject,p_birth,p_product,next_reading,t,0,cost);
 return query select next_reading,p_product,'queued'::text,0::integer;
end $$;
revoke all on function saju_zero_checkout_private.checkout_v1(uuid,uuid,text,boolean) from public, anon, authenticated, service_role, myeongha_api_executor;

create or replace function public.cmd_saju_member_zero_checkout_v1(p_subject uuid,p_birth uuid,p_product text)
returns table(reading_id uuid,product_id text,phase text,amount_krw integer)
language sql security definer set search_path='' as $$
  select * from saju_zero_checkout_private.checkout_v1(p_subject,p_birth,p_product,false)
$$;
create function public.cmd_saju_direct_trial_checkout_v1(p_subject uuid,p_birth uuid,p_product text)
returns table(reading_id uuid,product_id text,phase text,amount_krw integer)
language sql security definer set search_path='' as $$
  select * from saju_zero_checkout_private.checkout_v1(p_subject,p_birth,p_product,true)
$$;
revoke all on function public.cmd_saju_direct_trial_checkout_v1(uuid,uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.cmd_saju_direct_trial_checkout_v1(uuid,uuid,text) to myeongha_api_executor;

create or replace function public.qry_saju_member_zero_offers_v1()
returns table(product_id text,ready_until timestamptz)
language sql stable security definer set search_path = '' as $$
 select o.product_id, case when c.direct_trial then statement_timestamp()+interval '4 minutes' else c.issuer_ready_until end
 from saju_zero_checkout_private.campaign c join saju_zero_checkout_private.offer o on o.campaign_id=c.id
 where c.enabled and c.starts_at<=statement_timestamp()
 and (c.direct_trial or (c.issuer_ready_until>statement_timestamp() and c.issuer_ready_until<=statement_timestamp()+interval '5 minutes'))
 order by o.product_id
$$;
-- Do not open an offer in the schema migration; actual activation is separate and follows deployment.
commit;
