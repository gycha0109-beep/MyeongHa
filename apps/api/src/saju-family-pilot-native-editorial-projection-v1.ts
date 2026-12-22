import {createHash} from 'node:crypto';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {assembleEditorialPlanV2,type EditorialPlanScopedReaderV2,type EditorialPlanSourceScopeV2} from './saju-expert-v11-editorial-plan-v2.js';
import {projectCustomerSpecialistPlanV1,projectCustomerSeasonalPlanV1} from './saju-customer-reading-source-v1.js';
import {projectCustomerSeasonalSourceV1} from './saju-customer-seasonal-source-v1.js';
import type {Birth} from './saju-expert-v11-service-adapter.js';
import {buildCustomerCharacterFirstPreviewV1} from './saju-customer-character-writing-v1.js';
import {loadCustomerEditorialQuestions,prepareCustomerEditorialPrompt} from './saju-customer-editorial-writer-v1.js';
import {FAMILY_PILOT_PREPARED_SOURCE_MAX_BYTES_V1} from './saju-family-pilot-prepared-proof-v1.js';
import {readMemberZeroCheckoutPromptV1,type JobLease} from './saju-member-zero-issuer-job-v1.js';
type FamilyPilotLease=Omit<JobLease,'releaseRef'|'providerBudgetMicroUsd'>;
import type {ExpertV11Product} from './saju-expert-v11-consumption.js';

const sourceHash=/^[a-f0-9]{64}$/u;
function need(v:unknown):asserts v{if(!v)throw Error('FAMILY_PILOT_NATIVE_EDITORIAL_PROJECTION');}
/** The private same-process engine projection is not an authorization.
 * The output bytes still need the separately verified engine and release proofs.
 * The data adapter never creates a test receipt or changes a production flag. */
export function projectNativeFamilyPilotEditorialV1(input:Readonly<{
 lease:FamilyPilotLease;scope:EditorialPlanSourceScopeV2;nativeSourceHash:string;nativeReader:EditorialPlanScopedReaderV2;
 subject?:{personRef:string;birth:Birth};referenceDateTime?:string;verifiedNativeRoot?:string;
}>){
 const {lease,scope,nativeSourceHash,nativeReader}=input;
 const product=getEditorialProductV2(lease.productId);
 need((product.route==='specialist'||product.route==='seasonal')&&scope.period.monthCount===12&&!scope.target&&sourceHash.test(nativeSourceHash));
 const engineProduct={domain:product.domain as ExpertV11Product['domain'],chapterId:product.kind==='base'||product.route==='seasonal'?null:product.id as ExpertV11Product['chapterId']};
 const plan=assembleEditorialPlanV2(product,engineProduct,scope,nativeSourceHash,nativeReader);
 const source=product.route==='seasonal'?(()=>{
  need(input.subject&&input.referenceDateTime&&input.verifiedNativeRoot==='/saju-native-2831');
  return projectCustomerSeasonalPlanV1(projectCustomerSeasonalSourceV1({...input.subject,referenceDateTime:input.referenceDateTime,period:scope.period},input.verifiedNativeRoot));
 })():projectCustomerSpecialistPlanV1(plan,'single');
 const preview=buildCustomerCharacterFirstPreviewV1(source,true);
 const design=loadCustomerEditorialQuestions().get(product.id);need(design);
 const prompt=prepareCustomerEditorialPrompt(preview,design);
 const bytes=Buffer.from(JSON.stringify({version:'myeongha-family-pilot-approved-source-v1',productId:product.id,system:prompt.system,user:prompt.user,
  chapters:product.sections.map(s=>({id:s.id,references:[...(prompt.references.get(s.id)??[])].map(([id,refs])=>[id,refs.map(ref=>sourceHash.test(ref)?ref:createHash('sha256').update('native-evidence-v1:'+ref).digest('hex'))])}))}));
 need(bytes.byteLength<=FAMILY_PILOT_PREPARED_SOURCE_MAX_BYTES_V1);
 const roundtrip=readMemberZeroCheckoutPromptV1(bytes,lease);
 need(roundtrip.promptHash===prompt.promptHash&&roundtrip.allowed.size===product.sections.length&&
  [...roundtrip.references.values()].some(c=>c.size>0));
 return bytes;
}
