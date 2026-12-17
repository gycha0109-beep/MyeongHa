begin;
do $$begin
 if current_database()<>'myeongha_saju_sandbox_v1' or current_setting('server_version_num')::integer<>170011 or inet_server_addr() is not null or current_setting('myeongha.expert_v11_fixture',true) is distinct from 'explicit-local-only' then raise exception 'ISOLATED_RETRY_ONLY';end if;
end$$;
create table expert_v11_foundation_private.editorial_retry_failure(
 job_id uuid primary key,
 grant_id uuid not null references public.entitlement_grants(id) on delete cascade,
 failure_code text not null check(failure_code in ('EDITORIAL_OUTPUT_OUTLINE','EDITORIAL_OUTPUT_SECTION','EDITORIAL_OUTPUT_EVIDENCE')),
 failed_at timestamptz not null default clock_timestamp(),
 retried_at timestamptz,
 replacement_job_id uuid,
 check((retried_at is null)=(replacement_job_id is null))
);
revoke all on expert_v11_foundation_private.editorial_retry_failure from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create function expert_v11_foundation_private.record_editorial_retry_failure(p_job uuid,p_lease uuid,p_code text) returns void
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if session_user<>'expert_v11_fixture_worker' then raise exception 'RETRY_WORKER_REQUIRED';end if;
 insert into expert_v11_foundation_private.editorial_retry_failure(job_id,grant_id,failure_code)
 select j.id,j.grant_id,p_code from expert_v11_foundation_private.job j
 join expert_v11_foundation_private.dispatch d on d.job_id=j.id and d.state='unknown'
 where j.id=p_job and j.state='running' and j.lease=p_lease and j.lease_until>clock_timestamp()
 and j.spec ? 'editorialProductId' and not exists(select 1 from expert_v11_foundation_private.artifact a where a.job_id=j.id);
 if not found then raise exception 'RETRY_FAILURE_NOT_CONFIRMED';end if;
end$$;
revoke all on function expert_v11_foundation_private.record_editorial_retry_failure(uuid,uuid,text) from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api;
grant execute on function expert_v11_foundation_private.record_editorial_retry_failure(uuid,uuid,text) to expert_v11_fixture_worker;
create function expert_v11_foundation_private.editorial_retry_available(p_job uuid) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from expert_v11_foundation_private.job j
 join expert_v11_foundation_private.editorial_retry_failure f on f.job_id=j.id and f.retried_at is null
 join expert_v11_foundation_private.v3_retention r on r.job_id=j.id
 where j.id=p_job and j.state='held' and j.lease is null and r.issued_at is null and r.transient_evidence
 and not r.hold_evidence and not r.hold_report and not expert_v11_foundation_private.v3_claim_open(j.id)
 and not exists(select 1 from expert_v11_foundation_private.artifact a where a.job_id=j.id)
 and (select count(*) from expert_v11_foundation_private.editorial_retry_failure x where x.grant_id=j.grant_id and x.retried_at is not null)<2
 and (session_user='postgres' or (session_user='expert_v11_fixture_api' and expert_v11_foundation_private.api_actor_matches(j.user_id,j.subject_id))));
$$;
revoke all on function expert_v11_foundation_private.editorial_retry_available(uuid) from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_worker;
grant execute on function expert_v11_foundation_private.editorial_retry_available(uuid) to expert_v11_fixture_api;
create function expert_v11_foundation_private.retry_editorial_job(p_job uuid,p_replacement uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare j expert_v11_foundation_private.job%rowtype; intent uuid; previous uuid;
begin
 if session_user<>'expert_v11_fixture_api' then raise exception 'RETRY_API_REQUIRED';end if;
 perform pg_advisory_xact_lock(hashtext('myeongha-expert-v11-queue-v1'));
 select * into j from expert_v11_foundation_private.job where id=p_job for update;
 if not found or expert_v11_foundation_private.api_actor_matches(j.user_id,j.subject_id) is not true then raise exception 'RETRY_NOT_AVAILABLE';end if;
 select checkout_purchase_intent_id into intent from expert_v11_foundation_private.v3_retention where job_id=j.id;
 perform 1 from public.purchase_intents where id=intent for update;
 if not found then raise exception 'RETRY_NOT_AVAILABLE';end if;
 perform 1 from expert_v11_foundation_private.v3_retention where job_id=j.id for update;
 if expert_v11_foundation_private.editorial_retry_available(p_job) is not true or expert_v11_foundation_private.queue_count()>=32 then raise exception 'RETRY_NOT_AVAILABLE';end if;
 -- Same paid scope, new execution identity. Keep failed dispatch hash and the explicit failure record.
 update expert_v11_foundation_private.editorial_retry_failure set retried_at=clock_timestamp(),replacement_job_id=p_replacement where job_id=p_job and retried_at is null;
 if not found then raise exception 'RETRY_NOT_AVAILABLE';end if;
 delete from expert_v11_foundation_private.job where id=p_job and state='held';
 insert into expert_v11_foundation_private.job(id,user_id,subject_id,reading_id,grant_id,consent_id,spec,dedupe_hash) values(p_replacement,j.user_id,j.subject_id,j.reading_id,j.grant_id,j.consent_id,j.spec,j.dedupe_hash);
 return p_replacement;
end$$;
revoke all on function expert_v11_foundation_private.retry_editorial_job(uuid,uuid) from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_worker;
grant execute on function expert_v11_foundation_private.retry_editorial_job(uuid,uuid) to expert_v11_fixture_api;
commit;
