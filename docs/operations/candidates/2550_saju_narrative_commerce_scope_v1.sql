-- HOLD: reviewed candidate only. No Offers, prices, production ACL or release seeds.
begin;

alter table public.product_capability_items
 drop constraint product_capability_items_scope_mode_check,
 drop constraint product_capability_items_scope_shape_check;
alter table public.product_capability_items
 add constraint product_capability_items_scope_mode_check
 check(scope_mode in ('global','fixed','saju_record','saju_narrative')),
 add constraint product_capability_items_scope_shape_check
 check((scope_mode in ('global','saju_record','saju_narrative') and fixed_scope_key is null)
 or (scope_mode='fixed' and fixed_scope_key is not null and btrim(fixed_scope_key)<> ''));

-- Release registry is empty by design. This is not an entitlement store.
create table commerce_saju_private.narrative_offer_release_v1 (
 offer_id uuid primary key references public.product_offers(id),
 capability_set_id uuid not null references public.product_capability_sets(id),
 specialty text not null check(specialty in ('wealth','business','career','academic','romance','marriage','interpersonal','family','health')),
 chapter_id text,
 edition_ref text generated always as ('saju-specialty-'||specialty||'-base-v1'||case when chapter_id is null then '' else ':chapter:'||chapter_id end) stored,
 revoked_at timestamptz,
 check(chapter_id is null or (chapter_id ~ '^[a-z]+[.][a-z0-9._-]+$' and split_part(chapter_id,'.',1)=specialty))
);
alter table commerce_saju_private.narrative_offer_release_v1 enable row level security;
revoke all on commerce_saju_private.narrative_offer_release_v1 from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_commerce_internal_executor;

-- Per-intent source target, not an alternative grant. Actual Grants are written
-- exclusively by the existing Commerce verified Receipt capability primitive.
create table commerce_saju_private.narrative_purchase_scope_v1 (
 purchase_intent_id uuid primary key,
 subject_id uuid not null,
 record_id uuid not null,
 reading_id uuid not null,
 offer_id uuid not null references commerce_saju_private.narrative_offer_release_v1(offer_id),
 capability_set_id uuid not null references public.product_capability_sets(id),
 specialty text not null,
 chapter_id text,
 edition_ref text not null,
 entitlement_key text generated always as (case when chapter_id is null then 'saju_narrative.base' else 'saju_narrative.chapter' end) stored,
 scope_key text generated always as ('narrative:'||reading_id::text||case when chapter_id is null then ':base:'||specialty else ':chapter:'||chapter_id end) stored,
 foreign key(purchase_intent_id,subject_id) references public.purchase_intents(id,subject_id),
 foreign key(record_id,subject_id) references public.commerce_saju_records_v1(id,subject_id) on delete cascade
);
alter table commerce_saju_private.narrative_purchase_scope_v1 enable row level security;
revoke all on commerce_saju_private.narrative_purchase_scope_v1 from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_commerce_internal_executor;
create index narrative_purchase_scope_record_v1_idx on commerce_saju_private.narrative_purchase_scope_v1(record_id,subject_id,specialty);
create index narrative_purchase_scope_reading_v1_idx on commerce_saju_private.narrative_purchase_scope_v1(subject_id,reading_id);
create trigger narrative_purchase_scope_immutable_v1 before update on commerce_saju_private.narrative_purchase_scope_v1
 for each row execute function commerce_saju_private.reject_scope_update_v1();

-- A generic checkout may not create a narrative Intent without the private binding.
create function commerce_saju_private.require_narrative_purchase_scope_v1()
returns trigger language plpgsql security definer set search_path=pg_catalog as $guard$
begin
 if exists(select 1 from public.product_capability_items i where i.capability_set_id=new.capability_set_id and i.scope_mode='saju_narrative')
 and not exists(select 1 from commerce_saju_private.narrative_purchase_scope_v1 b
 where b.purchase_intent_id=new.id and b.subject_id=new.subject_id and b.offer_id=new.product_offer_id and b.capability_set_id=new.capability_set_id) then
   raise exception using errcode='23514',message='NARRATIVE_PURCHASE_SCOPE_REQUIRED';
 end if;
 return new;
end
$guard$;
revoke all on function commerce_saju_private.require_narrative_purchase_scope_v1() from public,anon,authenticated,service_role;
create constraint trigger narrative_purchase_scope_required_v1 after insert on public.purchase_intents
 deferrable initially deferred for each row execute function commerce_saju_private.require_narrative_purchase_scope_v1();

