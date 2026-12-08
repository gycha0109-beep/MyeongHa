-- V1.1 retention notice and legal-evidence lifecycle, disposable local PG only.
begin;
do $$ begin
 if current_database()<>'myeongha_saju_sandbox_v1' or inet_server_addr() is not null
 or current_setting('server_version_num')::integer<>170011
 or current_setting('myeongha.expert_v11_fixture',true) is distinct from 'explicit-local-only'
 then raise exception 'V11_LEGAL_ISOLATED_ONLY'; end if;
end $$;
create table commerce_saju_private.v11_retention_notice_v1(
 purchase_intent_id uuid primary key,
 subject_id uuid not null,
 policy_revision text not null check(policy_revision='saju-v11-retention-20261206'),
 notice_hash text not null check(notice_hash ~ '^[0-9a-f]{64}$'),
 challenge_hash text not null check(challenge_hash ~ '^[0-9a-f]{64}$'),
 offer_snapshot_hash text not null,
 capability_snapshot_hash text not null,
 presented_at timestamptz not null,
 acknowledged_at timestamptz,
 foreign key(purchase_intent_id,subject_id) references public.purchase_intents(id,subject_id) on delete cascade,
 check(acknowledged_at is null or acknowledged_at>=presented_at)
);
alter table commerce_saju_private.v11_retention_notice_v1 enable row level security;
revoke all on commerce_saju_private.v11_retention_notice_v1 from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor,expert_v11_fixture_api,expert_v11_fixture_worker;

-- Only an authenticated server-bound fixture administrator calls this. The
-- server generates the challenge; user-supplied timestamps or hashes are not trusted.
create function commerce_saju_private.present_v11_retention_notice_v1(p_intent uuid,p_subject uuid,p_notice_hash text,p_challenge_hash text) returns boolean
language plpgsql set search_path=pg_catalog as $$
declare p record;
begin
 if session_user<>'postgres' or current_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1'
 or coalesce(p_notice_hash,'')!~'^[0-9a-f]{64}$' or coalesce(p_challenge_hash,'')!~'^[0-9a-f]{64}$' then raise exception 'V11_NOTICE_DENIED';end if;
 select i.* into p from public.purchase_intents i join public.subjects u on u.id=i.subject_id and u.kind='member' and u.status='active' and u.auth_user_id is not null
 where i.id=p_intent and i.subject_id=p_subject and i.status='created' for update of i;
 if not found or p.capability_snapshot_hash is null or exists(select 1 from public.commerce_payment_attempts where purchase_intent_id=p_intent)
 or exists(select 1 from public.commerce_receipts where purchase_intent_id=p_intent)
 or not(exists(select 1 from commerce_saju_private.narrative_purchase_scope_v1 where purchase_intent_id=p_intent and subject_id=p_subject)
 or exists(select 1 from commerce_saju_private.approved_purchase_scope_v1 s join public.commerce_saju_purchase_origins_v1 o on o.purchase_intent_id=s.purchase_intent_id and o.subject_id=p_subject and o.approved_admission_hash=s.admission_hash where s.purchase_intent_id=p_intent and s.component_scope_keys ?| array['year','month']))
 then raise exception 'V11_NOTICE_DENIED'; end if;
 insert into commerce_saju_private.v11_retention_notice_v1(purchase_intent_id,subject_id,policy_revision,notice_hash,challenge_hash,offer_snapshot_hash,capability_snapshot_hash,presented_at)
 values(p_intent,p_subject,'saju-v11-retention-20261206',p_notice_hash,p_challenge_hash,p.offer_snapshot_hash,p.capability_snapshot_hash,clock_timestamp())
 on conflict(purchase_intent_id) do update set challenge_hash=excluded.challenge_hash,presented_at=excluded.presented_at
 where v11_retention_notice_v1.acknowledged_at is null and v11_retention_notice_v1.notice_hash=excluded.notice_hash and v11_retention_notice_v1.subject_id=excluded.subject_id
 and v11_retention_notice_v1.offer_snapshot_hash=excluded.offer_snapshot_hash and v11_retention_notice_v1.capability_snapshot_hash=excluded.capability_snapshot_hash;
 return found;
