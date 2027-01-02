import {File,Paths} from 'expo-file-system';
import {createOneTimeIntroGate} from '@/features/saju/mobile-saju-intro';
export const CHAT_FIRST_VISIT_MARKER='myeongha-chat-member-first-visit-v2.seen';
const marker=()=>new File(Paths.document,CHAT_FIRST_VISIT_MARKER);
export const chatIntroGate=createOneTimeIntroGate({exists:()=>marker().exists,save:()=>{const file=marker();file.create({overwrite:false});file.write('1');}},'chat');
