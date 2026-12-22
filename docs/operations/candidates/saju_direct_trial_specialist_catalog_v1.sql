-- Extend the existing private direct trial to existing specialist catalogue. No ordinary offers changed.
begin;
alter table saju_family_pilot_private.invites drop constraint invites_product_id_check;
alter table saju_family_pilot_private.invites add constraint invites_product_id_check check(product_id in ('wealth.base','business.base','career.base','academic.base','romance.base','marriage.base','interpersonal.base','family.base','health.base','wealth.acquire','wealth.accumulate','wealth.manage','wealth.invest','business.aptitude','business.start','business.manage','business.partner','business.expand','career.aptitude','career.employment','career.change','career.promotion','career.honor','academic.learning','academic.exam','academic.admission','academic.major','romance.new','romance.develop','marriage.spouse','marriage.timing','marriage.conjugal','interpersonal.benefactor','interpersonal.support','interpersonal.cooperate','interpersonal.compete','family.parents','family.siblings','family.children','family.relations','health.seasonal'));
alter table saju_zero_checkout_private.offer drop constraint offer_product_id_check;
alter table saju_zero_checkout_private.offer add constraint offer_product_id_check check(product_id in ('wealth.base','business.base','career.base','academic.base','romance.base','marriage.base','interpersonal.base','family.base','health.base','wealth.acquire','wealth.accumulate','wealth.manage','wealth.invest','business.aptitude','business.start','business.manage','business.partner','business.expand','career.aptitude','career.employment','career.change','career.promotion','career.honor','academic.learning','academic.exam','academic.admission','academic.major','romance.new','romance.develop','marriage.spouse','marriage.timing','marriage.conjugal','interpersonal.benefactor','interpersonal.support','interpersonal.cooperate','interpersonal.compete','family.parents','family.siblings','family.children','family.relations','health.seasonal'));
insert into saju_zero_checkout_private.offer(campaign_id,product_id,max_cost_micro_usd)
select c.id,p.id,250000 from saju_zero_checkout_private.campaign c cross join unnest(array['wealth.base','business.base','career.base','academic.base','romance.base','marriage.base','interpersonal.base','family.base','health.base','wealth.acquire','wealth.accumulate','wealth.manage','wealth.invest','business.aptitude','business.start','business.manage','business.partner','business.expand','career.aptitude','career.employment','career.change','career.promotion','career.honor','academic.learning','academic.exam','academic.admission','academic.major','romance.new','romance.develop','marriage.spouse','marriage.timing','marriage.conjugal','interpersonal.benefactor','interpersonal.support','interpersonal.cooperate','interpersonal.compete','family.parents','family.siblings','family.children','family.relations','health.seasonal']) p(id)
where c.direct_trial and c.enabled and p.id <> 'health.seasonal' on conflict do nothing;
-- Preserve the existing control service; it advertises its original heartbeat offers.
create or replace function public.qry_saju_member_zero_offers_v1()
returns table(product_id text,ready_until timestamptz)
language sql stable security definer set search_path='' as $$
 select o.product_id,case when c.direct_trial then statement_timestamp()+interval '4 minutes' else c.issuer_ready_until end
 from saju_zero_checkout_private.campaign c join saju_zero_checkout_private.offer o on o.campaign_id=c.id
 where c.enabled and c.starts_at<=statement_timestamp()
 and (c.direct_trial or (c.issuer_ready_until>statement_timestamp() and c.issuer_ready_until<=statement_timestamp()+interval '5 minutes'))
 and o.product_id in ('wealth.base','business.base','romance.base')
 order by o.product_id
$$;
create or replace function public.qry_saju_direct_trial_offers_v1()
returns table(product_id text)
language sql stable security definer set search_path='' as $$
 select o.product_id from saju_zero_checkout_private.campaign c join saju_zero_checkout_private.offer o on o.campaign_id=c.id
 where c.direct_trial and c.enabled and c.starts_at<=statement_timestamp() order by o.product_id