end $$;
create function commerce_saju_private.confirm_v11_retention_notice_v1(p_intent uuid,p_subject uuid,p_notice_hash text,p_challenge_hash text) returns void
language plpgsql set search_path=pg_catalog as $$
declare n record;
begin
 if session_user<>'postgres' or current_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1' then raise exception 'V11_NOTICE_DENIED';end if;
 select t.* into n from commerce_saju_private.v11_retention_notice_v1 t
 join public.purchase_intents p on p.id=t.purchase_intent_id and p.subject_id=t.subject_id
 join public.subjects u on u.id=p.subject_id and u.kind='member' and u.status='active' and u.auth_user_id is not null
 where p.id=p_intent and p.subject_id=p_subject and p.status='created' and t.notice_hash=p_notice_hash and t.challenge_hash=p_challenge_hash
 and p.offer_snapshot_hash=t.offer_snapshot_hash and p.capability_snapshot_hash=t.capability_snapshot_hash
 for update of p,t;
 if not found or exists(select 1 from public.commerce_payment_attempts where purchase_intent_id=p_intent)
 or exists(select 1 from public.commerce_receipts where purchase_intent_id=p_intent)
 or (n.acknowledged_at is null and n.presented_at<clock_timestamp()-interval '30 minutes') then raise exception 'V11_NOTICE_DENIED';end if;
 if n.acknowledged_at is not null then return;end if;
 if exists(select 1 from commerce_saju_private.narrative_purchase_scope_v1 where purchase_intent_id=p_intent and subject_id=p_subject) then
  perform expert_v11_foundation_private.record_v3_checkout_retention(p_intent,p_subject,n.policy_revision);
 else
  perform commerce_saju_private.record_temporal_checkout_retention_v1(p_intent,p_subject,n.policy_revision);
 end if;
 update commerce_saju_private.v11_retention_notice_v1 set acknowledged_at=clock_timestamp() where purchase_intent_id=p_intent;
end $$;
revoke all on function commerce_saju_private.present_v11_retention_notice_v1(uuid,uuid,text,text),commerce_saju_private.confirm_v11_retention_notice_v1(uuid,uuid,text,text) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create function commerce_saju_private.fence_v11_retention_payment_v1() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform 1 from public.purchase_intents where id=new.purchase_intent_id for update;
 if exists(select 1 from commerce_saju_private.v11_retention_notice_v1 n join public.purchase_intents p on p.id=n.purchase_intent_id
 where n.purchase_intent_id=new.purchase_intent_id and (n.acknowledged_at is null or n.offer_snapshot_hash is distinct from p.offer_snapshot_hash or n.capability_snapshot_hash is distinct from p.capability_snapshot_hash))
 then raise exception 'V11_RETENTION_NOTICE_REQUIRED'; end if;
 return new;
end $$;
revoke all on function commerce_saju_private.fence_v11_retention_payment_v1() from public,anon,authenticated,service_role,myeongha_api_executor;
create trigger v11_retention_notice_before_payment before insert on public.commerce_payment_attempts for each row execute function commerce_saju_private.fence_v11_retention_payment_v1();

-- Exact new purchase-only legal retention scope. Do not infer new terms for prior purchases.
create function commerce_saju_private.v11_enrolled_purchase_v1(p_intent uuid) returns boolean
language sql stable set search_path=pg_catalog as $$
 select exists(select 1 from commerce_saju_private.temporal_checkout_retention_v1 where purchase_intent_id=p_intent)
 or exists(select 1 from expert_v11_foundation_private.v3_checkout_retention where purchase_intent_id=p_intent)
