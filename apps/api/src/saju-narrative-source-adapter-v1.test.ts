import { describe, expect, it } from 'vitest';
import { hashSajuHeldSourceProofRequestV1 as hash } from './saju-held-source-proof-verifier-v1.js';
import { generateKeyPairSync, sign } from 'node:crypto';
import { verifyArchivedSajuProductionIssueProofV1 } from './saju-production-reading-issue-source-v1.js';
import type { OfficialReadingRecordV1 } from './official-reading-record-read.js';
import { adaptVerifiedOfficialReadingToSajuNarrativeV1 } from './saju-narrative-source-adapter-v1.js';

const READING_ID = '11111111-1111-4111-8111-111111111111';
const GRANT_ID = '22222222-2222-4222-8222-222222222222';
const ATTEMPT_ID = '33333333-3333-4333-8333-333333333333';
const CANONICAL_UNIT_ID = 'canonical_reading_unit_aaaaaaaaaaaaaaaaaaaaaaaa';
const GROUNDING_UNIT_ID = 'grounding_unit_v2_bbbbbbbbbbbbbbbbbbbbbbbb';
const SOURCE_HASH = 'b'.repeat(64);
const SEMANTIC_HASH = 'c'.repeat(64);

function sourceUnit(overrides: Record<string, unknown> = {}) {
  return {
    unitId: CANONICAL_UNIT_ID,
    claimId: 'claim-career-primary',
    claimType: 'career.aptitude',
    semanticKey: 'career.natal.aptitude',
    role: 'primary',
    methodology: { id: 'method-career-v1', version: '1.0.0' },
    factRefs: ['fact-employment-01'],
    sourceRefs: ['source-rule-01'],
    upstreamClaimRefs: [],
    qualifiers: [{
      qualifierId: 'birth-time-condition',
      kind: 'condition',
      semanticScope: '출생 시간이 확인된 경우',
      canonicalText: { summary: '출생 시간이 확인된 경우에만 적용합니다.' },
      prohibitedExtensions: ['출생 시간이 확인되지 않으면 시간 해석을 확장하지 않습니다.'],
    }],
    prohibitedExtensions: ['실제 취업 시점을 확정하지 않음'],
    ...overrides,
  };
}

