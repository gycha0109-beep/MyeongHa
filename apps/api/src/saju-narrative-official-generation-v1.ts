import { createHash, randomUUID } from 'node:crypto';
import {
  parseSajuNarrativeArtifactDraft,
  parseSajuNarrativeEvidenceBundleDraft,
  parseSajuNarrativeGenerationRequestDraft,
  type SajuNarrativeEvidenceBundleDraft,
  type SajuNarrativeGenerationRequestDraft,
} from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import {
  getSajuNarrativeCharacterPolicyV1,
  getSajuNarrativeEditionRefV1,
  getSajuNarrativeNarratorPolicyRefV1,
  getSajuNarrativeSpecialtyProductV1,
  getSajuNarrativeEngineSupportEntryV1,
  getSajuNarrativeEngineChapterCandidateV1,
  isSajuNarrativeEngineChapterSellableV1,
  type SajuNarrativeSpecialtyIdV1,
} from '../../../packages/domain/src/index.js';
import {
  encryptSajuNarrativeArtifactBodyV1,
  type SajuNarrativeArtifactKeyProviderV1,
} from './saju-narrative-artifact-crypto-v1.js';
import {
  PostgresSajuNarrativeArtifactRepositoryV1,
  type SajuNarrativeArtifactMetadataV1,
} from './saju-narrative-persistence-v1.js';
import type { SajuNarrativeGrantResolverV1 } from './saju-narrative-grant-resolver-v1.js';
import type { SajuNarrativeSourceAdapterResultV1 } from './saju-narrative-source-adapter-v1.js';
import type { SajuNarrativeWriterPortV1, SajuNarrativeWriterSectionV1 } from './saju-narrative-writer-port-v1.js';
import { evaluateSajuNarrativeOfficialReleaseGateV1 } from './saju-narrative-generation-v1.js';
import { SAJU_NARRATIVE_VALIDATOR_VERSION_V1, validateSajuNarrativeDraftV1 } from './saju-narrative-validator-v1.js';
import { SAJU_NARRATIVE_PROMPT_VERSION_V1 } from './saju-narrative-prompt-v1.js';

export interface SajuNarrativeOfficialCostPortV1 {
  reserve(input: Readonly<{
    subjectId: string;
    reservationRef: string;
    jobId: string;
    attempt: number;
    provider: string;
    model: string;
  }>): Promise<Readonly<{ reservationRef: string; priceVersion: string }>>;
  settle(input: Readonly<{
    reservationRef: string;
    jobId?: string;
    attempt?: number;
    inputTokens: number;
    outputTokens: number;
    cachedInputTokens: number;
  }>): Promise<Readonly<{ currency: string; amountMinor: number; priceVersion: string }>>;
  release(input: Readonly<{ reservationRef: string; reason: string; jobId?: string; attempt?: number }>): Promise<void>;
}

export class SajuNarrativeProviderFailureV1 extends Error {
  constructor(
    readonly code: string,
    readonly billingState: 'not_dispatched' | 'unknown' | 'observed',
    readonly usage?: Readonly<{ inputTokens: number; outputTokens: number; cachedInputTokens: number }>,
    readonly retryable = billingState === 'not_dispatched',
  ) {
    super(code);
    this.name = 'SajuNarrativeProviderFailureV1';
  }
}

export type SajuNarrativeOfficialGenerationResultV1 =
  | Readonly<{ state: 'ready'; jobId: string; artifactId: string; generationRevision: number }>
  | Readonly<{ state: 'already_ready'; jobId: string }>
  | Readonly<{ state: 'already_running'; jobId: string }>
  | Readonly<{ state: 'held'; code: string; jobId?: string }>;

export function createSajuNarrativeIdempotencyKeyV1(input: Readonly<{
  subjectId: string;
  reportId: string;
  target: Readonly<{ kind: 'base' }> | Readonly<{ kind: 'chapter'; chapterId: string }>;
  sourcePayloadHash: string;
  editionRef: string;
  narratorPolicyRef: string;
  promptVersion: string;
  validatorVersion: string;
}>): string {
  return 'narrative-v1:' + createHash('sha256')
    .update(JSON.stringify(input), 'utf8')
    .digest('hex');
}

export type SajuNarrativeJobRepositoryV1 = Pick<PostgresSajuNarrativeArtifactRepositoryV1,
  'createOrGetJob' | 'claimJob' | 'updateJob' | 'recoverExpiredJob' | 'getNextGenerationRevision' | 'saveArtifact'>;