$$;
create function commerce_saju_private.v11_enrolled_claim_v1(p_intent uuid,p_subject uuid,p_unit uuid) returns boolean
language sql stable set search_path=pg_catalog as $$
 select exists(select 1 from commerce_saju_private.temporal_retention_v1 t join commerce_saju_private.approved_component_reading_v1 b on b.reading_id=t.reading_id where t.purchase_intent_id=p_intent and b.subject_id=p_subject and b.entitlement_grant_id=p_unit)
 or exists(select 1 from expert_v11_foundation_private.v3_retention t join expert_v11_foundation_private.job j on j.id=t.job_id where t.checkout_purchase_intent_id=p_intent and j.subject_id=p_subject and j.grant_id=p_unit)
$$;
revoke all on function commerce_saju_private.v11_enrolled_claim_v1(uuid,uuid,uuid) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create function commerce_saju_private.v11_legal_deadline_v1(p_intent uuid) returns timestamptz
language sql stable set search_path=pg_catalog as $$
 select ((greatest(p.created_at,p.updated_at,
  (select max(greatest(r.created_at,r.verified_at)) from public.commerce_receipts r where r.purchase_intent_id=p.id and r.subject_id=p.subject_id),
  (select max(greatest(e.received_at,e.processed_at,e.provider_occurred_at)) from public.commerce_provider_events e join public.commerce_receipts r on r.id=e.resolved_receipt_id where r.purchase_intent_id=p.id and r.subject_id=p.subject_id),
  (select max(t.issued_at) from commerce_saju_private.temporal_retention_v1 t where t.purchase_intent_id=p.id),
  (select max(t.issued_at) from expert_v11_foundation_private.v3_retention t where t.checkout_purchase_intent_id=p.id)
 ) at time zone 'Asia/Seoul')+interval '5 years') at time zone 'Asia/Seoul'
 from public.purchase_intents p where p.id=p_intent and commerce_saju_private.v11_enrolled_purchase_v1(p.id)
$$;
create function commerce_saju_private.v11_legal_hold_v1(p_intent uuid) returns boolean
language sql stable set search_path=pg_catalog as $$
 select exists(select 1 from public.digital_reading_withdrawal_claims_private_v1 cl where cl.purchase_intent_id=p_intent and not exists(select 1 from expert_v11_foundation_private.v3_claim_resolution x where x.claim_id=cl.id))
 or exists(select 1 from public.commerce_provider_events e join public.commerce_receipts r on r.id=e.resolved_receipt_id where r.purchase_intent_id=p_intent and e.status in('received','verified','unresolved'))
 or exists(select 1 from public.commerce_reader_full_refund_dispatches_v1 d join public.commerce_receipts r on r.id=d.receipt_id where r.purchase_intent_id=p_intent and d.status<>'confirmed')
$$;
-- Actual purge of expired notice challenge evidence only, never the purchase,
-- receipt, Grant, original policy binding or issuance proof. Those shared
-- financial records still require their governed dependency-aware purge.
create function commerce_saju_private.purge_v11_notice_evidence_v1(p_now timestamptz default clock_timestamp(),p_limit integer default 32) returns integer
language plpgsql set search_path=pg_catalog as $$
declare row record;n integer:=0;
begin
 if session_user<>'postgres' or current_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1' or p_now is null or not isfinite(p_now) or p_limit is null or p_limit not between 1 and 128 then raise exception 'V11_LEGAL_DENIED';end if;
 for row in select v.purchase_intent_id from commerce_saju_private.v11_retention_notice_v1 v
 where v.acknowledged_at is not null and commerce_saju_private.v11_legal_deadline_v1(v.purchase_intent_id)<=p_now
 and not commerce_saju_private.v11_legal_hold_v1(v.purchase_intent_id)
 order by v.purchase_intent_id limit p_limit loop
  perform 1 from public.purchase_intents where id=row.purchase_intent_id for update;
  if commerce_saju_private.v11_legal_deadline_v1(row.purchase_intent_id)<=p_now and not commerce_saju_private.v11_legal_hold_v1(row.purchase_intent_id) then
   delete from commerce_saju_private.v11_retention_notice_v1 where purchase_intent_id=row.purchase_intent_id;
   if found then n:=n+1; end if;
  end if;
 end loop;
 return n;
