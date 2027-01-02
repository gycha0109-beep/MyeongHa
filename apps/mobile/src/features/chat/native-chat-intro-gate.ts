import {File,Paths} from 'expo-file-system';
import {createOneTimeIntroGate} from '@/features/saju/mobile-saju-intro';
export const CHAT_FIRST_VISIT_MARKER='myeongha-chat-first-visit-v1.seen';
const marker=()=>new File(Paths.document,CHAT_FIRST_VISIT_MARKER);
export const chatIntroGate=createOneTimeIntroGate({exists:()=>marker().exists,save:()=>{const file=marker();file.create({overwrite:false});file.write('1');}},'chat');

const composerMarker=()=>new File(Paths.document,'myeongha-chat-composer-pending-v1.seen');
export function chatComposerPending(){try{return composerMarker().exists}catch{return false}}
export function saveChatComposerPending(){try{const file=composerMarker();if(!file.exists){file.create({overwrite:false});file.write('1')}}catch{}}
export function clearChatComposerPending(){try{const file=composerMarker();if(file.exists)file.delete()}catch{}}
