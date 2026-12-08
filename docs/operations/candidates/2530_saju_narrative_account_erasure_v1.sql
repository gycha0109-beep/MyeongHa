-- Candidate only. Depends on 2490, 2510 and the existing 1171 account finalizer.
-- Preserves non-personal cost evidence while erasing narrative work and encrypted bodies.
begin;

do $preflight$
begin
  if to_regclass('public.saju_narrative_generation_jobs_v1') is null
     or to_regclass('public.saju_narrative_artifacts_v1') is null
     or to_regclass('narrative_cost_private.attempts_v1') is null
     or to_regclass('narrative_cost_private.budget_v1') is null
     or to_regprocedure('public.internal_finalize_account_deletion_db_v1(uuid,uuid,text)') is null
  then
    raise exception 'SAJU_NARRATIVE_STORAGE_COST_AND_ACCOUNT_FINALIZER_REQUIRED';
  end if;
end
$preflight$;

alter table narrative_cost_private.attempts_v1
  add column if not exists erasure_job_ref text;

do $constraint$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='narrative_cost_private.attempts_v1'::regclass
      and conname='narrative_cost_attempt_erasure_ref_v1'
  ) then
    alter table narrative_cost_private.attempts_v1
      add constraint narrative_cost_attempt_erasure_ref_v1
      check (erasure_job_ref is null or erasure_job_ref ~ '^[a-f0-9]{64}$');
  end if;
end
$constraint$;

create unique index if not exists narrative_cost_attempt_erasure_ref_unique_v1
  on narrative_cost_private.attempts_v1(erasure_job_ref,attempt)
  where erasure_job_ref is not null;

comment on column narrative_cost_private.attempts_v1.erasure_job_ref is
  'SHA-256 of the deleted narrative job UUID; permits cost reconciliation without retaining subject, reading, or job identity.';

create or replace function public.tr_saju_narrative_account_erasure_v1()
returns trigger
language plpgsql
security invoker
set search_path=pg_catalog,public,narrative_cost_private
as $erasure$
declare
  v_finalizer_owner name;
  v_budget_found boolean;
  v_release_micro_usd bigint := 0;
  v_spend_micro_usd bigint := 0;
begin
  if old.status is distinct from 'deletion_pending'
     or new.status is distinct from 'deleted' then
    return new;
  end if;

  select pg_catalog.pg_get_userbyid(p.proowner)
    into v_finalizer_owner
  from pg_catalog.pg_proc p
  where p.oid=pg_catalog.to_regprocedure(
    'public.internal_finalize_account_deletion_db_v1(uuid,uuid,text)'
  );

  if v_finalizer_owner is null
     or current_user is distinct from v_finalizer_owner
     or current_setting('myeongha.account_deletion_finalizer_subject_id',true)
        is distinct from old.id::text then
    raise exception using
      errcode='42501',
      message='saju narrative erasure requires the owned account deletion finalizer';
  end if;

  perform 1
  from narrative_cost_private.budget_v1
  where id=true
  for update;
  v_budget_found := found;

  select
    coalesce(sum(a.reserved_micro_usd) filter (
      where a.state='reserved' and a.dispatch in ('not_dispatched','observed')
    ),0)::bigint,
    coalesce(sum(a.estimated_micro_usd) filter (
      where a.state='reserved' and a.dispatch='observed'
    ),0)::bigint
  into v_release_micro_usd,v_spend_micro_usd
  from narrative_cost_private.attempts_v1 a
  join public.saju_narrative_generation_jobs_v1 j on j.job_id=a.job_id
  where j.subject_id=old.id;

  if not v_budget_found and (v_release_micro_usd>0 or v_spend_micro_usd>0) then
    raise exception 'NARRATIVE_BUDGET_REQUIRED_FOR_ACCOUNT_ERASURE';
  end if;

  if v_budget_found then
    update narrative_cost_private.budget_v1
    set reserved_micro_usd=reserved_micro_usd-v_release_micro_usd,
        spent_micro_usd=spent_micro_usd+v_spend_micro_usd
    where id=true;
  end if;

  update narrative_cost_private.attempts_v1 a
  set erasure_job_ref=coalesce(
        a.erasure_job_ref,
        pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(a.job_id::text,'UTF8')),'hex')
      ),
      state=case
        when a.state='reserved' and a.dispatch='not_dispatched' then 'released'
        when a.state='reserved' and a.dispatch='observed' then 'settled'
        else a.state
      end,
      outcome=case
        when a.state='reserved' and a.dispatch='not_dispatched' then 'account_erasure_not_dispatched'
        when a.state='reserved' and a.dispatch='observed' then coalesce(a.outcome,'account_erasure_observed')
        when a.state='reserved' and a.dispatch='unknown' then coalesce(a.outcome,'account_erasure_unknown_dispatch')
        else a.outcome
      end,
      finalized_at=case
        when a.state='reserved' and a.dispatch in ('not_dispatched','observed')
          then pg_catalog.clock_timestamp()
        else a.finalized_at
      end
  from public.saju_narrative_generation_jobs_v1 j
  where a.job_id=j.job_id and j.subject_id=old.id;

  delete from public.saju_narrative_artifacts_v1
  where subject_id=old.id;

  delete from public.saju_narrative_generation_jobs_v1
  where subject_id=old.id;

  return new;
end
$erasure$;

revoke all on function public.tr_saju_narrative_account_erasure_v1()
  from public,anon,authenticated,service_role,myeongha_api_executor,
       myeongha_narrative_cost_executor,myeongha_admin_reader;

drop trigger if exists subjects_saju_narrative_account_erasure_v1 on public.subjects;
create trigger subjects_saju_narrative_account_erasure_v1
before update of status on public.subjects
for each row
when (old.status='deletion_pending' and new.status='deleted')
execute function public.tr_saju_narrative_account_erasure_v1();

commit;
