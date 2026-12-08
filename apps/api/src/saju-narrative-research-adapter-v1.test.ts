import { describe, expect, it } from 'vitest';
import { adaptExpertIntegratedResearchReadingV1 } from './saju-narrative-research-adapter-v1.js';

function researchReading(overrides: Record<string, unknown> = {}) {
  return {
    version: 'expert-reading-integration-v1',
    personRef: 'person-ref-synthetic',
    snapshotId: 'snapshot-synthetic',
    calculationHash: 'calculation-hash-synthetic',
    domains: [{ id: 'wealth', title: '재물', coverage: 'bounded', paragraphs: ['합성 연구 결과'], claimIds: ['claim-1'], sourceRefs: ['source-1'] }],
    chapters: [
      { id: 'wealth.acquire', title: '재물 획득', support: 'implemented', coverage: 'bounded', paragraphs: ['합성 연구 결과'], claimIds: ['claim-1'], sourceRefs: ['source-1'] },
      { id: 'romance.reunion', title: '재회', support: 'unsupported', coverage: 'withheld', paragraphs: ['판정 유보'], claimIds: [], sourceRefs: [] },
    ],
    evidenceCatalog: [{
      claimId: 'claim-1', subject: 'synthetic-subject', predicate: 'synthetic_predicate',
      value: { result: 'synthetic' }, sourceRefs: ['source-1'], factRefs: ['fact-1'],
      upstreamClaimRefs: [], state: 'active',
    }],
    evidenceIndex: [{
      claimId: 'claim-1', sourceRefs: ['source-1'], factRefs: ['fact-1'], upstreamClaimRefs: [],
    }],
    meaningReviews: [],
    reunionBoundary: undefined,
    researchOnly: true,
    productReleaseAuthorized: false,
    maySell: false,
    compatibilityEvidenceSeparated: true,
    ...overrides,
  };
}

describe('ExpertIntegratedReading research adapter', () => {
  it('maps the actual engine panels and claims into a research-only preview', () => {
    const result = adaptExpertIntegratedResearchReadingV1(researchReading());
    expect(result.state).toBe('ready');
    if (result.state !== 'ready') return;
    expect(result.preview).toMatchObject({
      authority: 'research_only',
      releaseEligible: false,
      personRef: 'person-ref-synthetic',
      snapshotId: 'snapshot-synthetic',
      compatibilityEvidenceSeparated: true,
    });
    expect(result.preview.domainSupport.wealth).toBe('supported');
    expect(result.preview.domainSupport.health).toBe('unknown');
    expect(result.preview.chapterSupport['wealth.acquire']).toBe('supported');
    expect(result.preview.chapterSupport['romance.reunion']).toBe('unsupported');
    expect(result.preview.semanticUnits[0]).toMatchObject({
      unitId: 'claim-1',
      disposition: 'supported',
      evidenceRefs: ['source-1', 'fact-1'],
    });
  });

  it('never promotes research output into official issuance or sales authority', () => {
    const result = adaptExpertIntegratedResearchReadingV1(researchReading({
      productReleaseAuthorized: true,
      maySell: true,
    }));
    expect(result).toEqual({ state: 'held', code: 'INVALID_ENGINE_RESEARCH_OUTPUT' });
  });

  it('holds claims whose evidence index is missing instead of inventing provenance', () => {
    const result = adaptExpertIntegratedResearchReadingV1(researchReading({
      evidenceIndex: [],
    }));
    expect(result).toEqual({ state: 'held', code: 'MISSING_ENGINE_EVIDENCE' });
  });
});
