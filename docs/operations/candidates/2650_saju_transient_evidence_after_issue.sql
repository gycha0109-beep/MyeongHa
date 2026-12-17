-- Isolated candidate: analysis evidence is temporary until verified issuance.
-- Existing purchase terms, existing rows, report retention and dispute holds are preserved.
begin;
do $guard$ begin
 if current_database() <> 'myeongha_saju_sandbox_v1'
 or current_setting('server_version_num')::integer <> 170011
 or inet_server_addr() is not null
 or current_setting('myeongha.expert_v11_fixture',true) is distinct from 'explicit-local-only'
 then raise exception 'EXPERT_V11_ISOLATED_PG1711_REQUIRED'; end if;
end $guard$;

-- Existing checkout rows stay false. Only new purchases admitted after installation
-- of this candidate take the new lifecycle; no historical bulk deletion.
alter table expert_v11_foundation_private.v3_checkout_retention
 add column transient_evidence boolean not null default false;
alter table expert_v11_foundation_private.v3_checkout_retention
 alter column transient_evidence set default true;
alter table expert_v11_foundation_private.v3_retention
 add column transient_evidence boolean not null default false;

-- Replace only the original lifetime check, retaining its other invariants.
do $constraint$
declare names text[];
begin
 select array_agg(conname::text) into names from pg_catalog.pg_constraint
 where conrelid='expert_v11_foundation_private.v3_retention'::regclass
 and contype='c' and pg_catalog.pg_get_constraintdef(oid) like '%evidence_expires_at > issued_at%';
 if coalesce(cardinality(names),0)<>1 then raise exception 'TRANSIENT_EVIDENCE_CONSTRAINT_UNKNOWN'; end if;
 execute format('alter table expert_v11_foundation_private.v3_retention drop constraint %I',names[1]);
end $constraint$;
alter table expert_v11_foundation_private.v3_retention
 add constraint v3_retention_lifecycle_v2 check(
 (issued_at is null and evidence_expires_at is null and report_expires_at is null and issuance_proof is null)
 or (issued_at is not null and issuance_proof is not null and evidence_expires_at is not null
 and report_expires_at is not null and report_expires_at>evidence_expires_at
 and ((transient_evidence and evidence_expires_at=issued_at)
 or (not transient_evidence and evidence_expires_at>issued_at))));

create function expert_v11_foundation_private.bind_transient_evidence_v1() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 new.transient_evidence:=coalesce((select c.transient_evidence
 from expert_v11_foundation_private.v3_checkout_retention c
 where c.purchase_intent_id=new.checkout_purchase_intent_id),false);
 return new;
end $$;
revoke all on function expert_v11_foundation_private.bind_transient_evidence_v1()
 from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create trigger v3_transient_evidence_bind before insert on expert_v11_foundation_private.v3_retention
 for each row execute function expert_v11_foundation_private.bind_transient_evidence_v1();

-- Called in the same transaction as the existing verified ready transition.
-- Existing finalizer verifies signed issuance/manifest/settled dispatch first.
-- A failure rolls back ready, deletion and the marker together.
create function expert_v11_foundation_private.release_transient_evidence_v1() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare kind text; n integer;
begin
 if not old.transient_evidence or old.issued_at is not null or new.issued_at is null then return new; end if;
 if new.transient_evidence is distinct from old.transient_evidence
 or new.issuance_proof is null or new.checkout_purchase_intent_id is null
 then raise exception 'TRANSIENT_EVIDENCE_ISSUANCE_INVALID'; end if;
 select j.spec->>'deliveryVersion' into strict kind
 from expert_v11_foundation_private.job j
 join expert_v11_foundation_private.artifact a on a.job_id=j.id and a.issuance=new.issuance_proof
 join expert_v11_foundation_private.dispatch d on d.job_id=j.id and d.state='settled'
 where j.id=new.job_id and j.state='ready';
 new.evidence_expires_at:=new.issued_at;
 -- Serialize against incoming withdrawal claims using the existing purchase lock.
 perform 1 from public.purchase_intents where id=new.checkout_purchase_intent_id for update;
 if not found then raise exception 'TRANSIENT_EVIDENCE_PURCHASE_MISSING'; end if;
 if new.hold_evidence or expert_v11_foundation_private.v3_claim_open(new.job_id) then
  return new; -- Existing bounded sweeper removes it once the hold is resolved.
 end if;
 if kind='myeongha-expert-v11-service-delivery-v3' then
  delete from expert_v11_foundation_private.v3_archive where job_id=new.job_id
   and state='ready' and manifest_hash=new.issuance_proof#>>'{payload,manifestHash}';
 elsif kind='myeongha-independent-editorial-v1' then
  delete from expert_v11_foundation_private.independent_editorial_archive where job_id=new.job_id
   and manifest_hash=new.issuance_proof#>>'{payload,sourceManifestHash}';
 else raise exception 'TRANSIENT_EVIDENCE_UNSUPPORTED_DELIVERY';
 end if;
 get diagnostics n=row_count;
 if n<>1 then raise exception 'TRANSIENT_EVIDENCE_ARCHIVE_MISSING'; end if;
 new.evidence_deleted_at:=greatest(clock_timestamp(),new.issued_at);
 return new;
end $$;
revoke all on function expert_v11_foundation_private.release_transient_evidence_v1()
 from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create trigger v3_transient_evidence_release before update of issued_at on expert_v11_foundation_private.v3_retention
 for each row execute function expert_v11_foundation_private.release_transient_evidence_v1();
-- This decision is only available to the current worker/lease and locks the
-- purchase until the enclosing transaction completes. A claim/hold forces
-- the historical encrypted archive path; never discard held evidence.
create function expert_v11_foundation_private.v3_transient_source_allowed(p_job uuid,p_lease uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare r record;
begin
 if session_user<>'expert_v11_fixture_worker' or current_database()<>'myeongha_saju_sandbox_v1'
 then raise exception 'TRANSIENT_EVIDENCE_WORKER_DENIED'; end if;
 select t.* into r from expert_v11_foundation_private.v3_retention t
 join expert_v11_foundation_private.job j on j.id=t.job_id
 where j.id=p_job and j.state='running' and j.lease=p_lease and j.lease_until>clock_timestamp()
 and t.transient_evidence and t.issued_at is null and t.checkout_purchase_intent_id is not null;
 if not found then return false; end if;
 perform 1 from public.purchase_intents where id=r.checkout_purchase_intent_id for update;
 if not found then return false; end if;
 -- Re-read after acquiring the same purchase lock used by claim admission.
 perform 1 from expert_v11_foundation_private.v3_retention t
 where t.job_id=p_job and t.transient_evidence and t.issued_at is null and not t.hold_evidence for update;
 return found and not expert_v11_foundation_private.v3_claim_open(p_job);
end $$;
revoke all on function expert_v11_foundation_private.v3_transient_source_allowed(uuid,uuid)
 from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api;
grant execute on function expert_v11_foundation_private.v3_transient_source_allowed(uuid,uuid) to expert_v11_fixture_worker;
commit;
