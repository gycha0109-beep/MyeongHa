import type { PostgresSubjectPoolV1 } from './postgres-subject-execution.js';
import { executePostgresSubjectTransactionV1 } from './postgres-subject-execution.js';
import { createProductionRequestIdentityVerifierV1 } from './production-request-identity-verifier.js';
import {
  parseProductionUserDataRuntimeConfigV1,
  type ProductionUserDataRuntimeEnvV1,
} from './production-user-data-runtime-config.js';
import type { VerifiedSubjectIdentityEvidenceV1 } from './subject-identity-resolver.js';
import {
  PostgresSajuNarrativeArtifactRepositoryV1,
  type SajuNarrativeSqlClientV1,
} from './saju-narrative-persistence-v1.js';
import { createSajuNarrativeGrantResolverV1 } from './saju-narrative-grant-resolver-v1.js';
import { readSajuNarrativeArtifactV1 } from './saju-narrative-reader-v1.js';
import { createSajuNarrativeEnvironmentKeyProviderV1 } from './saju-narrative-keyring-v1.js';
import type { SajuNarrativeArtifactKeyProviderV1 } from './saju-narrative-artifact-crypto-v1.js';
import {
  handleSajuNarrativeServiceHttpV1,
  type SajuNarrativeServiceGenerationPortV1,
} from './saju-narrative-service-http-v1.js';
import { SAJU_NARRATIVE_RELEASE_GATE_V1 } from './saju-narrative-generation-v1.js';
import type { SajuNarrativeTargetDraft } from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';

function verifiedEvidence(value: unknown): value is VerifiedSubjectIdentityEvidenceV1 {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (record.kind === 'member' && typeof record.verifiedAuthUserId === 'string') ||
    (record.kind === 'guest' && typeof record.verifiedGuestTokenHash === 'string');
}

