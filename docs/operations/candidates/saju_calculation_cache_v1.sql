create schema if not exists saju_calculation_cache_private;
revoke all on schema saju_calculation_cache_private from public, anon, authenticated, service_role, myeongha_api_executor;
create table if not exists saju_calculation_cache_private.current_chart (
 subject_id uuid primary key,
 birth_revision_id uuid not null,
 engine_release text not null check (length(engine_release) between 1 and 256),
 sealed_artifact text not null check (length(sealed_artifact) between 1 and 131072),
 updated_at timestamptz not null default statement_timestamp(),
 foreign key(birth_revision_id,subject_id) references public.birth_profile_revisions(id,subject_id) on delete cascade
);
alter table saju_calculation_cache_private.current_chart enable row level security;
revoke all on saju_calculation_cache_private.current_chart from public, anon, authenticated, service_role, myeongha_api_executor;
create or replace function public.qry_saju_calculation_cache_v1(p_subject uuid,p_revision uuid,p_release text)
returns table(sealed_artifact text)
language plpgsql stable security definer set search_path='' as $$
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 return query select c.sealed_artifact from saju_calculation_cache_private.current_chart c
 where c.subject_id=p_subject and c.birth_revision_id=p_revision and c.engine_release=p_release
 and exists(select 1 from public.birth_profiles p where p.subject_id=p_subject and p.profile_kind='self' and p.archived_at is null and p.current_revision_id=p_revision);
end $$;
create or replace function public.cmd_saju_calculation_cache_v1(p_subject uuid,p_revision uuid,p_release text,p_sealed text)
returns boolean
language plpgsql security definer set search_path='' as $$
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 if not exists(select 1 from public.birth_profiles p where p.subject_id=p_subject and p.profile_kind='self' and p.archived_at is null and p.current_revision_id=p_revision for share) then return false; end if;
 insert into saju_calculation_cache_private.current_chart(subject_id,birth_revision_id,engine_release,sealed_artifact)
 values(p_subject,p_revision,p_release,p_sealed)
 on conflict(subject_id) do update set birth_revision_id=excluded.birth_revision_id,engine_release=excluded.engine_release,sealed_artifact=excluded.sealed_artifact,updated_at=statement_timestamp();
 return true;
end $$;
revoke all on function public.qry_saju_calculation_cache_v1(uuid,uuid,text) from public,anon,authenticated,service_role;
revoke all on function public.cmd_saju_calculation_cache_v1(uuid,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.qry_saju_calculation_cache_v1(uuid,uuid,text) to myeongha_api_executor;
grant execute on function public.cmd_saju_calculation_cache_v1(uuid,uuid,text,text) to myeongha_api_executor;

