-- Isolated candidate: separate paid scope for the four already approved independent products.
-- No production offers, prices, roles, payments, deployment, or historical data changes.
begin;
do $$ begin
 if current_database()<>'myeongha_saju_sandbox_v1' or inet_server_addr() is not null
 or current_setting('server_version_num')::integer<>170011
 or current_setting('myeongha.expert_v11_fixture',true) is distinct from 'explicit-local-only'
 then raise exception 'INDEPENDENT_EDITORIAL_ISOLATED_ONLY'; end if;
end $$;

alter table commerce_saju_private.narrative_offer_release_v1 drop constraint narrative_offer_release_v1_specialty_check;
alter table commerce_saju_private.narrative_offer_release_v1 add constraint narrative_offer_release_v1_specialty_check
 check(specialty in ('wealth','business','career','academic','romance','marriage','interpersonal','family','health','relationship','compatibility','year','month')
 and (specialty not in ('relationship','compatibility','year','month') or chapter_id is null));
-- Technical edition identifiers only. Annual/monthly identifiers are the existing approved V1.1 policy.
alter table commerce_saju_private.narrative_offer_release_v1 alter column edition_ref set expression as
 (case specialty when 'year' then 'saju-v11-temporal-annual-v1' when 'month' then 'saju-v11-temporal-monthly-v1'
 when 'relationship' then 'saju-editorial-relationship-v2' when 'compatibility' then 'saju-editorial-compatibility-v2'
 else 'saju-specialty-'||specialty||'-base-v1'||case when chapter_id is null then '' else ':chapter:'||chapter_id end end);
alter table expert_v11_foundation_private.pair_consent drop constraint pair_consent_relationship_context_check;
alter table expert_v11_foundation_private.pair_consent add constraint pair_consent_relationship_context_check
 check(relationship_context in ('friend','family','colleague','romantic_partner','married_couple'));

create table commerce_saju_private.independent_editorial_purchase_v1(
 purchase_intent_id uuid primary key references commerce_saju_private.narrative_purchase_scope_v1(purchase_intent_id) on delete cascade,
 subject_id uuid not null,
 product_id text not null check(product_id in ('relationship','compatibility','year','month')),
 birth_revision_id uuid not null,
 consent_id uuid references expert_v11_foundation_private.pair_consent(id) on delete cascade,
 counterpart_subject_id uuid,
 counterpart_revision_id uuid,
 relationship_context text,
 reference_at timestamptz not null,
 period_start date not null,
 month_count integer not null,
 foreign key(purchase_intent_id,subject_id) references public.purchase_intents(id,subject_id) on delete cascade,
 foreign key(birth_revision_id,subject_id) references public.birth_profile_revisions(id,subject_id) on delete cascade,
 foreign key(counterpart_revision_id,subject_id) references public.birth_profile_revisions(id,subject_id) on delete cascade,
 check((product_id in ('relationship','compatibility') and consent_id is not null and counterpart_subject_id is not null
 and counterpart_revision_id is not null and counterpart_subject_id<>subject_id and counterpart_revision_id<>birth_revision_id
 and relationship_context is not null and (case when product_id='relationship' then relationship_context in ('friend','family','colleague') else relationship_context in ('romantic_partner','married_couple') end))
 or (product_id in ('year','month') and consent_id is null and counterpart_subject_id is null and counterpart_revision_id is null and relationship_context is null)),
 check(month_count=case when product_id='month' then 1 else 12 end),
 check(period_start=date_trunc(case when product_id='year' then 'year' else 'month' end,reference_at at time zone 'Asia/Seoul')::date)
);
alter table commerce_saju_private.independent_editorial_purchase_v1 enable row level security;
revoke all on commerce_saju_private.independent_editorial_purchase_v1 from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_commerce_internal_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create trigger independent_editorial_purchase_immutable before update on commerce_saju_private.independent_editorial_purchase_v1 for each row execute function commerce_saju_private.reject_scope_update_v1();

-- Generic legacy checkout cannot create an independent purchase without this exact binding.
create function commerce_saju_private.require_independent_editorial_scope_v1() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.specialty in ('relationship','compatibility','year','month') and not exists(
 select 1 from commerce_saju_private.independent_editorial_purchase_v1 x where x.purchase_intent_id=new.purchase_intent_id and x.subject_id=new.subject_id and x.product_id=new.specialty)
 then raise exception 'INDEPENDENT_PURCHASE_SCOPE_REQUIRED'; end if;
 return new;
