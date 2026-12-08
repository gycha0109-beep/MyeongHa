-- Candidate only; isolated PG17.11. Existing V1/v2 rows and schema remain unchanged.
begin;
do $guard$ begin
 if current_database() <> 'myeongha_saju_sandbox_v1'
 or current_setting('server_version_num')::integer <> 170011
 or inet_server_addr() is not null
 or current_setting('myeongha.expert_v11_fixture',true) is distinct from 'explicit-local-only'
 then raise exception 'EXPERT_V11_ISOLATED_PG1711_REQUIRED'; end if;
end $guard$;
create table expert_v11_foundation_private.v3_attempt (
 job_id uuid primary key references expert_v11_foundation_private.job(id) on delete cascade,
 request_id text not null unique,
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default clock_timestamp()
);
create table expert_v11_foundation_private.v3_archive (
 job_id uuid primary key references expert_v11_foundation_private.v3_attempt(job_id) on delete cascade,
 manifest_hash text not null check(manifest_hash ~ '^[a-f0-9]{64}$'),
 encrypted jsonb not null,
 file_count integer not null check(file_count between 1 and 100000),
 packet_count integer not null check(packet_count between 1 and file_count),
 state text not null check(state in ('pending','ready'))
);
create table expert_v11_foundation_private.v3_file (
 job_id uuid not null references expert_v11_foundation_private.v3_archive(job_id) on delete cascade,
 path text not null check(path ~ '^(receipt\.json|(archive|source)/(archive\.json|part-(0|[1-9][0-9]*)\.gz)|packets/(packets\.json|[a-f0-9]{64}\.json))$'),
 bytes bigint not null check(bytes between 1 and 67108864),
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 parts integer not null check(parts=(bytes+524287)/524288),
 primary key(job_id,path)
);
create table expert_v11_foundation_private.v3_file_part (
 job_id uuid not null,
 path text not null,
 part_no integer not null check(part_no>=0),
 encrypted jsonb not null,
 primary key(job_id,path,part_no),
 foreign key(job_id,path) references expert_v11_foundation_private.v3_file(job_id,path) on delete cascade
);
create function expert_v11_foundation_private.v3_archive_transition() returns trigger
language plpgsql set search_path=pg_catalog as $$
begin
 if old.state<>'pending' or new.state<>'ready'
 or (to_jsonb(old)-'state') is distinct from (to_jsonb(new)-'state') then
 raise exception 'EXPERT_V11_V3_CONTENT_IMMUTABLE';
 end if;
 return new;
end $$;
create trigger v3_archive_immutable before update on expert_v11_foundation_private.v3_archive
for each row execute function expert_v11_foundation_private.v3_archive_transition();
create trigger v3_file_immutable before update on expert_v11_foundation_private.v3_file
for each row execute function expert_v11_foundation_private.reject_content_update();
create trigger v3_file_part_immutable before update on expert_v11_foundation_private.v3_file_part
for each row execute function expert_v11_foundation_private.reject_content_update();
create trigger v3_attempt_immutable before update on expert_v11_foundation_private.v3_attempt
for each row execute function expert_v11_foundation_private.reject_content_update();
revoke all on expert_v11_foundation_private.v3_attempt,expert_v11_foundation_private.v3_archive,expert_v11_foundation_private.v3_file,expert_v11_foundation_private.v3_file_part
from public,anon,authenticated,service_role,myeongha_api_executor;
revoke all on function expert_v11_foundation_private.v3_archive_transition() from public,anon,authenticated,service_role,myeongha_api_executor;
alter table expert_v11_foundation_private.v3_attempt enable row level security;
alter table expert_v11_foundation_private.v3_archive enable row level security;
alter table expert_v11_foundation_private.v3_file enable row level security;
alter table expert_v11_foundation_private.v3_file_part enable row level security;
create policy v3_worker_attempt on expert_v11_foundation_private.v3_attempt for all to expert_v11_fixture_worker using(true) with check(true);
create policy v3_worker_file on expert_v11_foundation_private.v3_file for select to expert_v11_fixture_worker using(true);
create policy v3_worker_file_insert on expert_v11_foundation_private.v3_file for insert to expert_v11_fixture_worker
 with check(exists(select 1 from expert_v11_foundation_private.v3_archive a where a.job_id=v3_file.job_id and a.state='pending'));