type SajuNarrativeJobDependenciesV1 = Readonly<{
  subjectId: string;
  specialtyId: SajuNarrativeSpecialtyIdV1;
  writer: SajuNarrativeWriterPortV1;
  grants: SajuNarrativeGrantResolverV1;
  repository: SajuNarrativeJobRepositoryV1;
  keyProvider: SajuNarrativeArtifactKeyProviderV1;
  cost: SajuNarrativeOfficialCostPortV1;
  now?: () => Date;
  onPhase?: (phase: 'job_registered' | 'execution_claimed' | 'cost_reserved' | 'before_provider_dispatch' | 'provider_response_received' | 'cost_settled' | 'validation_completed' | 'encryption_started' | 'artifact_saved' | 'job_ready', jobId: string) => void | Promise<void>;
}>;

export async function generateSajuNarrativeOfficialArtifactV1(input: Readonly<{
  subjectId: string;
  specialtyId: SajuNarrativeSpecialtyIdV1;
  source: SajuNarrativeSourceAdapterResultV1;
  request: unknown;
  writer: SajuNarrativeWriterPortV1;
  grants: SajuNarrativeGrantResolverV1;
  repository: PostgresSajuNarrativeArtifactRepositoryV1;
  keyProvider: SajuNarrativeArtifactKeyProviderV1;
  cost: SajuNarrativeOfficialCostPortV1;
  now?: () => Date;
}>): Promise<SajuNarrativeOfficialGenerationResultV1> {
  if (input.source.state !== 'ready' || input.source.authority !== 'verified_official') {
    return { state: 'held', code: 'SIGNED_ENGINE_SOURCE_REQUIRED' };
  }
  const request = parseSajuNarrativeGenerationRequestDraft(input.request);
  const evidence = parseSajuNarrativeEvidenceBundleDraft(input.source.evidence);
  if (request.reportId !== evidence.reportId
    || request.sourcePayloadHash !== evidence.source.sourcePayloadHash
    || request.reportId !== evidence.source.sourceReadingId) {
    return { state: 'held', code: 'SOURCE_REQUEST_MISMATCH' };
  }

  const support = getSajuNarrativeEngineSupportEntryV1(input.specialtyId);
  if (support.officialSupport !== 'supported') {
    return { state: 'held', code: 'SPECIALTY_NOT_OFFICIALLY_SUPPORTED' };
  }
  if (evidence.source.engineDomainId !== support.engineDomainId
    || evidence.source.engineSajuDomainId !== support.engineSajuDomainId) {
    return { state: 'held', code: 'ENGINE_DOMAIN_MISMATCH' };
  }
  if (request.target.kind === 'base' && input.source.baseEligibility.state !== 'eligible') {
    return { state: 'held', code: 'BASE_NARRATIVE_EVIDENCE_INCOMPLETE' };
  }

  const editionRef = getSajuNarrativeEditionRefV1(input.specialtyId, request.target);
  const narratorPolicyRef = getSajuNarrativeNarratorPolicyRefV1(input.specialtyId);
  if (request.editionRef !== editionRef) {
    return { state: 'held', code: 'PRODUCT_EDITION_MISMATCH' };
  }
  if (request.narratorPolicyRef !== narratorPolicyRef) {
    return { state: 'held', code: 'NARRATOR_POLICY_MISMATCH' };
  }
  if (request.validatorVersion !== SAJU_NARRATIVE_VALIDATOR_VERSION_V1) {
    return { state: 'held', code: 'VALIDATOR_VERSION_MISMATCH' };
  }
  if (evidence.domainId !== input.specialtyId) {
    return { state: 'held', code: 'SPECIALTY_SOURCE_MISMATCH' };
  }
  if (request.target.kind === 'chapter') {
    const candidate = getSajuNarrativeEngineChapterCandidateV1(request.target.chapterId);
    if (candidate === undefined || candidate.specialtyId !== input.specialtyId
      || evidence.chapterSupport[request.target.chapterId] !== 'supported'
      || !isSajuNarrativeEngineChapterSellableV1(request.target.chapterId)) {
      return { state: 'held', code: 'CHAPTER_NOT_RELEASE_ELIGIBLE' };
    }
  }

  const gate = evaluateSajuNarrativeOfficialReleaseGateV1({
    sourceAuthority: input.source.authority,
    provider: input.writer.provider,
    ...(request.target.kind === 'chapter' ? { chapterId: request.target.chapterId } : {}),
  });
  if (!gate.allowed) return { state: 'held', code: gate.code };

  return executeSajuNarrativeArtifactJobV1({ ...input, request, evidence,
    sectionEvidenceById: input.source.sectionEvidenceById,
    originatingGrantId: input.source.originatingGrantId,
  });
}

