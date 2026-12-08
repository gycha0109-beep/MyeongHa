-- Isolated temporal retention candidate. Never install on the operational database.
begin;
do $$ begin
 if current_database()<>'myeongha_saju_sandbox_v1' or inet_server_addr() is not null
 or current_setting('server_version_num')::integer<>170011
 or current_setting('myeongha.expert_v11_fixture',true) is distinct from 'explicit-local-only'
 then raise exception 'TEMPORAL_RETENTION_ISOLATED_ONLY'; end if;
end $$;
create table commerce_saju_private.temporal_checkout_retention_v1(
 purchase_intent_id uuid primary key references commerce_saju_private.approved_purchase_scope_v1(purchase_intent_id) on delete cascade,
 subject_id uuid not null,
 admission_hash text not null,
 terms_revision text not null check(terms_revision='saju-v11-retention-20261206'),
 charge_terms_version text not null,
 recorded_at timestamptz not null default clock_timestamp(),
 foreign key(purchase_intent_id,subject_id) references public.purchase_intents(id,subject_id) on delete cascade
);
alter table commerce_saju_private.temporal_checkout_retention_v1 enable row level security;
revoke all on commerce_saju_private.temporal_checkout_retention_v1 from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor;
create trigger temporal_checkout_retention_immutable before update on commerce_saju_private.temporal_checkout_retention_v1
 for each row execute function commerce_saju_private.reject_scope_update_v1();
-- Fixture operator models checkout confirmation, not real customer consent.
create function commerce_saju_private.record_temporal_checkout_retention_v1(p_intent uuid,p_subject uuid,p_terms text) returns void
language plpgsql set search_path=pg_catalog as $$
declare r record;
begin
 if session_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1' or p_terms is distinct from 'saju-v11-retention-20261206' then raise exception 'TEMPORAL_CHECKOUT_DENIED'; end if;
 select p.status,p.charge_terms_version,s.admission_hash into r
 from public.purchase_intents p join commerce_saju_private.approved_purchase_scope_v1 s on s.purchase_intent_id=p.id
 join public.commerce_saju_purchase_origins_v1 o on o.purchase_intent_id=p.id and o.subject_id=p.subject_id and o.approved_admission_hash=s.admission_hash
 where p.id=p_intent and p.subject_id=p_subject and s.component_scope_keys ?| array['year','month'] for update of p;
 if not found or r.status<>'created' or r.charge_terms_version is null
 or exists(select 1 from public.commerce_payment_attempts where purchase_intent_id=p_intent)
 or exists(select 1 from public.commerce_receipts where purchase_intent_id=p_intent)
 then raise exception 'TEMPORAL_CHECKOUT_DENIED'; end if;
 insert into commerce_saju_private.temporal_checkout_retention_v1(purchase_intent_id,subject_id,admission_hash,terms_revision,charge_terms_version)
 values(p_intent,p_subject,r.admission_hash,p_terms,r.charge_terms_version) on conflict do nothing;
end $$;
revoke all on function commerce_saju_private.record_temporal_checkout_retention_v1(uuid,uuid,text) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor;

create table commerce_saju_private.temporal_retention_v1(
 reading_id uuid primary key references commerce_saju_private.approved_component_reading_v1(reading_id) on delete cascade,
 purchase_intent_id uuid not null references commerce_saju_private.temporal_checkout_retention_v1(purchase_intent_id) on delete cascade,
 issued_at timestamptz not null,
 evidence_expires_at timestamptz not null,
 report_expires_at timestamptz not null,
 period_reference text not null,
 stored_response_hash text not null,
 evidence_deleted_at timestamptz,
 report_deleted_at timestamptz,
 check(evidence_expires_at>issued_at and report_expires_at>evidence_expires_at),
 check(evidence_deleted_at is null or evidence_deleted_at>=evidence_expires_at),
 check(report_deleted_at is null or report_deleted_at>=report_expires_at)
);
alter table commerce_saju_private.temporal_retention_v1 enable row level security;
revoke all on commerce_saju_private.temporal_retention_v1 from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor;