end $$;
revoke all on function commerce_saju_private.require_independent_editorial_scope_v1() from public,anon,authenticated,service_role;
create constraint trigger independent_editorial_scope_required after insert on commerce_saju_private.narrative_purchase_scope_v1
 deferrable initially deferred for each row execute function commerce_saju_private.require_independent_editorial_scope_v1();
create function public.cmd_admit_saju_independent_editorial_v1(p_subject uuid,p_offer uuid,p_record uuid,p_product text,p_consent uuid,p_idempotency text)
returns table(intent_id uuid,reading_id uuid,edition_ref text,replayed boolean)
language plpgsql security definer set search_path=pg_catalog as $admit$
declare
 rel commerce_saju_private.narrative_offer_release_v1%rowtype;
 b commerce_saju_private.narrative_purchase_scope_v1%rowtype;
 o record;
 v_reading uuid;
 v_intent uuid:=gen_random_uuid();
 v_offer jsonb;
 v_cap jsonb;
 v_request jsonb;
 v_result record;
 v_birth uuid; v_context text; v_target uuid; v_target_owner uuid;
 v_ref timestamptz:=date_trunc('milliseconds',statement_timestamp());
 v_start date; v_months integer;
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 perform public.ct_assert_active_member_paid_checkout_v1(p_subject);
 if p_offer is null or p_record is null or length(btrim(coalesce(p_idempotency,''))) not between 1 and 200 then raise exception 'NARRATIVE_ADMISSION_INVALID'; end if;
 select r.birth_revision_id into v_birth from public.commerce_saju_records_v1 r where r.id=p_record and r.subject_id=p_subject for update;
 if not found then raise exception 'NARRATIVE_RECORD_UNAVAILABLE'; end if;
 select * into rel from commerce_saju_private.narrative_offer_release_v1 r where r.offer_id=p_offer and r.revoked_at is null and r.chapter_id is distinct from 'romance.reunion' for share;
 if not found then raise exception 'NARRATIVE_OFFER_HELD'; end if;
 if p_product is null or p_product not in ('relationship','compatibility','year','month') or rel.specialty is distinct from p_product or rel.chapter_id is not null then raise exception 'INDEPENDENT_PRODUCT_MISMATCH'; end if;
 if p_product in ('relationship','compatibility') then
   select p.relationship_context,p.counterpart_revision_id,p.counterpart_subject_id into v_context,v_target,v_target_owner
   from expert_v11_foundation_private.pair_consent p
   join public.subjects u on u.id=p.counterpart_subject_id
   join public.birth_profile_revisions owned on owned.id=p.counterpart_owner_revision_id and owned.subject_id=u.id
   join public.birth_profiles op on op.id=owned.birth_profile_id and op.subject_id=u.id
   join public.birth_profile_revisions copied on copied.id=p.counterpart_revision_id and copied.subject_id=p.subject_id
   join public.birth_profiles cp on cp.id=copied.birth_profile_id and cp.subject_id=p.subject_id
   where p.id=p_consent and p.subject_id=p_subject and p.birth_revision_id=v_birth and p.revoked_at is null
   and u.kind='member' and u.status='active' and u.auth_user_id is not null
   and op.profile_kind='self' and op.archived_at is null and cp.profile_kind='target' and cp.archived_at is null
   and ((p_product='relationship' and p.relationship_context in ('friend','family','colleague')) or (p_product='compatibility' and p.relationship_context in ('romantic_partner','married_couple')))
   and (owned.calendar_type,owned.birth_date,owned.birth_time,owned.time_known,owned.is_leap_month,owned.sex)
     is not distinct from (copied.calendar_type,copied.birth_date,copied.birth_time,copied.time_known,copied.is_leap_month,copied.sex)
   for share of p,u,owned,op,copied,cp;
   if not found then raise exception 'INDEPENDENT_PAIR_CONSENT_REQUIRED'; end if;
 elsif p_consent is not null then raise exception 'INDEPENDENT_TEMPORAL_SCOPE'; end if;
 v_start:=date_trunc(case when p_product='year' then 'year' else 'month' end,v_ref at time zone 'Asia/Seoul')::date;
 v_months:=case when p_product='month' then 1 else 12 end;
 select po.product_id,po.platform,po.provider,po.external_product_id,pcs.definition_version,pcs.definition_hash
 into o from public.product_offers po join public.products p on p.id=po.product_id
 join public.product_capability_sets pcs on pcs.id=po.capability_set_id and pcs.product_id=po.product_id
 where po.id=p_offer and po.capability_set_id=rel.capability_set_id and po.enabled and po.retired_at is null
 and p.enabled and p.retired_at is null and p.product_key=rel.edition_ref and p.product_type='reading'
 and po.platform='web' and po.provider='portone_v2' and pcs.retired_at is null for share of po,p,pcs;
 if not found then raise exception 'NARRATIVE_OFFER_HELD'; end if;
 if (select count(*) from public.product_capability_items i where i.capability_set_id=rel.capability_set_id)<>1
 or not exists(select 1 from public.product_capability_items i where i.capability_set_id=rel.capability_set_id and i.item_key='narrative'
 and i.scope_mode='saju_narrative' and i.validity_mode='unbounded'
 and i.entitlement_key=case when rel.chapter_id is null then 'saju_narrative.base' else 'saju_narrative.chapter' end) then
   raise exception 'NARRATIVE_CAPABILITY_INVALID';
 end if;
 select s.* into b from public.purchase_intents pi join commerce_saju_private.narrative_purchase_scope_v1 s on s.purchase_intent_id=pi.id
 where pi.subject_id=p_subject and pi.idempotency_key=p_idempotency;
 if found then
   if b.record_id<>p_record or b.offer_id<>p_offer or b.capability_set_id<>rel.capability_set_id or b.edition_ref<>rel.edition_ref
   or not exists(select 1 from commerce_saju_private.independent_editorial_purchase_v1 x where x.purchase_intent_id=b.purchase_intent_id and x.product_id=p_product and x.consent_id is not distinct from p_consent) then raise exception 'NARRATIVE_ADMISSION_REPLAY_CONFLICT'; end if;
   return query select b.purchase_intent_id,b.reading_id,b.edition_ref,true; return;
 end if;
 v_reading:=gen_random_uuid();
 -- Preserve current existing purchases. Duplicate new pending/verified scopes
 -- cannot produce a second charge; a verified cancellation permits a new intent.
 if exists(select 1 from commerce_saju_private.narrative_purchase_scope_v1 s join public.purchase_intents pi on pi.id=s.purchase_intent_id
   join commerce_saju_private.independent_editorial_purchase_v1 x on x.purchase_intent_id=s.purchase_intent_id
   where s.subject_id=p_subject and s.record_id=p_record and x.product_id=p_product and x.period_start=v_start
   and x.counterpart_subject_id is not distinct from v_target_owner and x.counterpart_revision_id is not distinct from v_target and x.relationship_context is not distinct from v_context
   and (pi.status in ('created','pending') or (pi.status='verified' and not exists(select 1 from public.commerce_receipts cr where cr.purchase_intent_id=pi.id and cr.verification_status='revoked')))) then
   raise exception 'NARRATIVE_PURCHASE_ALREADY_EXISTS';
 end if;
 v_offer:=jsonb_build_object('productOfferId',p_offer::text,'productId',o.product_id::text,'platform',o.platform,'provider',o.provider,'externalProductId',o.external_product_id);
 v_cap:=jsonb_build_object('capabilitySetId',rel.capability_set_id::text,'definitionVersion',o.definition_version,'definitionHash',o.definition_hash);
 v_request:=jsonb_build_object('recordId',p_record,'offerId',p_offer,'readingId',v_reading,'editionRef',rel.edition_ref,'productId',p_product,'referenceDateTime',v_ref,'periodStart',v_start,'monthCount',v_months,'consentId',p_consent,'counterpartRevisionId',v_target,'relationshipContext',v_context);
 select * into strict v_result from public.cmd_create_purchase_intent_v3(p_subject,v_intent,p_offer,null,p_idempotency,
 'sha256:v1:'||encode(sha256(convert_to(v_request::text,'UTF8')),'hex'),v_offer,'sha256:v1:'||encode(sha256(convert_to(v_offer::text,'UTF8')),'hex'),
 v_cap,'sha256:v1:'||encode(sha256(convert_to(v_cap::text,'UTF8')),'hex'));
 if v_result.replayed then raise exception 'NARRATIVE_ADMISSION_REPLAY_CONFLICT'; end if;
 insert into commerce_saju_private.narrative_purchase_scope_v1(purchase_intent_id,subject_id,record_id,reading_id,offer_id,capability_set_id,specialty,chapter_id,edition_ref)
 values(v_intent,p_subject,p_record,v_reading,p_offer,rel.capability_set_id,rel.specialty,rel.chapter_id,rel.edition_ref);
 insert into commerce_saju_private.independent_editorial_purchase_v1(purchase_intent_id,subject_id,product_id,birth_revision_id,consent_id,counterpart_subject_id,counterpart_revision_id,relationship_context,reference_at,period_start,month_count)
 values(v_intent,p_subject,p_product,v_birth,p_consent,v_target_owner,v_target,v_context,v_ref,v_start,v_months);
 return query select v_intent,v_reading,rel.edition_ref,false;
