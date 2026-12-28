import { nativeMobileRuntimeV1 } from '@/core/runtime/native-mobile-runtime';
import { createMobileHomeServiceV1 } from '@/features/home/mobile-home-service';

import { mobileSajuReuseV1 } from '@/features/saju/native-mobile-saju-reuse';
import type { CurrentBirthProfileV1 } from '@myeongha/api-client';

const service = createMobileHomeServiceV1({
  client: nativeMobileRuntimeV1.apiClient,
  session: nativeMobileRuntimeV1.subjectSession,
});

export const mobileHomeServiceV1 = Object.freeze({
  ...service,
  calculateCurrentSaju(profile?: CurrentBirthProfileV1) {
    return profile ? mobileSajuReuseV1.calculate(profile, () => service.calculateCurrentSaju()) : service.calculateCurrentSaju();
  },
});
