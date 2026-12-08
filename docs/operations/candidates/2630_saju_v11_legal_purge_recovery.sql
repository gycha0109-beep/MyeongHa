-- Local V1.1 final legal-retention candidate. No production or public grants.
begin;
do $$ begin
 if current_database()<>'myeongha_saju_sandbox_v1' or inet_server_addr() is not null or current_setting('server_version_num')::integer<>170011
 or current_setting('myeongha.expert_v11_fixture',true) is distinct from 'explicit-local-only' then raise exception 'V11_LEGAL_ISOLATED_ONLY';end if;
end $$;
create table commerce_saju_private.v11_legal_tombstone_v1(
 sequence_no bigint generated always as identity,
 kind text not null check(kind in ('claim','notice','purchase')),
 object_id uuid not null,
 fingerprint text not null check(fingerprint~'^[0-9a-f]{64}$'),
 deadline timestamptz not null,
 purged_at timestamptz not null,
 resolved_at timestamptz,
 primary key(kind,object_id),
 check(purged_at>=deadline),
 check((kind='claim')=(resolved_at is not null))
);
alter table commerce_saju_private.v11_legal_tombstone_v1 enable row level security;
revoke all on commerce_saju_private.v11_legal_tombstone_v1 from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_commerce_internal_executor,expert_v11_fixture_api,expert_v11_fixture_worker,myeongha_approved_saju_pair_reader_executor,myeongha_approved_saju_issuer_executor;
create function commerce_saju_private.v11_legal_hash_v1(v jsonb) returns text language sql immutable strict set search_path=pg_catalog as $$
 select encode(sha256(convert_to(v::text,'UTF8')),'hex')
$$;
create function commerce_saju_private.v11_assert_legal_fixture_v1(p_now timestamptz) returns void language plpgsql set search_path=pg_catalog as $$
begin
 if session_user<>'postgres' or current_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1'
 or p_now is null or not isfinite(p_now) then raise exception 'V11_LEGAL_DENIED';end if;
end $$;
-- Include later payment and grant events, refund settlement and supply time.
create or replace function commerce_saju_private.v11_legal_deadline_v1(p_intent uuid) returns timestamptz
language sql stable set search_path=pg_catalog as $$
 select greatest(
 ((greatest(p.created_at,p.updated_at,
 (select max(greatest(a.created_at,a.updated_at)) from public.commerce_payment_attempts a where a.purchase_intent_id=p.id),
 (select max(greatest(r.created_at,r.verified_at)) from public.commerce_receipts r where r.purchase_intent_id=p.id and r.subject_id=p.subject_id),
 (select max(greatest(e.received_at,e.processed_at,e.provider_occurred_at)) from public.commerce_provider_events e join public.commerce_receipts r on r.id=e.resolved_receipt_id where r.purchase_intent_id=p.id and r.subject_id=p.subject_id),
 (select max(greatest(e.created_at,e.effective_at)) from public.entitlement_events e join public.entitlement_grants g on g.id=e.grant_id join public.commerce_receipts r on r.id=g.source_receipt_id where r.purchase_intent_id=p.id),
 (select max(f.created_at) from public.commerce_saju_verified_refund_effects_v1 f join public.commerce_receipts r on r.id=f.receipt_id where r.purchase_intent_id=p.id),
 (select max(t.issued_at) from commerce_saju_private.temporal_retention_v1 t where t.purchase_intent_id=p.id),
 (select max(t.issued_at) from expert_v11_foundation_private.v3_retention t where t.checkout_purchase_intent_id=p.id)
 ) at time zone 'Asia/Seoul')+interval '5 years') at time zone 'Asia/Seoul',
 (select max(d.retained_until) from public.commerce_reader_full_refund_dispatches_v1 d join public.commerce_receipts r on r.id=d.receipt_id where r.purchase_intent_id=p.id))
 from public.purchase_intents p where p.id=p_intent and commerce_saju_private.v11_enrolled_purchase_v1(p.id)