/** Test-only composition. It cannot use the production Postgres repository or provider. */
export async function generateSajuNarrativeSyntheticArtifactV1(input: SajuNarrativeJobDependenciesV1 & Readonly<{
  sourceAuthority: 'synthetic_fixture';
  evidence: unknown;
  request: unknown;
  originatingGrantId: string;
  sectionEvidenceById: Readonly<Record<string, readonly string[]>>;
}>): Promise<SajuNarrativeOfficialGenerationResultV1> {
  if (input.sourceAuthority !== 'synthetic_fixture' || input.writer.provider !== 'synthetic-fake' ||
      input.repository instanceof PostgresSajuNarrativeArtifactRepositoryV1) return { state: 'held', code: 'SYNTHETIC_ISOLATION_REQUIRED' };
  const evidence = parseSajuNarrativeEvidenceBundleDraft(input.evidence);
  const request = parseSajuNarrativeGenerationRequestDraft(input.request);
  if (!evidence.source.verifierVersion.startsWith('synthetic-') || evidence.domainId !== input.specialtyId ||
      request.reportId !== evidence.reportId || evidence.source.sourceReadingId !== evidence.reportId ||
      request.sourcePayloadHash !== evidence.source.sourcePayloadHash || evidence.pairScopeRef !== null || evidence.pairDirection !== null ||
      request.editionRef !== getSajuNarrativeEditionRefV1(input.specialtyId, request.target) ||
      request.narratorPolicyRef !== getSajuNarrativeNarratorPolicyRefV1(input.specialtyId) ||
      request.validatorVersion !== SAJU_NARRATIVE_VALIDATOR_VERSION_V1) return {state:'held', code:'SYNTHETIC_SOURCE_MISMATCH'};
  if (request.target.kind === 'chapter') {
    const candidate = getSajuNarrativeEngineChapterCandidateV1(request.target.chapterId);
    if (!candidate || candidate.specialtyId !== input.specialtyId || candidate.support !== 'supported' ||
        evidence.chapterSupport[candidate.chapterId] !== 'supported') return {state:'held',code:'CHAPTER_NOT_RELEASE_ELIGIBLE'};
  }
  return executeSajuNarrativeArtifactJobV1({...input, evidence, request});
}

