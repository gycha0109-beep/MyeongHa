begin;

create unique index entitlement_grants_id_subject_narrative_fk_v1
  on public.entitlement_grants(id, subject_id);

create table public.saju_narrative_generation_jobs_v1 (
  job_id uuid primary key,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  report_id uuid not null,
  source_reading_id uuid not null,
  originating_entitlement_grant_id uuid not null,
  target_kind text not null,
  chapter_id text null,
  source_payload_hash text not null,
  edition_ref text not null,
  narrator_policy_ref text not null,
  prompt_version text not null,
  validator_version text not null,
  idempotency_key text not null,
  status text not null,
  attempt integer not null default 0,
  lease_until timestamptz null,
  budget_reservation_ref text not null,
  provider text null,
  model text null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cached_input_tokens integer not null default 0,
  cost_currency text null,
  cost_amount_minor bigint null,
  cost_price_version text null,
  failure_code text null,
  created_at timestamptz not null default pg_catalog.transaction_timestamp(),
  updated_at timestamptz not null default pg_catalog.transaction_timestamp(),
  constraint saju_narrative_jobs_target_shape_v1
    check (
      (target_kind = 'base' and chapter_id is null)
      or (target_kind = 'chapter' and chapter_id is not null and chapter_id <> '')
    ),
  constraint saju_narrative_jobs_status_v1
    check (status in (
      'waiting_source', 'queued', 'leased', 'generating', 'validating',
      'ready', 'retryable_failed', 'held', 'terminal_failed', 'revoked', 'deleted'
    )),
  constraint saju_narrative_jobs_attempt_v1 check (attempt >= 0),
  constraint saju_narrative_jobs_tokens_v1
    check (input_tokens >= 0 and output_tokens >= 0 and cached_input_tokens >= 0),
  constraint saju_narrative_jobs_cost_v1
    check (cost_amount_minor is null or cost_amount_minor >= 0),
  constraint saju_narrative_jobs_idempotency_v1 unique (subject_id, idempotency_key),
  constraint saju_narrative_jobs_job_subject_unique_v1 unique (job_id, subject_id),
  constraint saju_narrative_jobs_grant_subject_fk_v1
    foreign key (originating_entitlement_grant_id, subject_id)
    references public.entitlement_grants(id, subject_id) on delete cascade
);

create table public.saju_narrative_artifacts_v1 (
  artifact_id uuid primary key,
  job_id uuid not null unique,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  report_id uuid not null,
  source_reading_id uuid not null,
  originating_entitlement_grant_id uuid not null,
  target_kind text not null,
  chapter_id text null,
  generation_revision integer not null,
  edition_ref text not null,
  source_payload_hash text not null,
  narrative_content_hash text not null,
  crypto_version text not null,
  key_ref text null,
  body_nonce bytea null,
  body_auth_tag bytea null,
  body_ciphertext bytea null,
  metadata_jsonb jsonb not null,
  status text not null default 'ready',
  created_at timestamptz not null default pg_catalog.transaction_timestamp(),
  revoked_at timestamptz null,
  deleted_at timestamptz null,
  constraint saju_narrative_artifacts_target_shape_v1
    check (
      (target_kind = 'base' and chapter_id is null)
      or (target_kind = 'chapter' and chapter_id is not null and chapter_id <> '')
    ),
  constraint saju_narrative_artifacts_status_v1
    check (status in ('ready', 'revoked', 'deleted')),
  constraint saju_narrative_artifacts_revision_v1 check (generation_revision > 0),
  constraint saju_narrative_artifacts_cipher_shape_v1
    check (
      (status in ('ready', 'revoked')
        and key_ref is not null
        and body_nonce is not null and octet_length(body_nonce) = 12
        and body_auth_tag is not null and octet_length(body_auth_tag) = 16
        and body_ciphertext is not null and octet_length(body_ciphertext) > 0)
      or
      (status = 'deleted'
        and key_ref is null and body_nonce is null
        and body_auth_tag is null and body_ciphertext is null)
    ),
  constraint saju_narrative_artifacts_metadata_no_body_v1
    check (
      not (metadata_jsonb ? 'validatedSections')
      and not (metadata_jsonb ? 'paragraphs')
      and not (metadata_jsonb ? 'body')
    ),
  constraint saju_narrative_artifacts_job_subject_fk_v1
    foreign key (job_id, subject_id)
    references public.saju_narrative_generation_jobs_v1(job_id, subject_id) on delete cascade,
  constraint saju_narrative_artifacts_grant_subject_fk_v1
    foreign key (originating_entitlement_grant_id, subject_id)
    references public.entitlement_grants(id, subject_id) on delete cascade
);

