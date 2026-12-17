import type { IndependentNarrativePort } from './saju-independent-editorial-surface.js';
import type { MyeongHaApiClientV1 } from './http.js';
import type { NarrativeOwnedItem, NarrativeSpecialty, projectNarrativeReader } from './saju-narrative-surface.js';
import type { SajuNarrativeReaderResponseV1 } from './saju-narrative.js';
export type NarrativePairOptions={canConsent:boolean;canRevoke:boolean;consentId:string|null;relationshipContext:'romantic_partner'};
export interface NarrativeRehearsalPort {
 readonly enabled: boolean;
 readonly editorialEnabled?:boolean;
 readonly manualReview?:boolean;
 readonly independent?:IndependentNarrativePort;
 purchase(client:MyeongHaApiClientV1,bearer:string,specialtyId:NarrativeSpecialty,chapterId:string|null,readingId:string|null,consentId?:string):Promise<void>;
 pairOptions?(client:MyeongHaApiClientV1,bearer:string):Promise<NarrativePairOptions|null>;
 pairConsent?(client:MyeongHaApiClientV1,bearer:string,accept:boolean):Promise<void>;
 project(data:SajuNarrativeReaderResponseV1,item:NarrativeOwnedItem):ReturnType<typeof projectNarrativeReader>;
}
export const narrativeRehearsal: NarrativeRehearsalPort = {
 enabled:false,
 async purchase(){throw Error('REHEARSAL_DISABLED')},
 project(){throw Error('REHEARSAL_DISABLED')},
};