async function executeSajuNarrativeArtifactJobV1(input: SajuNarrativeJobDependenciesV1 & Readonly<{
  evidence: SajuNarrativeEvidenceBundleDraft;
  request: SajuNarrativeGenerationRequestDraft;
  originatingGrantId: string;
  sectionEvidenceById: Readonly<Record<string, readonly string[]>>;
}>): Promise<SajuNarrativeOfficialGenerationResultV1> {
  const {request, evidence} = input;
  const expectedIdempotencyKey = createSajuNarrativeIdempotencyKeyV1({
    subjectId: input.subjectId,
    reportId: request.reportId,
    target: request.target,
    sourcePayloadHash: request.sourcePayloadHash,
    editionRef: request.editionRef,
    narratorPolicyRef: request.narratorPolicyRef,
    promptVersion: request.promptVersion,
    validatorVersion: request.validatorVersion,
  });
  if (request.idempotencyKey !== expectedIdempotencyKey
    || request.costReservationRef !== 'narrative-cost-v1:' + expectedIdempotencyKey) {
    return { state: 'held', code: 'IDEMPOTENCY_KEY_MISMATCH' };
  }

  const currentGrant = await input.grants.resolve({
    subjectId: input.subjectId,
    readingId: evidence.source.sourceReadingId,
    specialtyId: input.specialtyId,
    target: request.target,
    originatingGrantId: input.originatingGrantId,
  });
  if (currentGrant === null) return { state: 'held', code: 'CURRENT_GRANT_UNAVAILABLE' };

  const product = getSajuNarrativeSpecialtyProductV1(input.specialtyId);
  const sections: readonly SajuNarrativeWriterSectionV1[] = request.target.kind === 'base'
    ? product.baseSections.map((section) => ({
      sectionId: section.sectionId, title: section.title, purpose: section.purpose,
    }))
    : [{
      sectionId: request.target.chapterId,
      title: getSajuNarrativeEngineChapterCandidateV1(request.target.chapterId)!.title,
      purpose: '엔진이 지원한다고 명시한 심화 판정과 연결 근거만 설명합니다.',
    }];
  const requiredBaseSectionIds = request.target.kind === 'base'
    ? sections.map((section) => section.sectionId) : [];

  const jobId = randomUUID();
  const job = await input.repository.createOrGetJob({
    jobId,
    subjectId: input.subjectId,
    reportId: request.reportId,
    sourceReadingId: evidence.source.sourceReadingId,
    originatingGrantId: currentGrant.grantId,
    target: request.target,
    sourcePayloadHash: request.sourcePayloadHash,
    editionRef: request.editionRef,
    narratorPolicyRef: request.narratorPolicyRef,
    promptVersion: request.promptVersion,
    validatorVersion: request.validatorVersion,
    idempotencyKey: request.idempotencyKey,
    budgetReservationRef: request.costReservationRef,
  });
  await input.onPhase?.('job_registered', job.jobId);
  if (job.status === 'ready') return { state: 'already_ready', jobId: job.jobId };
  if (['leased', 'generating', 'validating'].includes(job.status)) {
    const recovered = await input.repository.recoverExpiredJob({ subjectId: input.subjectId, jobId: job.jobId });
    if (recovered === 'ready') return { state: 'already_ready', jobId: job.jobId };
    if (recovered === 'held') return { state: 'held', code: 'EXPIRED_ATTEMPT_RECONCILIATION_REQUIRED', jobId: job.jobId };
    if (recovered === 'retryable_failed' || recovered === 'terminal_failed') return {state:'held',code:recovered==='retryable_failed'?'EXPIRED_BEFORE_DISPATCH':'OBSERVED_COST_RECOVERED_NO_ARTIFACT',jobId:job.jobId};
    return { state: 'already_running', jobId: job.jobId };
  }
  if (!['queued', 'retryable_failed'].includes(job.status)) {
    return { state: 'held', code: 'JOB_NOT_RETRYABLE', jobId: job.jobId };
  }

  const now = (input.now ?? (() => new Date()))();
  const lease = await input.repository.claimJob({
    subjectId: input.subjectId,
    jobId: job.jobId,
    leaseUntil: new Date(now.getTime() + 120_000).toISOString(),
  });
  if (lease === null) return { state: 'already_running', jobId: job.jobId };
  await input.onPhase?.('execution_claimed', job.jobId);

  const update = async (change: Omit<Parameters<typeof input.repository.updateJob>[0], 'subjectId' | 'jobId' | 'attempt'>) => {
    if (!await input.repository.updateJob({ ...change, subjectId: input.subjectId, jobId: job.jobId, attempt: lease.attempt })) {
      throw Error('NARRATIVE_JOB_EXECUTION_LOST');
    }
  };
  let reservation: Readonly<{ reservationRef: string; priceVersion: string }> | null = null;
  let generatedUsage: Readonly<{
    inputTokens: number; outputTokens: number; cachedInputTokens: number;
  }> | null = null;
  let cost: Readonly<{ currency: string; amountMinor: number; priceVersion: string }> | null = null;
  let persistenceStarted = false;
  try {
    reservation = await input.cost.reserve({
      subjectId: input.subjectId,
      reservationRef: request.costReservationRef,
      jobId: job.jobId, attempt: lease.attempt,
      provider: input.writer.provider,
      model: input.writer.model,
    });
    if (reservation.reservationRef !== request.costReservationRef) {
      throw new Error('COST_RESERVATION_REFERENCE_MISMATCH');
    }
    await input.onPhase?.('cost_reserved', job.jobId);
    const dispatchGrant = await input.grants.resolve({subjectId:input.subjectId,readingId:evidence.source.sourceReadingId,specialtyId:input.specialtyId,target:request.target,originatingGrantId:currentGrant.grantId});
    if (!dispatchGrant || dispatchGrant.grantId !== currentGrant.grantId) {
      await input.cost.release({reservationRef:reservation.reservationRef,reason:'GRANT_REVOKED_BEFORE_DISPATCH',jobId:job.jobId,attempt:lease.attempt});
      await update({status:'held',failureCode:'GRANT_REVOKED_BEFORE_DISPATCH'});
      return {state:'held',code:'GRANT_REVOKED_BEFORE_DISPATCH',jobId:job.jobId};
    }
    await update({ status: 'generating',
      provider: input.writer.provider, model: input.writer.model,
    });
    await input.onPhase?.('before_provider_dispatch', job.jobId);
    let generated;
    try {
      generated = await input.writer.generate({
        request,
        evidence,
        character: getSajuNarrativeCharacterPolicyV1(input.specialtyId),
        sections,
        sectionEvidenceById: input.sectionEvidenceById,
        execution: { jobId: job.jobId, attempt: lease.attempt },
      });
      await input.onPhase?.('provider_response_received', job.jobId);
    } catch (error) {
      const providerFailure = error instanceof SajuNarrativeProviderFailureV1
        ? error : new SajuNarrativeProviderFailureV1('PROVIDER_OUTCOME_UNKNOWN', 'unknown');
      if (providerFailure.billingState === 'not_dispatched' && reservation !== null) {
        await input.cost.release({
          reservationRef: reservation.reservationRef,
          reason: providerFailure.code, jobId:job.jobId, attempt:lease.attempt,
        });
        await update({
          status: providerFailure.retryable ? 'retryable_failed' : 'held', failureCode: providerFailure.code,
        });
        return { state: 'held', code: providerFailure.retryable ? 'PROVIDER_NOT_DISPATCHED_RETRYABLE' : providerFailure.code, jobId: job.jobId };
      }
      if (providerFailure.billingState === 'observed' && providerFailure.usage && reservation) {
        generatedUsage = providerFailure.usage;
        cost = await input.cost.settle({ reservationRef: reservation.reservationRef, jobId:job.jobId,attempt:lease.attempt,...generatedUsage });
        await update({ status: 'terminal_failed', failureCode: providerFailure.code, ...generatedUsage,
          costCurrency: cost.currency, costAmountMinor: cost.amountMinor, costPriceVersion: cost.priceVersion });
        return { state: 'held', code: providerFailure.code, jobId: job.jobId };
      }
      await update({ status: 'held', failureCode: providerFailure.code });
      return { state: 'held', code: providerFailure.code, jobId: job.jobId };
    }

    generatedUsage = {
      inputTokens: generated.usage.inputTokens,
      outputTokens: generated.usage.outputTokens,
      cachedInputTokens: generated.usage.cachedInputTokens ?? 0,
    };
    cost = await input.cost.settle({
      reservationRef: reservation.reservationRef, jobId:job.jobId,attempt:lease.attempt,
      ...generatedUsage,
    });
    await input.onPhase?.('cost_settled', job.jobId);
    if (generated.provider !== input.writer.provider || generated.model !== input.writer.model || cost.priceVersion !== reservation.priceVersion) {
      throw Error('PROVIDER_OR_PRICE_IDENTITY_MISMATCH');
    }
    await update({ status: 'validating',
      provider: generated.provider, model: generated.model,
      inputTokens: generated.usage.inputTokens,
      outputTokens: generated.usage.outputTokens,
      cachedInputTokens: generated.usage.cachedInputTokens ?? 0,
      costCurrency: cost.currency,
      costAmountMinor: cost.amountMinor,
      costPriceVersion: cost.priceVersion,
    });

    const validated = validateSajuNarrativeDraftV1({
      request,
      evidence,
      output: generated.output,
      preserveExplicitConditions: request.promptVersion === SAJU_NARRATIVE_PROMPT_VERSION_V1,
      requiredBaseSectionIds,
      sectionEvidenceById: input.sectionEvidenceById,
    });
    await input.onPhase?.('validation_completed', job.jobId);
    const recheckedGrant = await input.grants.resolve({
      subjectId: input.subjectId,
      readingId: evidence.source.sourceReadingId,
      specialtyId: input.specialtyId,
      target: request.target,
      originatingGrantId: currentGrant.grantId,
    });
    if (recheckedGrant === null || recheckedGrant.grantId !== currentGrant.grantId) {
      await update({
        status: 'held', failureCode: 'GRANT_REVOKED_DURING_GENERATION',
      });
      return { state: 'held', code: 'GRANT_REVOKED_DURING_GENERATION', jobId: job.jobId };
    }

    const generationRevision = await input.repository.getNextGenerationRevision({
      subjectId: input.subjectId,
      readingId: evidence.source.sourceReadingId,
      target: request.target,
      sourcePayloadHash: request.sourcePayloadHash,
      editionRef: request.editionRef,
    });
    const createdAt = (input.now ?? (() => new Date()))().toISOString();
    const artifact = parseSajuNarrativeArtifactDraft({
      artifactId: randomUUID(),
      reportId: request.reportId,
      sourceReadingId: evidence.source.sourceReadingId,
      target: request.target,
      generationRevision,
      editionRef: request.editionRef,
      sourcePayloadHash: request.sourcePayloadHash,
      narrativeContentHash: createHash('sha256')
        .update(JSON.stringify(validated), 'utf8').digest('hex'),
      validatedSections: validated.sections,
      evidenceUnitIds: [...new Set(validated.sections.flatMap((section) => section.evidenceUnitIds))],
      proofRef: evidence.source.proofRef,
      narratorPolicyRef: request.narratorPolicyRef,
      provider: generated.provider,
      model: generated.model,
      promptVersion: request.promptVersion,
      validatorVersion: request.validatorVersion,
      usage: {
        inputTokens: generated.usage.inputTokens,
        outputTokens: generated.usage.outputTokens,
        cachedInputTokens: generated.usage.cachedInputTokens ?? 0,
      },
      cost: {
        currency: cost.currency,
        amountMinor: cost.amountMinor,
        priceVersion: cost.priceVersion,
      },
      validationOutcome: 'passed',
      createdAt,
    });
    await input.onPhase?.('encryption_started', job.jobId);
    const encryptedBody = await encryptSajuNarrativeArtifactBodyV1({
      identity: {
        subjectId: input.subjectId,
        readingId: evidence.source.sourceReadingId,
        artifactId: artifact.artifactId,
        originatingGrantId: recheckedGrant.grantId,
        target: request.target,
        sourcePayloadHash: request.sourcePayloadHash,
        editionRef: request.editionRef,
      },
      plaintext: JSON.stringify(validated),
      keyProvider: input.keyProvider,
    });
    const metadata: SajuNarrativeArtifactMetadataV1 = Object.freeze({
      provider: artifact.provider,
      model: artifact.model,
      promptVersion: artifact.promptVersion,
      validatorVersion: artifact.validatorVersion,
      narratorPolicyRef: artifact.narratorPolicyRef,
      proofRef: artifact.proofRef,
      sourceProvenance: evidence.source,
      evidenceUnitIds: artifact.evidenceUnitIds,
      usage: {
        inputTokens: artifact.usage.inputTokens,
        outputTokens: artifact.usage.outputTokens,
        cachedInputTokens: artifact.usage.cachedInputTokens,
      },
      cost: {
        currency: artifact.cost.currency,
        amountMinor: artifact.cost.amountMinor,
        priceVersion: artifact.cost.priceVersion,
      },
      validationOutcome: 'passed',
      createdAt: artifact.createdAt,
    });
    persistenceStarted = true;
    const artifactId = await input.repository.saveArtifact({
      subjectId: input.subjectId,
      originatingGrantId: recheckedGrant.grantId,
      jobId: job.jobId,
      attempt: lease.attempt,
      artifact,
      encryptedBody,
      metadata,
    });
    await input.onPhase?.('artifact_saved', job.jobId);
    await update({ status: 'ready',
      provider: generated.provider, model: generated.model,
      inputTokens: generated.usage.inputTokens,
      outputTokens: generated.usage.outputTokens,
      cachedInputTokens: generated.usage.cachedInputTokens ?? 0,
      costCurrency: cost.currency,
      costAmountMinor: cost.amountMinor,
      costPriceVersion: cost.priceVersion,
      failureCode: null,
    });
    await input.onPhase?.('job_ready', job.jobId);
    return { state: 'ready', jobId: job.jobId, artifactId, generationRevision };
  } catch (error) {
    // Once persistence was attempted, never issue another provider call to repair an unknown commit.
    if (persistenceStarted) return {state:'held',code:'NARRATIVE_JOB_RECONCILIATION_REQUIRED',jobId:job.jobId};
    const rawCode = error instanceof Error ? error.message : '';
    const code = /^[A-Z0-9_]{1,128}$/u.test(rawCode) ? rawCode : 'NARRATIVE_GENERATION_FAILED';
    try {
      await update({ status: cost === null ? 'held' : 'terminal_failed', failureCode: code });
    } catch { return { state: 'held', code: 'NARRATIVE_JOB_RECONCILIATION_REQUIRED', jobId: job.jobId }; }
    return { state: 'held', code, jobId: job.jobId };
  }
}