-- All data is loaded from the private release registry and the owned Record.
-- Server assigns the base Reading identity; a chapter can only use a paid base
-- of the same subject, record and specialty. No client-supplied price/Edition.
create function public.cmd_admit_saju_narrative_purchase_v1(p_subject uuid,p_offer uuid,p_record uuid,p_base_reading uuid,p_idempotency text)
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
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 perform public.ct_assert_active_member_paid_checkout_v1(p_subject);
 if p_offer is null or p_record is null or length(btrim(coalesce(p_idempotency,''))) not between 1 and 200 then raise exception 'NARRATIVE_ADMISSION_INVALID'; end if;
 perform 1 from public.commerce_saju_records_v1 r where r.id=p_record and r.subject_id=p_subject for update;
 if not found then raise exception 'NARRATIVE_RECORD_UNAVAILABLE'; end if;
 select * into rel from commerce_saju_private.narrative_offer_release_v1 r where r.offer_id=p_offer and r.revoked_at is null and r.chapter_id is distinct from 'romance.reunion' for share;
 if not found then raise exception 'NARRATIVE_OFFER_HELD'; end if;
 if (rel.chapter_id is null)<>(p_base_reading is null) then raise exception 'NARRATIVE_TARGET_INVALID'; end if;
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
   or (rel.chapter_id is not null and b.reading_id is distinct from p_base_reading) then raise exception 'NARRATIVE_ADMISSION_REPLAY_CONFLICT'; end if;
   return query select b.purchase_intent_id,b.reading_id,b.edition_ref,true; return;
 end if;
 if rel.chapter_id is not null then
   if not exists(select 1 from commerce_saju_private.narrative_purchase_scope_v1 s
     join public.commerce_receipts cr on cr.purchase_intent_id=s.purchase_intent_id and cr.subject_id=s.subject_id and cr.verification_status='verified'
     join public.entitlement_grants g on g.source_receipt_id=cr.id and g.subject_id=s.subject_id and g.entitlement_key=s.entitlement_key and g.scope_key_norm=s.scope_key
     join public.entitlements e on e.subject_id=g.subject_id and e.entitlement_key=g.entitlement_key and e.scope_key_norm=g.scope_key_norm
     where s.subject_id=p_subject and s.record_id=p_record and s.specialty=rel.specialty and s.chapter_id is null and s.reading_id=p_base_reading
     and g.status='active' and g.valid_from<=statement_timestamp() and (g.valid_until is null or g.valid_until>statement_timestamp())
     and e.status='active' and (e.effective_valid_until is null or e.effective_valid_until>statement_timestamp())) then raise exception 'NARRATIVE_BASE_PURCHASE_REQUIRED'; end if;
   v_reading:=p_base_reading;
 else
   v_reading:=gen_random_uuid();
 end if;
 -- Preserve current existing purchases. Duplicate new pending/verified scopes
 -- cannot produce a second charge; a verified cancellation permits a new intent.
 if exists(select 1 from commerce_saju_private.narrative_purchase_scope_v1 s join public.purchase_intents pi on pi.id=s.purchase_intent_id
   where s.subject_id=p_subject and s.record_id=p_record and s.specialty=rel.specialty and s.chapter_id is not distinct from rel.chapter_id
   and (rel.chapter_id is null or s.reading_id=v_reading)
   and (pi.status in ('created','pending') or (pi.status='verified' and not exists(select 1 from public.commerce_receipts cr where cr.purchase_intent_id=pi.id and cr.verification_status='revoked')))) then
   raise exception 'NARRATIVE_PURCHASE_ALREADY_EXISTS';
 end if;
 v_offer:=jsonb_build_object('productOfferId',p_offer::text,'productId',o.product_id::text,'platform',o.platform,'provider',o.provider,'externalProductId',o.external_product_id);
 v_cap:=jsonb_build_object('capabilitySetId',rel.capability_set_id::text,'definitionVersion',o.definition_version,'definitionHash',o.definition_hash);
 v_request:=jsonb_build_object('recordId',p_record,'offerId',p_offer,'readingId',v_reading,'editionRef',rel.edition_ref);
 select * into strict v_result from public.cmd_create_purchase_intent_v3(p_subject,v_intent,p_offer,null,p_idempotency,
 'sha256:v1:'||encode(sha256(convert_to(v_request::text,'UTF8')),'hex'),v_offer,'sha256:v1:'||encode(sha256(convert_to(v_offer::text,'UTF8')),'hex'),
 v_cap,'sha256:v1:'||encode(sha256(convert_to(v_cap::text,'UTF8')),'hex'));
 if v_result.replayed then raise exception 'NARRATIVE_ADMISSION_REPLAY_CONFLICT'; end if;
 insert into commerce_saju_private.narrative_purchase_scope_v1(purchase_intent_id,subject_id,record_id,reading_id,offer_id,capability_set_id,specialty,chapter_id,edition_ref)
 values(v_intent,p_subject,p_record,v_reading,p_offer,rel.capability_set_id,rel.specialty,rel.chapter_id,rel.edition_ref);
 return query select v_intent,v_reading,rel.edition_ref,false;
end
$admit$;
revoke all on function public.cmd_admit_saju_narrative_purchase_v1(uuid,uuid,uuid,uuid,text) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_commerce_internal_executor;

-- Scope helper used only by the existing receipt->entitlement primitive.
create function commerce_saju_private.resolve_narrative_receipt_scope_v1(p_receipt uuid,p_item text)
returns text language sql stable security invoker set search_path=pg_catalog as $scope$
 select b.scope_key
 from public.commerce_receipts cr
 join public.purchase_intents pi on pi.id=cr.purchase_intent_id and pi.subject_id=cr.subject_id and pi.product_offer_id=cr.product_offer_id and pi.status='verified'
 join commerce_saju_private.narrative_purchase_scope_v1 b on b.purchase_intent_id=pi.id and b.subject_id=pi.subject_id and b.offer_id=pi.product_offer_id and b.capability_set_id=pi.capability_set_id
 join commerce_saju_private.narrative_offer_release_v1 rel on rel.offer_id=b.offer_id and rel.capability_set_id=b.capability_set_id and rel.edition_ref=b.edition_ref and rel.revoked_at is null and rel.chapter_id is distinct from 'romance.reunion'
 join public.product_capability_items i on i.capability_set_id=b.capability_set_id and i.item_key=p_item and i.item_key='narrative' and i.entitlement_key=b.entitlement_key and i.scope_mode='saju_narrative' and i.validity_mode='unbounded'
 join public.subjects s on s.id=b.subject_id and s.kind='member' and s.status='active'
 where cr.id=p_receipt and cr.provider='portone_v2' and cr.platform='web' and cr.environment='production' and cr.verification_status='verified'
 and cr.verified_amount_minor=pi.expected_amount_minor and cr.verified_currency=pi.expected_currency
 and not exists(select 1 from public.commerce_provider_events ev where ev.resolved_receipt_id=cr.id and ev.resolved_subject_id=cr.subject_id
 and ev.provider=cr.provider and ev.environment=cr.environment and ev.event_type in ('Transaction.Cancelled','Transaction.PartialCancelled')
 and ev.status in ('received','verified','processed','unresolved'))
$scope$;
revoke all on function commerce_saju_private.resolve_narrative_receipt_scope_v1(uuid,text) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_commerce_internal_executor;

-- Retain the established 2330 EntitlementEffect implementation, adding only
-- the new scope resolution branch and its fail-closed shape/target checks.