create policy v3_worker_part on expert_v11_foundation_private.v3_file_part for select to expert_v11_fixture_worker using(true);
create policy v3_worker_part_insert on expert_v11_foundation_private.v3_file_part for insert to expert_v11_fixture_worker
 with check(exists(select 1 from expert_v11_foundation_private.v3_archive a where a.job_id=v3_file_part.job_id and a.state='pending'));
create policy v3_worker_delete_pending on expert_v11_foundation_private.v3_archive for delete to expert_v11_fixture_worker using(state='pending');
create policy v3_worker_archive_select on expert_v11_foundation_private.v3_archive for select to expert_v11_fixture_worker using(true);
create policy v3_worker_archive_insert on expert_v11_foundation_private.v3_archive for insert to expert_v11_fixture_worker with check(state='pending');
create policy v3_worker_archive_update on expert_v11_foundation_private.v3_archive for update to expert_v11_fixture_worker using(state='pending') with check(state='ready');
grant select,insert on expert_v11_foundation_private.v3_attempt,expert_v11_foundation_private.v3_file,expert_v11_foundation_private.v3_file_part to expert_v11_fixture_worker;
grant select,insert,delete on expert_v11_foundation_private.v3_archive to expert_v11_fixture_worker;
grant update(state) on expert_v11_foundation_private.v3_archive to expert_v11_fixture_worker;
create policy v3_api_archive on expert_v11_foundation_private.v3_archive for select to expert_v11_fixture_api
using(state='ready' and exists(select 1 from expert_v11_foundation_private.job j where j.id=v3_archive.job_id and j.state='ready'));
grant select on expert_v11_foundation_private.v3_archive to expert_v11_fixture_api;
-- Explicit enrollment only: no historical job is inferred to have accepted new terms.
create table expert_v11_foundation_private.v3_retention (
 job_id uuid primary key references expert_v11_foundation_private.job(id) on delete cascade,
 terms_revision text not null check(terms_revision='saju-v11-retention-20261206'),
 issued_at timestamptz,
 evidence_expires_at timestamptz,
 report_expires_at timestamptz,
 issuance_proof jsonb,
 evidence_deleted_at timestamptz,
 report_deleted_at timestamptz,
 hold_evidence boolean not null default false,
 hold_report boolean not null default false,
 check((issued_at is null and evidence_expires_at is null and report_expires_at is null and issuance_proof is null)
 or (issued_at is not null and issuance_proof is not null and evidence_expires_at is not null and report_expires_at is not null and evidence_expires_at>issued_at and report_expires_at>evidence_expires_at)),
 check(evidence_deleted_at is null or (issued_at is not null and evidence_deleted_at>=evidence_expires_at)),
 check(report_deleted_at is null or (issued_at is not null and report_deleted_at>=report_expires_at))
);
revoke all on expert_v11_foundation_private.v3_retention from public,anon,authenticated,service_role,myeongha_api_executor;
alter table expert_v11_foundation_private.v3_retention enable row level security;
create policy v3_retention_api_read on expert_v11_foundation_private.v3_retention for select to expert_v11_fixture_api
 using(exists(select 1 from expert_v11_foundation_private.job j where j.id=v3_retention.job_id));
grant select on expert_v11_foundation_private.v3_retention to expert_v11_fixture_api;

-- Immutable pre-payment retention policy snapshot. Isolated fixture operator only.
create table expert_v11_foundation_private.v3_checkout_retention (
 purchase_intent_id uuid primary key,
 subject_id uuid not null,
 terms_revision text not null check(terms_revision='saju-v11-retention-20261206'),
 charge_terms_version text not null,
 offer_snapshot_hash text not null,
 capability_snapshot_hash text not null,
 recorded_at timestamptz not null default clock_timestamp(),
 foreign key(purchase_intent_id,subject_id) references public.purchase_intents(id,subject_id) on delete cascade
);
alter table expert_v11_foundation_private.v3_checkout_retention enable row level security;
revoke all on expert_v11_foundation_private.v3_checkout_retention from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create trigger v3_checkout_retention_immutable before update on expert_v11_foundation_private.v3_checkout_retention
 for each row execute function expert_v11_foundation_private.reject_content_update();

