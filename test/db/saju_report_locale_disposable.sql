-- Run solely in a newly initialized disposable PostgreSQL instance.
create role anon; create role authenticated; create role service_role; create role myeongha_api_executor; create role myeongha_family_pilot_issuer_v1;
create schema saju_zero_checkout_private; create schema saju_family_pilot_private;
create table public.subjects(id uuid primary key,kind text,status text,merged_into_subject_id uuid);
create table public.birth_profiles(subject_id uuid,current_revision_id uuid,archived_at timestamptz,profile_kind text);
create table saju_zero_checkout_private.orders(campaign_id uuid not null,subject_id uuid not null,birth_revision_id uuid not null,product_id text not null,reading_id uuid unique not null,ordered_at timestamptz not null,amount_krw integer not null default 0,reserved_micro_usd integer not null);
create table saju_family_pilot_private.invites(invite_hash text primary key,subject_id uuid,reading_id uuid,birth_revision_id uuid,product_id text,phase text,attempt_id uuid,attempt_at timestamptz,revoked_at timestamptz,redeem_until timestamptz,release_ref text,claimed_at timestamptz);
insert into public.subjects values('00000000-0000-4000-8000-000000000001','member','active',null);
insert into public.birth_profiles values('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',null,'self');
insert into saju_zero_checkout_private.orders values('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','wealth.base','00000000-0000-4000-8000-000000000004',now(),0,70000);
\ir ../../docs/operations/candidates/saju_report_locale_v1.sql
begin;
select set_config('myeongha.report_locale','ja-JP',true);
-- The live legacy checkout inserts exactly these eight values.
insert into saju_zero_checkout_private.orders values('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','romance.base','00000000-0000-4000-8000-000000000005',now(),0,70000);
commit;
begin;
select set_config('myeongha.report_locale','en-US',true);
-- Replay never inserts or updates the existing row.
do $$begin if (select report_locale from saju_zero_checkout_private.orders where product_id='romance.base')<>'ja-JP' then raise exception 'locale changed on replay';end if;end$$;
insert into saju_zero_checkout_private.orders values('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','career.base','00000000-0000-4000-8000-000000000006',now(),0,70000);
commit;
insert into saju_family_pilot_private.invites(invite_hash,subject_id,reading_id,birth_revision_id,product_id,phase,redeem_until,release_ref,claimed_at)
select r.reading_id::text,subject_id,reading_id,birth_revision_id,product_id,'queued',now()+interval '1 hour','member-zero-v1:'||reading_id::text,now() from saju_zero_checkout_private.orders r where product_id='romance.base';
do $$begin
 if (select report_locale from saju_zero_checkout_private.orders where product_id='wealth.base')<>'ko-KR' then raise exception 'legacy language changed';end if;
 if (select report_locale from saju_zero_checkout_private.orders where product_id='career.base')<>'en-US' then raise exception 'new locale not retained';end if;
 if has_function_privilege('authenticated','public.internal_saju_member_zero_claim_v2()','execute') then raise exception 'claim publicly accessible';end if;
end$$;
set role myeongha_family_pilot_issuer_v1;
select case when count(*)=1 and min(report_locale)='ja-JP' then 'PASS' else 'FAIL' end as claim_language from public.internal_saju_member_zero_claim_v2();
reset role;