-- Bound only when the original issuer stores its accepted proof, in that transaction.
create function commerce_saju_private.bind_temporal_retention_v1() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare r record;
begin
 select b.component,b.purchase_intent_id,b.stored_response_hash,rd.completed_at,p.status,
  c.admission_hash=s.admission_hash and c.charge_terms_version=p.charge_terms_version as valid,
  s.admission->>'periodReferenceDateTime' as period
 into r
 from commerce_saju_private.approved_component_reading_v1 b
 join commerce_saju_private.temporal_checkout_retention_v1 c on c.purchase_intent_id=b.purchase_intent_id and c.subject_id=b.subject_id
 join commerce_saju_private.approved_purchase_scope_v1 s on s.purchase_intent_id=b.purchase_intent_id
 join public.purchase_intents p on p.id=b.purchase_intent_id and p.subject_id=b.subject_id
 join public.readings rd on rd.id=b.reading_id and rd.subject_id=b.subject_id
 where b.reading_id=new.reading_id and b.subject_id=new.subject_id and b.component in ('year','month');
 if not found then return new; end if;
 if r.valid is not true or r.status<>'verified' or r.completed_at is null or r.period is null
 or new.proof_envelope#>>'{readerSource,temporal,calendar,referenceDateTime}' is distinct from r.period
 or new.proof_envelope#>>'{readerSource,temporal,calendar,scope}' is distinct from (case r.component when 'year' then 'annual' else 'monthly' end)
 then raise exception 'TEMPORAL_RETENTION_ISSUE_MISMATCH'; end if;
 insert into commerce_saju_private.temporal_retention_v1(reading_id,purchase_intent_id,issued_at,evidence_expires_at,report_expires_at,period_reference,stored_response_hash)
 values(new.reading_id,r.purchase_intent_id,r.completed_at,((r.completed_at at time zone 'Asia/Seoul')+interval '1 month') at time zone 'Asia/Seoul',((r.completed_at at time zone 'Asia/Seoul')+interval '1 year') at time zone 'Asia/Seoul',r.period,r.stored_response_hash);
 return new;
end $$;
revoke all on function commerce_saju_private.bind_temporal_retention_v1() from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor;
create trigger temporal_retention_bind after insert on commerce_saju_private.approved_source_issue_proofs_v1 for each row execute function commerce_saju_private.bind_temporal_retention_v1();

-- Fail closed for enrolled purchases until a proof-backed record exists.
create function commerce_saju_private.temporal_report_access_v1(p_reading uuid) returns boolean
language sql stable security invoker set search_path=pg_catalog as $$
 select not exists(
  select 1 from commerce_saju_private.approved_component_reading_v1 b
  join commerce_saju_private.temporal_checkout_retention_v1 c on c.purchase_intent_id=b.purchase_intent_id
  left join commerce_saju_private.temporal_retention_v1 t on t.reading_id=b.reading_id
  where b.reading_id=p_reading and b.component in ('year','month')
  and (t.reading_id is null or t.report_deleted_at is not null or t.report_expires_at<=statement_timestamp())
 )
$$;
revoke all on function commerce_saju_private.temporal_report_access_v1(uuid) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor;