$$;
-- Stable identity of exact financial rows and original supply proofs, not a second copy of them.
-- Exclude content/deletion timestamps: the pre-purge backup may contain restored report material.
create function commerce_saju_private.v11_financial_fingerprint_v1(p_intent uuid) returns text
language sql stable set search_path=pg_catalog set timezone='UTC' as $$
 select commerce_saju_private.v11_legal_hash_v1(jsonb_build_object(
 'purchase',to_jsonb(p),
 'attempts',(select coalesce(jsonb_agg(to_jsonb(a) order by a.id),'[]') from public.commerce_payment_attempts a where a.purchase_intent_id=p.id),
 'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by r.id),'[]') from public.commerce_receipts r where r.purchase_intent_id=p.id),
 'provider',(select coalesce(jsonb_agg(to_jsonb(e) order by e.id),'[]') from public.commerce_provider_events e join public.commerce_receipts r on r.id=e.resolved_receipt_id where r.purchase_intent_id=p.id),
 'grants',(select coalesce(jsonb_agg(to_jsonb(g) order by g.id),'[]') from public.entitlement_grants g join public.commerce_receipts r on r.id=g.source_receipt_id where r.purchase_intent_id=p.id),
 'effects',(select coalesce(jsonb_agg(to_jsonb(e) order by e.id),'[]') from public.entitlement_events e join public.entitlement_grants g on g.id=e.grant_id join public.commerce_receipts r on r.id=g.source_receipt_id where r.purchase_intent_id=p.id),
 'refunds',(select coalesce(jsonb_agg(to_jsonb(d) order by d.id),'[]') from public.commerce_reader_full_refund_dispatches_v1 d join public.commerce_receipts r on r.id=d.receipt_id where r.purchase_intent_id=p.id),
 'origin',(select to_jsonb(o) from public.commerce_saju_purchase_origins_v1 o where o.purchase_intent_id=p.id),
 'narrative',(select to_jsonb(s) from commerce_saju_private.narrative_purchase_scope_v1 s where s.purchase_intent_id=p.id),
 'approved',(select to_jsonb(s) from commerce_saju_private.approved_purchase_scope_v1 s where s.purchase_intent_id=p.id),
 'expert_supply',(select coalesce(jsonb_agg(to_jsonb(t)-array['evidence_deleted_at','report_deleted_at','hold_evidence','hold_report'] order by t.job_id),'[]') from expert_v11_foundation_private.v3_retention t where t.checkout_purchase_intent_id=p.id),
 'temporal_supply',(select coalesce(jsonb_agg((to_jsonb(t)-array['evidence_deleted_at','report_deleted_at'])||jsonb_build_object('proof',i.proof_envelope-'readerSource') order by t.reading_id),'[]') from commerce_saju_private.temporal_retention_v1 t join commerce_saju_private.approved_source_issue_proofs_v1 i using(reading_id) where t.purchase_intent_id=p.id)
 ))
 from public.purchase_intents p where p.id=p_intent and commerce_saju_private.v11_enrolled_purchase_v1(p.id)
$$;
-- Narrow exception used by existing immutable-row triggers only after the exact
-- purchase is locked, checked, fingerprinted and its tombstone is inserted.
create function commerce_saju_private.v11_financial_delete_allowed_v1(p_intent uuid) returns boolean
language sql stable security invoker set search_path=pg_catalog as $$
 select session_user='postgres' and current_user='postgres' and current_database()='myeongha_saju_sandbox_v1'
 and current_setting('myeongha.v11_financial_purge_intent',true)=p_intent::text
 and exists(select 1 from commerce_saju_private.v11_legal_tombstone_v1 t where t.kind='purchase' and t.object_id=p_intent)
