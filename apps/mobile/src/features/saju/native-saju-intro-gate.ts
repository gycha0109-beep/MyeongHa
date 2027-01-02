import {File,Paths} from 'expo-file-system';
import {createSajuIntroGate,SAJU_FIRST_VISIT_MARKER} from './mobile-saju-intro';

const marker=()=>new File(Paths.document,SAJU_FIRST_VISIT_MARKER);
export const sajuIntroGate=createSajuIntroGate({
 exists:()=>marker().exists,
 save:()=>{const file=marker();file.create({overwrite:false});file.write('1');},
});
