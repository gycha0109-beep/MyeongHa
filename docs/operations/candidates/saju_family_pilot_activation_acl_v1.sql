-- Candidate only, do not execute before independently verified roles, credentials and an approved binding.
-- Does not create users, grant role membership, change credentials, add invitations or enable the Worker.
begin;
set local lock_timeout='2s';
do $guard$
begin
 if (select count(*) from pg_catalog.pg_roles where rolname in ('myeongha_family_pilot_issuer_v1','myeongha_family_pilot_source_v1','myeongha_family_pilot_native_v1','myeongha_family_pilot_release_v1','myeongha_family_pilot_control_v1')
   and rolcanlogin and not (rolsuper or rolbypassrls or rolcreaterole or rolcreatedb or rolreplication))<>5
 then raise exception 'PILOT_DEDICATED_ROLES_NOT_READY'; end if;
 if exists(select 1 from pg_catalog.pg_roles r join pg_catalog.pg_auth_members m on m.member=r.oid
   where r.rolname in ('myeongha_family_pilot_issuer_v1','myeongha_family_pilot_source_v1','myeongha_family_pilot_native_v1','myeongha_family_pilot_release_v1','myeongha_family_pilot_control_v1'))
 then raise exception 'PILOT_ROLE_MEMBERSHIP_NOT_ISOLATED'; end if;
 if exists(select 1 from pg_catalog.pg_roles r where r.rolname in ('myeongha_api_executor','myeongha_family_pilot_issuer_v1','myeongha_family_pilot_source_v1','myeongha_family_pilot_native_v1','myeongha_family_pilot_release_v1','myeongha_family_pilot_control_v1')
   and pg_catalog.has_schema_privilege(r.oid, 'saju_family_pilot_private', 'USAGE'))
 then raise exception 'PILOT_PRIVATE_SCHEMA_NOT_ISOLATED'; end if;
 if exists(select 1 from saju_family_pilot_private.invites)
 then raise exception 'PILOT_ACL_CANDIDATE_REQUIRES_EMPTY_PILOT'; end if;
end
$guard$;
grant execute on function public.cmd_saju_family_pilot_redeem_v1(uuid,uuid,text) to myeongha_api_executor;
grant execute on function public.qry_saju_family_pilot_read_v1(uuid,uuid) to myeongha_api_executor;
grant execute on function public.qry_saju_family_pilot_artifact_v1(uuid,uuid,text) to myeongha_api_executor;
grant execute on function public.qry_saju_family_pilot_available_v1(uuid) to myeongha_api_executor;
grant execute on function public.internal_saju_family_pilot_claim_v1() to myeongha_family_pilot_issuer_v1;
grant execute on function public.internal_saju_family_pilot_birth_for_lease_v1(uuid,uuid,uuid,uuid,text) to myeongha_family_pilot_issuer_v1;
grant execute on function public.internal_saju_family_pilot_finish_v1(uuid,uuid,text,bytea) to myeongha_family_pilot_issuer_v1;
grant execute on function public.internal_saju_family_pilot_hold_v1(uuid,uuid) to myeongha_family_pilot_issuer_v1;
grant execute on function public.internal_saju_family_pilot_birth_for_lease_v1(uuid,uuid,uuid,uuid,text) to myeongha_family_pilot_source_v1;
grant execute on function public.internal_saju_family_pilot_reserve_source_v1(uuid,uuid,uuid,uuid,text,text) to myeongha_family_pilot_source_v1;
grant execute on function public.internal_saju_family_pilot_reserve_engine_proof_v1(uuid,uuid,uuid,uuid,text,text,text,text,timestamptz) to myeongha_family_pilot_source_v1;
grant execute on function public.internal_saju_family_pilot_birth_for_lease_v1(uuid,uuid,uuid,uuid,text) to myeongha_family_pilot_native_v1;
grant execute on function public.internal_saju_family_pilot_consume_release_v1(uuid,uuid,uuid,uuid,text,text,text,timestamptz) to myeongha_family_pilot_release_v1;
grant execute on function public.internal_saju_family_pilot_reserve_wake_v1() to myeongha_family_pilot_control_v1;
do $verify$
begin
 if exists(select 1 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
   cross join (values ('anon'),('authenticated'),('service_role')) x(role_name)
   where n.nspname='public' and p.proname like '%saju_family_pilot%'
   and pg_catalog.has_function_privilege(x.role_name,p.oid,'EXECUTE'))
 then raise exception 'PILOT_FUNCTION_ACL_PUBLIC'; end if;
end
$verify$;
commit;