create or replace function public.internal_apply_entitlement_effect_v1(
  p_source_type text,
  p_source_id uuid,
  p_grant_id uuid,
  p_capability_item_key text,
  p_expected_revision bigint,
  p_expected_last_provider_ordering_key text,
  p_event_type text,
  p_effective_at timestamptz,
  p_target_status text,
  p_target_valid_from timestamptz,
  p_target_valid_until timestamptz,
  p_reason_code text
)
returns table (
  result_grant_id uuid,
  result_entitlement_event_id uuid,
  result_projection_id uuid,
  result_grant_revision bigint,
  result_projection_revision bigint,
  result_projection_changed boolean,
  result_outbox_event_id uuid,
  result_replayed boolean
)
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
#variable_conflict use_column
declare
  v_as_of timestamptz := transaction_timestamp();
  v_receipt public.commerce_receipts%rowtype;
  v_provider_event public.commerce_provider_events%rowtype;
  v_grant public.entitlement_grants%rowtype;
  v_existing_event public.entitlement_events%rowtype;
  v_product_id uuid;
  v_entitlement_key text;
  v_scope_key text;
  v_scope_mode text;
  v_product_key text;
  v_approved_saju_purchase boolean;
  v_scope_key_norm text;
  v_grant_key text;
  v_next_ordering_key text;
  v_capability_set_id uuid;
  v_capability_snapshot jsonb;
  v_capability_snapshot_hash text;
  v_capability_definition_version text;
  v_capability_definition_hash text;
  v_capability_product_id uuid;
  v_offer_product_id uuid;
  v_item_match_count integer;
  v_source_event_count integer;
  v_event_id uuid;
  v_event_dedupe_key text;
  v_effect_payload jsonb;
  v_material_grant_change boolean;
  v_grant_inserted boolean := false;
  v_projection_id uuid;
  v_projection_status text;
  v_projection_active_grant_count integer;
  v_projection_effective_valid_until timestamptz;
  v_projection_revision bigint;
  v_projection_changed boolean := false;
  v_outbox_event_id uuid;
