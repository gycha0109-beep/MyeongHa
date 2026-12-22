-- Official PortOne TEST receipt gates only the private direct trial.
begin;
create table saju_zero_checkout_private.direct_trial_payment (
 id uuid primary key default gen_random_uuid(),
 subject_id uuid not null,
 birth_revision_id uuid not null,
 product_id text not null,
 payment_id text not null unique check(payment_id ~ '^mha_tp_[a-f0-9]{32}$'),
 amount_krw integer not null check(amount_krw in (4900,9900)),
 created_at timestamptz not null default statement_timestamp(),
 provider_transaction_id text unique, evidence_fingerprint text, verified_at timestamptz,
 reading_id uuid unique,
 constraint direct_trial_payment_one_product unique(subject_id,birth_revision_id,product_id)
);
alter table saju_zero_checkout_private.direct_trial_payment enable row level security;
revoke all on saju_zero_checkout_private.direct_trial_payment from public,anon,authenticated,service_role,myeongha_api_executor;
-- The prior official sandbox receipt is only an internal channel-mode probe.
-- No customer fields are exposed or consumed.
create function public.qry_saju_direct_trial_test_channel_probe_v1()
returns text language sql stable security definer set search_path='' as $$
 select a.provider_request_id from public.commerce_payment_attempts a
 where a.provider='portone_v2' and a.environment='sandbox' and a.status='response_received'
 and a.provider_request_id is not null and a.provider_transaction_id is not null
 order by a.created_at desc limit 1
$$;
create function public.cmd_saju_direct_trial_payment_prepare_v1(p_subject uuid,p_birth uuid,p_product text)
returns table(attempt_id uuid,payment_id text,product_id text,amount_krw integer,verified boolean,reading_id uuid)
language plpgsql security definer set search_path='' as $$
declare q saju_zero_checkout_private.direct_trial_payment%rowtype;
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 if not exists(select 1 from public.subjects s where s.id=p_subject and s.kind='member' and s.status='active' and s.merged_into_subject_id is null)
 or not exists(select 1 from public.birth_profiles b where b.subject_id=p_subject and b.profile_kind='self' and b.current_revision_id=p_birth and b.archived_at is null)
 or not exists(select 1 from saju_zero_checkout_private.campaign c join saju_zero_checkout_private.offer o on o.campaign_id=c.id where c.direct_trial and c.enabled and c.starts_at<=statement_timestamp() and o.product_id=p_product)
 then return; end if;
 if p_product not like '%.base' and not exists(
 select 1 from saju_zero_checkout_private.orders o join saju_family_pilot_private.invites i on i.reading_id=o.reading_id
 where o.subject_id=p_subject and o.birth_revision_id=p_birth and o.product_id=split_part(p_product,'.',1)||'.base' and i.phase='ready' and i.revoked_at is null
 ) then return; end if;
 insert into saju_zero_checkout_private.direct_trial_payment(subject_id,birth_revision_id,product_id,payment_id,amount_krw)
 values(p_subject,p_birth,p_product,'mha_tp_'||replace(pg_catalog.gen_random_uuid()::text,'-',''),case when p_product like '%.base' then 9900 else 4900 end)
 on conflict on constraint direct_trial_payment_one_product do nothing;
 select * into q from saju_zero_checkout_private.direct_trial_payment t where t.subject_id=p_subject and t.birth_revision_id=p_birth and t.product_id=p_product;
 if found then return query select q.id,q.payment_id,q.product_id,q.amount_krw,q.verified_at is not null,q.reading_id; end if;
end $$;
create function public.qry_saju_direct_trial_payment_v1(p_subject uuid,p_payment text)
returns table(attempt_id uuid,payment_id text,product_id text,amount_krw integer,birth_revision_id uuid,verified boolean,reading_id uuid)
language plpgsql stable security definer set search_path='' as $$
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 return query select t.id,t.payment_id,t.product_id,t.amount_krw,t.birth_revision_id,t.verified_at is not null,t.reading_id
 from saju_zero_checkout_private.direct_trial_payment t where t.subject_id=p_subject and t.payment_id=p_payment;
end $$;
create function public.cmd_saju_direct_trial_payment_finish_v1(p_subject uuid,p_payment text,p_tx text,p_fingerprint text,p_retry boolean)
returns table(reading_id uuid,product_id text,phase text,amount_krw integer)
language plpgsql security definer set search_path='' as $$
declare q saju_zero_checkout_private.direct_trial_payment%rowtype; result record;
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 if p_tx is null or length(p_tx) not between 1 and 512 or p_fingerprint is null or p_fingerprint !~ '^hmac-sha256:k1:[a-f0-9]{64}$' then return; end if;
 select * into q from saju_zero_checkout_private.direct_trial_payment t where t.subject_id=p_subject and t.payment_id=p_payment for update;
 if not found then return; end if;
 if q.verified_at is not null and q.provider_transaction_id is distinct from p_tx then return; end if;
 if q.verified_at is null then
  update saju_zero_checkout_private.direct_trial_payment t set provider_transaction_id=p_tx,evidence_fingerprint=p_fingerprint,verified_at=statement_timestamp() where t.id=q.id;
 end if;
 if q.reading_id is not null and not p_retry then
  return query select i.reading_id,i.product_id,i.phase,0::integer from saju_family_pilot_private.invites i where i.reading_id=q.reading_id and i.subject_id=p_subject and i.revoked_at is null;
  return;
 end if;
 -- Never make a new attempt on repeated callbacks. Explicit Retry requires a prior receipt.
 if p_retry and q.reading_id is null then return; end if;
 select * into result from public.cmd_saju_direct_trial_checkout_v1(q.subject_id,q.birth_revision_id,q.product_id);
 if not found then return; end if;
 update saju_zero_checkout_private.direct_trial_payment t set reading_id=result.reading_id where t.id=q.id;
 return query select result.reading_id,result.product_id,result.phase,result.amount_krw;
end $$;
revoke all on function public.qry_saju_direct_trial_test_channel_probe_v1() from public,anon,authenticated,service_role;
revoke all on function public.cmd_saju_direct_trial_payment_prepare_v1(uuid,uuid,text) from public,anon,authenticated,service_role;
revoke all on function public.qry_saju_direct_trial_payment_v1(uuid,text) from public,anon,authenticated,service_role;
revoke all on function public.cmd_saju_direct_trial_payment_finish_v1(uuid,text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.qry_saju_direct_trial_test_channel_probe_v1() to myeongha_api_executor;
grant execute on function public.cmd_saju_direct_trial_payment_prepare_v1(uuid,uuid,text) to myeongha_api_executor;
grant execute on function public.qry_saju_direct_trial_payment_v1(uuid,text) to myeongha_api_executor;
grant execute on function public.cmd_saju_direct_trial_payment_finish_v1(uuid,text,text,text,boolean) to myeongha_api_executor;
-- No direct zero-charge route remains callable by the app executor.
revoke execute on function public.cmd_saju_direct_trial_checkout_v1(uuid,uuid,text) from myeongha_api_executor;
commit;
