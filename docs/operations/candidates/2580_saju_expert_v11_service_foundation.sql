-- Disposable PostgreSQL 17.11 only. No operational role grants or migration.
begin;
do $guard$ begin
  if current_database() <> 'myeongha_saju_sandbox_v1'
     or current_setting('server_version_num')::integer <> 170011
     or inet_server_addr() is not null
     or current_setting('myeongha.expert_v11_fixture', true) is distinct from 'explicit-local-only' then
    raise exception 'EXPERT_V11_ISOLATED_PG1711_REQUIRED';
  end if;
end $guard$;

create schema expert_v11_foundation_private;

create table expert_v11_foundation_private.pair_consent (
  id uuid primary key,
  subject_id uuid not null references public.subjects(id),
  counterpart_subject_id uuid not null references public.subjects(id),
  birth_revision_id uuid not null,
  counterpart_revision_id uuid not null,
  counterpart_owner_revision_id uuid not null,
  relationship_context text not null check (relationship_context in ('colleague','romantic_partner','married_couple')),
  revoked_at timestamptz,
  foreign key (birth_revision_id, subject_id) references public.birth_profile_revisions(id, subject_id) on delete cascade,
  foreign key (counterpart_revision_id, subject_id) references public.birth_profile_revisions(id, subject_id) on delete cascade,
  foreign key (counterpart_owner_revision_id, counterpart_subject_id)
    references public.birth_profile_revisions(id, subject_id) on delete cascade,
  check (subject_id <> counterpart_subject_id and birth_revision_id <> counterpart_revision_id)
);

create table expert_v11_foundation_private.job (
  id uuid primary key,
  user_id uuid not null,
  subject_id uuid not null references public.subjects(id),
  reading_id uuid not null,
  grant_id uuid not null references public.entitlement_grants(id) on delete cascade,
  consent_id uuid references expert_v11_foundation_private.pair_consent(id) on delete cascade,
  spec jsonb not null,
  dedupe_hash text not null check (dedupe_hash ~ '^[a-f0-9]{64}$'),
  state text not null default 'queued' check (state in ('queued','running','ready','held','denied')),
  lease uuid,
  lease_until timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  unique (subject_id, reading_id, grant_id),
  check ((state = 'running') = (lease is not null and lease_until is not null))
);
create index expert_v11_foundation_job_queue on expert_v11_foundation_private.job (created_at)
where state in ('queued','running');

create table expert_v11_foundation_private.archive (
  job_id uuid primary key references expert_v11_foundation_private.job(id) on delete cascade,
  manifest_hash text not null check (manifest_hash ~ '^[a-f0-9]{64}$'),
  encrypted jsonb not null,
  packet_count integer not null check (packet_count between 1 and 8192),
  raw_parts integer not null check (raw_parts between 1 and 1024)
);
create table expert_v11_foundation_private.packet (
  job_id uuid not null references expert_v11_foundation_private.archive(job_id) on delete cascade,
  hash text not null check (hash ~ '^[a-f0-9]{64}$'),
  encrypted jsonb not null,
  primary key (job_id,hash)
);
create table expert_v11_foundation_private.raw_part (
  job_id uuid not null references expert_v11_foundation_private.archive(job_id) on delete cascade,
  part_no integer not null check (part_no >= 0),
  encrypted jsonb not null,
  primary key (job_id,part_no)
);
create table expert_v11_foundation_private.artifact (
  job_id uuid primary key references expert_v11_foundation_private.job(id) on delete cascade,
  encrypted jsonb not null,
  issuance jsonb not null
);

-- Local synthetic dispatch journal. Erasure detaches the job but retains observed
-- or unknown outcome. No amount or external provider authority is asserted.
create table expert_v11_foundation_private.dispatch (
  job_id uuid unique references expert_v11_foundation_private.job(id) on delete set null,
  attempt_hash text primary key check (attempt_hash ~ '^[a-f0-9]{64}$'),
  state text not null check (state in ('unknown','observed','settled'))
);

create function expert_v11_foundation_private.reject_content_update() returns trigger
language plpgsql set search_path=pg_catalog as $$
begin
  raise exception 'EXPERT_V11_CONTENT_IMMUTABLE';
end $$;
create trigger archive_immutable before update on expert_v11_foundation_private.archive
for each row execute function expert_v11_foundation_private.reject_content_update();
create trigger packet_immutable before update on expert_v11_foundation_private.packet
for each row execute function expert_v11_foundation_private.reject_content_update();
create trigger raw_part_immutable before update on expert_v11_foundation_private.raw_part
for each row execute function expert_v11_foundation_private.reject_content_update();
create trigger artifact_immutable before update on expert_v11_foundation_private.artifact
for each row execute function expert_v11_foundation_private.reject_content_update();

create function expert_v11_foundation_private.erase_subject() returns trigger
language plpgsql security definer set search_path=pg_catalog,expert_v11_foundation_private as $$
begin
  if current_setting('myeongha.account_deletion_finalizer_subject_id',true) is distinct from old.id::text then
    raise exception 'EXPERT_V11_ERASURE_AUTHORITY_REQUIRED';
  end if;
  delete from expert_v11_foundation_private.job where subject_id=old.id;
  delete from expert_v11_foundation_private.pair_consent where subject_id=old.id or counterpart_subject_id=old.id;
  return new;
end $$;
create trigger subjects_expert_v11_foundation_erasure before update of status on public.subjects
for each row when (old.status='deletion_pending' and new.status='deleted')
execute function expert_v11_foundation_private.erase_subject();

revoke all on schema expert_v11_foundation_private from public,anon,authenticated,service_role,myeongha_api_executor;
revoke all on all tables in schema expert_v11_foundation_private from public,anon,authenticated,service_role,myeongha_api_executor;
revoke all on all functions in schema expert_v11_foundation_private from public,anon,authenticated,service_role,myeongha_api_executor;
commit;
