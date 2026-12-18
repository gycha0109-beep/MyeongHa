-- Apply only after the pilot base migration. This creates no login or grants.
begin;
alter table saju_family_pilot_private.invites
 add column source_request_hash text check (source_request_hash ~ '^[a-f0-9]{64}$'),
 add column source_build_reserved_at timestamptz,
 add column source_prepared_hash text check (source_prepared_hash ~ '^[a-f0-9]{64}$'),
 add column source_native_hash text check (source_native_hash ~ '^[a-f0-9]{64}$'),
 add column source_proof_expires_at timestamptz,
 add constraint family_source_build_complete check (
   (source_request_hash is null) = (source_build_reserved_at is null)
 ),
 add constraint family_source_proof_complete check (
   (source_prepared_hash is null and source_native_hash is null and source_proof_expires_at is null) or
   (source_build_reserved_at is not null and source_prepared_hash is not null
     and source_native_hash is not null and source_proof_expires_at is not null)
 );
create function public.internal_saju_family_pilot_reserve_source_v1(
 p_reading uuid,p_attempt uuid,p_subject uuid,p_birth uuid,p_product text,p_request_hash text
) returns boolean language plpgsql security definer set search_path = ''
as $$
begin
 update saju_family_pilot_private.invites i
 set source_request_hash=p_request_hash,source_build_reserved_at=statement_timestamp()
 where i.reading_id=p_reading and i.attempt_id=p_attempt and i.subject_id=p_subject
   and i.birth_revision_id=p_birth and i.product_id=p_product
   and i.phase='generating' and i.revoked_at is null and i.source_request_hash is null
   and p_request_hash ~ '^[a-f0-9]{64}$'
   and i.redeem_until>statement_timestamp()
   and i.attempt_at>=statement_timestamp()-interval '10 minutes'
   and exists (select 1 from public.subjects s where s.id=p_subject
     and s.kind='member' and s.status='active' and s.merged_into_subject_id is null for share)
   and exists (select 1 from public.birth_profiles b where b.subject_id=p_subject
     and b.profile_kind='self' and b.current_revision_id=p_birth and b.archived_at is null for share);
 return found;
end; $$;
revoke all on function public.internal_saju_family_pilot_reserve_source_v1(uuid,uuid,uuid,uuid,text,text)
 from public,anon,authenticated,service_role,myeongha_api_executor;
create function public.internal_saju_family_pilot_reserve_engine_proof_v1(
 p_reading uuid,p_attempt uuid,p_subject uuid,p_birth uuid,p_product text,p_request_hash text,
 p_prepared_hash text,p_native_hash text,p_expires timestamptz
) returns boolean language plpgsql security definer set search_path = ''
as $$
begin
 update saju_family_pilot_private.invites i
 set source_prepared_hash=p_prepared_hash,source_native_hash=p_native_hash,source_proof_expires_at=p_expires
 where i.reading_id=p_reading and i.attempt_id=p_attempt and i.subject_id=p_subject
   and i.birth_revision_id=p_birth and i.product_id=p_product and i.source_request_hash=p_request_hash
   and i.phase='generating' and i.revoked_at is null and i.source_prepared_hash is null
   and p_prepared_hash ~ '^[a-f0-9]{64}$' and p_native_hash ~ '^[a-f0-9]{64}$'
   and i.redeem_until>statement_timestamp()
   and i.attempt_at>=statement_timestamp()-interval '10 minutes'
   and p_expires>statement_timestamp() and p_expires<=i.attempt_at+interval '10 minutes'
   and exists (select 1 from public.subjects s where s.id=p_subject
     and s.kind='member' and s.status='active' and s.merged_into_subject_id is null for share)
   and exists (select 1 from public.birth_profiles b where b.subject_id=p_subject
     and b.profile_kind='self' and b.current_revision_id=p_birth and b.archived_at is null for share);
 return found;
end; $$;
revoke all on function public.internal_saju_family_pilot_reserve_engine_proof_v1(uuid,uuid,uuid,uuid,text,text,text,text,timestamptz)
 from public,anon,authenticated,service_role,myeongha_api_executor;
commit;
