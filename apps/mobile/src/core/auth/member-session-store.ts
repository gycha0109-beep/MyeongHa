import {
  parseStoredMemberSessionV1,
  serializeMemberSessionV1,
  type MemberSessionV1,
} from '@myeongha/api-client';

import { mobileMemberIdentityHintV1 } from './mobile-member-identity-hint';

import type { SecureKeyValueStoreV1 } from '@/core/auth/guest-credential-store';
import { emitMobileSubjectCredentialChangedV1 } from '@/core/session/mobile-subject-credential-changes';

export const MOBILE_MEMBER_SESSION_KEY_V1 =
  'myeongha.mobile.memberSession.v1' as const;

export type MobileMemberSessionStoreErrorCodeV1 =
  | 'MOBILE_MEMBER_SESSION_READ_FAILED'
  | 'MOBILE_MEMBER_SESSION_INVALID'
  | 'MOBILE_MEMBER_SESSION_WRITE_FAILED'
  | 'MOBILE_MEMBER_SESSION_PERSIST_FAILED'
  | 'MOBILE_MEMBER_SESSION_CLEAR_FAILED';

export class MobileMemberSessionStoreErrorV1 extends Error {
  constructor(
    readonly code: MobileMemberSessionStoreErrorCodeV1,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'MobileMemberSessionStoreErrorV1';
  }
}

export interface MobileMemberSessionStoreV1 {
  read(): Promise<MemberSessionV1 | null>;
  write(session: MemberSessionV1): Promise<MemberSessionV1>;
  clear(expectedAccessToken?: string): Promise<boolean>;
}

export function createMobileMemberSessionStoreV1(
  secureStore: SecureKeyValueStoreV1,
): MobileMemberSessionStoreV1 {
  async function readRaw(): Promise<string | null> {
    try {
      return await secureStore.getItemAsync(MOBILE_MEMBER_SESSION_KEY_V1);
    } catch (error) {
      throw new MobileMemberSessionStoreErrorV1(
        'MOBILE_MEMBER_SESSION_READ_FAILED',
        '모바일 회원 세션을 안전하게 읽지 못했습니다.',
        { cause: error },
      );
    }
  }

  async function read(): Promise<MemberSessionV1 | null> {
    const raw = await readRaw();
    if (raw === null) return null;

    try {
      return parseStoredMemberSessionV1(raw);
    } catch (error) {
      throw new MobileMemberSessionStoreErrorV1(
        'MOBILE_MEMBER_SESSION_INVALID',
        '저장된 모바일 회원 세션이 올바르지 않습니다.',
        { cause: error },
      );
    }
  }

  async function write(session: MemberSessionV1): Promise<MemberSessionV1> {
    const serialized = serializeMemberSessionV1(session);
    // A token refresh for the SAME verified Member is not a Subject switch.
    // Do not recursively reload focused Records during auth refresh.
    const previousRaw = await readRaw().catch(() => null);
    try {
      await secureStore.setItemAsync(MOBILE_MEMBER_SESSION_KEY_V1, serialized);
    } catch (error) {
      throw new MobileMemberSessionStoreErrorV1(
        'MOBILE_MEMBER_SESSION_WRITE_FAILED',
        '모바일 회원 세션을 안전하게 저장하지 못했습니다.',
        { cause: error },
      );
    }

    const observed = await readRaw();
    if (observed !== serialized) {
      throw new MobileMemberSessionStoreErrorV1(
        'MOBILE_MEMBER_SESSION_PERSIST_FAILED',
        '모바일 회원 세션 저장 결과를 확인하지 못했습니다.',
      );
    }

    const persisted = parseStoredMemberSessionV1(observed);
    let sameSubject = false;
    if (previousRaw !== null) {
      try {
        const previous = parseStoredMemberSessionV1(previousRaw);
        const previousIdentity=mobileMemberIdentityHintV1(previous);
        const nextIdentity=mobileMemberIdentityHintV1(persisted);
        sameSubject=previousIdentity!==null&&nextIdentity!==null
          ? previousIdentity===nextIdentity
          : previous.accessToken===persisted.accessToken;
      } catch {
        // A corrupt prior session is not evidence that the Subject persisted.
      }
    }
    if (!sameSubject) emitMobileSubjectCredentialChangedV1();
    return persisted;
  }

  async function clear(expectedAccessToken?: string): Promise<boolean> {
    const current = await read();
    if (current === null) return true;
    if (
      expectedAccessToken !== undefined &&
      current.accessToken !== expectedAccessToken
    ) {
      return false;
    }

    try {
      await secureStore.deleteItemAsync(MOBILE_MEMBER_SESSION_KEY_V1);
    } catch (error) {
      throw new MobileMemberSessionStoreErrorV1(
        'MOBILE_MEMBER_SESSION_CLEAR_FAILED',
        '모바일 회원 세션을 안전하게 제거하지 못했습니다.',
        { cause: error },
      );
    }

    const cleared = (await readRaw()) === null;
    if (cleared) emitMobileSubjectCredentialChangedV1();
    return cleared;
  }

  return Object.freeze({ read, write, clear });
}
