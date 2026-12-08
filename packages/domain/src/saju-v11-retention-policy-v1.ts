export const SAJU_V11_RETENTION_POLICY_REVISION_V1 = 'saju-v11-retention-20261206' as const;
export const SAJU_V11_RETENTION_TIME_ZONE_V1 = 'Asia/Seoul' as const;
export const SAJU_V11_RETENTION_NOTICE_DAYS_V1 = Object.freeze([30, 7, 1] as const);

export const SAJU_V11_RETENTION_POLICY_V1 = Object.freeze({
  revision: SAJU_V11_RETENTION_POLICY_REVISION_V1,
  timeZone: SAJU_V11_RETENTION_TIME_ZONE_V1,
  internalEvidenceCalendarMonths: 1,
  completedReportCalendarMonths: 12,
  noticeDays: SAJU_V11_RETENTION_NOTICE_DAYS_V1,
  appliesTo: 'newly-issued-and-explicitly-accepted-v11-products',
  appliesRetroactively: false,
  legacyAccess: 'preserve-original-entitlement-and-period',
  dispute: 'hold-only-required-material-until-resolution-then-reassess',
  legalRecords: 'preserve-minimum-required-contract-payment-and-dispute-evidence',
} as const);

export type SajuV11RetentionDeadlinesV1 = Readonly<{
  issuedAt: string;
  evidenceExpiresAt: string;
  reportExpiresAt: string;
  noticeAt: Readonly<{ 30: string; 7: string; 1: string }>;
}>;

export type SajuV11RetentionAdmissionInputV1 = Readonly<{
  productId: string;
  policyRevision: string | null;
  termsAcceptedAt: string | null;
  issuedAt: string;
  legacyPurchase?: boolean;
}>;

export type SajuV11RetentionRecordV1 = SajuV11RetentionDeadlinesV1 & Readonly<{
  productId: string;
  policyRevision: typeof SAJU_V11_RETENTION_POLICY_REVISION_V1;
  termsAcceptedAt: string;
}>;

function parseKstParts(value: string): Readonly<{
  year: number; month: number; day: number; hour: number; minute: number; second: number; millisecond: number;
}> {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error('SAJU_V11_RETENTION_DATE_INVALID');
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: SAJU_V11_RETENTION_TIME_ZONE_V1,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const valueOf = (key: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === key)?.value);
  return {
    year: valueOf('year'), month: valueOf('month'), day: valueOf('day'),
    hour: valueOf('hour'), minute: valueOf('minute'), second: valueOf('second'),
    millisecond: date.getUTCMilliseconds(),
  };
}

function addKstCalendarMonths(value: string, months: number): string {
  const source = parseKstParts(value);
  const absoluteMonth = source.year * 12 + (source.month - 1) + months;
  const year = Math.floor(absoluteMonth / 12);
  const monthIndex = absoluteMonth - year * 12;
  const month = monthIndex + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(source.day, lastDay);
  const utcMillis = Date.UTC(
    year, month - 1, day, source.hour, source.minute, source.second, source.millisecond,
  ) - (9 * 60 * 60 * 1000);
  return new Date(utcMillis).toISOString();
}

function subtractDays(value: string, days: number): string {
  const instant = Date.parse(value);
  if (!Number.isFinite(instant)) throw new Error('SAJU_V11_RETENTION_DATE_INVALID');
  return new Date(instant - days * 24 * 60 * 60 * 1000).toISOString();
}

export function calculateSajuV11RetentionDeadlinesV1(issuedAt: string): SajuV11RetentionDeadlinesV1 {
  const issued = new Date(issuedAt);
  if (!Number.isFinite(issued.getTime())) throw new Error('SAJU_V11_RETENTION_DATE_INVALID');
  const normalizedIssuedAt = issued.toISOString();
  const evidenceExpiresAt = addKstCalendarMonths(normalizedIssuedAt, 1);
  const reportExpiresAt = addKstCalendarMonths(normalizedIssuedAt, 12);
  return Object.freeze({
    issuedAt: normalizedIssuedAt,
    evidenceExpiresAt,
    reportExpiresAt,
    noticeAt: Object.freeze({
      30: subtractDays(reportExpiresAt, 30),
      7: subtractDays(reportExpiresAt, 7),
      1: subtractDays(reportExpiresAt, 1),
    }),
  });
}

/** Legacy purchases are deliberately outside the new one-year retention contract. */
export function admitSajuV11RetentionV1(
  input: SajuV11RetentionAdmissionInputV1,
): SajuV11RetentionRecordV1 | null {
  if (input.legacyPurchase === true || input.termsAcceptedAt === null) return null;
  if (input.policyRevision !== SAJU_V11_RETENTION_POLICY_REVISION_V1) {
    throw new Error('SAJU_V11_RETENTION_POLICY_REVISION_MISMATCH');
  }
  const issuedAt = new Date(input.issuedAt);
  const acceptedAt = new Date(input.termsAcceptedAt);
  if (!Number.isFinite(issuedAt.getTime()) || !Number.isFinite(acceptedAt.getTime())) {
    throw new Error('SAJU_V11_RETENTION_DATE_INVALID');
  }
  if (acceptedAt.getTime() > issuedAt.getTime()) {
    throw new Error('SAJU_V11_RETENTION_TERMS_ACCEPTED_AFTER_ISSUE');
  }
  const deadlines = calculateSajuV11RetentionDeadlinesV1(issuedAt.toISOString());
  return Object.freeze({
    ...deadlines,
    productId: input.productId,
    policyRevision: SAJU_V11_RETENTION_POLICY_REVISION_V1,
    termsAcceptedAt: acceptedAt.toISOString(),
  });
}
