-- Review-only additive candidate. Run only after the pilot base and native reservation migrations.
-- Explicit allowlist: only an operator can bind a release ref to a single invite.
begin;
alter table saju_family_pilot_private.invites
 add column release_ref text unique check (release_ref ~ '^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$'),
 add column release_proof_hash text check (release_proof_hash ~ '^[a-f0-9]{64}$'),
 add column release_consumed_at timestamptz,
 add constraint family_pilot_release_receipt_complete check (
   (release_proof_hash is null and release_consumed_at is null) or
   (release_ref is not null and release_proof_hash is not null and release_consumed_at is not null)
 );
create function public.internal_saju_family_pilot_consume_release_v1(
 p_subject uuid,p_reading uuid,p_attempt uuid,p_birth uuid,p_product text,
 p_release_ref text,p_engine_proof_hash text,p_proof_expires_at timestamptz
) returns timestamptz language sql security definer set search_path = ''
as $$
 update saju_family_pilot_private.invites i
 set release_proof_hash=p_engine_proof_hash,release_consumed_at=statement_timestamp()
 where i.subject_id=p_subject and i.reading_id=p_reading and i.attempt_id=p_attempt
   and i.birth_revision_id=p_birth and i.product_id=p_product and i.release_ref=p_release_ref
   and i.phase='generating' and i.revoked_at is null and i.release_consumed_at is null
   and p_engine_proof_hash ~ '^[a-f0-9]{64}$'
   and i.redeem_until>statement_timestamp()
   and i.attempt_at>=statement_timestamp()-interval '10 minutes'
   and i.source_prepared_hash is not null and i.source_native_hash is not null
   and i.source_proof_expires_at=p_proof_expires_at
   and p_proof_expires_at>statement_timestamp()
   and p_proof_expires_at<=statement_timestamp()+interval '10 minutes'
   and exists (select 1 from public.subjects s where s.id=p_subject
     and s.kind='member' and s.status='active' and s.merged_into_subject_id is null for share)
   and exists (select 1 from public.birth_profiles b where b.subject_id=p_subject
     and b.profile_kind='self' and b.current_revision_id=p_birth and b.archived_at is null for share)
 returning least(i.redeem_until,p_proof_expires_at,i.attempt_at+interval '10 minutes')
$$;
revoke all on function public.internal_saju_family_pilot_consume_release_v1(uuid,uuid,uuid,uuid,text,text,text,timestamptz)
 from public,anon,authenticated,service_role,myeongha_api_executor;
-- Publishing requires prior authorization from the independent release role.
-- Replace under the same transaction; existing restricted function ACLs stay intact.
create or replace function public.internal_saju_family_pilot_finish_v1(
 p_reading uuid,p_attempt uuid,p_hash text,p_ciphertext bytea
) returns boolean language plpgsql security definer set search_path = ''
as $$
begin
 update saju_family_pilot_private.invites i set phase='ready',source_hash=p_hash,ciphertext=p_ciphertext
 where i.reading_id=p_reading and i.attempt_id=p_attempt and i.phase='generating'
   and i.revoked_at is null and p_hash ~ '^[a-f0-9]{64}$' and octet_length(p_ciphertext) between 1 and 1400000
   and i.release_ref is not null and i.release_proof_hash is not null and i.release_consumed_at>=i.attempt_at
   and i.redeem_until>statement_timestamp()
   and i.attempt_at>=statement_timestamp()-interval '10 minutes'
   and exists (select 1 from public.subjects s where s.id=i.subject_id
     and s.kind='member' and s.status='active' and s.merged_into_subject_id is null for share)
   and exists (select 1 from public.birth_profiles b where b.subject_id=i.subject_id
     and b.profile_kind='self' and b.current_revision_id=i.birth_revision_id and b.archived_at is null for share);
 return found;
end; $$;
revoke all on function public.internal_saju_family_pilot_finish_v1(uuid,uuid,text,bytea)
 from public,anon,authenticated,service_role,myeongha_api_executor;
-- Deployment grants EXECUTE only to the scoped release consumer, not the web,
-- engine, or generation job. No CREATE ROLE or grants to existing users here.
commit;
