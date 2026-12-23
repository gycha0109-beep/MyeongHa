grant select (id,subject_id,required_credits,state,finalized_at) on public.chat_credit_turn_reservations_v1 to myeongha_my_commerce_reader;
create policy my_credit_usage_read_v1 on public.chat_credit_turn_reservations_v1 for select to myeongha_my_commerce_reader using (subject_id=public.current_myeongha_subject_id() or subject_id in (select id from public.subjects where kind='guest' and status='merged' and merged_into_subject_id=public.current_myeongha_subject_id()));
grant myeongha_my_commerce_reader to current_user;
grant create on schema public to myeongha_my_commerce_reader;
set local role myeongha_my_commerce_reader;
create or replace function public.qry_my_commerce_history_v1(p_subject uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare sources uuid[]; result jsonb;
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 select array_agg(id) into sources from public.subjects where id=p_subject or (kind='guest' and status='merged' and merged_into_subject_id=p_subject);
 with purchases as (
  select r.id::text as id,p.product_key as "productKey",r.verification_status as status,r.verified_amount_minor::text as amount,r.verified_currency as currency,coalesce(r.verified_at,r.created_at)::text as date
  from public.commerce_receipts r left join public.product_offers o on o.id=r.product_offer_id left join public.products p on p.id=o.product_id
  where r.subject_id=any(sources) and r.environment is distinct from 'sandbox' and r.verification_status in ('verified','revoked') order by r.created_at desc,r.id limit 101
 ), passes as (
  select id::text,entitlement_key as "key",scope_key as scope,case when status='active' and (effective_valid_until is null or effective_valid_until>now()) then 'active' else 'inactive' end as status,effective_valid_until::text as "validUntil",updated_at::text as date
  from public.entitlements where subject_id=any(sources) order by updated_at desc,id limit 101
 ), events as (
  select id::text,entitlement_key as "key",event_type as event,effective_at::text as date from public.entitlement_events where subject_id=any(sources) order by effective_at desc,id limit 101
 ), usage as (
  select id::text,required_credits as credits,finalized_at::text as date from public.chat_credit_turn_reservations_v1 where subject_id=any(sources) and state='settled' order by finalized_at desc,id limit 101
 ), credits as (
  select id::text,credits_issued as issued,credits_remaining as remaining,issued_at::text as date,expires_at::text as "validUntil",case when expires_at is not null and expires_at<=now() then 'expired' else 'active' end as status
  from public.chat_credit_lots_v1 where subject_id=any(sources) order by issued_at desc,id limit 101
 )
 select jsonb_build_object(
  'purchases',coalesce((select jsonb_agg(x) from (select * from purchases limit 100)x),'[]'::jsonb),
  'passes',coalesce((select jsonb_agg(x) from (select * from passes limit 100)x),'[]'::jsonb),
  'events',coalesce((select jsonb_agg(x) from (select * from events limit 100)x),'[]'::jsonb),
  'usage',coalesce((select jsonb_agg(x) from (select * from usage limit 100)x),'[]'::jsonb),
  'credits',coalesce((select jsonb_agg(x) from (select * from credits limit 100)x),'[]'::jsonb),
  'hasMore',greatest((select count(*) from purchases),(select count(*) from passes),(select count(*) from events),(select count(*) from credits),(select count(*) from usage))>100
 ) into result;
 return result;
end $$;
reset role;
revoke create on schema public from myeongha_my_commerce_reader;
revoke myeongha_my_commerce_reader from current_user;