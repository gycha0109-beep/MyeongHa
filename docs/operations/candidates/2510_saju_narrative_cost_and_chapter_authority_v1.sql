-- HOLD candidate; never ordinary migration/deploy. Depends on 2490, 2500 and Admin role review.
begin;
do $$ begin
 if to_regclass('public.saju_narrative_generation_jobs_v1') is null or
    to_regprocedure('public.qry_saju_narrative_current_base_grant_v1(uuid,uuid,uuid)') is null
 then raise exception 'NARRATIVE_STORAGE_AND_BASE_GRANT_REQUIRED'; end if;
end $$;
create function public.qry_saju_narrative_current_chapter_grant_v1(p_subject uuid,p_key text,p_scope text)
returns table(grant_id uuid) language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 if p_key <> 'saju_narrative.chapter' or p_scope !~ '^narrative:[0-9a-f-]{36}:chapter:[a-z0-9._-]+$' then return; end if;
 return query select g.id from public.entitlement_grants g
 join public.entitlements e on e.subject_id=g.subject_id and e.entitlement_key=g.entitlement_key and e.scope_key_norm=g.scope_key_norm
 where g.subject_id=p_subject and g.entitlement_key=p_key and g.scope_key_norm=p_scope
 and g.grant_source_type='purchase' and g.status='active'
 and g.valid_from<=statement_timestamp() and (g.valid_until is null or g.valid_until>statement_timestamp())
 and e.status='active' and (e.effective_valid_until is null or e.effective_valid_until>statement_timestamp())
 order by g.valid_from desc,g.id desc limit 1;
end $$;
revoke all on function public.qry_saju_narrative_current_chapter_grant_v1(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.qry_saju_narrative_current_chapter_grant_v1(uuid,text,text) to myeongha_api_executor;

create role myeongha_narrative_cost_executor nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
create schema narrative_cost_private;
revoke all on schema narrative_cost_private from public,anon,authenticated,service_role,myeongha_api_executor;
grant usage on schema narrative_cost_private,public to myeongha_narrative_cost_executor;
create table narrative_cost_private.budget_v1 (
 id boolean primary key default true check(id),
 cap_micro_usd bigint not null check(cap_micro_usd>0),
 reserved_micro_usd bigint not null default 0 check(reserved_micro_usd>=0),
 spent_micro_usd bigint not null default 0 check(spent_micro_usd>=0)
);
create table narrative_cost_private.attempts_v1 (
 id uuid primary key default gen_random_uuid(),
 job_id uuid references public.saju_narrative_generation_jobs_v1(job_id) on delete set null,
 attempt integer not null check(attempt>0),
 edition_ref text not null, target_kind text not null check(target_kind in ('base','chapter')), chapter_id text,
 provider text not null, model text not null, prompt_version text not null, price_version text not null,
 reserved_micro_usd bigint not null check(reserved_micro_usd>0),
 state text not null default 'reserved' check(state in ('reserved','settled','released')),
 dispatch text not null default 'not_dispatched' check(dispatch in ('not_dispatched','unknown','observed')),
 input_tokens bigint, cached_input_tokens bigint, output_tokens bigint, estimated_micro_usd bigint,
 outcome text, elapsed_ms bigint, observed_at timestamptz, documented_model_version text,
 synthetic boolean not null,
 created_at timestamptz not null default clock_timestamp(), finalized_at timestamptz,
 unique(job_id,attempt),
 check((target_kind='base' and chapter_id is null) or (target_kind='chapter' and chapter_id is not null)),
 check((dispatch='observed' and input_tokens is not null and cached_input_tokens is not null and output_tokens is not null and estimated_micro_usd is not null
 and input_tokens>=cached_input_tokens and cached_input_tokens>=0 and output_tokens>=0 and estimated_micro_usd>=0)
 or (dispatch<>'observed' and input_tokens is null and cached_input_tokens is null and output_tokens is null and estimated_micro_usd is null)),
 check(state<>'settled' or dispatch='observed'),
 check(state<>'released' or dispatch='not_dispatched')
);
alter table narrative_cost_private.budget_v1 enable row level security;
alter table narrative_cost_private.attempts_v1 enable row level security;
create policy narrative_cost_budget_worker_v1 on narrative_cost_private.budget_v1 to myeongha_narrative_cost_executor using(true) with check(true);
create policy narrative_cost_attempt_worker_v1 on narrative_cost_private.attempts_v1 to myeongha_narrative_cost_executor using(true) with check(true);
grant select,update on narrative_cost_private.budget_v1 to myeongha_narrative_cost_executor;
grant select,insert,update on narrative_cost_private.attempts_v1 to myeongha_narrative_cost_executor;
grant select (job_id,subject_id,source_reading_id,target_kind,chapter_id,edition_ref,prompt_version,budget_reservation_ref,attempt,status,lease_until)
 on public.saju_narrative_generation_jobs_v1 to myeongha_narrative_cost_executor;
create policy narrative_cost_job_read_v1 on public.saju_narrative_generation_jobs_v1 for select to myeongha_narrative_cost_executor using(true);

-- Admin role must already exist from its approved foundation. No login provisioning.
do $$ begin
 if to_regrole('myeongha_admin_reader') is null then raise exception 'ADMIN_ROLE_REQUIRED'; end if;
end $$;
grant usage on schema narrative_cost_private to myeongha_admin_reader;
grant select on narrative_cost_private.budget_v1,narrative_cost_private.attempts_v1 to myeongha_admin_reader;
create policy narrative_cost_budget_admin_v1 on narrative_cost_private.budget_v1 for select to myeongha_admin_reader using(true);
create policy narrative_cost_attempt_admin_v1 on narrative_cost_private.attempts_v1 for select to myeongha_admin_reader using(true);
grant select(job_id,source_reading_id,status) on public.saju_narrative_generation_jobs_v1 to myeongha_admin_reader;
create policy narrative_cost_admin_job_read_v1 on public.saju_narrative_generation_jobs_v1 for select to myeongha_admin_reader using(true);
commit;
