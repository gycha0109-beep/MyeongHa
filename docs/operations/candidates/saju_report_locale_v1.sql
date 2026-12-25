-- Existing orders keep their original Korean report language. New orders capture
-- the validated transaction-scoped checkout locale; retry/replay never updates it.
begin;
alter table saju_zero_checkout_private.orders add column report_locale text not null default 'ko-KR';
alter table saju_zero_checkout_private.orders add constraint saju_report_locale_supported_v1
 check (report_locale in ('ko-KR','en-US','ja-JP','zh-CN','zh-TW'));
alter table saju_zero_checkout_private.orders alter column report_locale set default
 coalesce(nullif(pg_catalog.current_setting('myeongha.report_locale',true),''),'ko-KR');

-- Additive claim interface: the old runner remains compatible during rollout.
create function public.internal_saju_member_zero_claim_v2()
returns table(subject_id uuid,reading_id uuid,birth_revision_id uuid,product_id text,attempt_id uuid,
 release_ref text,provider_budget_micro_usd integer,report_locale text)
language sql security definer set search_path to '' as $function$
 with next as (
  select i.invite_hash,o.reserved_micro_usd,o.report_locale from saju_family_pilot_private.invites i
   join saju_zero_checkout_private.orders o on o.reading_id=i.reading_id and o.subject_id=i.subject_id
     and o.product_id=i.product_id and o.birth_revision_id=i.birth_revision_id
   join public.subjects s on s.id=i.subject_id and s.kind='member' and s.status='active' and s.merged_into_subject_id is null
   join public.birth_profiles b on b.subject_id=i.subject_id and b.current_revision_id=i.birth_revision_id
     and b.archived_at is null and b.profile_kind='self'
   where i.phase='queued' and i.revoked_at is null and i.redeem_until>statement_timestamp()
     and i.release_ref='member-zero-v1:'||i.reading_id::text
   order by i.claimed_at,i.invite_hash for update of i skip locked limit 1
 )
 update saju_family_pilot_private.invites i
 set phase='generating',attempt_id=pg_catalog.gen_random_uuid(),attempt_at=statement_timestamp()
 from next where i.invite_hash=next.invite_hash
 returning i.subject_id,i.reading_id,i.birth_revision_id,i.product_id,i.attempt_id,i.release_ref,next.reserved_micro_usd,next.report_locale
$function$;
revoke all on function public.internal_saju_member_zero_claim_v2() from public,anon,authenticated,service_role,myeongha_api_executor;
grant execute on function public.internal_saju_member_zero_claim_v2() to myeongha_family_pilot_issuer_v1;
commit;