end
$admit$;

revoke all on function public.cmd_admit_saju_independent_editorial_v1(uuid,uuid,uuid,text,uuid,text) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_commerce_internal_executor;
grant execute on function public.cmd_admit_saju_independent_editorial_v1(uuid,uuid,uuid,text,uuid,text) to myeongha_api_executor;

-- Reuse existing payment and retention authority; no independent purchase may hand off
-- before terms are acknowledged and exact counterpart consent still exists.
create function commerce_saju_private.fence_independent_editorial_payment_v1() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if exists(select 1 from commerce_saju_private.narrative_purchase_scope_v1 s where s.purchase_intent_id=new.purchase_intent_id and s.specialty in ('relationship','compatibility','year','month')) then
  if not exists(select 1 from commerce_saju_private.independent_editorial_purchase_v1 x
    join public.purchase_intents i on i.id=x.purchase_intent_id and i.subject_id=x.subject_id
    join expert_v11_foundation_private.v3_checkout_retention t on t.purchase_intent_id=i.id and t.subject_id=i.subject_id
    join commerce_saju_private.v11_retention_notice_v1 n on n.purchase_intent_id=i.id and n.subject_id=i.subject_id and n.acknowledged_at is not null
    where x.purchase_intent_id=new.purchase_intent_id and x.subject_id=new.subject_id
    and t.offer_snapshot_hash=i.offer_snapshot_hash and t.capability_snapshot_hash=i.capability_snapshot_hash and t.charge_terms_version=i.charge_terms_version
    and n.offer_snapshot_hash=i.offer_snapshot_hash and n.capability_snapshot_hash=i.capability_snapshot_hash
    and (x.consent_id is null or exists(select 1 from expert_v11_foundation_private.pair_consent p join public.subjects u on u.id=p.counterpart_subject_id and u.status='active' and u.kind='member' where p.id=x.consent_id and p.revoked_at is null and p.subject_id=x.subject_id and p.birth_revision_id=x.birth_revision_id and p.counterpart_revision_id=x.counterpart_revision_id and p.counterpart_subject_id=x.counterpart_subject_id and p.relationship_context=x.relationship_context)))
   then raise exception 'INDEPENDENT_CHECKOUT_NOT_CONFIRMED'; end if;
 end if;
 return new;