-- Separate metadata authority: current exact Grant even when the report expires.
create function public.qry_temporal_retention_v1(p_subject uuid,p_reading uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r record;
begin
 perform public.assert_myeongha_subject_context_v1(p_subject);
 select b.component,t.issued_at,t.report_expires_at,t.report_deleted_at,t.evidence_deleted_at,
  c.purchase_intent_id as enrolled,t.reading_id as registered,rd.completed_at
 into r
 from commerce_saju_private.approved_component_reading_v1 b
 cross join lateral commerce_saju_private.approved_component_entitlement_v1(b.subject_id,b.purchase_intent_id,b.component) e
 join public.readings rd on rd.id=b.reading_id and rd.subject_id=b.subject_id and rd.execution_status='succeeded'
 left join commerce_saju_private.temporal_checkout_retention_v1 c on c.purchase_intent_id=b.purchase_intent_id
 left join commerce_saju_private.temporal_retention_v1 t on t.reading_id=b.reading_id
 where b.subject_id=p_subject and b.reading_id=p_reading and b.component in ('year','month') and e.entitlement_grant_id=b.entitlement_grant_id;
 if not found then return null; end if;
 return jsonb_build_object('readingId',p_reading,'component',r.component,'issuedAt',coalesce(r.issued_at,r.completed_at),
 'expiresAt',r.report_expires_at,'periodReference', (select s.admission->>'periodReferenceDateTime' from commerce_saju_private.approved_component_reading_v1 b join commerce_saju_private.approved_purchase_scope_v1 s on s.purchase_intent_id=b.purchase_intent_id where b.reading_id=p_reading),'state',case when r.enrolled is null then 'legacy' when r.registered is null then 'unknown'
 when r.report_deleted_at is not null or r.report_expires_at<=statement_timestamp() then 'expired' else 'active' end,
 'evidenceDeleted',r.evidence_deleted_at is not null,'reportDeleted',r.report_deleted_at is not null,'notices',coalesce((select jsonb_agg(n.days_before order by n.days_before desc) from commerce_saju_private.temporal_expiry_notice_v1 n where n.reading_id=p_reading and n.channel='in_app' and n.delivered_at is not null),'[]'::jsonb));
end $$;
revoke all on function public.qry_temporal_retention_v1(uuid,uuid) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor;
grant execute on function public.qry_temporal_retention_v1(uuid,uuid) to myeongha_approved_saju_pair_reader_executor;

create or replace function public.qry_approved_saju_component_record_v1(
  p_subject_id uuid,p_reading_id uuid,p_reader_character_id text,p_include_payload boolean
)
returns table (
  reading_id uuid,reading_session_id uuid,product_id uuid,saju_domain text,component text,
  source_birth_revision_id uuid,reader_character_id text,reader_content_bundle_id uuid,
  domain_capability_version text,saju_engine_version text,reading_contract_version text,
  product_response_state text,response_snapshot_jsonb jsonb,response_hash text,completed_at timestamptz,
  issued_revision_no integer,current_revision_no integer
)
language plpgsql stable security definer
set search_path=pg_catalog
as $function$
begin
  perform public.assert_myeongha_subject_context_v1(p_subject_id);
  return query
  select reading.id,reading.reading_session_id,entitled.product_id,session.saju_domain,binding.component,
    session.source_birth_revision_id,reading.requested_character_id,reading.requested_character_content_bundle_id,
    session.domain_capability_version,ref.saju_engine_version,ref.reading_contract_version,
    ref.product_response_state,case when p_include_payload then ref.response_snapshot_jsonb end,
    ref.response_hash,reading.completed_at,issued.revision_no,current_birth.revision_no
  from commerce_saju_private.approved_component_reading_v1 binding
  cross join lateral commerce_saju_private.approved_component_entitlement_v1(
    binding.subject_id,binding.purchase_intent_id,binding.component
  ) entitled
  join public.readings reading on reading.id=binding.reading_id and reading.subject_id=binding.subject_id
  join public.reading_sessions session on session.id=reading.reading_session_id and session.subject_id=reading.subject_id
  join public.reading_refs ref on ref.reading_id=reading.id and ref.subject_id=reading.subject_id
    and ref.execution_attempt_id=reading.committed_execution_attempt_id
    and ref.response_hash=binding.stored_response_hash
  join public.birth_profile_revisions issued on issued.id=session.source_birth_revision_id
    and issued.subject_id=reading.subject_id
  left join public.birth_profiles current_profile on current_profile.id=issued.birth_profile_id
    and current_profile.subject_id=issued.subject_id and current_profile.archived_at is null
  left join public.birth_profile_revisions current_birth on current_birth.id=current_profile.current_revision_id
    and current_birth.subject_id=current_profile.subject_id
  where binding.subject_id=p_subject_id and binding.reading_id=p_reading_id
    and entitled.entitlement_grant_id=binding.entitlement_grant_id
    and reading.execution_status='succeeded' and reading.completed_at is not null
    and (not p_include_payload or commerce_saju_private.temporal_report_access_v1(binding.reading_id))
    and (p_reader_character_id is null or reading.requested_character_id=p_reader_character_id);
end
$function$;

create or replace function public.qry_approved_saju_source_issue_proof_v1(p_subject uuid,p_reading uuid)
returns jsonb
language sql stable security definer set search_path=pg_catalog
as $function$
  select jsonb_build_object(
    'proof',proof.proof_envelope,'acceptedAt',proof.accepted_at,
    'executionAttemptId',proof.execution_attempt_id,'sourceRequestHash',binding.source_request_hash,
    'originatingGrantId',binding.entitlement_grant_id,
    'component',binding.component,'periodReferenceDateTime',entitled.period_reference,
    'storedResponseHash',binding.stored_response_hash,'releaseRef',entitled.release_ref,
    'nativeReadingId',lineage.native_reading_id,'externalRequestRef',lineage.external_request_ref,
    'engineVersion',lineage.saju_engine_version
  )
  from commerce_saju_private.approved_source_issue_proofs_v1 proof
  join commerce_saju_private.approved_component_reading_v1 binding
    on binding.reading_id=proof.reading_id and binding.subject_id=proof.subject_id
  cross join lateral commerce_saju_private.approved_component_entitlement_v1(
    binding.subject_id,binding.purchase_intent_id,binding.component
  ) entitled
  cross join lateral commerce_saju_private.approved_stored_lineage_v1(
    proof.subject_id,proof.reading_id,proof.execution_attempt_id
  ) lineage
  where proof.reading_id=p_reading and proof.subject_id=p_subject
    and proof.subject_id=public.current_myeongha_subject_id() and commerce_saju_private.temporal_report_access_v1(binding.reading_id)
$function$;
-- Retain the original signed envelope and body hash; never rewrite history.
-- The exact purchase's unresolved claim holds both evidence and report.
create function commerce_saju_private.temporal_claim_open_v1(p_reading uuid) returns boolean
language sql stable set search_path=pg_catalog as $$
 select exists(select 1 from commerce_saju_private.approved_component_reading_v1 b
 join public.digital_reading_withdrawal_claims_private_v1 cl on cl.purchase_intent_id=b.purchase_intent_id and cl.subject_id=b.subject_id and cl.unit_id=b.entitlement_grant_id
 left join expert_v11_foundation_private.v3_claim_resolution r on r.claim_id=cl.id
 where b.reading_id=p_reading and r.claim_id is null)
$$;
revoke all on function commerce_saju_private.temporal_claim_open_v1(uuid) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor;
-- Exact redaction only; original deletion finalizer and all other immutability checks retained.

create or replace function public.tr_reading_ref_immutable()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE'
     and (
    current_user = (
      select pg_catalog.pg_get_userbyid(p.proowner)
      from pg_catalog.pg_proc p
      where p.oid = pg_catalog.to_regprocedure(
        'public.internal_finalize_account_deletion_db_v1(uuid,uuid,text)'
      )
    )
    and coalesce(
      nullif(
        pg_catalog.current_setting('myeongha.account_deletion_finalizer_subject_id', true),
        ''
      )::uuid = old.subject_id,
      false
    )
  ) then
    return old;
  end if;

  if tg_op='UPDATE' and session_user='postgres' and current_user='postgres'
    and current_database()='myeongha_saju_sandbox_v1'
    and new.response_snapshot_jsonb='{}'::jsonb and new.required_action_jsonb is null
    and new.clarifications_jsonb is null and new.calculation_ambiguity_jsonb is null
    and (to_jsonb(new)-array['response_snapshot_jsonb','required_action_jsonb','clarifications_jsonb','calculation_ambiguity_jsonb'])
      =(to_jsonb(old)-array['response_snapshot_jsonb','required_action_jsonb','clarifications_jsonb','calculation_ambiguity_jsonb'])
    and exists(select 1 from commerce_saju_private.temporal_retention_v1 t
      where t.reading_id=old.reading_id and t.stored_response_hash=old.response_hash
      and t.report_deleted_at is not null and t.report_deleted_at>=t.report_expires_at)
  then return new; end if;

  raise exception using
    errcode = '23514',
    constraint = 'tr_reading_ref_immutable',
    message = 'reading refs are immutable ProductReadingResponse provenance';
end;
$$;
create function commerce_saju_private.sweep_temporal_retention_v1(p_now timestamptz default clock_timestamp(),p_limit integer default 32)
returns table(evidence_count integer,report_count integer)
language plpgsql set search_path=pg_catalog as $$
declare r record; n integer;
begin
 if session_user<>'postgres' or current_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1'
 or p_now is null or not isfinite(p_now) or p_limit is null or p_limit not between 1 and 128 then raise exception 'TEMPORAL_SWEEP_DENIED'; end if;
 evidence_count:=0;report_count:=0;
 for r in select t.* from commerce_saju_private.temporal_retention_v1 t
 where (t.evidence_deleted_at is null and t.evidence_expires_at<=p_now or t.report_deleted_at is null and t.report_expires_at<=p_now)
 and not commerce_saju_private.temporal_claim_open_v1(t.reading_id)
 order by t.report_expires_at,t.reading_id limit p_limit for update skip locked loop
  perform 1 from public.purchase_intents where id=r.purchase_intent_id for update;
  if commerce_saju_private.temporal_claim_open_v1(r.reading_id) then continue; end if;
  if r.evidence_deleted_at is null and r.evidence_expires_at<=p_now then
   update commerce_saju_private.approved_source_issue_proofs_v1 set proof_envelope=proof_envelope-'readerSource'
   where reading_id=r.reading_id and proof_envelope ? 'readerSource';
   get diagnostics n=row_count;
   if n<>1 then raise exception 'TEMPORAL_EVIDENCE_MISSING'; end if;
   update commerce_saju_private.temporal_retention_v1 set evidence_deleted_at=p_now where reading_id=r.reading_id;
   evidence_count:=evidence_count+1;
  end if;
  if r.report_deleted_at is null and r.report_expires_at<=p_now then
   update commerce_saju_private.temporal_retention_v1 set report_deleted_at=p_now where reading_id=r.reading_id;
   update public.reading_refs set response_snapshot_jsonb='{}'::jsonb, required_action_jsonb=null,clarifications_jsonb=null,calculation_ambiguity_jsonb=null
   where reading_id=r.reading_id and response_hash=r.stored_response_hash;
   get diagnostics n=row_count;
   if n<>1 then raise exception 'TEMPORAL_REPORT_MISSING'; end if;
   report_count:=report_count+1;
  end if;
 end loop;
 return next;
end $$;
revoke all on function commerce_saju_private.sweep_temporal_retention_v1(timestamptz,integer) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor;

-- Exact per-Reading reminders, no real email provider and no reading text.
create table commerce_saju_private.temporal_expiry_notice_v1(
 reading_id uuid not null references commerce_saju_private.temporal_retention_v1(reading_id) on delete cascade,
 days_before integer not null check(days_before in(30,7,1)),
 channel text not null check(channel in('in_app','email_mock')),
 created_at timestamptz not null,
 delivered_at timestamptz,
 primary key(reading_id,days_before,channel)
);
alter table commerce_saju_private.temporal_expiry_notice_v1 enable row level security;
revoke all on commerce_saju_private.temporal_expiry_notice_v1 from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor;
create function commerce_saju_private.temporal_notice_eligible_v1(p_reading uuid,p_now timestamptz) returns boolean
language sql stable set search_path=pg_catalog as $$
 select exists(
  select 1 from commerce_saju_private.temporal_retention_v1 t
  join commerce_saju_private.approved_component_reading_v1 b on b.reading_id=t.reading_id and b.purchase_intent_id=t.purchase_intent_id
  join commerce_saju_private.approved_purchase_scope_v1 s on s.purchase_intent_id=b.purchase_intent_id
  join public.subjects u on u.id=b.subject_id and u.kind='member' and u.status='active' and u.auth_user_id is not null and u.merged_into_subject_id is null
  join public.purchase_intents p on p.id=b.purchase_intent_id and p.subject_id=b.subject_id and p.status='verified'
  join public.entitlement_grants g on g.id=b.entitlement_grant_id and g.subject_id=b.subject_id and g.grant_source_type='purchase'
   and g.entitlement_key=public.internal_commerce_saju_entitlement_key_v1(b.component) and g.scope_key=s.component_scope_keys->>b.component
  join public.commerce_receipts cr on cr.id=g.source_receipt_id and cr.purchase_intent_id=p.id and cr.subject_id=b.subject_id
   and cr.product_offer_id=p.product_offer_id and cr.verification_status='verified' and cr.environment='production' and cr.provider='portone_v2' and cr.platform='web'
   and cr.verified_amount_minor=p.expected_amount_minor and cr.verified_currency=p.expected_currency
  where t.reading_id=p_reading and t.report_expires_at>p_now and t.report_deleted_at is null
   and g.status='active' and g.valid_from<=p_now and (g.valid_until is null or g.valid_until>p_now)
   and not exists(select 1 from public.commerce_provider_events ev where ev.resolved_receipt_id=cr.id and ev.resolved_subject_id=cr.subject_id
    and ev.provider=cr.provider and ev.environment=cr.environment and ev.event_type in('Transaction.Cancelled','Transaction.PartialCancelled')
    and ev.status in('received','verified','processed','unresolved'))
 )
$$;
revoke all on function commerce_saju_private.temporal_notice_eligible_v1(uuid,timestamptz) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor;
create function commerce_saju_private.tick_temporal_expiry_notices_v1(p_now timestamptz default clock_timestamp(),p_limit integer default 128)
returns table(queued integer,delivered integer)
language plpgsql set search_path=pg_catalog as $$
begin
 if session_user<>'postgres' or current_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1' or p_now is null or not isfinite(p_now)
 or p_limit is null or p_limit not between 1 and 256 then raise exception 'TEMPORAL_NOTICE_DENIED'; end if;
 insert into commerce_saju_private.temporal_expiry_notice_v1(reading_id,days_before,channel,created_at)
 select t.reading_id,case when t.report_expires_at<=p_now+interval '24 hours' then 1 when t.report_expires_at<=p_now+interval '168 hours' then 7 else 30 end,c.channel,p_now
 from commerce_saju_private.temporal_retention_v1 t cross join(values('in_app'),('email_mock'))c(channel)
 where t.report_expires_at<=p_now+interval '720 hours' and commerce_saju_private.temporal_notice_eligible_v1(t.reading_id,p_now)
 on conflict do nothing;
 get diagnostics queued=row_count;
 with due as(select n.reading_id,n.days_before,n.channel from commerce_saju_private.temporal_expiry_notice_v1 n
 join commerce_saju_private.temporal_retention_v1 t on t.reading_id=n.reading_id
 where n.delivered_at is null and commerce_saju_private.temporal_notice_eligible_v1(t.reading_id,p_now)
 and n.days_before=case when t.report_expires_at<=p_now+interval '24 hours' then 1 when t.report_expires_at<=p_now+interval '168 hours' then 7 else 30 end
 order by n.created_at,n.reading_id,n.days_before,n.channel limit p_limit for update of n skip locked)
 update commerce_saju_private.temporal_expiry_notice_v1 n set delivered_at=p_now
 from due d where (n.reading_id,n.days_before,n.channel)=(d.reading_id,d.days_before,d.channel);
 get diagnostics delivered=row_count;
 return next;
end $$;
revoke all on function commerce_saju_private.tick_temporal_expiry_notices_v1(timestamptz,integer) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor;

commit;