$$;
-- Preserve every existing trigger body and exception. No disabling constraints.
do $patch$
declare name text; def text; extra text;
begin
 for name,extra in select * from (values
 ('public.tr_commerce_payment_attempt_immutable()', 'if tg_op=''DELETE'' and commerce_saju_private.v11_financial_delete_allowed_v1(old.purchase_intent_id) then return old;end if;'),
 ('public.tr_entitlement_event_append_only()', 'if tg_op=''DELETE'' and exists(select 1 from public.entitlement_grants g join public.commerce_receipts r on r.id=g.source_receipt_id where g.id=old.grant_id and commerce_saju_private.v11_financial_delete_allowed_v1(r.purchase_intent_id)) then return old;end if;'),
 ('public.tr_commerce_saju_ledger_immutable_v1()', 'if tg_op=''DELETE'' then if tg_table_name=''commerce_saju_purchase_origins_v1'' then if commerce_saju_private.v11_financial_delete_allowed_v1(old.purchase_intent_id) then return old;end if;elsif tg_table_name=''commerce_saju_verified_refund_effects_v1'' then if exists(select 1 from public.commerce_receipts r where r.id=old.receipt_id and commerce_saju_private.v11_financial_delete_allowed_v1(r.purchase_intent_id)) then return old;end if;end if;end if;'),
 ('public.tr_guard_reader_full_refund_dispatch_v1()', 'if tg_op=''DELETE'' and old.status=''confirmed'' and exists(select 1 from public.commerce_receipts r join commerce_saju_private.v11_legal_tombstone_v1 t on t.kind=''purchase'' and t.object_id=r.purchase_intent_id where r.id=old.receipt_id and old.retained_until<=t.purged_at and commerce_saju_private.v11_financial_delete_allowed_v1(r.purchase_intent_id)) then return old;end if;'),
 ('public.tr_reading_ref_immutable()', 'if tg_op=''DELETE'' and exists(select 1 from commerce_saju_private.approved_component_reading_v1 b where b.reading_id=old.reading_id and b.subject_id=old.subject_id and commerce_saju_private.v11_financial_delete_allowed_v1(b.purchase_intent_id)) then return old;end if;'),
 ('public.tr_terminal_reading_execution_immutable()', 'if tg_op=''DELETE'' and exists(select 1 from commerce_saju_private.approved_component_reading_v1 b where b.reading_id=old.reading_id and b.subject_id=old.subject_id and commerce_saju_private.v11_financial_delete_allowed_v1(b.purchase_intent_id)) then return old;end if;'),
 ('public.tr_reading_grounding_immutable()', 'if tg_op=''DELETE'' and exists(select 1 from commerce_saju_private.approved_component_reading_v1 b where b.reading_id=old.reading_id and b.subject_id=old.subject_id and commerce_saju_private.v11_financial_delete_allowed_v1(b.purchase_intent_id)) then return old;end if;')
 ) as a(name,extra) loop
  def:=pg_get_functiondef(to_regprocedure(name));
  if def is null or def!~'(?i)\mbegin\M' then raise exception 'V11_TRIGGER_ANCHOR %',name;end if;
  execute regexp_replace(def,'(?i)\mbegin\M','begin'||chr(10)||extra);
 end loop;
end $patch$;
-- Record the actual deletion of the independently retained claim or notice.
create function commerce_saju_private.v11_record_legal_child_v1() returns trigger
language plpgsql set search_path=pg_catalog set timezone='UTC' as $$
declare t timestamptz;deadline timestamptz;resolved timestamptz;k text;oid uuid;
begin
 t:=nullif(current_setting('myeongha.v11_legal_child_purge_at',true),'')::timestamptz;
 if t is null then return old;end if;
 perform commerce_saju_private.v11_assert_legal_fixture_v1(t);
 if tg_table_name='digital_reading_withdrawal_claims_private_v1' then
  k:='claim';oid:=old.id;
  select r.resolved_at into strict resolved from expert_v11_foundation_private.v3_claim_resolution r where r.claim_id=old.id;
  deadline:=((greatest(old.received_at,resolved) at time zone 'Asia/Seoul')+interval '3 years') at time zone 'Asia/Seoul';
 else k:='notice';oid:=old.purchase_intent_id;deadline:=commerce_saju_private.v11_legal_deadline_v1(oid);
 end if;
 insert into commerce_saju_private.v11_legal_tombstone_v1(kind,object_id,fingerprint,deadline,purged_at,resolved_at)
 values(k,oid,commerce_saju_private.v11_legal_hash_v1(to_jsonb(old)),deadline,t,resolved)
 on conflict(kind,object_id) do nothing;
 return old;