export function createProductionSajuNarrativeApiRuntimeV1(input: Readonly<{
  env: ProductionUserDataRuntimeEnvV1;
  pool: PostgresSubjectPoolV1 | (() => PostgresSubjectPoolV1);
  generation?: SajuNarrativeServiceGenerationPortV1;
  checkout?: import('./saju-narrative-service-http-v1.js').NarrativeCheckoutPortV1;
  zeroCheckout?: import('./saju-narrative-service-http-v1.js').NarrativeCheckoutPortV1;
  zeroCheckoutProducts?: () => Promise<readonly string[]>;
  keyProvider?: SajuNarrativeArtifactKeyProviderV1;
}>) {
  const getPool = () => typeof input.pool === 'function' ? input.pool() : input.pool;
  const config = parseProductionUserDataRuntimeConfigV1(input.env);
  const productionIdentityVerifier = createProductionRequestIdentityVerifierV1({ config });
  const identityVerifier = Object.freeze({
    async verifyRequestIdentity(request: Request) {
      return await productionIdentityVerifier.verifyRequestIdentity(request);
    },
  });
  const keyProvider = input.keyProvider ?? createSajuNarrativeEnvironmentKeyProviderV1(input.env);

  const reader = Object.freeze({
    async read(request: Readonly<{
      identityEvidence: unknown;
      readingId: string;
      specialtyId: import('../../../packages/domain/src/index.js').SajuNarrativeSpecialtyIdV1;
      target: SajuNarrativeTargetDraft;
    }>) {
      if (!verifiedEvidence(request.identityEvidence)) return { state: 'not_found' as const };
      return executePostgresSubjectTransactionV1({
        pool: getPool(),
        verifiedEvidence: request.identityEvidence,
        execute: async ({ client, resolvedSubject }) => {
          const sql = client as SajuNarrativeSqlClientV1;
          const grants = createSajuNarrativeGrantResolverV1({
            sql,
            resolveExistingBaseGrant: async ({ subjectId, readingId, specialtyId, originatingGrantId }) => {
              if (originatingGrantId === undefined) return null;
              const legacy = await sql.query<{ grant_id: string }>(
                `select grant_id::text as grant_id
                 from public.qry_saju_narrative_current_legacy_specialty_grant_v1(
                   $1::uuid, $2::uuid, $3::text, $4::uuid
                 )
                 limit 1`,
                [subjectId, readingId, specialtyId, originatingGrantId],
              );
              const legacyGrantId = legacy.rows[0]?.grant_id;
              if (typeof legacyGrantId === 'string') {
                return Object.freeze({ grantId: legacyGrantId, source: 'existing_approved_saju_grant' as const });
              }
              const product = await sql.query<{ grant_id: string }>(
                `select grant_id::text as grant_id
                 from public.qry_saju_narrative_current_product_base_grant_v1(
                   $1::uuid, $2::uuid, $3::text, $4::uuid
                 )
                 limit 1`,
                [subjectId, readingId, specialtyId, originatingGrantId],
              );
              const productGrantId = product.rows[0]?.grant_id;
              return typeof productGrantId === 'string'
                ? Object.freeze({ grantId: productGrantId, source: 'existing_entitlement_grant' as const })
                : null;
            },
          });
          const repository = new PostgresSajuNarrativeArtifactRepositoryV1(sql);
          return readSajuNarrativeArtifactV1({
            subjectId: resolvedSubject.subjectId,
            readingId: request.readingId,
            specialtyId: request.specialtyId,
            target: request.target,
            grants,
            repository,
            keyProvider,
          });
        },
      });
    },
  });

  const jobs = Object.freeze({
    async read(request: Readonly<{ identityEvidence: unknown; jobId: string }>) {
      if (!verifiedEvidence(request.identityEvidence)) return { state: 'not_found' as const };
      return executePostgresSubjectTransactionV1({
        pool: getPool(),
        verifiedEvidence: request.identityEvidence,
        execute: async ({ client, resolvedSubject }) => {
          const result = await client.query<{
            job_id: string;
            status: string;
            attempt: number;
            failure_code: string | null;
            artifact_id: string | null;
          }>(
            `select j.job_id::text, j.status, j.attempt, j.failure_code,
                    (select a.artifact_id::text
                     from public.saju_narrative_artifacts_v1 a
                     where a.subject_id = j.subject_id and a.job_id = j.job_id
                       and a.status = 'ready'
                     limit 1) as artifact_id
             from public.saju_narrative_generation_jobs_v1 j
             where j.subject_id = $1::uuid and j.job_id = $2::uuid
             limit 1`,
            [resolvedSubject.subjectId, request.jobId],
          );
          const row = result.rows[0];
          if (row === undefined) return { state: 'not_found' as const };
          const allowed = new Set([
            'waiting_source', 'queued', 'leased', 'generating', 'validating', 'ready',
            'retryable_failed', 'held', 'terminal_failed', 'revoked', 'deleted',
          ]);
          if (!allowed.has(row.status) || !Number.isSafeInteger(row.attempt) || row.attempt < 0) {
            throw new Error('NARRATIVE_JOB_RECORD_INVALID');
          }
          return Object.freeze({
            state: 'found' as const,
            jobId: row.job_id,
            status: row.status as 'waiting_source' | 'queued' | 'leased' | 'generating' | 'validating' | 'ready' |
              'retryable_failed' | 'held' | 'terminal_failed' | 'revoked' | 'deleted',
            attempt: row.attempt,
            failureCode: row.failure_code,
            artifactId: row.artifact_id,
          });
        },
      });
    },
  });

  return Object.freeze({
    artifactKeyProvider: keyProvider,
    async handleRequest(request: Request): Promise<Response> {
      return handleSajuNarrativeServiceHttpV1(request, {
        identityVerifier,
        ...(SAJU_NARRATIVE_RELEASE_GATE_V1.salesEnabled&&input.checkout?{checkout:input.checkout}:{}),
        ...(input.zeroCheckout&&input.zeroCheckoutProducts?{zeroCheckout:input.zeroCheckout,zeroCheckoutProducts:input.zeroCheckoutProducts}:{}),
        reader,
        jobs,
        library: { async read(identityEvidence) {
          if (!verifiedEvidence(identityEvidence) || identityEvidence.kind !== 'member') return [];
          return executePostgresSubjectTransactionV1({ pool: getPool(), verifiedEvidence: identityEvidence, execute: async ({ client, resolvedSubject }) => {
            const result = await client.query<{ reading_id: string; specialty: string; chapter_id: string | null; job_id: string | null; job_status: string; purchased_at: Date }>('select * from public.qry_saju_narrative_owned_library_v1($1::uuid)', [resolvedSubject.subjectId]);
            return result.rows.map(row => ({ readingId: row.reading_id, specialtyId: row.specialty, chapterId: row.chapter_id, jobId: row.job_id, status: row.job_status, purchasedAt: new Date(row.purchased_at).toISOString() }));
          } });
        } },
        generation: SAJU_NARRATIVE_RELEASE_GATE_V1.salesEnabled && SAJU_NARRATIVE_RELEASE_GATE_V1.officialIssuanceEnabled && input.generation ? input.generation : {
          async request() {
            return { state: 'held' as const, code: 'OFFICIAL_NARRATIVE_RELEASE_HELD' };
          },
        },
      });
    },
  });
}
