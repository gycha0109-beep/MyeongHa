-- Isolated least-privilege candidate, not an operational migration.
begin;
do $guard$ begin
 if current_database() <> 'myeongha_saju_sandbox_v1'
 or current_setting('server_version_num')::integer <> 170011
 or inet_server_addr() is not null
 or current_setting('myeongha.expert_v11_fixture',true) is distinct from 'explicit-local-only'
 then raise exception 'EXPERT_V11_ISOLATED_PG1711_REQUIRED'; end if;
end $guard$;
create role expert_v11_fixture_api login nosuperuser nocreatedb nocreaterole noreplication nobypassrls noinherit;
create role expert_v11_fixture_worker login nosuperuser nocreatedb nocreaterole noreplication nobypassrls noinherit;
grant usage on schema expert_v11_foundation_private to expert_v11_fixture_api, expert_v11_fixture_worker;
-- API context is assigned only by the authenticated server within each transaction.
-- These are server principals, never distributed to clients.
create function expert_v11_foundation_private.api_actor_matches(p_user uuid,p_subject uuid)
returns boolean language sql stable set search_path=pg_catalog as $$
 select p_user::text = current_setting('myeongha.expert_v11_user',true)
 and p_subject::text = current_setting('myeongha.expert_v11_subject',true)
$$;
create function expert_v11_foundation_private.resolve_scope(p_id uuid,p_user uuid,p_subject uuid,p_spec jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare rowdata record; person_row record; kind text; revision uuid; self_person jsonb; target_person jsonb; consent_id uuid;
begin
 if session_user='expert_v11_fixture_api' then
  if expert_v11_foundation_private.api_actor_matches(p_user,p_subject) is not true then
   raise exception 'EXPERT_V11_CURRENT_PURCHASE_REQUIRED';
  end if;
 elsif session_user='expert_v11_fixture_worker' then
  if not exists(select 1 from expert_v11_foundation_private.job j where j.id=p_id and j.user_id=p_user
   and j.subject_id=p_subject and j.spec=p_spec and j.state='running') then
   raise exception 'EXPERT_V11_CURRENT_PURCHASE_REQUIRED';
  end if;
 else raise exception 'EXPERT_V11_CURRENT_PURCHASE_REQUIRED'; end if;
 select r.id record_id, r.birth_revision_id, s.purchase_intent_id,
      cr.id receipt_id,s.edition_ref
      into rowdata
 from commerce_saju_private.narrative_purchase_scope_v1 s
      join public.subjects u on u.id=s.subject_id
      join public.commerce_saju_records_v1 r on r.id=s.record_id and r.subject_id=s.subject_id
      join public.commerce_receipts cr on cr.purchase_intent_id=s.purchase_intent_id and cr.subject_id=s.subject_id
      join public.entitlement_grants g on g.source_receipt_id=cr.id and g.subject_id=s.subject_id
        and g.entitlement_key=s.entitlement_key and g.scope_key_norm=s.scope_key
      join public.entitlements e on e.subject_id=g.subject_id and e.entitlement_key=g.entitlement_key
        and e.scope_key_norm=g.scope_key_norm
      where u.auth_user_id=p_user and u.id=p_subject and u.kind='member' and u.status='active'
        and s.reading_id=(p_spec->>'readingId')::uuid and g.id=(p_spec->>'grantId')::uuid and s.specialty=(p_spec->>'specialtyId') and s.chapter_id is not distinct from (p_spec->'target'->>'chapterId')
        and r.birth_revision_id=(p_spec->>'birthRevisionId')::uuid and cr.verification_status='verified'
        and g.grant_source_type='purchase' and g.status='active'
        and g.valid_from<=statement_timestamp() and (g.valid_until is null or g.valid_until>statement_timestamp())
        and e.status='active' and (e.effective_valid_until is null or e.effective_valid_until>statement_timestamp())
      for share of u,g,e,r,cr;
 if not found then raise exception 'EXPERT_V11_CURRENT_PURCHASE_REQUIRED'; end if;
 if p_spec ? 'counterpartRevisionId' then
  select p.id into consent_id from expert_v11_foundation_private.pair_consent p
        join public.subjects u on u.id=p.counterpart_subject_id
        join public.birth_profile_revisions owned
          on owned.id=p.counterpart_owner_revision_id and owned.subject_id=u.id
        join public.birth_profiles owner_profile
          on owner_profile.id=owned.birth_profile_id and owner_profile.subject_id=u.id
        join public.birth_profile_revisions copied
          on copied.id=p.counterpart_revision_id and copied.subject_id=p.subject_id
        where p.id=(p_spec->>'consentId')::uuid and p.subject_id=p_subject and p.birth_revision_id=(p_spec->>'birthRevisionId')::uuid
          and p.counterpart_revision_id=(p_spec->>'counterpartRevisionId')::uuid and p.relationship_context=(p_spec->>'relationshipContext') and p.revoked_at is null
          and u.status='active' and u.kind='member' and u.auth_user_id<>p_user
          and owner_profile.profile_kind='self' and owner_profile.archived_at is null
          and (owned.calendar_type,owned.birth_date,owned.birth_time,owned.time_known,owned.is_leap_month,owned.sex)
            is not distinct from (copied.calendar_type,copied.birth_date,copied.birth_time,copied.time_known,copied.is_leap_month,copied.sex)
        for share of p,u,owned,owner_profile,copied;
  if not found then raise exception 'EXPERT_V11_PAIR_CONSENT_REQUIRED'; end if;
 end if;
 for kind in select unnest(case when p_spec ? 'counterpartRevisionId' then array['self','target'] else array['self'] end) loop
  revision := case when kind='self' then rowdata.birth_revision_id else (p_spec->>'counterpartRevisionId')::uuid end;
  select p.id, p.profile_kind, r.id revision_id, r.revision_no,
      r.calendar_type, r.birth_date::text, r.birth_time::text, r.time_known, r.is_leap_month, r.sex
      into person_row
 from public.birth_profile_revisions r join public.birth_profiles p
        on p.id=r.birth_profile_id and p.subject_id=r.subject_id
      where r.id=revision and r.subject_id=p_subject and p.profile_kind::text=kind and p.archived_at is null
      for share of p,r;
  if not found then raise exception 'EXPERT_V11_BIRTH_REVISION_UNAVAILABLE'; end if;
  if kind='self' then self_person:=to_jsonb(person_row); else target_person:=to_jsonb(person_row); end if;
 end loop;
 return jsonb_build_object('purchase',to_jsonb(rowdata),'person',self_person,'counterpart',target_person);
end $$;
create function expert_v11_foundation_private.queue_count() returns integer
language sql security definer set search_path=pg_catalog as $$
 select count(*)::integer from expert_v11_foundation_private.job where state in ('queued','running')
$$;
revoke all on all functions in schema expert_v11_foundation_private from public,anon,authenticated,service_role,myeongha_api_executor;
grant execute on function expert_v11_foundation_private.api_actor_matches(uuid,uuid) to expert_v11_fixture_api;
grant execute on function expert_v11_foundation_private.resolve_scope(uuid,uuid,uuid,jsonb) to expert_v11_fixture_api,expert_v11_fixture_worker;
grant execute on function expert_v11_foundation_private.queue_count() to expert_v11_fixture_api;
alter table expert_v11_foundation_private.job enable row level security;
create policy fixture_api_job_select on expert_v11_foundation_private.job for select to expert_v11_fixture_api
 using (expert_v11_foundation_private.api_actor_matches(user_id,subject_id));
create policy fixture_api_job_insert on expert_v11_foundation_private.job for insert to expert_v11_fixture_api
 with check (expert_v11_foundation_private.api_actor_matches(user_id,subject_id) and state='queued' and lease is null and lease_until is null);
create policy fixture_worker_job on expert_v11_foundation_private.job for all to expert_v11_fixture_worker using (true) with check (true);
grant select on expert_v11_foundation_private.job to expert_v11_fixture_api,expert_v11_fixture_worker;
grant insert(id,user_id,subject_id,reading_id,grant_id,consent_id,spec,dedupe_hash) on expert_v11_foundation_private.job to expert_v11_fixture_api;
grant update(state,lease,lease_until) on expert_v11_foundation_private.job to expert_v11_fixture_worker;
alter table expert_v11_foundation_private.archive enable row level security;
create policy fixture_worker_archive on expert_v11_foundation_private.archive for all to expert_v11_fixture_worker using (true) with check (true);
grant select,insert on expert_v11_foundation_private.archive to expert_v11_fixture_worker;
create policy fixture_api_archive on expert_v11_foundation_private.archive for select to expert_v11_fixture_api
 using (exists(select 1 from expert_v11_foundation_private.job j where j.id=archive.job_id and j.state='ready'));
grant select on expert_v11_foundation_private.archive to expert_v11_fixture_api;
alter table expert_v11_foundation_private.artifact enable row level security;
create policy fixture_worker_artifact on expert_v11_foundation_private.artifact for all to expert_v11_fixture_worker using (true) with check (true);
grant select,insert on expert_v11_foundation_private.artifact to expert_v11_fixture_worker;
create policy fixture_api_artifact on expert_v11_foundation_private.artifact for select to expert_v11_fixture_api
 using (exists(select 1 from expert_v11_foundation_private.job j where j.id=artifact.job_id and j.state='ready'));
grant select on expert_v11_foundation_private.artifact to expert_v11_fixture_api;
alter table expert_v11_foundation_private.packet enable row level security;
create policy fixture_worker_packet on expert_v11_foundation_private.packet for all to expert_v11_fixture_worker using (true) with check (true);
grant select,insert on expert_v11_foundation_private.packet to expert_v11_fixture_worker;
alter table expert_v11_foundation_private.raw_part enable row level security;
create policy fixture_worker_raw_part on expert_v11_foundation_private.raw_part for all to expert_v11_fixture_worker using (true) with check (true);
grant select,insert on expert_v11_foundation_private.raw_part to expert_v11_fixture_worker;
alter table expert_v11_foundation_private.dispatch enable row level security;
create policy fixture_worker_dispatch on expert_v11_foundation_private.dispatch for all to expert_v11_fixture_worker using (true) with check (true);
grant select,insert on expert_v11_foundation_private.dispatch to expert_v11_fixture_worker;
grant update(state) on expert_v11_foundation_private.dispatch to expert_v11_fixture_worker;
commit;
