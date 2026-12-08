begin;

do $preflight$
begin
  if to_regclass('commerce_saju_private.approved_component_reading_v1') is null
    or to_regprocedure('public.qry_approved_saju_component_record_v1(uuid,uuid,text,boolean)') is null then
    raise exception 'Requires the approved Saju reading-access candidate to be installed first';
  end if;
end
$preflight$;

-- Reader-only proof that the exact existing Saju purchase Grant still authorizes
-- this immutable source Reading. The function runs with its owner privileges;
-- the API executor receives only this narrow boolean-equivalent projection.
create or replace function public.qry_saju_narrative_current_base_grant_v1(
  p_subject_id uuid,
  p_reading_id uuid,
  p_originating_grant_id uuid
)
returns table (grant_id uuid)
language plpgsql
stable
security definer
set search_path = pg_catalog
as $function$
begin
  perform public.assert_myeongha_subject_context_v1(p_subject_id);

  return query
  select grant_row.id
  from public.qry_approved_saju_component_record_v1(
    p_subject_id, p_reading_id, null, false
  ) approved_reading
  join commerce_saju_private.approved_component_reading_v1 binding
    on binding.subject_id = p_subject_id
   and binding.reading_id = approved_reading.reading_id
  join public.entitlement_grants grant_row
    on grant_row.id = binding.entitlement_grant_id
   and grant_row.subject_id = binding.subject_id
  join public.entitlements entitlement
    on entitlement.subject_id = grant_row.subject_id
   and entitlement.entitlement_key = grant_row.entitlement_key
   and entitlement.scope_key_norm = grant_row.scope_key_norm
  where binding.entitlement_grant_id = p_originating_grant_id
    and grant_row.grant_source_type = 'purchase'
    and grant_row.status = 'active'
    and grant_row.valid_from <= pg_catalog.statement_timestamp()
    and (grant_row.valid_until is null
      or pg_catalog.statement_timestamp() < grant_row.valid_until)
    and entitlement.status = 'active'
    and (entitlement.effective_valid_until is null
      or pg_catalog.statement_timestamp() < entitlement.effective_valid_until)
  limit 1;
end
$function$;

revoke all on function public.qry_saju_narrative_current_base_grant_v1(uuid,uuid,uuid)
  from public, anon, authenticated, service_role, myeongha_api_executor,
       myeongha_commerce_internal_executor, myeongha_approved_saju_issuer_executor,
       myeongha_approved_saju_pair_reader_executor;

grant execute on function public.qry_saju_narrative_current_base_grant_v1(uuid,uuid,uuid)
  to myeongha_api_executor;

comment on function public.qry_saju_narrative_current_base_grant_v1(uuid,uuid,uuid) is
  'Narrow Reader authority check for a narrative artifact bound to the exact originating Saju purchase Grant; no source issuance or payment mutation privileges.';

commit;