create unique index saju_narrative_artifacts_source_revision_v1
  on public.saju_narrative_artifacts_v1 (
    subject_id, source_reading_id, target_kind,
    (coalesce(chapter_id, '__BASE__')),
    source_payload_hash, edition_ref, generation_revision
  );

create index saju_narrative_jobs_subject_status_v1
  on public.saju_narrative_generation_jobs_v1(subject_id, status, created_at desc);

create index saju_narrative_artifacts_subject_reading_v1
  on public.saju_narrative_artifacts_v1(subject_id, source_reading_id, status, created_at desc);

alter table public.saju_narrative_generation_jobs_v1 enable row level security;
alter table public.saju_narrative_artifacts_v1 enable row level security;

create policy saju_narrative_jobs_subject_select_v1
  on public.saju_narrative_generation_jobs_v1
  for select to myeongha_api_executor
  using (subject_id = public.current_myeongha_subject_id());

create policy saju_narrative_jobs_subject_insert_v1
  on public.saju_narrative_generation_jobs_v1
  for insert to myeongha_api_executor
  with check (subject_id = public.current_myeongha_subject_id());

create policy saju_narrative_jobs_subject_update_v1
  on public.saju_narrative_generation_jobs_v1
  for update to myeongha_api_executor
  using (subject_id = public.current_myeongha_subject_id())
  with check (subject_id = public.current_myeongha_subject_id());

create policy saju_narrative_artifacts_subject_select_v1
  on public.saju_narrative_artifacts_v1
  for select to myeongha_api_executor
  using (subject_id = public.current_myeongha_subject_id());

create policy saju_narrative_artifacts_subject_insert_v1
  on public.saju_narrative_artifacts_v1
  for insert to myeongha_api_executor
  with check (subject_id = public.current_myeongha_subject_id());

create policy saju_narrative_artifacts_subject_update_v1
  on public.saju_narrative_artifacts_v1
  for update to myeongha_api_executor
  using (subject_id = public.current_myeongha_subject_id())
  with check (subject_id = public.current_myeongha_subject_id());

revoke all on public.saju_narrative_generation_jobs_v1
  from public, anon, authenticated, service_role;
revoke all on public.saju_narrative_artifacts_v1
  from public, anon, authenticated, service_role;

grant select, insert, update on public.saju_narrative_generation_jobs_v1
  to myeongha_api_executor;
grant select, insert, update on public.saju_narrative_artifacts_v1
  to myeongha_api_executor;

comment on table public.saju_narrative_generation_jobs_v1 is
  'Independent post-issuance narrative generation jobs; no engine re-issuance on model failure.';
comment on table public.saju_narrative_artifacts_v1 is
  'Encrypted standalone narrative artifacts bound to an existing record-scoped entitlement grant.';
comment on column public.saju_narrative_artifacts_v1.metadata_jsonb is
  'Non-body provenance and usage metadata only. Narrative sections are stored exclusively in authenticated ciphertext.';
comment on column public.saju_narrative_artifacts_v1.originating_entitlement_grant_id is
  'Reference to the existing Commerce entitlement_grants authority; no parallel entitlement ledger is created.';

commit;
