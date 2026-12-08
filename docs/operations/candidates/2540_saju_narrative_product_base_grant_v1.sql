-- HOLD candidate only. No product Offer, price, or sales activation is introduced here.
-- Requires 2490 artifact storage, 2500 legacy base Reader grant, and 2510 entitlement authority.
begin;

do $preflight$
begin
  if to_regclass('public.saju_narrative_generation_jobs_v1') is null
     or to_regprocedure('public.qry_saju_narrative_current_base_grant_v1(uuid,uuid,uuid)') is null
     or to_regprocedure('public.qry_saju_narrative_current_chapter_grant_v1(uuid,text,text)') is null then
    raise exception 'NARRATIVE_STORAGE_LEGACY_BASE_AND_CHAPTER_AUTHORITY_REQUIRED';
  end if;
end
$preflight$;

create function public.qry_saju_narrative_current_product_base_grant_v1(
  p_subject uuid,
  p_reading uuid,
  p_specialty text,
  p_originating_grant uuid
)
returns table(grant_id uuid)
language plpgsql
stable
security definer
set search_path=pg_catalog
as $function$
begin
  perform public.assert_myeongha_subject_context_v1(p_subject);

  if p_specialty is null or p_specialty not in (
    'wealth','business','career','academic','romance',
    'marriage','interpersonal','family','health'
  ) then
    return;
  end if;

  return query
  select g.id
  from public.entitlement_grants g
  join public.entitlements e
    on e.subject_id=g.subject_id
   and e.entitlement_key=g.entitlement_key
   and e.scope_key_norm=g.scope_key_norm
  where g.id=p_originating_grant
    and g.subject_id=p_subject
    and g.entitlement_key='saju_narrative.base'
    and g.scope_key_norm='narrative:' || p_reading::text || ':base:' || p_specialty
    and g.grant_source_type='purchase'
    and g.status='active'
    and g.valid_from<=statement_timestamp()
    and (g.valid_until is null or g.valid_until>statement_timestamp())
    and e.status='active'
    and (e.effective_valid_until is null or e.effective_valid_until>statement_timestamp())
  limit 1;
end
$function$;

revoke all on function public.qry_saju_narrative_current_product_base_grant_v1(uuid,uuid,text,uuid)
  from public,anon,authenticated,service_role,
       myeongha_commerce_internal_executor,
       myeongha_approved_saju_issuer_executor,
       myeongha_approved_saju_pair_reader_executor;

grant execute on function public.qry_saju_narrative_current_product_base_grant_v1(uuid,uuid,text,uuid)
  to myeongha_api_executor;

comment on function public.qry_saju_narrative_current_product_base_grant_v1(uuid,uuid,text,uuid) is
  'Narrow current purchase-Grant check for a held specialist base product. Requires exact subject, Reading, specialty, purchase-origin Grant and active entitlement; does not create Offers or authorize sales.';

-- Legacy purchase access is valid only for the corresponding specialty.
create function public.qry_saju_narrative_current_legacy_specialty_grant_v1(
  p_subject uuid, p_reading uuid, p_specialty text, p_originating_grant uuid
)
returns table(grant_id uuid)
language sql stable security definer
set search_path=pg_catalog
as $function$
  select g.grant_id
  from public.qry_saju_narrative_current_base_grant_v1(p_subject,p_reading,p_originating_grant) g
  join commerce_saju_private.approved_component_reading_v1 b
    on b.subject_id=p_subject and b.reading_id=p_reading
   and b.entitlement_grant_id=g.grant_id
  where b.component=case p_specialty
    when 'wealth' then 'wealth' when 'business' then 'business'
    when 'career' then 'career' when 'romance' then 'relationship'
    else null end
  limit 1
$function$;
revoke all on function public.qry_saju_narrative_current_legacy_specialty_grant_v1(uuid,uuid,text,uuid)
  from public,anon,authenticated,service_role,myeongha_commerce_internal_executor,
       myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor;
grant execute on function public.qry_saju_narrative_current_legacy_specialty_grant_v1(uuid,uuid,text,uuid)
  to myeongha_api_executor;

commit;