$$;
revoke all on function public.qry_saju_direct_trial_offers_v1() from public,anon,authenticated,service_role;
grant execute on function public.qry_saju_direct_trial_offers_v1() to myeongha_api_executor;
create or replace function public.cmd_saju_direct_trial_checkout_v1(p_subject uuid,p_birth uuid,p_product text)
returns table(reading_id uuid, product_id text, phase text, amount_krw integer)
language plpgsql security definer set search_path='' as $$
declare
 t timestamptz := statement_timestamp();
 prior record;
 q saju_family_pilot_private.invites%rowtype;
begin
 -- Existing checkout verifies member, exact current birth, subject context,
 -- active offer/campaign for creation and serializes ordinary admission.
 if p_product not like '%.base' and not exists(
  select 1 from saju_zero_checkout_private.orders o join saju_family_pilot_private.invites i on i.reading_id=o.reading_id
  where o.subject_id=p_subject and o.birth_revision_id=p_birth
   and o.product_id=split_part(p_product,'.',1)||'.base' and i.phase='ready' and i.revoked_at is null
 ) and not exists(select 1 from saju_zero_checkout_private.orders o where o.subject_id=p_subject and o.birth_revision_id=p_birth and o.product_id=p_product)
 then return; end if;
 select * into prior from saju_zero_checkout_private.checkout_v1(p_subject,p_birth,p_product,true);
 if not found then return; end if;
 if prior.phase<>'held' then
  return query select prior.reading_id,prior.product_id,prior.phase,prior.amount_krw;
  return;
 end if;
 -- An existing order from any non-trial path is never requeued by the trial.
 select i.* into q
 from saju_family_pilot_private.invites i
 join saju_zero_checkout_private.orders o on o.reading_id=i.reading_id
 join saju_zero_checkout_private.campaign c on c.id=o.campaign_id
 where i.reading_id=prior.reading_id and i.subject_id=p_subject
  and i.birth_revision_id=p_birth and i.product_id=p_product and i.revoked_at is null
  and o.subject_id=p_subject and o.birth_revision_id=p_birth and o.product_id=p_product
  and o.amount_krw=0 and c.direct_trial and c.enabled and c.starts_at<=t
  and exists(select 1 from saju_zero_checkout_private.offer a where a.campaign_id=c.id and a.product_id=p_product)
 for update of i;
 if not found then
  return query select prior.reading_id,prior.product_id,prior.phase,prior.amount_krw;
  return;
 end if;
 -- Concurrent button replay sees queued/generating/ready, never another attempt.
 if q.phase<>'held' then
  return query select q.reading_id,q.product_id,q.phase,0::integer;
  return;
 end if;
 if q.ciphertext is not null or q.attempt_id is null or q.attempt_at is null then
  return query select q.reading_id,q.product_id,q.phase,0::integer;
  return;
 end if;
 insert into saju_zero_checkout_private.direct_trial_failed_attempt
 values(q.reading_id,q.attempt_id,q.attempt_at,q.created_at,q.release_consumed_at,q.source_request_hash,
        q.source_prepared_hash,q.source_native_hash,q.release_proof_hash,t);
 -- A fresh attempt gets its own UUID and proofs through the unchanged issuer.
 -- Order identity, customer, birth revision, purchase date and price remain.
 update saju_family_pilot_private.invites i set
  phase='queued',created_at=t,redeem_until=t+interval '1 hour',
  attempt_id=null,attempt_at=null,wake_reserved_until=null,
  source_hash=null,source_request_hash=null,source_build_reserved_at=null,
  source_prepared_hash=null,source_native_hash=null,source_proof_expires_at=null,
  release_proof_hash=null,release_consumed_at=null
 where i.reading_id=q.reading_id and i.attempt_id=q.attempt_id and i.phase='held';
 if not found then raise exception 'DIRECT_TRIAL_RETRY_CONFLICT'; end if;
 return query select q.reading_id,q.product_id,'queued'::text,0::integer;
end $$;
revoke all on function public.cmd_saju_direct_trial_checkout_v1(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cmd_saju_direct_trial_checkout_v1(uuid,uuid,text) to myeongha_api_executor;
commit;