function verifiedSource(overrides: Record<string, unknown> = {}) {
  const groundingOverrides = record(overrides.grounding) ? overrides.grounding : {};
  const semanticOverrides = record(overrides.semanticSource) ? overrides.semanticSource : {};
  const result = {
    canonicalSource: {
      grounding: {
        schemaVersion: 'myeonghwa-character-grounding-v2',
        projectionVersion: 'myeonghwa-character-grounding-projection-v3',
        axisRegistryVersion: 'myeonghwa-grounding-axis-v1',
        readingRef: 'native-reading-001',
        productResponseVersion: 'myeonghwa-product-reading-response-v2',
        engineVersion: 'engine-release-v1',
        readingDomain: 'career',
        sourceResponseHash: SOURCE_HASH,
        sourceSemanticHash: SEMANTIC_HASH,
        groundingHash: 'd'.repeat(64),
        units: [{
          unitId: GROUNDING_UNIT_ID,
          domain: 'career',
          axis: 'career',
          narrativeRole: 'primary',
          semanticKey: 'career.natal.aptitude',
          canonicalMeaning: '검증된 직업 관련 의미',
          sourceCanonicalUnitRefs: [CANONICAL_UNIT_ID],
          qualifiers: ['scenario:birth-time-known'],
          prohibitedExtensions: ['실제 취업 시점을 확정하지 않음'],
          requiredDisclosureRefs: ['birth-time-unknown'],
        }],
        disclosures: [{
          disclosureRef: 'birth-time-unknown',
          type: 'birth_time',
          text: '출생 시간이 미상인 경우 시주에 의존하는 해석을 유보합니다.',
          sourceDisclosureIndex: 0,
        }],
        ambiguities: [{
          ambiguityRef: 'ambiguity-birth-hour',
          kind: 'calculation',
          sourceRef: 'calculation:hour-pillar',
          title: '출생 시간 미상',
          summary: '출생 시간이 확인되지 않아 시주를 확정할 수 없습니다.',
          scenarios: [{ label: '시간 미상', text: '시주 관련 해석을 유보합니다.' }],
        }],
        ...groundingOverrides,
      },
      semanticSource: {
        version: 'myeongha-official-reading-semantic-source-handoff-v1',
        snapshotId: 'snapshot-001',
        interpretationRunId: 'run-001',
        registrySnapshotId: 'registry-snapshot-001',
        semanticHash: SEMANTIC_HASH,
        sourceEvidenceHash: 'e'.repeat(64),
        officialPlanId: 'official-plan-001',
        officialPlanHash: 'f'.repeat(64),
        officialReportId: 'official-reading-report-001',
        officialReportHash: '1'.repeat(64),
        sections: [],
        units: [sourceUnit()],
        postPurchaseSummary: {
          referenceReportId: 'official-reading-report-001',
          referenceReportHash: '1'.repeat(64),
          eligiblePrimaryUnitRefs: [CANONICAL_UNIT_ID],
          mustRetainUnitQualifiers: true,
          mayGenerateNewMeaning: false,
        },
        longFormRecord: {
          referenceReportId: 'official-reading-report-001',
          referenceReportHash: '1'.repeat(64),
          sourceSemanticHash: SEMANTIC_HASH,
          referencedUnitRefs: [CANONICAL_UNIT_ID],
          mustRetainUnitQualifiers: true,
          mayGenerateNewMeaning: false,
        },
        constraints: {
          internalReferenceOnly: true,
          mayGrantReaderAccess: false,
          mayGrantRecordStorage: false,
          mayGrantPublication: false,
          mayGrantCommerce: false,
          mayGenerateNewMeaning: false,
        },
        ...semanticOverrides,
      },
    },
    originatingGrantId: GRANT_ID,
    issueIdentity: {
      sourceProofFingerprint: 'sha256:v1:' + 'a'.repeat(64),
      nativeSourceResponseHash: 'sha256:v1:' + SOURCE_HASH,
      executionAttemptId: ATTEMPT_ID,
    },
    ...Object.fromEntries(Object.entries(overrides).filter(([key]) =>
      key !== 'grounding' && key !== 'semanticSource')),
  };
  return { ...result, archiveReadingId: READING_ID, canonicalSourceHash: hash(result.canonicalSource) };
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function issued(component: string): OfficialReadingRecordV1 {
  const sajuDomain = component === 'relationship' ? 'relationship'
    : component === 'year' || component === 'month' ? 'general'
      : component;
  return {
    readingId: READING_ID,
    approvedComponent: component,
    sajuDomain,
    readingContractVersion: 'myeonghwa-product-reading-response-v2',
    productResponseState: 'delivered',
    reading: {
      readingId: READING_ID,
      responseVersion: 'myeonghwa-product-reading-response-v2',
      state: 'delivered',
    },
  } as unknown as OfficialReadingRecordV1;
}

function adapt(component = 'career', source?: ReturnType<typeof verifiedSource>) {
  const resolvedSource = source ?? verifiedSource({
    grounding: { readingDomain: component === 'relationship' ? 'relationship' : component },
  });
  return adaptVerifiedOfficialReadingToSajuNarrativeV1({
    issued: issued(component),
    verifiedSource: resolvedSource as never,
    subjectRef: 'subject-ref-001',
    birthRevisionRef: 'birth-revision-001',
  });
}

describe('verified official Saju narrative source adapter', () => {
  it('preserves the signed archive identity, engine namespaces, report hashes and methodology lineage', () => {
    const result = adapt();
    expect(result.state).toBe('ready');
    if (result.state !== 'ready') return;

    expect(result.authority).toBe('verified_official');
    expect(result.originatingGrantId).toBe(GRANT_ID);
    expect(result.evidence.source).toMatchObject({
      sourceReadingId: READING_ID,
      sourceNativeReadingId: 'native-reading-001',
      sourceExecutionAttemptId: ATTEMPT_ID,
      proofRef: 'sha256:v1:' + 'a'.repeat(64),
      sourcePayloadHash: 'sha256:v1:' + SOURCE_HASH,
      verifierVersion: 'myeonghwa-production-reading-issue-proof-v1',
      sourceResponseSchemaVersion: 'myeonghwa-product-reading-response-v2',
      sourceResponseState: 'delivered',
      engineDomainId: 'career',
      engineSajuDomainId: 'career',
      engineVersion: 'engine-release-v1',
      ruleSetVersion: null,
      snapshotId: 'snapshot-001',
      interpretationRunId: 'run-001',
      registrySnapshotId: 'registry-snapshot-001',
      semanticSourceHash: SEMANTIC_HASH,
      sourceEvidenceHash: 'e'.repeat(64),
      officialPlanId: 'official-plan-001',
      officialPlanHash: 'f'.repeat(64),
      officialReportId: 'official-reading-report-001',
      officialReportHash: '1'.repeat(64),
    });
    expect(result.evidence.domainId).toBe('career');
    expect(result.evidence.chapterSupport['career.employment']).toBe('unknown');
    expect(result.evidence.semanticUnits[0]).toMatchObject({
      unitId: GROUNDING_UNIT_ID,
      disposition: 'conditional',
      sourceUnitRefs: [CANONICAL_UNIT_ID],
      sourceClaimIds: ['claim-career-primary'],
      sourceClaimTypes: ['career.aptitude'],
      sourceMethodologyRefs: [{ methodologyId: 'method-career-v1', version: '1.0.0' }],
    });
    expect(result.evidence.sourceDisclosures).toEqual([{
      disclosureRef: 'birth-time-unknown',
      type: 'birth_time',
      text: '출생 시간이 미상인 경우 시주에 의존하는 해석을 유보합니다.',
    }]);
    expect(result.evidence.sourceAmbiguities[0]?.ambiguityRef).toBe('ambiguity-birth-hour');
    expect(result.baseEligibility.state).toBe('partial');
    expect(result.baseEligibility.missingSectionIds).toContain('dayun-changes');
    expect(result.baseEligibility.conflictRelationCoverage).toBe('not_provided');
  });

  it('keeps product specialty, engine Expert domain and Saju reading domain separate for romance', () => {
    const result = adapt('relationship');
    expect(result.state).toBe('ready');
    if (result.state !== 'ready') return;
    expect(result.evidence.domainId).toBe('romance');
    expect(result.evidence.source.engineDomainId).toBe('romance');
    expect(result.evidence.source.engineSajuDomainId).toBe('relationship');
  });

  it('preserves all four existing verified archive components without changing their domain mapping', () => {
    for (const component of ['wealth', 'business', 'career', 'relationship']) {
      const result = adapt(component);
      expect(result.state).toBe('ready');
      if (result.state !== 'ready') continue;
      expect(result.evidence.domainId).toBe(component === 'relationship' ? 'romance' : component);
    }
  });

  it('does not promote a product component when its signed Saju reading domain does not match', () => {
    const mismatched = issued('career');
    const result = adaptVerifiedOfficialReadingToSajuNarrativeV1({
      issued: { ...mismatched, sajuDomain: 'relationship' } as unknown as OfficialReadingRecordV1,
      verifiedSource: verifiedSource() as never,
      subjectRef: 'subject-ref-001',
      birthRevisionRef: 'birth-revision-001',
    });
    expect(result).toEqual({ state: 'held', authority: 'none', code: 'ENGINE_DOMAIN_MISMATCH' });
  });

  it('holds a native payload hash mismatch instead of adapting changed source bytes', () => {
    const original = verifiedSource();
    const result = adapt('career', { ...original, canonicalSource: { ...original.canonicalSource, grounding: { ...original.canonicalSource.grounding, sourceResponseHash: '9'.repeat(64) } } });
    expect(result).toEqual({ state: 'held', authority: 'none', code: 'CANONICAL_EVIDENCE_INCOMPLETE' });
  });

  it('preserves explicit contradictory claim relations as conflicted units', () => {
    const secondCanonicalId = 'canonical_reading_unit_cccccccccccccccccccccccc';
    const secondGroundingId = 'grounding_unit_v2_dddddddddddddddddddddddd';
    const source = verifiedSource({
      grounding: {
        units: [
          {
            unitId: GROUNDING_UNIT_ID,
            domain: 'career',
            axis: 'career',
            narrativeRole: 'primary',
            semanticKey: 'career.natal.aptitude',
            canonicalMeaning: '첫 번째 공식 의미',
            sourceCanonicalUnitRefs: [CANONICAL_UNIT_ID],
            qualifiers: [],
            prohibitedExtensions: [],
            requiredDisclosureRefs: [],
          },
          {
            unitId: secondGroundingId,
            domain: 'career',
            axis: 'career',
            narrativeRole: 'supporting',
            semanticKey: 'career.natal.aptitude',
            canonicalMeaning: '두 번째 공식 의미',
            sourceCanonicalUnitRefs: [secondCanonicalId],
            qualifiers: [],
            prohibitedExtensions: [],
            requiredDisclosureRefs: [],
          },
        ],
        disclosures: [],
        ambiguities: [],
      },
      semanticSource: {
        units: [
          sourceUnit({ qualifiers: [] }),
          sourceUnit({
            unitId: secondCanonicalId,
            claimId: 'claim-career-secondary',
            claimType: 'career.employment',
            factRefs: ['fact-employment-02'],
            sourceRefs: ['source-rule-02'],
            qualifiers: [],
          }),
        ],
        claimRelations: [{
          relationId: 'claim-relation-contradiction-01',
          fromClaimId: 'claim-career-primary',
          toClaimId: 'claim-career-secondary',
          relation: 'contradicts',
          reason: '원본 판정이 상충함',
        }],
      },
    });
    const result = adapt('career', source);
    expect(result.state).toBe('ready');
    if (result.state !== 'ready') return;
    expect(result.evidence.sourceConflictRelations).toHaveLength(1);
    expect(result.evidence.semanticUnits.map((unit) => unit.disposition)).toEqual([
      'conflicted',
      'conflicted',
    ]);
    expect(result.evidence.semanticUnits[0]?.conflictGroupRef)
      .toBe(result.evidence.semanticUnits[1]?.conflictGroupRef);
  });

  it('marks source claims without factual or source references as withheld', () => {
    const result = adapt('career', verifiedSource({
      semanticSource: {
        units: [sourceUnit({ factRefs: [], sourceRefs: [], upstreamClaimRefs: [] })],
      },
    }));
    expect(result.state).toBe('ready');
    if (result.state !== 'ready') return;
    expect(result.evidence.semanticUnits[0]?.disposition).toBe('withheld');
    expect(result.baseEligibility.state).toBe('withheld');
  });

  it('does not turn a compatibility product into a single-person source', () => {
    expect(adapt('compatibility')).toEqual({
      state: 'held', authority: 'none', code: 'PAIR_SOURCE_REQUIRED',
    });
  });

  it('holds annual/monthly products without the signed period source', () => {
    expect(adapt('year')).toEqual({
      state: 'held', authority: 'none', code: 'TEMPORAL_SOURCE_UNAVAILABLE',
    });
  });

  it('holds source records without the existing current Grant or canonical proof', () => {
    const noGrant = adapt('career', verifiedSource({ originatingGrantId: 'not-a-grant' }));
    expect(noGrant).toMatchObject({ state: 'held', code: 'CURRENT_GRANT_UNAVAILABLE' });

    const noSource = adapt('career', verifiedSource({ canonicalSource: undefined }));
    expect(noSource).toMatchObject({ state: 'held', code: 'SIGNED_CANONICAL_SOURCE_UNAVAILABLE' });
  });
});

/** Fixture uses the existing engine wire envelope and an isolated, freshly generated key.
 * Stable grounding hash and full native-response hash intentionally differ. */
function signedArchiveFixture(component: 'wealth' | 'business' | 'career' | 'relationship') {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const trust = {
    authorityHash: '1'.repeat(64), issuer: 'synthetic-engine', audience: 'synthetic-service',
    keyId: 'synthetic-key', verificationKey: publicKey,
  };
  const stable = {
    responseVersion: 'myeonghwa-product-reading-response-v2',
    state: 'delivered', messageCode: 'READING_DELIVERED', requiredAction: 'none',
    reading: { readingId: 'native-reading-001' },
  };
  const native = { ...stable, responseId: 'synthetic-response',
    reading: { ...stable.reading, generatedAt: '2026-12-01T00:00:00.000Z' } };
  const stored = { ...native, reading: { ...native.reading, readingId: READING_ID } };
  const source = verifiedSource({
    grounding: {
      readingDomain: component, sourceResponseHash: hash(stable),
      units: [{
        unitId: GROUNDING_UNIT_ID, domain: component, axis: component,
        narrativeRole: 'primary', semanticKey: component + '.natal.structure',
        canonicalMeaning: '합성 원본 판정', sourceCanonicalUnitRefs: [CANONICAL_UNIT_ID],
        qualifiers: [], prohibitedExtensions: [], requiredCompanionUnitRefs: [],
        requiredDisclosureRefs: [], realizationPolicyRef: 'bounded_semantic_paraphrase_v1',
      }],
      disclosures: [], ambiguities: [],
    },
    semanticSource: { units: [sourceUnit({
      claimId: 'synthetic-' + component, claimType: component + '.structure',
      semanticKey: component + '.natal.structure', qualifiers: [],
    })] },
  }).canonicalSource;
  const acceptedAt = '2026-12-01T00:00:00.000Z';
  const payload = {
    version: 'myeonghwa-production-reading-issue-proof-v1',
    authorityHash: trust.authorityHash, issuer: trust.issuer, audience: trust.audience, keyId: trust.keyId,
    executionAttemptId: ATTEMPT_ID, externalRequestRef: 'saju_source_synthetic',
    releaseRef: 'synthetic-release-v1', requestBodyHash: '2'.repeat(64),
    responseBodyHash: hash(native), readerSourceHash: hash(source),
    nativeReadingId: stable.reading.readingId, engineVersion: 'engine-release-v1',
    issuedAtMs: Date.parse(acceptedAt),
  };
  const proof = {
    payload,
    signature: sign(null, Buffer.from('myeongha/saju/production-reading-issue/v1\0' + hash(payload)), privateKey).toString('base64url'),
    readerSource: source,
  };
  const archive = {
    trusts: [trust], readingId: READING_ID, storedResponse: stored, storedResponseHash: 'sha256:v1:' + hash(stored),
  };
  const receipt = {
    acceptedAt, component, nativeReadingId: payload.nativeReadingId,
    executionAttemptId: ATTEMPT_ID, sourceRequestHash: payload.requestBodyHash,
    releaseRef: payload.releaseRef, externalRequestRef: payload.externalRequestRef,
    engineVersion: payload.engineVersion, storedResponseHash: archive.storedResponseHash, proof,
  };
  return { archive, receipt, source, native };
}

describe('cryptographically verified archive-to-narrative contract', () => {
  it.each(['wealth', 'business', 'career', 'relationship'] as const)(
    'verifies a signed %s archive before adapting and does not mistake stable hash for native hash',
    (component) => {
      const f = signedArchiveFixture(component);
      expect(hash(f.native)).not.toBe(f.source.grounding.sourceResponseHash);
      const verified = verifyArchivedSajuProductionIssueProofV1({ ...f.archive, receipt: f.receipt });
      expect(verified?.readerSource).toBeDefined();
      if (!verified?.readerSource) throw new Error('Synthetic signed archive rejected');
      const result = adaptVerifiedOfficialReadingToSajuNarrativeV1({
        issued: issued(component),
        verifiedSource: {
          canonicalSource: verified.readerSource,
          canonicalSourceHash: hash(verified.readerSource),
          archiveReadingId: READING_ID,
          originatingGrantId: GRANT_ID,
          issueIdentity: verified,
        } as never,
        subjectRef: 'synthetic-subject', birthRevisionRef: 'synthetic-birth',
      });
      expect(result.state).toBe('ready');
      if (result.state !== 'ready') throw new Error('Verified fixture not adapted');
      expect(result.evidence.source.sourcePayloadHash).toBe('sha256:v1:' + hash(f.native));
      expect(result.baseEligibility.state).toBe('partial');
      expect(result.baseEligibility.missingSectionIds).toContain('dayun-changes');
      expect(Object.entries(result.evidence.chapterSupport).every(([id, s]) => s === (id === 'romance.reunion' ? 'unsupported' : 'unknown'))).toBe(true);
    },
  );

  it('rejects signature mutation, signed source mutation and stored-response mutation', () => {
    const f = signedArchiveFixture('career');
    const proof = f.receipt.proof;
    const invalidSignature = (proof.signature[0] === 'A' ? 'B' : 'A') + proof.signature.slice(1);
    expect(verifyArchivedSajuProductionIssueProofV1({
      ...f.archive, receipt: { ...f.receipt, proof: { ...proof, signature: invalidSignature } },
    })).toBeNull();
    const changed = structuredClone(f.source);
    changed.grounding.units[0]!.canonicalMeaning = '변조된 내용';
    expect(verifyArchivedSajuProductionIssueProofV1({
      ...f.archive, receipt: { ...f.receipt, proof: { ...proof, readerSource: changed } },
    })).toBeNull();
    expect(verifyArchivedSajuProductionIssueProofV1({
      ...f.archive, storedResponse: { ...f.archive.storedResponse, responseId: 'changed' }, receipt: f.receipt,
    })).toBeNull();
  });

  it.each(['academic', 'marriage', 'interpersonal', 'family', 'health'])(
    'does not accept a research-only %s label as an approved component', (component) => {
      expect(adapt(component)).toMatchObject({ state: 'held', authority: 'none', code: 'UNSUPPORTED_COMPONENT' });
    },
  );
});
