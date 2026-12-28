import { subscribeMobileSubjectCredentialChangesV1 } from '@/core/session/mobile-subject-credential-changes';
import { createMobileSajuReuseV1 } from './mobile-saju-reuse';

export const mobileSajuReuseV1 = createMobileSajuReuseV1();
subscribeMobileSubjectCredentialChangesV1(mobileSajuReuseV1.invalidate);
