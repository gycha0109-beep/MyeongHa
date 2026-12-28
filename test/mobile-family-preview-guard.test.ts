import { afterEach, describe, expect, it, vi } from 'vitest';
describe('family preview examples are opt-in',()=>{
 afterEach(()=>{vi.unstubAllEnvs();vi.resetModules();});
 it('does not expose a local example as a real report by default',async()=>{
  vi.stubEnv('EXPO_PUBLIC_MYEONGHA_FAMILY_PREVIEW','');
  const m=await import('../apps/mobile/src/features/records/local-report-preview.js');
  expect(m.LOCAL_REPORT_PREVIEW_ENABLED).toBe(false);
  expect(m.isLocalReportPreview(m.LOCAL_REPORT_PREVIEW_ID)).toBe(false);
 });
 it('allows labeled synthetic examples only in the family APK build',async()=>{
  vi.stubEnv('EXPO_PUBLIC_MYEONGHA_FAMILY_PREVIEW','1');
  const m=await import('../apps/mobile/src/features/records/local-report-preview.js');
  expect(m.LOCAL_REPORT_PREVIEW_ENABLED).toBe(true);
  expect(m.isLocalReportPreview(m.LOCAL_REPORT_PREVIEW_ID)).toBe(true);
  expect(m.LOCAL_REPORT_PREVIEW_RECORD.readingContractVersion).toBe('local-ui-preview-only');
 });
});