-- This models the trusted checkout confirmation boundary only. It is NOT evidence
-- of a real customer's acceptance and cannot be invoked by the customer or worker.
create function expert_v11_foundation_private.record_v3_checkout_retention(p_intent uuid,p_subject uuid,p_terms text) returns void
language plpgsql set search_path=pg_catalog as $$
declare i record;
begin
 if session_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1'
 or p_terms is distinct from 'saju-v11-retention-20261206' then raise exception 'V3_CHECKOUT_RETENTION_DENIED'; end if;
 select p.* into i from public.purchase_intents p
 join commerce_saju_private.narrative_purchase_scope_v1 s on s.purchase_intent_id=p.id and s.subject_id=p.subject_id
 where p.id=p_intent and p.subject_id=p_subject for update of p;
 if not found or i.status is distinct from 'created' or i.charge_terms_version is null or i.capability_snapshot_hash is null
 or exists(select 1 from public.commerce_payment_attempts a where a.purchase_intent_id=p_intent)
 or exists(select 1 from public.commerce_receipts r where r.purchase_intent_id=p_intent)
 then raise exception 'V3_CHECKOUT_RETENTION_DENIED'; end if;
 insert into expert_v11_foundation_private.v3_checkout_retention(purchase_intent_id,subject_id,terms_revision,charge_terms_version,offer_snapshot_hash,capability_snapshot_hash)
 values(p_intent,p_subject,p_terms,i.charge_terms_version,i.offer_snapshot_hash,i.capability_snapshot_hash)
 on conflict(purchase_intent_id) do nothing;
end $$;
revoke all on function expert_v11_foundation_private.record_v3_checkout_retention(uuid,uuid,text) from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;

alter table expert_v11_foundation_private.v3_retention add column checkout_purchase_intent_id uuid
 references expert_v11_foundation_private.v3_checkout_retention(purchase_intent_id);
-- Derive enrollment from the exact original purchase, not a user-supplied flag.
create function expert_v11_foundation_private.bind_v3_checkout_retention() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare i record;
begin
 if new.spec->>'deliveryVersion' is distinct from 'myeongha-expert-v11-service-delivery-v3' then return new; end if;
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
 if not found then return new; end if; -- Existing purchase: never retroactively enroll.
 if i.valid is not true then raise exception 'V3_CHECKOUT_RETENTION_SCOPE_MISMATCH'; end if;
 insert into expert_v11_foundation_private.v3_retention(job_id,terms_revision,checkout_purchase_intent_id)
 values(new.id,i.terms_revision,i.purchase_intent_id);
 return new;
end $$;
revoke all on function expert_v11_foundation_private.bind_v3_checkout_retention() from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create trigger v3_checkout_retention_bind after insert on expert_v11_foundation_private.job
 for each row execute function expert_v11_foundation_private.bind_v3_checkout_retention();

-- Fixture admin only. Production purchase/terms admission is intentionally not inferred.
create function expert_v11_foundation_private.enroll_v3_retention(p_job uuid,p_terms text) returns void
language plpgsql set search_path=pg_catalog as $$
begin
 if session_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1'
 or p_terms is distinct from 'saju-v11-retention-20261206' then raise exception 'V3_RETENTION_ENROLL_DENIED'; end if;
 perform 1 from expert_v11_foundation_private.job where id=p_job and state='queued'
 and spec->>'deliveryVersion'='myeongha-expert-v11-service-delivery-v3' for update;
 if not found then raise exception 'V3_RETENTION_ENROLL_DENIED'; end if;
 insert into expert_v11_foundation_private.v3_retention(job_id,terms_revision) values(p_job,p_terms) on conflict do nothing;
end $$;
revoke all on function expert_v11_foundation_private.enroll_v3_retention(uuid,text) from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;