end $$;
-- BEFORE DELETE: the resolved-claim child is still present before FK cascade.
create trigger z_v11_claim_tombstone before delete on public.digital_reading_withdrawal_claims_private_v1 for each row execute function commerce_saju_private.v11_record_legal_child_v1();
create trigger z_v11_notice_tombstone before delete on commerce_saju_private.v11_retention_notice_v1 for each row execute function commerce_saju_private.v11_record_legal_child_v1();
-- Activate the narrow ledger-writing context only in the approved legal sweeps.
do $patch$
declare def text;name text;
begin
 for name in select unnest(array['commerce_saju_private.purge_v11_notice_evidence_v1(timestamptz,integer)','commerce_saju_private.purge_v11_resolved_claims_v1(timestamptz,integer)']) loop
  def:=pg_get_functiondef(to_regprocedure(name));
  if def is null or position('return n;' in def)=0 then raise exception 'V11_CHILD_PURGE_ANCHOR';end if;
  def:=regexp_replace(def,'(?i)\mbegin\M','begin'||chr(10)||'perform commerce_saju_private.v11_assert_legal_fixture_v1(p_now);perform set_config(''myeongha.v11_legal_child_purge_at'',p_now::text,true);');
  def:=replace(def,'return n;','perform set_config(''myeongha.v11_legal_child_purge_at'','''',true);return n;');
  execute def;
 end loop;
end $patch$;
-- All sources must be terminal, all related V1.1 reports expired and no
-- dependent legacy/shared right or unresolved obligation. Other scopes remain intact.
create function commerce_saju_private.purge_v11_financial_evidence_v1(p_intent uuid,p_now timestamptz default clock_timestamp(),p_replay_hash text default null) returns boolean
language plpgsql set search_path=pg_catalog set timezone='UTC' as $$
declare p record; deadline timestamptz; fp text; receipts uuid[]; grants uuid[]; events uuid[]; v_reading_ids uuid[]; sessions uuid[]; jobs uuid[]; projections uuid[]; narrative record; expected integer; rec record;
begin
 perform commerce_saju_private.v11_assert_legal_fixture_v1(p_now);
 select * into p from public.purchase_intents where id=p_intent for update;
 if not found then return false;end if;
 deadline:=commerce_saju_private.v11_legal_deadline_v1(p_intent);
 if deadline is null or deadline>p_now or p.status not in ('verified','cancelled') or commerce_saju_private.v11_legal_hold_v1(p_intent)
 or exists(select 1 from public.digital_reading_withdrawal_claims_private_v1 where purchase_intent_id=p_intent)
 or exists(select 1 from commerce_saju_private.v11_retention_notice_v1 where purchase_intent_id=p_intent)
 or exists(select 1 from public.commerce_payment_attempts where purchase_intent_id=p_intent and status not in ('response_received','failed','cancelled'))
 then return false;end if;
 select array_agg(id) into receipts from public.commerce_receipts where purchase_intent_id=p_intent and subject_id=p.subject_id;
 if coalesce(cardinality(receipts),0)<>1 then return false;end if;
 perform 1 from public.commerce_receipts where id=any(receipts) for update;
 if exists(select 1 from public.commerce_receipts where id=any(receipts) and verification_status not in ('verified','revoked')) then return false;end if;
 select array_agg(id) into grants from public.entitlement_grants where source_receipt_id=any(receipts) and subject_id=p.subject_id;
 if coalesce(cardinality(grants),0)=0 then return false;end if;
 perform 1 from public.entitlement_grants where id=any(grants) for update;
 select coalesce(array_agg(id),'{}') into events from public.commerce_provider_events where resolved_receipt_id=any(receipts) and resolved_subject_id=p.subject_id;
 if exists(select 1 from public.commerce_saju_upgrade_receipt_links_v1 where child_purchase_intent_id=p_intent or source_receipt_id=any(receipts))
 or exists(select 1 from public.entitlement_grants a join public.entitlement_grants b on b.subject_id=a.subject_id and b.entitlement_key=a.entitlement_key and b.scope_key_norm=a.scope_key_norm and b.id<>a.id where a.id=any(grants) and not b.id=any(grants))
 or exists(select 1 from public.standard_reading_official_bindings where generation_purchase_intent_id=p_intent or generation_entitlement_grant_id=any(grants))
 or exists(select 1 from public.standard_reading_unit_bindings where purchase_intent_id=p_intent or entitlement_grant_id=any(grants))
 or exists(select 1 from public.standard_reading_reader_access_grants where purchase_intent_id=p_intent or entitlement_grant_id=any(grants))
 or exists(select 1 from public.official_reader_paid_answer_bodies where originating_entitlement_grant_id=any(grants))
 or exists(select 1 from public.saju_narrative_artifacts_v1 where originating_entitlement_grant_id=any(grants))
 or exists(select 1 from public.saju_narrative_generation_jobs_v1 where originating_entitlement_grant_id=any(grants))
 or exists(select 1 from public.official_reader_paid_answer_purge_jobs_v1 j join public.entitlement_events e on e.id=j.last_event_id where e.grant_id=any(grants))
 then return false;end if;
 select * into narrative from commerce_saju_private.narrative_purchase_scope_v1 where purchase_intent_id=p_intent;
 if found then
  if narrative.chapter_id is null and exists(select 1 from commerce_saju_private.narrative_purchase_scope_v1 s where s.reading_id=narrative.reading_id and s.subject_id=p.subject_id and s.purchase_intent_id<>p_intent) then return false;end if;
  select array_agg(j.id) into jobs from expert_v11_foundation_private.job j where j.grant_id=any(grants);
  if coalesce(cardinality(jobs),0)<>cardinality(grants) or exists(select 1 from expert_v11_foundation_private.job j left join expert_v11_foundation_private.v3_retention t on t.job_id=j.id where j.id=any(jobs) and (t.checkout_purchase_intent_id is distinct from p_intent or t.issued_at is null or t.issuance_proof is null or t.report_expires_at>p_now or t.hold_evidence or t.hold_report or j.state<>'ready' or (p_replay_hash is null and (t.evidence_deleted_at is null or t.report_deleted_at is null)))) then return false;end if;
  v_reading_ids:='{}';sessions:='{}';
 else
  select array_agg(b.reading_id) into v_reading_ids from commerce_saju_private.approved_component_reading_v1 b where b.purchase_intent_id=p_intent and b.subject_id=p.subject_id;
  if coalesce(cardinality(v_reading_ids),0)=0 or exists(select 1 from commerce_saju_private.approved_purchase_scope_v1 s cross join lateral jsonb_object_keys(s.component_scope_keys) k where s.purchase_intent_id=p_intent and k not in ('year','month'))
  or exists(select 1 from commerce_saju_private.approved_component_reading_v1 b left join commerce_saju_private.temporal_retention_v1 t using(reading_id) where b.purchase_intent_id=p_intent and (b.component not in ('year','month') or not b.entitlement_grant_id=any(grants) or t.purchase_intent_id is distinct from p_intent or t.report_expires_at>p_now or (p_replay_hash is null and (t.evidence_deleted_at is null or t.report_deleted_at is null))))
  or exists(select 1 from public.entitlement_grants g where g.id=any(grants) and not exists(select 1 from commerce_saju_private.approved_component_reading_v1 b where b.purchase_intent_id=p_intent and b.entitlement_grant_id=g.id)) then return false;end if;
  select array_agg(distinct reading_session_id) into sessions from public.readings where id=any(v_reading_ids) and subject_id=p.subject_id;
  if exists(select 1 from public.readings where reading_session_id=any(sessions) and not id=any(v_reading_ids))
  or exists(select 1 from public.readings where parent_reading_id=any(v_reading_ids) and not id=any(v_reading_ids))
  or exists(select 1 from public.share_artifacts where reading_id=any(v_reading_ids))
  or exists(select 1 from myeongha_admin_ops.reading_ai_call_cost_events_v1 where reading_id=any(v_reading_ids)) then return false;end if;
  jobs:='{}';
 end if;
 select coalesce(array_agg(distinct e.id),'{}') into projections from public.entitlements e join public.entitlement_grants g on g.subject_id=e.subject_id and g.entitlement_key=e.entitlement_key and g.scope_key_norm=e.scope_key_norm where g.id=any(grants);
 if exists(select 1 from public.outbox_events o where (o.aggregate_type='entitlement' and o.aggregate_id=any(projections::text[]) or o.aggregate_type='reading' and o.aggregate_id=any(v_reading_ids::text[])) and o.status<>'processed') then return false;end if;
 fp:=commerce_saju_private.v11_financial_fingerprint_v1(p_intent);
 if fp is null or (p_replay_hash is not null and fp is distinct from p_replay_hash) then raise exception 'V11_LEGAL_FINGERPRINT_MISMATCH';end if;
 insert into commerce_saju_private.v11_legal_tombstone_v1(kind,object_id,fingerprint,deadline,purged_at) values('purchase',p_intent,fp,deadline,p_now);
 perform set_config('myeongha.v11_financial_purge_intent',p_intent::text,true);
 -- Restore deferrable checks for each graph; the previous graph may have made them immediate.
 set constraints all deferred;
 -- Delete the exact supply graph before its purchase/receipt/grant parents.
 delete from expert_v11_foundation_private.dispatch where job_id=any(jobs);
 delete from expert_v11_foundation_private.job where id=any(jobs);
 delete from public.reading_refs where reading_id=any(v_reading_ids) and subject_id=p.subject_id;
 delete from public.reading_groundings where reading_id=any(v_reading_ids) and subject_id=p.subject_id;
 delete from public.reading_execution_attempts where reading_id=any(v_reading_ids) and subject_id=p.subject_id;
 delete from public.readings where id=any(v_reading_ids) and subject_id=p.subject_id;
 delete from public.reading_sessions where id=any(sessions) and subject_id=p.subject_id;
 delete from public.outbox_events o where (o.aggregate_type='entitlement' and o.aggregate_id=any(projections::text[]) or o.aggregate_type='reading' and o.aggregate_id=any(v_reading_ids::text[])) and o.status='processed';
 delete from public.entitlement_events where grant_id=any(grants) and subject_id=p.subject_id;
 delete from public.entitlement_grants where id=any(grants) and subject_id=p.subject_id;
 delete from public.entitlements where id=any(projections) and subject_id=p.subject_id;
 delete from public.commerce_saju_verified_refund_effects_v1 where receipt_id=any(receipts) and subject_id=p.subject_id;
 delete from public.commerce_provider_events where id=any(events) and resolved_subject_id=p.subject_id;
 delete from public.commerce_reader_full_refund_dispatches_v1 where receipt_id=any(receipts);
 delete from public.commerce_receipts where id=any(receipts) and subject_id=p.subject_id;
 delete from public.commerce_payment_attempts where purchase_intent_id=p_intent and subject_id=p.subject_id;
 delete from public.purchase_intent_reader_selections where purchase_intent_id=p_intent;
 delete from commerce_saju_private.narrative_purchase_scope_v1 where purchase_intent_id=p_intent and subject_id=p.subject_id;
 delete from public.commerce_saju_purchase_origins_v1 where purchase_intent_id=p_intent and subject_id=p.subject_id;
 delete from public.purchase_intents where id=p_intent and subject_id=p.subject_id;
 perform set_config('myeongha.v11_financial_purge_intent','',true);
 -- FK/constraint failures roll back the entire graph and tombstone.
 set constraints all immediate;
 return true;
end $$;
-- Reapply one signed legal deletion; never sweep unrelated rows on restore.
create function commerce_saju_private.replay_v11_legal_tombstone_v1(p_kind text,p_id uuid,p_hash text,p_deadline timestamptz,p_purged timestamptz,p_resolved timestamptz) returns boolean
language plpgsql set search_path=pg_catalog set timezone='UTC' as $$
declare r record; existing record; fp text;
begin
 perform commerce_saju_private.v11_assert_legal_fixture_v1(p_purged);
 if p_kind not in ('claim','notice','purchase') or p_id is null or coalesce(p_hash,'')!~'^[a-f0-9]{64}$' or p_deadline is null or not isfinite(p_deadline) or p_deadline>p_purged or (p_kind='claim') is distinct from (p_resolved is not null) then raise exception 'V11_LEGAL_REPLAY_INVALID';end if;
 select * into existing from commerce_saju_private.v11_legal_tombstone_v1 where kind=p_kind and object_id=p_id;
 if found then
  if existing.fingerprint is distinct from p_hash or existing.deadline is distinct from p_deadline or existing.purged_at is distinct from p_purged or existing.resolved_at is distinct from p_resolved then raise exception 'V11_LEGAL_REPLAY_CONFLICT';end if;
  -- A marker alone cannot prove absence of a resurrected row.
 end if;
 if p_kind='claim' then
  select * into r from public.digital_reading_withdrawal_claims_private_v1 where id=p_id;
  if found then
   if commerce_saju_private.v11_legal_hash_v1(to_jsonb(r)) is distinct from p_hash or not commerce_saju_private.v11_enrolled_claim_v1(r.purchase_intent_id,r.subject_id,r.unit_id) or ((greatest(r.received_at,p_resolved) at time zone 'Asia/Seoul')+interval '3 years') at time zone 'Asia/Seoul' is distinct from p_deadline then raise exception 'V11_LEGAL_REPLAY_CLAIM_MISMATCH';end if;
   perform 1 from public.purchase_intents where id=r.purchase_intent_id for update;
   insert into expert_v11_foundation_private.v3_claim_resolution(claim_id,resolved_at) values(p_id,p_resolved) on conflict do nothing;
   if not exists(select 1 from expert_v11_foundation_private.v3_claim_resolution where claim_id=p_id and resolved_at=p_resolved) then raise exception 'V11_LEGAL_REPLAY_CLAIM_RESOLUTION';end if;
   perform set_config('myeongha.v11_claim_purge_at',p_purged::text,true);
   delete from public.digital_reading_withdrawal_claims_private_v1 where id=p_id;
   perform set_config('myeongha.v11_claim_purge_at','',true);
  end if;
 elsif p_kind='notice' then
  select * into r from commerce_saju_private.v11_retention_notice_v1 where purchase_intent_id=p_id;
  if found then
   if commerce_saju_private.v11_legal_hash_v1(to_jsonb(r)) is distinct from p_hash or commerce_saju_private.v11_legal_deadline_v1(p_id) is distinct from p_deadline or commerce_saju_private.v11_legal_hold_v1(p_id) then raise exception 'V11_LEGAL_REPLAY_NOTICE_MISMATCH';end if;
   delete from commerce_saju_private.v11_retention_notice_v1 where purchase_intent_id=p_id;
  end if;
 else
  if exists(select 1 from public.purchase_intents where id=p_id) then
   if existing.object_id is not null or commerce_saju_private.v11_legal_deadline_v1(p_id) is distinct from p_deadline or not commerce_saju_private.purge_v11_financial_evidence_v1(p_id,p_purged,p_hash) then raise exception 'V11_LEGAL_REPLAY_PURCHASE_BLOCKED';end if;
  end if;
 end if;
 insert into commerce_saju_private.v11_legal_tombstone_v1(kind,object_id,fingerprint,deadline,purged_at,resolved_at) values(p_kind,p_id,p_hash,p_deadline,p_purged,p_resolved) on conflict do nothing;
 return true;
end $$;
revoke all on function commerce_saju_private.v11_legal_hash_v1(jsonb),commerce_saju_private.v11_assert_legal_fixture_v1(timestamptz),commerce_saju_private.v11_financial_fingerprint_v1(uuid),commerce_saju_private.v11_financial_delete_allowed_v1(uuid),commerce_saju_private.v11_record_legal_child_v1(),commerce_saju_private.purge_v11_financial_evidence_v1(uuid,timestamptz,text),commerce_saju_private.replay_v11_legal_tombstone_v1(text,uuid,text,timestamptz,timestamptz,timestamptz) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_commerce_internal_executor,expert_v11_fixture_api,expert_v11_fixture_worker,myeongha_approved_saju_pair_reader_executor,myeongha_approved_saju_issuer_executor;
commit;
