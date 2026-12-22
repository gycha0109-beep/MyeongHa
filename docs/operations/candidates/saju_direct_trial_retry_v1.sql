-- The direct trial uses the same owned-reading lifecycle as the old local UI.
-- Retry only on an explicit repeat POST after a terminal failure; a GET/read
-- never dispatches a job. Existing paid/ordinary member routes are untouched.
begin;
create table if not exists saju_zero_checkout_private.direct_trial_failed_attempt (
 reading_id uuid not null,
 attempt_id uuid not null,
 previous_attempt_at timestamptz not null,
 previous_created_at timestamptz not null,
 previous_release_consumed_at timestamptz,
 previous_source_request_hash text,
 previous_source_prepared_hash text,
 previous_source_native_hash text,
 previous_release_proof_hash text,
 retry_requested_at timestamptz not null,
 primary key(reading_id,attempt_id)
);
alter table saju_zero_checkout_private.direct_trial_failed_attempt enable row level security;
revoke all on saju_zero_checkout_private.direct_trial_failed_attempt from public,anon,authenticated,service_role,myeongha_api_executor;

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