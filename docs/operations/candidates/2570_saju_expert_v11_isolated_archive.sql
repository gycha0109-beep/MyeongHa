-- Isolated PG17 rehearsal only; no operational migration or release.
begin;
do $guard$ begin
 if current_database() <> 'myeongha_saju_sandbox_v1' or current_setting('server_version_num')::int / 10000 <> 17 then
  raise exception 'EXPERT_V11_ISOLATED_DATABASE_REQUIRED';
 end if;
end $guard$;
create schema expert_v11_private;
revoke all on schema expert_v11_private from public,anon,authenticated,service_role,myeongha_api_executor;
create table expert_v11_private.issue_v1 (
 attempt_id uuid primary key,
 subject_id uuid not null references public.subjects(id),
 reading_id uuid not null,
 grant_id uuid not null,
 binding_hash text not null check(binding_hash ~ '^[a-f0-9]{64}$'),
 state text not null check(state in ('pending','ready')),
 source_hash text check(source_hash ~ '^[a-f0-9]{64}$'),
 part_count int check(part_count > 0),
 unique(subject_id,reading_id,grant_id),
 check((state='ready')=(source_hash is not null and part_count is not null))
);
create table expert_v11_private.part_v1 (
 attempt_id uuid not null references expert_v11_private.issue_v1(attempt_id) on delete cascade,
 part_no int not null check(part_no>=0),
 encrypted jsonb not null,
 primary key(attempt_id,part_no)
);
revoke all on all tables in schema expert_v11_private from public,anon,authenticated,service_role,myeongha_api_executor;
create function expert_v11_private.erase_subject_v1() returns trigger
language plpgsql security definer set search_path=pg_catalog,expert_v11_private as $fn$
begin
 if current_setting('myeongha.account_deletion_finalizer_subject_id',true) is distinct from old.id::text then
  raise exception 'EXPERT_V11_ERASURE_AUTHORITY_REQUIRED';
 end if;
 delete from expert_v11_private.issue_v1 where subject_id=old.id;
 return new;
end $fn$;
revoke all on function expert_v11_private.erase_subject_v1() from public,anon,authenticated,service_role,myeongha_api_executor;
create trigger subjects_expert_v11_erasure before update of status on public.subjects
for each row when (old.status='deletion_pending' and new.status='deleted')
execute function expert_v11_private.erase_subject_v1();
commit;
