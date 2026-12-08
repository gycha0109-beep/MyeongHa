\set ON_ERROR_STOP on
begin;
do $test$
declare y record; m record; old record; claim uuid; r record; meta jsonb; days integer; at_time timestamptz; before_hash text; before_body jsonb; before_proof jsonb;
begin
 select b.*,u.auth_user_id into strict y from commerce_saju_private.approved_component_reading_v1 b
 join commerce_saju_private.temporal_retention_v1 t on t.reading_id=b.reading_id join public.subjects u on u.id=b.subject_id where b.component='year';
 select b.*,u.auth_user_id into strict m from commerce_saju_private.approved_component_reading_v1 b
 join commerce_saju_private.temporal_retention_v1 t on t.reading_id=b.reading_id join public.subjects u on u.id=b.subject_id where b.component='month';
 select b.* into strict old from commerce_saju_private.approved_component_reading_v1 b
 join public.entitlement_grants g on g.id=b.entitlement_grant_id and g.status='active'
 where b.component='year' and not exists(select 1 from commerce_saju_private.temporal_retention_v1 t where t.reading_id=b.reading_id) limit 1;
 perform public.begin_member_subject_context_v1(y.auth_user_id);
 meta:=public.qry_temporal_retention_v1(y.subject_id,y.reading_id);
 if meta->>'state' is distinct from 'active' or meta->>'component' is distinct from 'year' then raise exception 'TEMPORAL_METADATA_ACTIVE'; end if;
 if (select count(*) from commerce_saju_private.temporal_retention_v1 where evidence_expires_at=((issued_at at time zone 'Asia/Seoul')+interval '1 month') at time zone 'Asia/Seoul' and report_expires_at=((issued_at at time zone 'Asia/Seoul')+interval '1 year') at time zone 'Asia/Seoul')<>2 then raise exception 'TEMPORAL_CALENDAR'; end if;
 if public.qry_temporal_retention_v1(old.subject_id,old.reading_id)->>'state' is distinct from 'legacy' then raise exception 'TEMPORAL_LEGACY'; end if;
 begin
  perform commerce_saju_private.record_temporal_checkout_retention_v1(old.purchase_intent_id,old.subject_id,'saju-v11-retention-20261206');
  raise exception 'LATE_ADMISSION_ACCEPTED';
 exception when raise_exception then if sqlerrm<>'TEMPORAL_CHECKOUT_DENIED' then raise; end if; end;
 foreach days in array array[30,7,1] loop
  select max(report_expires_at)-make_interval(days=>days) into at_time from commerce_saju_private.temporal_retention_v1;
  select * into r from commerce_saju_private.tick_temporal_expiry_notices_v1(at_time);
  if r.queued<>4 or r.delivered<>4 then raise exception 'TEMPORAL_NOTICE_COUNT_%',days; end if;
  select * into r from commerce_saju_private.tick_temporal_expiry_notices_v1(at_time);
  if r.queued<>0 or r.delivered<>0 then raise exception 'TEMPORAL_NOTICE_DUPLICATE'; end if;
 end loop;
 if public.qry_temporal_retention_v1(y.subject_id,y.reading_id)->'notices' is distinct from '[30,7,1]'::jsonb then raise exception 'TEMPORAL_NOTICE_METADATA'; end if;
 begin
  update commerce_saju_private.temporal_retention_v1 set issued_at=statement_timestamp()-interval '2 years',evidence_expires_at=statement_timestamp()-interval '23 months',report_expires_at=statement_timestamp() where reading_id=y.reading_id;
  if exists(select 1 from public.qry_approved_saju_component_record_v1(y.subject_id,y.reading_id,null,true)) or public.qry_temporal_retention_v1(y.subject_id,y.reading_id)->>'state' is distinct from 'expired' then raise exception 'TEMPORAL_DEADLINE_BEFORE_SWEEP'; end if;
  raise sqlstate 'ZX001' using message='restore isolated test deadline';
 exception when sqlstate 'ZX001' then null; end;
 select response_hash,response_snapshot_jsonb into before_hash,before_body from public.reading_refs where reading_id=y.reading_id;
 select proof_envelope into before_proof from commerce_saju_private.approved_source_issue_proofs_v1 where reading_id=y.reading_id;
 insert into public.digital_reading_withdrawal_claims_private_v1(subject_id,purchase_intent_id,unit_id,reason_code,idempotency_hmac,request_hash)
 values(m.subject_id,m.purchase_intent_id,m.entitlement_grant_id,'other','hmac-sha256:k1:'||repeat('a',64),'sha256:v1:'||repeat('b',64)) returning id into claim;
 select * into r from commerce_saju_private.sweep_temporal_retention_v1((select max(evidence_expires_at) from commerce_saju_private.temporal_retention_v1));
 if r.evidence_count<>1 or r.report_count<>0 then raise exception 'TEMPORAL_EVIDENCE_HOLD'; end if;
 if (select proof_envelope from commerce_saju_private.approved_source_issue_proofs_v1 where reading_id=y.reading_id) is distinct from before_proof-'readerSource' then raise exception 'TEMPORAL_MINIMAL_PROOF'; end if;
 if (select response_snapshot_jsonb from public.reading_refs where reading_id=y.reading_id) is distinct from before_body then raise exception 'TEMPORAL_BODY_CHANGED'; end if;
 if not exists(select 1 from public.qry_approved_saju_component_record_v1(y.subject_id,y.reading_id,null,true) where response_snapshot_jsonb=before_body) then raise exception 'TEMPORAL_BODY_AFTER_EVIDENCE'; end if;
 if public.qry_temporal_retention_v1(y.subject_id,y.reading_id)->>'evidenceDeleted' is distinct from 'true' then raise exception 'TEMPORAL_EVIDENCE_MARKER'; end if;
 select * into r from commerce_saju_private.sweep_temporal_retention_v1((select max(report_expires_at) from commerce_saju_private.temporal_retention_v1));
 if r.report_count<>1 or r.evidence_count<>0 then raise exception 'TEMPORAL_REPORT_HOLD'; end if;
 if exists(select 1 from public.qry_approved_saju_component_record_v1(y.subject_id,y.reading_id,null,true)) or public.qry_approved_saju_source_issue_proof_v1(y.subject_id,y.reading_id) is not null then raise exception 'TEMPORAL_EXPIRED_BODY_LEAK'; end if;
 if public.qry_temporal_retention_v1(y.subject_id,y.reading_id)->>'state' is distinct from 'expired' then raise exception 'TEMPORAL_EXPIRED_METADATA'; end if;
 if not exists(select 1 from public.reading_refs where reading_id=y.reading_id and response_hash=before_hash and response_snapshot_jsonb='{}'::jsonb) then raise exception 'TEMPORAL_REPORT_NOT_REDACTED'; end if;
 if not exists(select 1 from public.qry_approved_saju_purchase_readings_v1(y.subject_id,y.purchase_intent_id) where reading_id=y.reading_id) then raise exception 'TEMPORAL_PURCHASE_METADATA_LOST'; end if;
 if not exists(select 1 from public.qry_approved_saju_component_record_v1(old.subject_id,old.reading_id,null,true)) then raise exception 'TEMPORAL_LEGACY_CHANGED'; end if;
 insert into expert_v11_foundation_private.v3_claim_resolution(claim_id) values(claim);
 select * into r from commerce_saju_private.sweep_temporal_retention_v1((select max(report_expires_at) from commerce_saju_private.temporal_retention_v1));
 if r.report_count<>1 or r.evidence_count<>1 then raise exception 'TEMPORAL_CLAIM_RELEASE'; end if;
 select * into r from commerce_saju_private.sweep_temporal_retention_v1((select max(report_expires_at) from commerce_saju_private.temporal_retention_v1));
 if r.report_count<>0 or r.evidence_count<>0 then raise exception 'TEMPORAL_REPEAT'; end if;
 if has_function_privilege('myeongha_approved_saju_pair_reader_executor','commerce_saju_private.sweep_temporal_retention_v1(timestamptz,integer)','EXECUTE') then raise exception 'TEMPORAL_SWEEP_PRIVILEGE'; end if;
 raise notice 'TEMPORAL_RETENTION_DB_PASS';
end
$test$;
set constraints all immediate;
rollback;
