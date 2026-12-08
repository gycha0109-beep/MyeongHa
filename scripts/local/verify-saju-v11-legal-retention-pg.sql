\set ON_ERROR_STOP on
begin;
do $test$
declare y record;m record;cl uuid;deadline timestamptz;claim_deadline timestamptz;purchase_count bigint;receipt_count bigint;
begin
 select b.* into strict y from commerce_saju_private.approved_component_reading_v1 b join commerce_saju_private.temporal_retention_v1 t on t.reading_id=b.reading_id where b.component='year';
 select b.* into strict m from commerce_saju_private.approved_component_reading_v1 b join commerce_saju_private.temporal_retention_v1 t on t.reading_id=b.reading_id where b.component='month';
 if (select count(*) from commerce_saju_private.v11_retention_notice_v1 where acknowledged_at>=presented_at)<>2 then raise exception 'ACK_COUNT';end if;
 -- The legacy fixture uses transaction_timestamp for attempt.created_at; the insertion trigger, exercised before acknowledgement in the fixture, proves actual order.
 select count(*) into purchase_count from public.purchase_intents;select count(*) into receipt_count from public.commerce_receipts;
 insert into public.digital_reading_withdrawal_claims_private_v1(subject_id,purchase_intent_id,unit_id,reason_code,idempotency_hmac,request_hash)
 values(m.subject_id,m.purchase_intent_id,m.entitlement_grant_id,'other','hmac-sha256:k1:'||repeat('c',64),'sha256:v1:'||repeat('d',64)) returning id into cl;
 if not commerce_saju_private.v11_enrolled_claim_v1(m.purchase_intent_id,m.subject_id,m.entitlement_grant_id) or commerce_saju_private.v11_enrolled_claim_v1(m.purchase_intent_id,m.subject_id,gen_random_uuid()) then raise exception 'CLAIM_SCOPE';end if;
 select min(commerce_saju_private.v11_legal_deadline_v1(purchase_intent_id)) into deadline from commerce_saju_private.v11_retention_notice_v1;
 if deadline is null or commerce_saju_private.purge_v11_notice_evidence_v1(deadline-interval '1 millisecond')<>0 then raise exception 'EARLY_LEGAL_PURGE';end if;
 select max(commerce_saju_private.v11_legal_deadline_v1(purchase_intent_id)) into deadline from commerce_saju_private.v11_retention_notice_v1;
 if commerce_saju_private.purge_v11_notice_evidence_v1(deadline)<>1 or not exists(select 1 from commerce_saju_private.v11_retention_notice_v1 where purchase_intent_id=m.purchase_intent_id) then raise exception 'LEGAL_HOLD';end if;
 if commerce_saju_private.purge_v11_resolved_claims_v1(deadline)<>0 then raise exception 'OPEN_CLAIM_PURGE';end if;
 insert into expert_v11_foundation_private.v3_claim_resolution(claim_id) values(cl);
 select ((greatest(c.received_at,r.resolved_at) at time zone 'Asia/Seoul')+interval '3 years') at time zone 'Asia/Seoul' into claim_deadline from public.digital_reading_withdrawal_claims_private_v1 c join expert_v11_foundation_private.v3_claim_resolution r on r.claim_id=c.id where c.id=cl;
 if commerce_saju_private.purge_v11_resolved_claims_v1(claim_deadline-interval '1 millisecond')<>0 then raise exception 'EARLY_CLAIM_PURGE';end if;
 if commerce_saju_private.purge_v11_resolved_claims_v1(claim_deadline)<>1 or commerce_saju_private.purge_v11_resolved_claims_v1(claim_deadline)<>0 then raise exception 'CLAIM_PURGE';end if;
 if commerce_saju_private.purge_v11_notice_evidence_v1(deadline)<>1 or commerce_saju_private.purge_v11_notice_evidence_v1(deadline)<>0 then raise exception 'NOTICE_PURGE';end if;
 if (select count(*) from public.purchase_intents)<>purchase_count or (select count(*) from public.commerce_receipts)<>receipt_count then raise exception 'FINANCIAL_EVIDENCE_CHANGED';end if;
 if has_function_privilege('myeongha_api_executor','commerce_saju_private.purge_v11_resolved_claims_v1(timestamptz,integer)','EXECUTE') then raise exception 'PURGE_PRIVILEGE';end if;
 raise notice 'V11_LEGAL_RETENTION_PASS';
end
$test$;
set constraints all immediate;
rollback;