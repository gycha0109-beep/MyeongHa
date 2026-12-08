-- HOLD: recovery requires 2510. One transaction serializes budget and job; no provider retry on ambiguous dispatch.
begin;
create function public.cmd_recover_saju_narrative_job_v1(p_subject uuid,p_job uuid)
returns text language plpgsql security definer set search_path=pg_catalog as $$
declare j public.saju_narrative_generation_jobs_v1%rowtype;
 a narrative_cost_private.attempts_v1%rowtype;
 next_status text; failure text;
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 perform 1 from narrative_cost_private.budget_v1 where id for update;
 if not found then raise exception 'NARRATIVE_BUDGET_NOT_CONFIGURED'; end if;
 select * into j from public.saju_narrative_generation_jobs_v1
 where subject_id=p_subject and job_id=p_job and status in ('leased','generating','validating')
 and lease_until<=clock_timestamp() for update;
 if not found then return null; end if;
 select * into a from narrative_cost_private.attempts_v1 where job_id=p_job and attempt=j.attempt for update;
 if exists(select 1 from public.saju_narrative_artifacts_v1 where job_id=p_job and subject_id=p_subject and status='ready')
 and a.state='settled' then next_status='ready'; failure=null;
 elsif (a.id is null and j.status='leased') or (a.dispatch='not_dispatched' and a.state in ('reserved','released')) then
  if a.state='reserved' then
   update narrative_cost_private.budget_v1 set reserved_micro_usd=reserved_micro_usd-a.reserved_micro_usd where id;
   update narrative_cost_private.attempts_v1 set state='released',outcome='expired_not_dispatched',finalized_at=clock_timestamp() where id=a.id;
  end if;
  next_status='retryable_failed'; failure='EXPIRED_BEFORE_DISPATCH';
 elsif a.dispatch='observed' and a.state in ('reserved','settled') then
  if a.state='reserved' then
   update narrative_cost_private.budget_v1 set reserved_micro_usd=reserved_micro_usd-a.reserved_micro_usd,spent_micro_usd=spent_micro_usd+a.estimated_micro_usd where id;
   update narrative_cost_private.attempts_v1 set state='settled',finalized_at=clock_timestamp() where id=a.id;
  end if;
  next_status='terminal_failed'; failure='OBSERVED_COST_RECOVERED_NO_ARTIFACT';
 else next_status='held'; failure='EXPIRED_ATTEMPT_RECONCILIATION_REQUIRED'; end if;
 update public.saju_narrative_generation_jobs_v1 set status=next_status,failure_code=failure,lease_until=null,updated_at=clock_timestamp()
 where job_id=p_job and subject_id=p_subject;
 return next_status;
end $$;
revoke all on function public.cmd_recover_saju_narrative_job_v1(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cmd_recover_saju_narrative_job_v1(uuid,uuid) to myeongha_api_executor;
commit;