-- The ready transition follows original verification/issuance; no extra engine call.
create function expert_v11_foundation_private.finalize_v3_retention() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare p jsonb; t timestamptz:=clock_timestamp();
begin
 if not exists(select 1 from expert_v11_foundation_private.v3_retention where job_id=new.id) then return new; end if;
 select a.issuance into strict p from expert_v11_foundation_private.artifact a
 join expert_v11_foundation_private.v3_archive v on v.job_id=a.job_id and v.state='ready'
 join expert_v11_foundation_private.dispatch d on d.job_id=a.job_id and d.state='settled'
 where a.job_id=new.id;
 if p->'payload'->>'jobId' is distinct from new.id::text
 or p->'payload'->>'manifestHash' is distinct from
 (select manifest_hash from expert_v11_foundation_private.v3_archive where job_id=new.id)
 or p->'payload'->>'version' is distinct from 'myeongha-expert-v11-service-issuance-v3'
 then raise exception 'V3_RETENTION_PROOF_MISSING'; end if;
 update expert_v11_foundation_private.v3_retention set issued_at=t,
 evidence_expires_at=((t at time zone 'Asia/Seoul')+interval '1 month') at time zone 'Asia/Seoul',
 report_expires_at=((t at time zone 'Asia/Seoul')+interval '1 year') at time zone 'Asia/Seoul',
 issuance_proof=p where job_id=new.id and issued_at is null;
 if not found then raise exception 'V3_RETENTION_ALREADY_FINALIZED'; end if;
 return new;
end $$;
revoke all on function expert_v11_foundation_private.finalize_v3_retention() from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create trigger v3_retention_issue after update of state on expert_v11_foundation_private.job
 for each row when(old.state is distinct from 'ready' and new.state='ready')
 execute function expert_v11_foundation_private.finalize_v3_retention();

-- Fixture-only bounded cleanup. Individual scopes are atomic with their deletion markers.
-- Real dispute authority and backup replay must be wired before operational activation.
create function expert_v11_foundation_private.sweep_v3_retention(p_now timestamptz default clock_timestamp(),p_limit integer default 32)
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
   delete from expert_v11_foundation_private.v3_archive where job_id=r.job_id and state='ready';
   get diagnostics n=row_count;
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
revoke all on function expert_v11_foundation_private.sweep_v3_retention(timestamptz,integer) from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;


create table expert_v11_foundation_private.v3_claim_resolution (
 claim_id uuid primary key references public.digital_reading_withdrawal_claims_private_v1(id) on delete cascade,
 resolved_at timestamptz not null default clock_timestamp()
);
alter table expert_v11_foundation_private.v3_claim_resolution enable row level security;
revoke all on expert_v11_foundation_private.v3_claim_resolution from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create function expert_v11_foundation_private.v3_claim_open(p_job uuid) returns boolean
language sql stable set search_path=pg_catalog as $$
 select exists(select 1 from expert_v11_foundation_private.job j
 join public.entitlement_grants g on g.id=j.grant_id and g.subject_id=j.subject_id
 join public.commerce_receipts cr on cr.id=g.source_receipt_id and cr.subject_id=j.subject_id
 join public.digital_reading_withdrawal_claims_private_v1 cl on cl.purchase_intent_id=cr.purchase_intent_id and cl.subject_id=j.subject_id and cl.unit_id=g.id
 where j.id=p_job and not exists(select 1 from expert_v11_foundation_private.v3_claim_resolution x where x.claim_id=cl.id))
$$;
revoke all on function expert_v11_foundation_private.v3_claim_open(uuid) from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;

create table expert_v11_foundation_private.v3_expiry_notice (
 job_id uuid not null references expert_v11_foundation_private.v3_retention(job_id) on delete cascade,
 days_before integer not null check(days_before in (30,7,1)),
 channel text not null check(channel in ('in_app','email_mock')),
 created_at timestamptz not null,
 delivered_at timestamptz,
 primary key(job_id,days_before,channel)
);
alter table expert_v11_foundation_private.v3_expiry_notice enable row level security;
revoke all on expert_v11_foundation_private.v3_expiry_notice from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create policy v3_notice_owner on expert_v11_foundation_private.v3_expiry_notice for select to expert_v11_fixture_api
 using(channel='in_app' and delivered_at is not null and exists(select 1 from expert_v11_foundation_private.job j where j.id=v3_expiry_notice.job_id));
