-- Held candidate. Read-only projection of existing verified purchases and jobs.
begin;
create function public.qry_saju_narrative_owned_library_v1(p_subject uuid)
returns table(reading_id uuid,specialty text,chapter_id text,job_id uuid,job_status text,purchased_at timestamptz)
language plpgsql stable security definer set search_path=pg_catalog as $fn$
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 return query
 select b.reading_id,b.specialty,b.chapter_id,j.job_id,
 case when j.status='ready' and not exists(
   select 1 from public.saju_narrative_artifacts_v1 a
   where a.job_id=j.job_id and a.subject_id=p_subject and a.status='ready'
     and a.metadata_jsonb->>'provider' is distinct from 'synthetic-fake'
 ) then 'held' else coalesce(j.status,'purchased') end,
 g.valid_from
 from commerce_saju_private.narrative_purchase_scope_v1 b
 join public.subjects s on s.id=b.subject_id and s.kind='member' and s.status='active'
 join public.commerce_receipts cr on cr.purchase_intent_id=b.purchase_intent_id and cr.subject_id=b.subject_id and cr.verification_status='verified'
 join public.entitlement_grants g on g.source_receipt_id=cr.id and g.subject_id=b.subject_id and g.entitlement_key=b.entitlement_key and g.scope_key_norm=b.scope_key
 join public.entitlements e on e.subject_id=g.subject_id and e.entitlement_key=g.entitlement_key and e.scope_key_norm=g.scope_key_norm
 left join lateral (
   select x.job_id,x.status from public.saju_narrative_generation_jobs_v1 x
   where x.subject_id=b.subject_id and x.source_reading_id=b.reading_id and x.originating_entitlement_grant_id=g.id
     and x.edition_ref=b.edition_ref and x.chapter_id is not distinct from b.chapter_id
     and x.target_kind=case when b.chapter_id is null then 'base' else 'chapter' end
   order by x.created_at desc,x.job_id desc limit 1
 ) j on true
 where b.subject_id=p_subject and g.grant_source_type='purchase' and g.status='active'
 and g.valid_from<=statement_timestamp() and (g.valid_until is null or g.valid_until>statement_timestamp())
 and e.status='active' and (e.effective_valid_until is null or e.effective_valid_until>statement_timestamp())
 order by g.valid_from desc,b.reading_id,b.chapter_id;
end
$fn$;
revoke all on function public.qry_saju_narrative_owned_library_v1(uuid) from public,anon,authenticated,service_role,myeongha_commerce_internal_executor;
grant execute on function public.qry_saju_narrative_owned_library_v1(uuid) to myeongha_api_executor;
commit;
