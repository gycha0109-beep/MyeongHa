import { describe, expect, it } from 'vitest';
import {
  createSajuNarrativeGrantResolverV1,
  getSajuNarrativeChapterGrantScopeKeyV1,
  SAJU_NARRATIVE_CHAPTER_ENTITLEMENT_KEY_V1,
} from './saju-narrative-grant-resolver-v1.js';

describe('narrative access reuses the existing Commerce Grant authority', () => {
  it('uses the current approved Saju Reader grant for a base report', async () => {
    let baseCalls = 0;
    const resolver = createSajuNarrativeGrantResolverV1({
      sql: { async query() { return { rows: [] }; } },
      async resolveExistingBaseGrant(input) {
        baseCalls += 1;
        expect(input).toEqual({
          subjectId: 'subject-001',
          readingId: 'reading-001',
          specialtyId: 'wealth',
          originatingGrantId: 'originating-grant-001',
        });
        return { grantId: 'existing-base-grant', source: 'existing_approved_saju_grant' };
      },
    });
    await expect(resolver.resolve({
      subjectId: 'subject-001',
      readingId: 'reading-001',
      specialtyId: 'wealth',
      target: { kind: 'base' },
      originatingGrantId: 'originating-grant-001',
    })).resolves.toEqual({
      grantId: 'existing-base-grant',
      source: 'existing_approved_saju_grant',
    });
    expect(baseCalls).toBe(1);
  });

  it('looks up a chapter grant in the existing entitlement_grants table with exact record scope', async () => {
    let sqlText = '';
    let sqlValues: readonly unknown[] = [];
    const resolver = createSajuNarrativeGrantResolverV1({
      sql: {
        async query<Row extends Record<string, unknown>>(sql: string, values?: readonly unknown[]) {
          sqlText = sql;
          sqlValues = values ?? [];
          return { rows: [{ grant_id: 'chapter-grant-001' }] as unknown as readonly Row[] };
        },
      },
      async resolveExistingBaseGrant() {
        return null;
      },
    });
    await expect(resolver.resolve({
      subjectId: '11111111-1111-4111-8111-111111111111',
      readingId: '22222222-2222-4222-8222-222222222222',
      specialtyId: 'wealth',
      target: { kind: 'chapter', chapterId: 'wealth.acquire' },
    })).resolves.toEqual({
      grantId: 'chapter-grant-001',
      source: 'existing_entitlement_grant',
    });
    expect(sqlText).toBe('select grant_id::text from public.qry_saju_narrative_current_chapter_grant_v1($1::uuid,$2,$3) limit 1');
    expect(sqlValues).toEqual([
      '11111111-1111-4111-8111-111111111111',
      SAJU_NARRATIVE_CHAPTER_ENTITLEMENT_KEY_V1,
      'narrative:22222222-2222-4222-8222-222222222222:chapter:wealth.acquire',
    ]);
  });

  it('keeps the chapter scope deterministic and denies a missing Grant', async () => {
    expect(getSajuNarrativeChapterGrantScopeKeyV1('reading-1', 'family.parents'))
      .toBe('narrative:reading-1:chapter:family.parents');
    const resolver = createSajuNarrativeGrantResolverV1({
      sql: { async query() { return { rows: [] }; } },
      async resolveExistingBaseGrant() { return null; },
    });
    await expect(resolver.resolve({
      subjectId: 'subject-001',
      readingId: 'reading-001',
      specialtyId: 'family',
      target: { kind: 'chapter', chapterId: 'family.parents' },
    })).resolves.toBeNull();
  });
});