grant select on expert_v11_foundation_private.v3_expiry_notice to expert_v11_fixture_api;
create function expert_v11_foundation_private.v3_notice_eligible(p_job uuid,p_now timestamptz) returns boolean
language sql stable set search_path=pg_catalog as $$
 select exists(select 1 from expert_v11_foundation_private.job j
 join public.subjects u on u.id=j.subject_id and u.auth_user_id=j.user_id
 join public.entitlement_grants g on g.id=j.grant_id and g.subject_id=j.subject_id
 join public.entitlements e on e.subject_id=g.subject_id and e.entitlement_key=g.entitlement_key and e.scope_key_norm=g.scope_key_norm
 join public.commerce_receipts cr on cr.id=g.source_receipt_id and cr.subject_id=j.subject_id
 join expert_v11_foundation_private.v3_retention t on t.job_id=j.id
 where j.id=p_job and j.state='ready' and u.status='active' and u.kind='member'
 and g.status='active' and g.valid_from<=p_now and (g.valid_until is null or g.valid_until>p_now)
 and e.status='active' and (e.effective_valid_until is null or e.effective_valid_until>p_now)
 and cr.verification_status='verified' and t.report_expires_at>p_now and t.report_deleted_at is null
 and (j.consent_id is null or exists(select 1 from expert_v11_foundation_private.pair_consent p
 join public.subjects counterpart on counterpart.id=p.counterpart_subject_id and counterpart.status='active'
 where p.id=j.consent_id and p.revoked_at is null)))
$$;
revoke all on function expert_v11_foundation_private.v3_notice_eligible(uuid,timestamptz) from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;


-- Keep claim receipt and sweep ordering consistent on the exact purchase.
create function expert_v11_foundation_private.v3_claim_lock_purchase() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.purchase_intent_id is not null then
  perform 1 from public.purchase_intents where id=new.purchase_intent_id and subject_id=new.subject_id for update;
 end if;
 return new;
end $$;
revoke all on function expert_v11_foundation_private.v3_claim_lock_purchase() from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create trigger v3_claim_lock_purchase before insert on public.digital_reading_withdrawal_claims_private_v1
 for each row execute function expert_v11_foundation_private.v3_claim_lock_purchase();

create function expert_v11_foundation_private.queue_v3_expiry_notices(p_now timestamptz default clock_timestamp()) returns integer
language plpgsql set search_path=pg_catalog as $$
declare n integer;
begin
 if session_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1' or p_now is null or not isfinite(p_now) then raise exception 'V3_NOTICE_DENIED'; end if;
 insert into expert_v11_foundation_private.v3_expiry_notice(job_id,days_before,channel,created_at)
 select t.job_id,case when t.report_expires_at<=p_now+interval '24 hours' then 1
 when t.report_expires_at<=p_now+interval '168 hours' then 7 else 30 end,c.channel,p_now
 from expert_v11_foundation_private.v3_retention t cross join (values('in_app'),('email_mock')) c(channel)
 where t.report_expires_at<=p_now+interval '720 hours' and expert_v11_foundation_private.v3_notice_eligible(t.job_id,p_now)
 on conflict do nothing;
 get diagnostics n=row_count;return n;
end $$;
revoke all on function expert_v11_foundation_private.queue_v3_expiry_notices(timestamptz) from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create function expert_v11_foundation_private.deliver_v3_expiry_notices(p_now timestamptz default clock_timestamp(),p_limit integer default 128) returns integer
language plpgsql set search_path=pg_catalog as $$
declare n integer;
begin
 if session_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1' or p_now is null or not isfinite(p_now) or p_limit is null or p_limit not between 1 and 256 then raise exception 'V3_NOTICE_DENIED'; end if;
 with candidates as (select q.job_id,q.days_before,q.channel from expert_v11_foundation_private.v3_expiry_notice q
 join expert_v11_foundation_private.v3_retention t on t.job_id=q.job_id
 where q.delivered_at is null and expert_v11_foundation_private.v3_notice_eligible(q.job_id,p_now)
 and q.days_before=case when t.report_expires_at<=p_now+interval '24 hours' then 1 when t.report_expires_at<=p_now+interval '168 hours' then 7 else 30 end
 order by q.created_at,q.job_id,q.days_before,q.channel limit p_limit for update of q skip locked)
 update expert_v11_foundation_private.v3_expiry_notice q set delivered_at=p_now
 from candidates c where (q.job_id,q.days_before,q.channel)=(c.job_id,c.days_before,c.channel);
 get diagnostics n=row_count;return n;
