import { getEditorialProductV2 } from '../../../packages/domain/src/saju-editorial-products-v2.js';
import { getSajuV11TemporalProductPolicyByComponentV1 } from '../../../packages/domain/src/saju-v11-temporal-product-policy-v1.js';
import { assertNarrativeCommerceModeV1 } from './commerce-verified-narrative-fulfillment-v1.js';
import { executePostgresSubjectTransactionV1,type PostgresSubjectPoolV1 } from './postgres-subject-execution.js';
import type { VerifiedSubjectIdentityEvidenceV1 } from './subject-identity-resolver.js';
import { requireExpertV11 } from './saju-expert-v11-consumption.js';

export type IndependentEditorialProductId='relationship'|'compatibility'|'year'|'month';
export const INDEPENDENT_EDITORIAL_PRODUCTS=['relationship','compatibility','year','month'] as const;
export function isIndependentEditorialProductId(value:unknown):value is IndependentEditorialProductId {
 return typeof value==='string'&&(INDEPENDENT_EDITORIAL_PRODUCTS as readonly string[]).includes(value);
}
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
export function independentEditorialEditionRef(productId:IndependentEditorialProductId):string{
 if(productId==='year'||productId==='month')return getSajuV11TemporalProductPolicyByComponentV1(productId).productId;
 return 'saju-editorial-'+productId+'-v2';
}
export async function admitIndependentEditorialPurchaseV1(input:Readonly<{
 pool:PostgresSubjectPoolV1;verifiedEvidence:VerifiedSubjectIdentityEvidenceV1;
 productId:IndependentEditorialProductId;offerId:string;recordId:string;consentId?:string;idempotencyKey:string;
}>){
 requireExpertV11(process.env.NODE_ENV!=='production'&&process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE==='explicit-local-only'&&process.env.MYEONGHA_EXPERT_V11_DB==='explicit-local-only','INDEPENDENT_EDITORIAL_ISOLATED_ONLY');
 requireExpertV11(isIndependentEditorialProductId(input.productId)&&uuid.test(input.offerId)&&uuid.test(input.recordId)&&typeof input.idempotencyKey==='string'&&input.idempotencyKey.trim().length>=1&&input.idempotencyKey.length<=200,'INDEPENDENT_CHECKOUT_INVALID');
 const product=getEditorialProductV2(input.productId);
 requireExpertV11(input.verifiedEvidence.kind==='member'&&(product.route==='pair'?typeof input.consentId==='string'&&uuid.test(input.consentId):input.consentId===undefined),'INDEPENDENT_CHECKOUT_SCOPE');
 return executePostgresSubjectTransactionV1({pool:input.pool,verifiedEvidence:input.verifiedEvidence,execute:async({client,resolvedSubject})=>{
  await assertNarrativeCommerceModeV1(client,'isolated_rehearsal');
  const {rows}=await client.query<{intent_id:string;reading_id:string;edition_ref:string;replayed:boolean}>('select intent_id::text,reading_id::text,edition_ref,replayed from public.cmd_admit_saju_independent_editorial_v1($1::uuid,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::text)',[resolvedSubject.subjectId,input.offerId,input.recordId,input.productId,input.consentId??null,input.idempotencyKey]);
  const row=rows[0];
  requireExpertV11(rows.length===1&&row&&uuid.test(row.intent_id)&&uuid.test(row.reading_id)&&row.edition_ref===independentEditorialEditionRef(input.productId)&&typeof row.replayed==='boolean','INDEPENDENT_CHECKOUT_RESULT');
  return {intentId:row.intent_id,readingId:row.reading_id,editionRef:row.edition_ref,replayed:row.replayed};
 }});
}