end $$;
revoke all on function commerce_saju_private.v11_enrolled_purchase_v1(uuid),commerce_saju_private.v11_legal_deadline_v1(uuid),commerce_saju_private.v11_legal_hold_v1(uuid),commerce_saju_private.purge_v11_notice_evidence_v1(timestamptz,integer) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor,expert_v11_fixture_api,expert_v11_fixture_worker;

create or replace function public.tr_digital_reading_withdrawal_claim_private_v1()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  -- A resolved, enrolled V1.1 claim may be purged after its own 3-year deadline.
  -- This does not alter the approved account-deletion exception below.
  if tg_op='DELETE' and session_user='postgres' and current_user='postgres' and current_database()='myeongha_saju_sandbox_v1'
    and commerce_saju_private.v11_enrolled_claim_v1(old.purchase_intent_id,old.subject_id,old.unit_id)
    and exists(select 1 from expert_v11_foundation_private.v3_claim_resolution r where r.claim_id=old.id
      and ((greatest(old.received_at,r.resolved_at) at time zone 'Asia/Seoul')+interval '3 years') at time zone 'Asia/Seoul'<=nullif(current_setting('myeongha.v11_claim_purge_at',true),'')::timestamptz)
  then return old; end if;

  -- Exception only for the existing approved P0-PR-01 DB-finalization
  -- transaction and its exact Subject. Ordinary DELETE stays forbidden.
  if tg_op = 'DELETE' and
    current_user = (
      select pg_catalog.pg_get_userbyid(proc.proowner)
      from pg_catalog.pg_proc proc
      where proc.oid = pg_catalog.to_regprocedure(
        'public.internal_finalize_account_deletion_db_v1(uuid,uuid,text)'
      )
    ) and coalesce(
      nullif(pg_catalog.current_setting(
        'myeongha.account_deletion_finalizer_subject_id', true
      ), '')::uuid = old.subject_id, false
    ) then
    return old;
  end if;

  if tg_op <> 'INSERT' then
    raise exception using errcode='23514',
      constraint='digital_reading_withdrawal_claim_private_immutable',
      message='Private withdrawal claim evidence is append-only';
  end if;
  new.received_at := clock_timestamp();
  return new;
end;
$$;
create function commerce_saju_private.purge_v11_resolved_claims_v1(p_now timestamptz default clock_timestamp(),p_limit integer default 32) returns integer
language plpgsql set search_path=pg_catalog as $$
declare r record;n integer:=0;
begin
 if session_user<>'postgres' or current_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1' or p_now is null or not isfinite(p_now) or p_limit is null or p_limit not between 1 and 128 then raise exception 'V11_LEGAL_DENIED';end if;
 for r in select cl.id,cl.purchase_intent_id from public.digital_reading_withdrawal_claims_private_v1 cl
 join expert_v11_foundation_private.v3_claim_resolution x on x.claim_id=cl.id
 where commerce_saju_private.v11_enrolled_claim_v1(cl.purchase_intent_id,cl.subject_id,cl.unit_id)
 and ((greatest(cl.received_at,x.resolved_at) at time zone 'Asia/Seoul')+interval '3 years') at time zone 'Asia/Seoul'<=p_now
 and not commerce_saju_private.v11_legal_hold_v1(cl.purchase_intent_id)
 order by cl.received_at,cl.id limit p_limit loop
  perform 1 from public.purchase_intents where id=r.purchase_intent_id for update;
  if commerce_saju_private.v11_legal_hold_v1(r.purchase_intent_id) then continue;end if;
  perform set_config('myeongha.v11_claim_purge_at',p_now::text,true);
  delete from public.digital_reading_withdrawal_claims_private_v1 where id=r.id;
  if found then n:=n+1;end if;
  perform set_config('myeongha.v11_claim_purge_at','',true);
 end loop;
 return n;
end $$;
revoke all on function commerce_saju_private.purge_v11_resolved_claims_v1(timestamptz,integer) from public,anon,authenticated,service_role,myeongha_api_executor,myeongha_approved_saju_issuer_executor,myeongha_approved_saju_pair_reader_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
commit;