end $$;
revoke all on function expert_v11_foundation_private.deliver_v3_expiry_notices(timestamptz,integer) from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;


-- Exact narrative claim receipt; separate from the historical standard-reader claim admission.
-- Isolated operator supplies the existing verified member and server-computed idempotency evidence.
create function expert_v11_foundation_private.receive_v3_claim(p_job uuid,p_subject uuid,p_reason text,p_hmac text,p_hash text) returns uuid
language plpgsql set search_path=pg_catalog as $$
declare p_intent uuid; p_grant uuid; claim uuid;
begin
 if session_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1' then raise exception 'V3_CLAIM_DENIED'; end if;
 select cr.purchase_intent_id,g.id into strict p_intent,p_grant
 from expert_v11_foundation_private.job j
 join public.subjects u on u.id=j.subject_id and u.auth_user_id=j.user_id and u.kind='member' and u.status='active'
 join public.entitlement_grants g on g.id=j.grant_id and g.subject_id=j.subject_id
 join public.commerce_receipts cr on cr.id=g.source_receipt_id and cr.subject_id=j.subject_id and cr.verification_status in ('verified','revoked')
 join commerce_saju_private.narrative_purchase_scope_v1 s on s.purchase_intent_id=cr.purchase_intent_id and s.subject_id=j.subject_id and s.reading_id=j.reading_id
 where j.id=p_job and j.subject_id=p_subject;
 insert into public.digital_reading_withdrawal_claims_private_v1(subject_id,purchase_intent_id,unit_id,reason_code,idempotency_hmac,request_hash)
 values(p_subject,p_intent,p_grant,p_reason,p_hmac,p_hash) on conflict(subject_id,idempotency_hmac) do nothing returning id into claim;
 if claim is null then
  select id into strict claim from public.digital_reading_withdrawal_claims_private_v1
   where subject_id=p_subject and purchase_intent_id=p_intent and unit_id=p_grant and reason_code=p_reason and idempotency_hmac=p_hmac and request_hash=p_hash;
 end if;
 return claim;
end $$;
revoke all on function expert_v11_foundation_private.receive_v3_claim(uuid,uuid,text,text,text) from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;
create function expert_v11_foundation_private.resolve_v3_claim(p_job uuid,p_claim uuid) returns void
language plpgsql set search_path=pg_catalog as $$
begin
 if session_user<>'postgres' or current_database()<>'myeongha_saju_sandbox_v1' then raise exception 'V3_CLAIM_DENIED'; end if;
 perform 1 from expert_v11_foundation_private.job j join public.entitlement_grants g on g.id=j.grant_id and g.subject_id=j.subject_id
 join public.commerce_receipts cr on cr.id=g.source_receipt_id and cr.subject_id=j.subject_id
 join public.digital_reading_withdrawal_claims_private_v1 cl on cl.purchase_intent_id=cr.purchase_intent_id and cl.subject_id=j.subject_id and cl.unit_id=g.id
 join public.purchase_intents pi on pi.id=cr.purchase_intent_id and pi.subject_id=j.subject_id
 where j.id=p_job and cl.id=p_claim for update of pi;
 if not found then raise exception 'V3_CLAIM_SCOPE_INVALID'; end if;
 insert into expert_v11_foundation_private.v3_claim_resolution(claim_id) values(p_claim) on conflict do nothing;
end $$;
revoke all on function expert_v11_foundation_private.resolve_v3_claim(uuid,uuid) from public,anon,authenticated,service_role,myeongha_api_executor,expert_v11_fixture_api,expert_v11_fixture_worker;

commit;