end $$;
revoke all on function commerce_saju_private.fence_independent_editorial_payment_v1() from public,anon,authenticated,service_role;
create trigger independent_editorial_payment_guard before insert on public.commerce_payment_attempts for each row execute function commerce_saju_private.fence_independent_editorial_payment_v1();

-- Current receipt/grant, exact immutable purchase scope and current counterpart consent.
-- The existing restricted resolve_scope function performs all membership, Grant,
-- birth revision and copied/owner counterpart checks. No research proof is an official proof.
create function expert_v11_foundation_private.resolve_independent_editorial_scope_v1(p_job uuid,p_user uuid,p_subject uuid,p_reading uuid,p_grant uuid,p_product text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare x record; spec jsonb; scope jsonb;
begin
 if session_user not in ('expert_v11_fixture_api','expert_v11_fixture_worker') then raise exception 'EXPERT_V11_CURRENT_PURCHASE_REQUIRED'; end if;
 select b.*,s.reading_id,s.edition_ref into x from commerce_saju_private.independent_editorial_purchase_v1 b
 join commerce_saju_private.narrative_purchase_scope_v1 s on s.purchase_intent_id=b.purchase_intent_id and s.subject_id=b.subject_id
 join public.purchase_intents i on i.id=b.purchase_intent_id and i.subject_id=b.subject_id and i.status='verified'
 join public.commerce_receipts r on r.purchase_intent_id=i.id and r.subject_id=i.subject_id and r.verification_status='verified'
 join public.entitlement_grants g on g.id=p_grant and g.source_receipt_id=r.id and g.subject_id=i.subject_id
 join expert_v11_foundation_private.v3_checkout_retention t on t.purchase_intent_id=i.id and t.subject_id=i.subject_id
 join commerce_saju_private.v11_retention_notice_v1 n on n.purchase_intent_id=i.id and n.subject_id=i.subject_id and n.acknowledged_at is not null
 where b.subject_id=p_subject and s.reading_id=p_reading and b.product_id=p_product and s.specialty=p_product and s.chapter_id is null
 and t.offer_snapshot_hash=i.offer_snapshot_hash and t.capability_snapshot_hash=i.capability_snapshot_hash and t.charge_terms_version=i.charge_terms_version
 and n.offer_snapshot_hash=i.offer_snapshot_hash and n.capability_snapshot_hash=i.capability_snapshot_hash
 for share of s,b,i,r,g;
 if not found then raise exception 'EXPERT_V11_CURRENT_PURCHASE_REQUIRED'; end if;
 spec:=jsonb_build_object('deliveryVersion','myeongha-independent-editorial-v1','readingId',p_reading,'grantId',p_grant,'specialtyId',p_product,'target',jsonb_build_object('kind','base'),'birthRevisionId',x.birth_revision_id,'editorialProductId',p_product,
  'referenceDateTime',to_char(x.reference_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  'period',jsonb_build_object('startMonth',jsonb_build_object('year',extract(year from x.period_start)::int,'month',extract(month from x.period_start)::int),'monthCount',x.month_count));
 if x.consent_id is not null then spec:=spec||jsonb_build_object('consentId',x.consent_id,'counterpartRevisionId',x.counterpart_revision_id,'relationshipContext',x.relationship_context); end if;
 scope:=expert_v11_foundation_private.resolve_scope(p_job,p_user,p_subject,spec);
 if scope#>>'{purchase,edition_ref}' is distinct from x.edition_ref or scope#>>'{purchase,purchase_intent_id}' is distinct from x.purchase_intent_id::text then raise exception 'EXPERT_V11_CURRENT_PURCHASE_REQUIRED'; end if;
 return jsonb_build_object('spec',spec,'authority',scope);
end $$;
revoke all on function expert_v11_foundation_private.resolve_independent_editorial_scope_v1(uuid,uuid,uuid,uuid,uuid,text) from public,anon,authenticated,service_role,myeongha_api_executor;
grant execute on function expert_v11_foundation_private.resolve_independent_editorial_scope_v1(uuid,uuid,uuid,uuid,uuid,text) to expert_v11_fixture_api,expert_v11_fixture_worker;

-- Independent research provenance must never masquerade as the V3 engine-signed
-- archive. The shared job/artifact and retention lifecycle remain authoritative.
create table expert_v11_foundation_private.independent_editorial_archive(
 job_id uuid primary key references expert_v11_foundation_private.job(id) on delete cascade,
 manifest_hash text not null check(manifest_hash ~ '^[a-f0-9]{64}$'),
 proof jsonb not null,
 part_count integer not null check(part_count between 1 and 1024)
);
create table expert_v11_foundation_private.independent_editorial_archive_part(
 job_id uuid not null references expert_v11_foundation_private.independent_editorial_archive(job_id) on delete cascade,
 part_no integer not null check(part_no between 0 and 1023),
 encrypted jsonb not null,
 primary key(job_id,part_no)
);
alter table expert_v11_foundation_private.independent_editorial_archive enable row level security;
alter table expert_v11_foundation_private.independent_editorial_archive_part enable row level security;
revoke all on expert_v11_foundation_private.independent_editorial_archive,expert_v11_foundation_private.independent_editorial_archive_part from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create policy independent_archive_worker on expert_v11_foundation_private.independent_editorial_archive for all to expert_v11_fixture_worker using(true) with check(true);
create policy independent_archive_part_worker on expert_v11_foundation_private.independent_editorial_archive_part for all to expert_v11_fixture_worker using(true) with check(true);
create policy independent_archive_api on expert_v11_foundation_private.independent_editorial_archive for select to expert_v11_fixture_api using(exists(select 1 from expert_v11_foundation_private.job j where j.id=independent_editorial_archive.job_id and j.state='ready'));
grant select,insert on expert_v11_foundation_private.independent_editorial_archive,expert_v11_foundation_private.independent_editorial_archive_part to expert_v11_fixture_worker;
grant select on expert_v11_foundation_private.independent_editorial_archive to expert_v11_fixture_api;

create or replace function expert_v11_foundation_private.bind_v3_checkout_retention() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare i record;
begin
 if coalesce(new.spec->>'deliveryVersion','') not in ('myeongha-expert-v11-service-delivery-v3','myeongha-independent-editorial-v1') then return new; end if;
 select c.purchase_intent_id,c.terms_revision,
 (c.subject_id=p.subject_id and c.charge_terms_version=p.charge_terms_version
 and c.offer_snapshot_hash=p.offer_snapshot_hash and c.capability_snapshot_hash=p.capability_snapshot_hash
 and s.reading_id=new.reading_id and s.specialty=new.spec->>'specialtyId'
 and s.chapter_id is not distinct from new.spec->'target'->>'chapterId'
 and g.entitlement_key=s.entitlement_key and g.scope_key_norm=s.scope_key
 and r.verification_status='verified' and p.status='verified') as valid
 into i
 from public.entitlement_grants g
 join public.commerce_receipts r on r.id=g.source_receipt_id and r.subject_id=g.subject_id
 join public.purchase_intents p on p.id=r.purchase_intent_id and p.subject_id=r.subject_id
 join expert_v11_foundation_private.v3_checkout_retention c on c.purchase_intent_id=p.id
 join commerce_saju_private.narrative_purchase_scope_v1 s on s.purchase_intent_id=p.id and s.subject_id=p.subject_id
 where g.id=new.grant_id and g.subject_id=new.subject_id;
 if not found then
  if new.spec->>'deliveryVersion'='myeongha-independent-editorial-v1' then raise exception 'INDEPENDENT_CHECKOUT_NOT_CONFIRMED'; end if;
  return new;
 end if; -- Existing purchase: never retroactively enroll.
 if i.valid is not true then raise exception 'V3_CHECKOUT_RETENTION_SCOPE_MISMATCH'; end if;
 insert into expert_v11_foundation_private.v3_retention(job_id,terms_revision,checkout_purchase_intent_id)
 values(new.id,i.terms_revision,i.purchase_intent_id);
 return new;
end $$;
create or replace function expert_v11_foundation_private.finalize_v3_retention() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare p jsonb; t timestamptz:=clock_timestamp();
begin
 if not exists(select 1 from expert_v11_foundation_private.v3_retention where job_id=new.id) then return new; end if;
 if new.spec->>'deliveryVersion'='myeongha-independent-editorial-v1' then
  select a.issuance into strict p from expert_v11_foundation_private.artifact a
  join expert_v11_foundation_private.independent_editorial_archive v on v.job_id=a.job_id
  join expert_v11_foundation_private.dispatch d on d.job_id=a.job_id and d.state='settled'
  where a.job_id=new.id;
  if p->'payload'->>'jobId' is distinct from new.id::text
   or p->'payload'->>'version' is distinct from 'myeongha-independent-editorial-issuance-v1'
   or p->'payload'->>'sourceManifestHash' is distinct from (select manifest_hash from expert_v11_foundation_private.independent_editorial_archive where job_id=new.id)
   or p->'payload'->>'productId' is distinct from new.spec->>'editorialProductId'
   or p->'payload'->>'authority' is distinct from 'isolated_research_preview'
   then raise exception 'INDEPENDENT_RETENTION_PROOF_MISSING'; end if;
 else
 select a.issuance into strict p from expert_v11_foundation_private.artifact a
 join expert_v11_foundation_private.v3_archive v on v.job_id=a.job_id and v.state='ready'
 join expert_v11_foundation_private.dispatch d on d.job_id=a.job_id and d.state='settled'
 where a.job_id=new.id;
 if p->'payload'->>'jobId' is distinct from new.id::text
 or p->'payload'->>'manifestHash' is distinct from
 (select manifest_hash from expert_v11_foundation_private.v3_archive where job_id=new.id)
 or p->'payload'->>'version' is distinct from 'myeongha-expert-v11-service-issuance-v3'
 then raise exception 'V3_RETENTION_PROOF_MISSING'; end if;
 end if;
 update expert_v11_foundation_private.v3_retention set issued_at=t,
 evidence_expires_at=((t at time zone 'Asia/Seoul')+interval '1 month') at time zone 'Asia/Seoul',
 report_expires_at=((t at time zone 'Asia/Seoul')+interval '1 year') at time zone 'Asia/Seoul',
 issuance_proof=p where job_id=new.id and issued_at is null;
 if not found then raise exception 'V3_RETENTION_ALREADY_FINALIZED'; end if;
 return new;
end $$;
create or replace function expert_v11_foundation_private.sweep_v3_retention(p_now timestamptz default clock_timestamp(),p_limit integer default 32)
returns table(evidence_count integer,report_count integer)
language plpgsql set search_path=pg_catalog as $$
declare r record; n integer;
begin
 if session_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1'
 or p_now is null or not isfinite(p_now) or p_limit is null or p_limit<1 or p_limit>128
 then raise exception 'V3_RETENTION_SWEEP_DENIED'; end if;
 evidence_count:=0; report_count:=0;
 for r in select t.* from expert_v11_foundation_private.v3_retention t
 where t.issued_at is not null and t.issuance_proof is not null
 and not expert_v11_foundation_private.v3_claim_open(t.job_id)
 and ((t.evidence_deleted_at is null and t.evidence_expires_at<=p_now and not t.hold_evidence)
 or (t.report_deleted_at is null and t.report_expires_at<=p_now and not t.hold_report))
 order by t.issued_at,t.job_id limit p_limit for update skip locked loop
  perform 1 from public.purchase_intents pi join public.commerce_receipts cr on cr.purchase_intent_id=pi.id and cr.subject_id=pi.subject_id
  join public.entitlement_grants g on g.source_receipt_id=cr.id and g.subject_id=pi.subject_id
  join expert_v11_foundation_private.job j on j.grant_id=g.id and j.subject_id=pi.subject_id where j.id=r.job_id for update of pi;
  if expert_v11_foundation_private.v3_claim_open(r.job_id) then continue; end if;
  if r.evidence_deleted_at is null and r.evidence_expires_at<=p_now and not r.hold_evidence then
   if exists(select 1 from expert_v11_foundation_private.job j where j.id=r.job_id and j.spec->>'deliveryVersion'='myeongha-independent-editorial-v1') then
    delete from expert_v11_foundation_private.independent_editorial_archive where job_id=r.job_id;
    get diagnostics n=row_count;
   else
    delete from expert_v11_foundation_private.v3_archive where job_id=r.job_id and state='ready';
    get diagnostics n=row_count;
   end if;
   if n<>1 then raise exception 'V3_RETENTION_ARCHIVE_MISSING'; end if;
   update expert_v11_foundation_private.v3_retention set evidence_deleted_at=p_now where job_id=r.job_id;
   evidence_count:=evidence_count+1;
  end if;
  if r.report_deleted_at is null and r.report_expires_at<=p_now and not r.hold_report then
   delete from expert_v11_foundation_private.artifact where job_id=r.job_id and issuance=r.issuance_proof;
   get diagnostics n=row_count;
   if n<>1 then raise exception 'V3_RETENTION_REPORT_MISSING'; end if;
   update expert_v11_foundation_private.v3_retention set report_deleted_at=p_now where job_id=r.job_id;
   report_count:=report_count+1;
  end if;
 end loop;
 return next;
end $$;
commit;
