-- Existing command owner remains NOLOGIN/NOBYPASSRLS; no direct birth writes for API executor.
grant select (current_revision_id) on public.birth_profiles to myeongha_birth_profile_create_owner;
grant select (id,birth_profile_id,subject_id,revision_no,calendar_type,birth_date,birth_time,time_known,is_leap_month,sex,input_hash)
on public.birth_profile_revisions to myeongha_birth_profile_create_owner;
create policy birth_revisions_self_edit_select_v1 on public.birth_profile_revisions for select to myeongha_birth_profile_create_owner
using (subject_id=public.current_myeongha_subject_id());
grant execute on function public.cmd_append_birth_profile_revision_v1(uuid,uuid,uuid,uuid,text,date,time,boolean,boolean,text,text) to myeongha_birth_profile_create_owner;
create function public.cmd_edit_self_birth_runtime_v1(
 p_subject uuid,p_expected uuid,p_revision uuid,p_calendar text,p_date date,p_time time,p_known boolean,p_leap boolean,p_sex text,p_hash text
) returns table(birth_profile_id uuid,revision_id uuid,revision_no integer,replayed boolean)
language plpgsql security definer set search_path=pg_catalog,public as $$
declare pid uuid;
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 if p_hash is null or p_hash !~ '^hmac-sha256:k1:[0-9a-f]{64}$' then raise exception using errcode='23514',message='invalid fingerprint'; end if;
 select bp.id into pid from public.birth_profiles bp where bp.subject_id=p_subject and bp.profile_kind='self' and bp.archived_at is null;
 if pid is null then raise exception using errcode='P0001',constraint='cmd_birth_revision_profile_not_found',message='no self birth profile'; end if;
 return query select * from public.cmd_append_birth_profile_revision_v1(p_subject,pid,p_expected,p_revision,p_calendar,p_date,p_time,p_known,p_leap,p_sex,p_hash);
end $$;
grant myeongha_birth_profile_create_owner to current_user;
grant create on schema public to myeongha_birth_profile_create_owner;
alter function public.cmd_edit_self_birth_runtime_v1(uuid,uuid,uuid,text,date,time,boolean,boolean,text,text) owner to myeongha_birth_profile_create_owner;
revoke create on schema public from myeongha_birth_profile_create_owner;
set local role myeongha_birth_profile_create_owner;
revoke all on function public.cmd_edit_self_birth_runtime_v1(uuid,uuid,uuid,text,date,time,boolean,boolean,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cmd_edit_self_birth_runtime_v1(uuid,uuid,uuid,text,date,time,boolean,boolean,text,text) to myeongha_api_executor;
reset role;
revoke myeongha_birth_profile_create_owner from current_user;

-- The commerce tables predate RLS activation. Do not widen ordinary executor
-- table privileges or change other commerce runtimes' RLS behavior. A NOLOGIN,
-- NOBYPASSRLS read-only function owner exposes strictly subject-scoped fields.
create role myeongha_my_commerce_reader nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
grant usage on schema public to myeongha_my_commerce_reader;
grant execute on function public.current_myeongha_subject_id(),public.assert_myeongha_subject_context_v1(uuid) to myeongha_my_commerce_reader;
grant select (id,kind,status,merged_into_subject_id) on public.subjects to myeongha_my_commerce_reader;
create policy my_commerce_subjects_read_v1 on public.subjects for select to myeongha_my_commerce_reader using (id=public.current_myeongha_subject_id() or (kind='guest' and status='merged' and merged_into_subject_id=public.current_myeongha_subject_id()));
grant select (id,subject_id,product_offer_id,verification_status,verified_at,created_at,environment,verified_amount_minor,verified_currency) on public.commerce_receipts to myeongha_my_commerce_reader;
grant select (id,product_id) on public.product_offers to myeongha_my_commerce_reader;
grant select (id,product_key) on public.products to myeongha_my_commerce_reader;
grant select (id,subject_id,entitlement_key,scope_key,status,active_grant_count,effective_valid_until,updated_at) on public.entitlements to myeongha_my_commerce_reader;
grant select (id,subject_id,entitlement_key,event_type,effective_at) on public.entitlement_events to myeongha_my_commerce_reader;
grant select (id,subject_id,credits_issued,credits_remaining,issued_at,expires_at) on public.chat_credit_lots_v1 to myeongha_my_commerce_reader;
create policy my_receipts_read_v1 on public.commerce_receipts for select to myeongha_my_commerce_reader using (subject_id=public.current_myeongha_subject_id() or subject_id in (select id from public.subjects where kind='guest' and status='merged' and merged_into_subject_id=public.current_myeongha_subject_id()));
create policy my_offer_read_v1 on public.product_offers for select to myeongha_my_commerce_reader using (true);
create policy my_product_read_v1 on public.products for select to myeongha_my_commerce_reader using (true);
create policy my_entitlements_read_v1 on public.entitlements for select to myeongha_my_commerce_reader using (subject_id=public.current_myeongha_subject_id() or subject_id in (select id from public.subjects where kind='guest' and status='merged' and merged_into_subject_id=public.current_myeongha_subject_id()));
create policy my_entitlement_events_read_v1 on public.entitlement_events for select to myeongha_my_commerce_reader using (subject_id=public.current_myeongha_subject_id() or subject_id in (select id from public.subjects where kind='guest' and status='merged' and merged_into_subject_id=public.current_myeongha_subject_id()));
create policy my_credit_lots_read_v1 on public.chat_credit_lots_v1 for select to myeongha_my_commerce_reader using (subject_id=public.current_myeongha_subject_id() or subject_id in (select id from public.subjects where kind='guest' and status='merged' and merged_into_subject_id=public.current_myeongha_subject_id()));
grant select (id,subject_id,required_credits,state,finalized_at) on public.chat_credit_turn_reservations_v1 to myeongha_my_commerce_reader;
create policy my_credit_usage_read_v1 on public.chat_credit_turn_reservations_v1 for select to myeongha_my_commerce_reader using (subject_id=public.current_myeongha_subject_id() or subject_id in (select id from public.subjects where kind='guest' and status='merged' and merged_into_subject_id=public.current_myeongha_subject_id()));
create function public.qry_my_commerce_history_v1(p_subject uuid) returns jsonb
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
grant myeongha_my_commerce_reader to current_user;
grant create on schema public to myeongha_my_commerce_reader;
alter function public.qry_my_commerce_history_v1(uuid) owner to myeongha_my_commerce_reader;
revoke create on schema public from myeongha_my_commerce_reader;
set local role myeongha_my_commerce_reader;
revoke all on function public.qry_my_commerce_history_v1(uuid) from public,anon,authenticated,service_role;
grant execute on function public.qry_my_commerce_history_v1(uuid) to myeongha_api_executor;
reset role;
revoke myeongha_my_commerce_reader from current_user;