begin
  if p_source_type not in ('receipt', 'provider_event') then
    raise exception using errcode = '23514',
      constraint = 'internal_entitlement_effect_source_type_invalid',
      message = 'entitlement effect source type must be receipt or provider_event';
  end if;
  if p_source_id is null then
    raise exception using errcode = '23514',
      constraint = 'internal_entitlement_effect_source_required',
      message = 'entitlement effect source identity is required';
  end if;
  if p_event_type not in ('granted', 'renewed', 'expired', 'revoked', 'restored') then
    raise exception using errcode = '23514',
      constraint = 'internal_entitlement_effect_event_type_invalid',
      message = 'commerce entitlement effect event type is invalid';
  end if;
  if p_effective_at is null or p_target_status is null or p_target_valid_from is null then
    raise exception using errcode = '23514',
      constraint = 'internal_entitlement_effect_target_required',
      message = 'entitlement effect time and target state are required';
  end if;
  if p_target_valid_until is not null and p_target_valid_until < p_target_valid_from then
    raise exception using errcode = '23514',
      constraint = 'internal_entitlement_effect_validity_invalid',
      message = 'entitlement effect target validity interval is invalid';
  end if;
  if p_reason_code is not null and btrim(p_reason_code) = '' then
    raise exception using errcode = '23514',
      constraint = 'internal_entitlement_effect_reason_invalid',
      message = 'entitlement effect reason code cannot be blank';
  end if;
  if (p_event_type in ('granted', 'renewed', 'restored') and p_target_status is distinct from 'active')
     or (p_event_type = 'expired' and p_target_status is distinct from 'expired')
     or (p_event_type = 'revoked' and p_target_status is distinct from 'revoked') then
    raise exception using errcode = '23514',
      constraint = 'internal_entitlement_effect_transition_invalid',
      message = 'entitlement effect event type and target status are inconsistent';
  end if;
  if p_target_status = 'active' and p_target_valid_from > v_as_of then
    raise exception using errcode = '23514',
      constraint = 'internal_entitlement_effect_future_active_denied',
      message = 'future-active entitlement grants are not allowed by MVP authority';
  end if;
  if p_expected_revision is not null and p_expected_revision < 0 then
    raise exception using errcode = '23514',
      constraint = 'internal_entitlement_effect_expected_revision_invalid',
      message = 'expected Grant revision must be non-negative';
  end if;

  if p_source_type = 'receipt' then
    if p_event_type is distinct from 'granted'
       or p_grant_id is not null
       or p_capability_item_key is null or btrim(p_capability_item_key) = ''
       or p_expected_revision is not null
       or p_expected_last_provider_ordering_key is not null then
      raise exception using errcode = '23514',
        constraint = 'internal_entitlement_effect_receipt_shape_invalid',
        message = 'receipt source is only valid for initial pinned-Capability granted effects';
    end if;

    select cr.* into v_receipt
    from public.commerce_receipts cr
    where cr.id = p_source_id
    for update;

    if not found
       or v_receipt.verification_status is distinct from 'verified'
       or v_receipt.environment is distinct from 'production'
       or v_receipt.purchase_intent_id is null
       or v_receipt.product_offer_id is null then
      raise exception using errcode = 'P0001',
        constraint = 'internal_entitlement_effect_receipt_unavailable',
        message = 'production verified receipt authority is unavailable';
    end if;

    select pi.capability_set_id, pi.capability_snapshot_jsonb, pi.capability_snapshot_hash,
           po.product_id, pcs.product_id, pcs.definition_version, pcs.definition_hash,
           pci.entitlement_key,
           pci.scope_mode,
           product.product_key, origin.approved_admission_hash is not null,
           case
             when pci.scope_mode='global' then null
             when pci.scope_mode='fixed' then pci.fixed_scope_key
             when pci.scope_mode='saju_narrative' then commerce_saju_private.resolve_narrative_receipt_scope_v1(v_receipt.id,p_capability_item_key)
             when pci.scope_mode='saju_record' and record.id is not null then case
               when origin.approved_admission_hash is not null then case
                 when v_receipt.provider='portone_v2' and v_receipt.platform='web'
                   and v_receipt.verified_amount_minor=pi.expected_amount_minor
                   and v_receipt.verified_currency=pi.expected_currency
                 then approved.component_scope_keys->>p_capability_item_key
               end
               when product.product_key in (
                   'standard.career','standard.wealth','standard.love_relationship',
                   'standard.business','standard.family','standard.spouse',
                   'standard.year','standard.month','standard.compatibility',
                   'standard.current_concern','bundle.career_economy',
                   'bundle.love_relationship','bundle.full_saju'
               ) then 'saju-record:'||record.entitlement_scope_id::text
             end
             else null
           end
      into v_capability_set_id, v_capability_snapshot, v_capability_snapshot_hash,
           v_offer_product_id, v_capability_product_id,
           v_capability_definition_version, v_capability_definition_hash,
           v_entitlement_key, v_scope_mode, v_product_key, v_approved_saju_purchase, v_scope_key
    from public.purchase_intents pi
    join public.product_offers po on po.id = pi.product_offer_id
    join public.products product on product.id=po.product_id
    join public.product_capability_sets pcs
      on pcs.id = pi.capability_set_id and pcs.product_id = po.product_id
    join public.product_capability_items pci
      on pci.capability_set_id = pi.capability_set_id
     and pci.item_key = p_capability_item_key
    left join public.commerce_saju_purchase_origins_v1 origin
      on origin.purchase_intent_id=pi.id and origin.subject_id=pi.subject_id
    left join public.commerce_saju_records_v1 record
      on record.id=origin.saju_record_id and record.subject_id=origin.subject_id
      and record.birth_revision_id=origin.birth_revision_id
    left join commerce_saju_private.approved_purchase_scope_v1 approved
      on approved.purchase_intent_id=origin.purchase_intent_id and approved.admission_hash=origin.approved_admission_hash
    where pi.id = v_receipt.purchase_intent_id
      and pi.subject_id = v_receipt.subject_id
      and pi.product_offer_id = v_receipt.product_offer_id
      and pi.status = 'verified';

    if not found
       or v_capability_set_id is null
       or v_capability_snapshot_hash is null or btrim(v_capability_snapshot_hash) = ''
       or v_capability_product_id is distinct from v_offer_product_id
       or v_capability_snapshot is distinct from pg_catalog.jsonb_build_object(
         'capabilitySetId', v_capability_set_id::text,
         'definitionVersion', v_capability_definition_version,
         'definitionHash', v_capability_definition_hash
       )
       or (v_scope_mode in ('saju_record','saju_narrative') and v_scope_key is null)
       or (v_scope_mode='saju_record'
           and v_entitlement_key is distinct from
             public.internal_commerce_saju_entitlement_key_v1(p_capability_item_key))
       or (
         v_approved_saju_purchase and v_scope_mode<>'saju_record'
       )
       or (
         v_product_key in (
           'standard.career','standard.wealth','standard.love_relationship',
           'standard.business','standard.family','standard.spouse',
           'standard.year','standard.month','standard.compatibility',
           'standard.current_concern','bundle.career_economy',
           'bundle.love_relationship','bundle.full_saju'
         ) and v_scope_mode<>'saju_record'
       )
       or (
         coalesce(v_product_key not in (
           'standard.career','standard.wealth','standard.love_relationship',
           'standard.business','standard.family','standard.spouse',
           'standard.year','standard.month','standard.compatibility',
           'standard.current_concern','bundle.career_economy',
           'bundle.love_relationship','bundle.full_saju'
         ),true) and not v_approved_saju_purchase and v_scope_mode='saju_record'
       ) then
      raise exception using errcode = 'P0001',
        constraint = 'internal_entitlement_effect_capability_authority_unavailable',
        message = 'pinned Product Capability authority is unavailable or inconsistent';
    end if;

    v_product_id := v_offer_product_id;
    v_scope_key_norm := coalesce(v_scope_key, '__GLOBAL__');
    v_grant_key := 'receipt:' || v_receipt.id::text;
    v_next_ordering_key := null;

    select count(*)::integer into v_item_match_count
    from public.product_capability_items pci
    where pci.capability_set_id = v_capability_set_id
      and pci.entitlement_key = v_entitlement_key
      and (
        (v_scope_mode='global' and pci.scope_mode='global')
        or (v_scope_mode='fixed' and pci.scope_mode='fixed' and pci.fixed_scope_key=v_scope_key)
        or (v_scope_mode='saju_record' and pci.scope_mode='saju_record' and v_scope_key is not null)
        or (v_scope_mode='saju_narrative' and pci.scope_mode='saju_narrative' and v_scope_key is not null)
      );

    if v_item_match_count <> 1 then
      raise exception using errcode = 'P0001',
        constraint = 'internal_entitlement_effect_capability_target_ambiguous',
        message = 'pinned Capability Items do not resolve to one representable logical Grant target';
    end if;

    select eg.* into v_grant
    from public.entitlement_grants eg
    where eg.subject_id = v_receipt.subject_id
      and eg.entitlement_key = v_entitlement_key
      and eg.scope_key_norm = v_scope_key_norm
      and eg.grant_key = v_grant_key
    for update;

    if not found then
      insert into public.entitlement_grants (
        id, subject_id, entitlement_key, scope_key, grant_key, grant_source_type,
        status, valid_from, valid_until, revision, last_effective_at,
        last_provider_ordering_key, created_at, updated_at, source_receipt_id
      ) values (
        gen_random_uuid(), v_receipt.subject_id, v_entitlement_key, v_scope_key,
        v_grant_key, 'purchase', p_target_status, p_target_valid_from,
        p_target_valid_until, 0, p_effective_at, null, v_as_of, v_as_of, v_receipt.id
      )
      on conflict on constraint entitlement_grants_logical_source_unique do nothing
      returning * into v_grant;
      if found then
        v_grant_inserted := true;
      else
        select eg.* into v_grant
        from public.entitlement_grants eg
        where eg.subject_id = v_receipt.subject_id
          and eg.entitlement_key = v_entitlement_key
          and eg.scope_key_norm = v_scope_key_norm
          and eg.grant_key = v_grant_key
        for update;
      end if;
    end if;

    if v_grant.id is null
       or v_grant.grant_source_type is distinct from 'purchase'
       or v_grant.source_receipt_id is distinct from v_receipt.id
       or v_grant.subject_id is distinct from v_receipt.subject_id
       or v_grant.entitlement_key is distinct from v_entitlement_key
       or v_grant.scope_key_norm is distinct from v_scope_key_norm then
      raise exception using errcode = '23505',
        constraint = 'internal_entitlement_effect_grant_identity_conflict',
        message = 'receipt source is already bound to conflicting Grant authority';
    end if;
  else
    if p_grant_id is null or p_capability_item_key is not null
       or p_expected_revision is null or p_event_type = 'granted' then
      raise exception using errcode = '23514',
        constraint = 'internal_entitlement_effect_provider_event_shape_invalid',
        message = 'provider event source requires an existing Grant and expected CAS provenance';
    end if;

    select cpe.* into v_provider_event
    from public.commerce_provider_events cpe
    where cpe.id = p_source_id
    for update;

    if not found
       or v_provider_event.status not in ('verified', 'processed')
       or v_provider_event.environment is distinct from 'production'
       or v_provider_event.resolution_source_type is distinct from 'receipt'
       or v_provider_event.resolved_subject_id is null
       or v_provider_event.resolved_receipt_id is null then
      raise exception using errcode = 'P0001',
        constraint = 'internal_entitlement_effect_provider_event_unavailable',
        message = 'production verified receipt-lineage provider event authority is unavailable';
    end if;

    select cr.* into v_receipt
    from public.commerce_receipts cr
    where cr.id = v_provider_event.resolved_receipt_id
      and cr.subject_id = v_provider_event.resolved_subject_id;

    if not found
       or v_receipt.provider is distinct from v_provider_event.provider
       or v_receipt.environment is distinct from 'production'
       or v_receipt.verification_status not in ('verified', 'revoked')
       or v_receipt.product_offer_id is null
       or (v_provider_event.external_transaction_id is not null
           and v_provider_event.external_transaction_id is distinct from v_receipt.external_transaction_id) then
      raise exception using errcode = 'P0001',
        constraint = 'internal_entitlement_effect_provider_event_lineage_mismatch',
        message = 'provider event does not resolve to authoritative production Receipt lineage';
    end if;

    select eg.* into v_grant
    from public.entitlement_grants eg
    where eg.id = p_grant_id
    for update;

    if not found
       or v_grant.subject_id is distinct from v_provider_event.resolved_subject_id
       or v_grant.grant_source_type is distinct from 'purchase'
       or v_grant.source_receipt_id is distinct from v_receipt.id then
      raise exception using errcode = 'P0001',
        constraint = 'internal_entitlement_effect_provider_grant_lineage_mismatch',
        message = 'provider event does not resolve to the target purchase Grant lineage';
    end if;

    select po.product_id into v_product_id
    from public.product_offers po
    where po.id = v_receipt.product_offer_id;
    if not found then
      raise exception using errcode = 'P0001',
        constraint = 'internal_entitlement_effect_provider_product_unavailable',
        message = 'provider event Receipt Product authority is unavailable';
    end if;

    v_entitlement_key := v_grant.entitlement_key;
    v_scope_key := v_grant.scope_key;
    v_scope_key_norm := v_grant.scope_key_norm;
    v_grant_key := v_grant.grant_key;
    v_next_ordering_key := v_provider_event.provider_ordering_key;

    if p_target_valid_from is distinct from v_grant.valid_from then
      raise exception using errcode = '23514',
        constraint = 'internal_entitlement_effect_valid_from_immutable',
        message = 'existing Grant valid_from must be preserved by lifecycle effects';
    end if;
    if p_event_type in ('expired', 'revoked')
       and p_target_valid_until is distinct from v_grant.valid_until then
      raise exception using errcode = '23514',
        constraint = 'internal_entitlement_effect_historical_interval_immutable',
        message = 'expired/revoked effects must preserve the historical Grant interval';
    end if;
  end if;

  v_event_dedupe_key := pg_catalog.jsonb_build_array(
    'entitlement-effect-v1',
    case when p_source_type = 'receipt' then 'receipt:' || v_receipt.id::text
         else 'provider_event:' || v_provider_event.id::text end,
    p_event_type,
    (pg_catalog.date_part('epoch', p_effective_at) * 1000000)::bigint,
    p_target_status,
    (pg_catalog.date_part('epoch', p_target_valid_from) * 1000000)::bigint,
    case when p_target_valid_until is null then null
         else (pg_catalog.date_part('epoch', p_target_valid_until) * 1000000)::bigint end,
    p_reason_code
  )::text;

  v_effect_payload := pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
    'schemaVersion', 'entitlement-effect-v1',
    'eventType', p_event_type,
    'effectiveAt', pg_catalog.to_char(p_effective_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    'targetStatus', p_target_status,
    'targetValidFrom', pg_catalog.to_char(p_target_valid_from at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    'targetValidUntil', case when p_target_valid_until is null then null
      else pg_catalog.to_char(p_target_valid_until at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') end,
    'reasonCode', p_reason_code
  ));

  if p_source_type = 'receipt' then
    select count(*)::integer into v_source_event_count
    from public.entitlement_events ee
    where ee.grant_id = v_grant.id and ee.source_type = 'receipt'
      and ee.source_receipt_id = v_receipt.id and ee.event_type = 'granted';
  else
    select count(*)::integer into v_source_event_count
    from public.entitlement_events ee
    where ee.grant_id = v_grant.id and ee.source_type = 'provider_event'
      and ee.source_provider_event_id = v_provider_event.id;
  end if;

  if v_source_event_count > 1 then
    raise exception using errcode = '23505',
      constraint = 'internal_entitlement_effect_source_event_ambiguous',
      message = 'authoritative source is already bound to multiple Entitlement Events for this Grant';
  end if;

  if v_source_event_count = 1 then
    if p_source_type = 'receipt' then
      select ee.* into v_existing_event from public.entitlement_events ee
      where ee.grant_id = v_grant.id and ee.source_type = 'receipt'
        and ee.source_receipt_id = v_receipt.id and ee.event_type = 'granted' limit 1;
    else
      select ee.* into v_existing_event from public.entitlement_events ee
      where ee.grant_id = v_grant.id and ee.source_type = 'provider_event'
        and ee.source_provider_event_id = v_provider_event.id limit 1;
    end if;

    if v_existing_event.event_schema_version is distinct from 'ent-event-v2'
       or v_existing_event.product_id is distinct from v_product_id
       or v_existing_event.entitlement_key is distinct from v_entitlement_key
       or v_existing_event.scope_key_norm is distinct from v_scope_key_norm
       or v_existing_event.event_type is distinct from p_event_type
       or v_existing_event.event_dedupe_key is distinct from v_event_dedupe_key
       or v_existing_event.effective_at is distinct from p_effective_at
       or v_existing_event.target_status is distinct from p_target_status
       or v_existing_event.target_valid_from is distinct from p_target_valid_from
       or v_existing_event.target_valid_until is distinct from p_target_valid_until
       or v_existing_event.reason_code is distinct from p_reason_code
       or v_existing_event.provider_ordering_key is distinct from v_next_ordering_key then
      raise exception using errcode = '23505',
        constraint = 'internal_entitlement_effect_source_semantic_conflict',
        message = 'authoritative source is already bound to conflicting Entitlement Effect semantics';
    end if;

    select e.id, e.revision into v_projection_id, v_projection_revision
    from public.entitlements e
    where e.subject_id = v_grant.subject_id
      and e.entitlement_key = v_grant.entitlement_key
      and e.scope_key_norm = v_grant.scope_key_norm;
    if not found then
      raise exception using errcode = 'P0001',
        constraint = 'internal_entitlement_effect_replay_projection_missing',
        message = 'replayed Entitlement Effect is missing its committed Effective Entitlement projection';
    end if;

    select oe.id into v_outbox_event_id from public.outbox_events oe
    where oe.aggregate_type = 'entitlement' and oe.aggregate_id = v_projection_id::text
      and oe.event_type = 'ENTITLEMENT_EFFECTIVE_RIGHT_CHANGED'
      and oe.dedupe_key = v_event_dedupe_key limit 1;

    return query select v_grant.id, v_existing_event.id, v_projection_id,
      v_grant.revision, v_projection_revision, false, v_outbox_event_id, true;
    return;
  end if;

  if p_source_type = 'receipt' and not v_grant_inserted then
    raise exception using errcode = '23505',
      constraint = 'internal_entitlement_effect_receipt_grant_without_event',
      message = 'existing receipt Grant lacks authoritative granted-event provenance required for replay';
  end if;

  if p_source_type = 'provider_event' then
    if v_grant.revision is distinct from p_expected_revision
       or v_grant.last_provider_ordering_key is distinct from p_expected_last_provider_ordering_key then
      raise exception using errcode = '40001',
        constraint = 'internal_entitlement_effect_cas_mismatch',
        message = 'Grant revision/order provenance changed; caller must re-read and re-compare provider ordering';
    end if;

    v_material_grant_change := row(v_grant.status, v_grant.valid_from, v_grant.valid_until)
      is distinct from row(p_target_status, p_target_valid_from, p_target_valid_until);

    if not v_material_grant_change then
      if v_next_ordering_key is not null
         and v_grant.last_provider_ordering_key is distinct from v_next_ordering_key then
        update public.entitlement_grants eg
        set last_provider_ordering_key = v_next_ordering_key, updated_at = v_as_of
        where eg.id = v_grant.id returning * into v_grant;
      end if;
      select e.id, e.revision into v_projection_id, v_projection_revision
      from public.entitlements e
      where e.subject_id = v_grant.subject_id
        and e.entitlement_key = v_grant.entitlement_key
        and e.scope_key_norm = v_grant.scope_key_norm;
      return query select v_grant.id, null::uuid, v_projection_id, v_grant.revision,
        v_projection_revision, false, null::uuid, false;
      return;
    end if;

    update public.entitlement_grants eg
    set status = p_target_status,
        valid_until = p_target_valid_until,
        revision = eg.revision + 1,
        last_effective_at = p_effective_at,
        last_provider_ordering_key = coalesce(v_next_ordering_key, eg.last_provider_ordering_key),
        updated_at = v_as_of
    where eg.id = v_grant.id and eg.revision = p_expected_revision
      and eg.last_provider_ordering_key is not distinct from p_expected_last_provider_ordering_key
    returning * into v_grant;
    if not found then
      raise exception using errcode = '40001',
        constraint = 'internal_entitlement_effect_cas_mismatch',
        message = 'Grant revision/order provenance changed during Entitlement Effect apply';
    end if;
  end if;

  v_event_id := gen_random_uuid();
  insert into public.entitlement_events (
    id, grant_id, subject_id, entitlement_key, scope_key_norm, product_id,
    source_type, source_receipt_id, source_provider_event_id, source_actor_ref,
    event_type, event_schema_version, event_dedupe_key, effective_at,
    provider_ordering_key, payload_jsonb, created_at,
    target_status, target_valid_from, target_valid_until, reason_code
  ) values (
    v_event_id, v_grant.id, v_grant.subject_id, v_grant.entitlement_key,
    v_grant.scope_key_norm, v_product_id, p_source_type,
    case when p_source_type = 'receipt' then v_receipt.id else null end,
    case when p_source_type = 'provider_event' then v_provider_event.id else null end,
    null, p_event_type, 'ent-event-v2', v_event_dedupe_key, p_effective_at,
    v_next_ordering_key, v_effect_payload, v_as_of,
    p_target_status, p_target_valid_from, p_target_valid_until, p_reason_code
  );

  select r.projection_id, r.projection_status, r.projection_active_grant_count,
         r.projection_effective_valid_until, r.projection_revision, r.projection_changed
    into v_projection_id, v_projection_status, v_projection_active_grant_count,
         v_projection_effective_valid_until, v_projection_revision, v_projection_changed
  from public.internal_recompute_entitlement_projection_v1(
    v_grant.subject_id, v_grant.entitlement_key, v_grant.scope_key
  ) r;

  if v_projection_id is null then
    raise exception using errcode = 'P0001',
      constraint = 'internal_entitlement_effect_projection_unavailable',
      message = 'Effective Entitlement projection recompute did not return authoritative state';
  end if;

  if v_projection_changed then
    insert into public.outbox_events (
      id, aggregate_type, aggregate_id, event_type, event_schema_version, dedupe_key,
      payload_jsonb, status, locked_at, lock_owner, lease_expires_at, attempt_count,
      available_at, processed_at, last_error_code, dead_lettered_at, created_at
    ) values (
      gen_random_uuid(), 'entitlement', v_projection_id::text,
      'ENTITLEMENT_EFFECTIVE_RIGHT_CHANGED', 'entitlement-right-change-v1',
      v_event_dedupe_key,
      pg_catalog.jsonb_build_object(
        'schemaVersion', 'entitlement-right-change-v1',
        'entitlementId', v_projection_id::text,
        'subjectId', v_grant.subject_id::text,
        'entitlementKey', v_grant.entitlement_key,
        'scopeKey', v_grant.scope_key,
        'status', v_projection_status,
        'activeGrantCount', v_projection_active_grant_count,
        'effectiveValidUntil', case when v_projection_effective_valid_until is null then null
          else pg_catalog.to_char(v_projection_effective_valid_until at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') end,
        'revision', v_projection_revision
      ),
      'pending', null, null, null, 0, v_as_of, null, null, null, v_as_of
    )
    on conflict (aggregate_type, aggregate_id, event_type, dedupe_key) do nothing
    returning id into v_outbox_event_id;

    if v_outbox_event_id is null then
      select oe.id into v_outbox_event_id from public.outbox_events oe
      where oe.aggregate_type = 'entitlement' and oe.aggregate_id = v_projection_id::text
        and oe.event_type = 'ENTITLEMENT_EFFECTIVE_RIGHT_CHANGED'
        and oe.dedupe_key = v_event_dedupe_key limit 1;
    end if;
    if v_outbox_event_id is null then
      raise exception using errcode = 'P0001',
        constraint = 'internal_entitlement_effect_outbox_unavailable',
        message = 'material Effective Entitlement change requires one deduped outbox event';
    end if;
  end if;

  return query select v_grant.id, v_event_id, v_projection_id, v_grant.revision,
    v_projection_revision, v_projection_changed, v_outbox_event_id, false;
end;
$$;


-- Narrow receipt-only dispatch. No caller-supplied grant or scope.
create function public.internal_fulfill_verified_saju_narrative_receipt_v1(p_receipt uuid)
returns table(outcome text,grant_count integer)
language plpgsql security definer set search_path=pg_catalog as $fulfill$
declare cr public.commerce_receipts%rowtype; b commerce_saju_private.narrative_purchase_scope_v1%rowtype; n int; replays int;
begin
 select * into cr from public.commerce_receipts c where c.id=p_receipt for update;
 if not found then return query select 'not_narrative'::text,0; return; end if;
 select * into b from commerce_saju_private.narrative_purchase_scope_v1 s where s.purchase_intent_id=cr.purchase_intent_id;
 if not found then
   if exists(select 1 from public.purchase_intents pi join public.product_capability_items i on i.capability_set_id=pi.capability_set_id where pi.id=cr.purchase_intent_id and i.scope_mode='saju_narrative') then raise exception 'NARRATIVE_PURCHASE_SCOPE_REQUIRED'; end if;
   return query select 'not_narrative'::text,0; return;
 end if;
 perform 1 from commerce_saju_private.narrative_offer_release_v1 r where r.offer_id=b.offer_id and r.revoked_at is null and r.chapter_id is distinct from 'romance.reunion' for share;
 if not found or commerce_saju_private.resolve_narrative_receipt_scope_v1(cr.id,'narrative') is distinct from b.scope_key then raise exception 'NARRATIVE_RECEIPT_SCOPE_UNAVAILABLE'; end if;
 select count(*)::int,count(*) filter(where result_replayed)::int into n,replays
 from public.internal_apply_verified_receipt_capability_effects_v1(cr.id,array['narrative']::text[],array[cr.verified_at],array[cr.verified_at],array[null::timestamptz],array['narrative-purchase-v1']::text[]);
 if n<>1 or not exists(select 1 from public.entitlement_grants g where g.source_receipt_id=cr.id and g.subject_id=b.subject_id and g.entitlement_key=b.entitlement_key and g.scope_key_norm=b.scope_key and g.status='active') then raise exception 'NARRATIVE_RECEIPT_GRANT_INCOMPLETE'; end if;
 return query select case when replays=1 then 'replayed' else 'granted' end,n;
end
$fulfill$;
revoke all on function public.internal_fulfill_verified_saju_narrative_receipt_v1(uuid) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_commerce_internal_executor;


-- Owner-only candidate. The provider GET and authenticated webhook must verify
-- the full cancellation before calling this command. It never requests a refund.
create function public.internal_apply_narrative_full_cancellation_v1(
  p_payment_id text,p_transaction_id text,p_cancellation_id text,p_cancelled_at timestamptz,
  p_verified_amount_minor bigint,p_verified_currency text,p_environment text,
  p_evidence_fingerprint text,p_verifier_revision text
)
returns jsonb
language plpgsql security definer
set search_path=pg_catalog
as $function$
declare
  v_receipt public.commerce_receipts%rowtype;
  v_event public.commerce_provider_events%rowtype;
  v_grant public.entitlement_grants%rowtype;
  v_effect record;
  v_scope commerce_saju_private.narrative_purchase_scope_v1%rowtype;
  v_event_key text := 'myeongha:portone-v2:full-cancel:v1:' || p_cancellation_id;
  v_now timestamptz := clock_timestamp();
  v_count integer := 0;
  v_all_attributed boolean := true;
begin
  if current_setting('transaction_isolation')<>'read committed'
    or p_environment is distinct from 'production'
    or coalesce(length(p_payment_id),0) not between 1 and 512
    or coalesce(length(p_transaction_id),0) not between 1 and 512
    or coalesce(length(p_cancellation_id),0) not between 1 and 512
    or p_cancelled_at is null or p_cancelled_at>v_now
    or coalesce(p_verified_amount_minor,0)<=0
    or coalesce(p_verified_currency,'') !~ '^[A-Z]{3}$'
    or coalesce(p_evidence_fingerprint,'') !~ '^hmac-sha256:k1:[0-9a-f]{64}$'
    or coalesce(length(btrim(p_verifier_revision)),0) not between 1 and 256 then
    raise exception using errcode='23514', message='Narrative full cancellation evidence is invalid';
  end if;

  -- Fulfillment takes this same Receipt lock before issuing any Grant.
  select receipt.* into v_receipt
  from public.commerce_receipts receipt
  join commerce_saju_private.narrative_purchase_scope_v1 origin
    on origin.purchase_intent_id=receipt.purchase_intent_id and origin.subject_id=receipt.subject_id and origin.offer_id=receipt.product_offer_id
  where receipt.provider='portone_v2' and receipt.platform='web' and receipt.environment=p_environment
    and receipt.external_transaction_id=p_transaction_id
    and receipt.verification_status in ('verified','revoked')
  for update of receipt;
  if not found then return jsonb_build_object('disposition','unrelated_commerce'); end if;
  if v_receipt.verified_amount_minor is distinct from p_verified_amount_minor
    or v_receipt.verified_currency is distinct from p_verified_currency
    or not exists (
      select 1 from public.commerce_payment_attempts attempt
      where attempt.purchase_intent_id=v_receipt.purchase_intent_id and attempt.subject_id=v_receipt.subject_id
        and attempt.provider='portone_v2' and attempt.environment=p_environment
        and attempt.product_offer_id=v_receipt.product_offer_id
        and attempt.provider_request_id=p_payment_id and attempt.provider_transaction_id=p_transaction_id
    ) then raise exception using errcode='23514', message='Narrative cancellation does not match the original charge'; end if;

  select * into strict v_scope from commerce_saju_private.narrative_purchase_scope_v1 scope
  where scope.purchase_intent_id=v_receipt.purchase_intent_id and scope.subject_id=v_receipt.subject_id;

  select * into v_event from public.commerce_provider_events event
  where event.provider='portone_v2' and event.external_event_id=v_event_key;
  if found then
    if v_event.resolved_receipt_id is distinct from v_receipt.id
      or v_event.resolved_subject_id is distinct from v_receipt.subject_id
      or v_event.external_transaction_id is distinct from p_transaction_id
      or v_event.provider_occurred_at is distinct from p_cancelled_at
      or v_event.payload_fingerprint is distinct from p_evidence_fingerprint
      or v_event.event_type is distinct from 'Transaction.Cancelled'
      or v_event.environment is distinct from p_environment
      or v_event.status not in ('verified','processed') then
      raise exception using errcode='23505', message='Narrative cancellation replay conflicts with verified evidence';
    end if;
  else
    insert into public.commerce_provider_events(
      id,provider,external_event_id,event_type,external_transaction_id,resolved_subject_id,resolution_source_type,
      resolved_receipt_id,payload_fingerprint,provider_occurred_at,provider_ordering_key,verified_payload_jsonb,
      status,received_at,environment,verifier_revision
    ) values (
      gen_random_uuid(),'portone_v2',v_event_key,'Transaction.Cancelled',p_transaction_id,v_receipt.subject_id,'receipt',
      v_receipt.id,p_evidence_fingerprint,p_cancelled_at,
      'portone-v2-fullcancel:' || to_char(p_cancelled_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
      jsonb_build_object('schemaVersion','portone-full-cancel-verified-v1','paymentId',p_payment_id,
        'transactionId',p_transaction_id,'cancellationId',p_cancellation_id,'environment',p_environment,
        'verifiedAmountMinor',p_verified_amount_minor,'verifiedCurrency',p_verified_currency,
        'evidenceFingerprint',p_evidence_fingerprint,'verifierRevision',p_verifier_revision),
      'verified',v_now,p_environment,p_verifier_revision
    ) returning * into v_event;
  end if;

  for v_grant in
    select grant_row.* from public.entitlement_grants grant_row
    where grant_row.source_receipt_id=v_receipt.id and grant_row.subject_id=v_receipt.subject_id
      and grant_row.grant_source_type='purchase'
    order by grant_row.id for update
  loop
    if v_grant.entitlement_key is distinct from v_scope.entitlement_key or v_grant.scope_key is distinct from v_scope.scope_key then raise exception using errcode='23514', message='Narrative Receipt Grant is outside its purchase scope'; end if;
    select * into strict v_effect from public.internal_apply_entitlement_effect_v1(
      'provider_event',v_event.id,v_grant.id,null,v_grant.revision,v_grant.last_provider_ordering_key,
      'revoked',p_cancelled_at,'revoked',v_grant.valid_from,v_grant.valid_until,'verified_provider_full_cancellation'
    );
    if v_effect.result_grant_id is distinct from v_grant.id or not exists (
      select 1 from public.entitlement_grants grant_row where grant_row.id=v_grant.id and grant_row.status='revoked'
    ) then raise exception using errcode='23514', message='Narrative cancellation did not revoke the exact Grant'; end if;
    v_all_attributed := v_all_attributed and v_effect.result_entitlement_event_id is not null;
    v_count := v_count+1;
  end loop;
  if v_count>0 and v_count<>1 then
    raise exception using errcode='23514', message='Narrative cancellation found an incomplete Grant batch';
  end if;
  update public.commerce_receipts set verification_status='revoked'
    where id=v_receipt.id and verification_status='verified';
  update public.commerce_provider_events set status='processed'
    where id=v_event.id and status='verified';
  return jsonb_build_object(
    'disposition',case when v_count=0 then 'cancelled_before_grant'
      when v_all_attributed then 'revoked' else 'cancellation_recorded_unattributed_grants' end,
    'receiptId',v_receipt.id,'providerEventId',v_event.id,'grantCount',v_count
  );
end
$function$;
revoke all on function public.internal_apply_narrative_full_cancellation_v1(
  text,text,text,timestamptz,bigint,text,text,text,text
) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_commerce_internal_executor;

commit;
