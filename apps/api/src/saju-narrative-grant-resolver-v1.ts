import type { SajuNarrativeTargetDraft } from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import type { SajuNarrativeSpecialtyIdV1 } from '../../../packages/domain/src/saju-narrative-product-policy-v1.js';
import type { SajuNarrativeSqlClientV1 } from './saju-narrative-persistence-v1.js';

export const SAJU_NARRATIVE_BASE_ENTITLEMENT_KEY_V1 = 'saju_narrative.base' as const;
export const SAJU_NARRATIVE_CHAPTER_ENTITLEMENT_KEY_V1 = 'saju_narrative.chapter' as const;

export interface SajuNarrativeCurrentGrantV1 {
  readonly grantId: string;
  readonly source: 'existing_approved_saju_grant' | 'existing_entitlement_grant';
}

export interface SajuNarrativeGrantResolverV1 {
  resolveBaseGrant(input: Readonly<{
    subjectId: string;
    readingId: string;
    specialtyId: SajuNarrativeSpecialtyIdV1;
    originatingGrantId?: string;
  }>): Promise<SajuNarrativeCurrentGrantV1 | null>;
  resolveChapterGrant(input: Readonly<{
    subjectId: string;
    readingId: string;
    chapterId: string;
  }>): Promise<SajuNarrativeCurrentGrantV1 | null>;
  resolve(input: Readonly<{
    subjectId: string;
    readingId: string;
    specialtyId: SajuNarrativeSpecialtyIdV1;
    target: SajuNarrativeTargetDraft;
    originatingGrantId?: string;
  }>): Promise<SajuNarrativeCurrentGrantV1 | null>;
}

export function getSajuNarrativeChapterGrantScopeKeyV1(
  readingId: string,
  chapterId: string,
): string {
  if (readingId.trim().length === 0 || chapterId.trim().length === 0) {
    throw new Error('NARRATIVE_GRANT_SCOPE_INVALID');
  }
  return `narrative:${readingId}:chapter:${chapterId}`;
}

/**
 * Chapter access extends the existing Commerce entitlement_grants authority.
 * Base access is delegated to the existing signed Saju Reader/current-Grant path.
 */
export function createSajuNarrativeGrantResolverV1(input: Readonly<{
  sql: SajuNarrativeSqlClientV1;
  resolveExistingBaseGrant: SajuNarrativeGrantResolverV1['resolveBaseGrant'];
}>): SajuNarrativeGrantResolverV1 {
  const resolveBaseGrant = input.resolveExistingBaseGrant;
  const resolveChapterGrant: SajuNarrativeGrantResolverV1['resolveChapterGrant'] =
    async ({ subjectId, readingId, chapterId }) => {
      const scopeKey = getSajuNarrativeChapterGrantScopeKeyV1(readingId, chapterId);
      const result = await input.sql.query<{ grant_id: string }>(
        `select grant_id::text from public.qry_saju_narrative_current_chapter_grant_v1($1::uuid,$2,$3) limit 1`,
        [subjectId, SAJU_NARRATIVE_CHAPTER_ENTITLEMENT_KEY_V1, scopeKey],
      );
      const row = result.rows[0];
      return row === undefined
        ? null
        : Object.freeze({ grantId: row.grant_id, source: 'existing_entitlement_grant' });
    };
  const resolve: SajuNarrativeGrantResolverV1['resolve'] = async ({
    subjectId, readingId, specialtyId, target, originatingGrantId,
  }) => target.kind === 'base'
    ? originatingGrantId === undefined
      ? null
      : resolveBaseGrant({ subjectId, readingId, specialtyId, originatingGrantId })
    : resolveChapterGrant({ subjectId, readingId, chapterId: target.chapterId });
  return Object.freeze({ resolveBaseGrant, resolveChapterGrant, resolve });
}
