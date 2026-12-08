import { executePostgresCommerceInternalTransactionV1 } from './postgres-commerce-internal-execution.js';
import { executePostgresSubjectTransactionV1, type PostgresSubjectPoolV1, type PostgresTransactionQueryV1 } from './postgres-subject-execution.js';
import type { VerifiedSubjectIdentityEvidenceV1 } from './subject-identity-resolver.js';
import type { VerifiedCommerceEvidenceV2 } from './verified-commerce-evidence.js';
import { SAJU_NARRATIVE_RELEASE_GATE_V1 } from './saju-narrative-generation-v1.js';

export type NarrativeReceiptFulfillmentV1 = 'granted' | 'replayed' | 'not_narrative';

export type NarrativeCommerceModeV1 = 'approved_release' | 'isolated_rehearsal';

export async function assertNarrativeCommerceModeV1(client: PostgresTransactionQueryV1, mode: NarrativeCommerceModeV1) {
  if (mode === 'approved_release') {
    if (!SAJU_NARRATIVE_RELEASE_GATE_V1.salesEnabled || !SAJU_NARRATIVE_RELEASE_GATE_V1.officialIssuanceEnabled) throw Error('NARRATIVE_SALE_HELD');
    return;
  }
  if (mode !== 'isolated_rehearsal') throw Error('NARRATIVE_SALE_HELD');
  const {rows}=await client.query<{isolated:boolean}>("select current_database()='myeongha_saju_sandbox_v1' and to_regclass('public.myeongha_owner_administrators_v1') is not null as isolated");
  if(rows.length!==1 || rows[0]?.isolated!==true) throw Error('NARRATIVE_ISOLATED_DATABASE_REQUIRED');
}

export async function admitSajuNarrativePurchaseV1(input: Readonly<{
  pool: PostgresSubjectPoolV1;
  verifiedEvidence: VerifiedSubjectIdentityEvidenceV1;
  mode: NarrativeCommerceModeV1;
  offerId: string;
  recordId: string;
  baseReadingId?: string;
  idempotencyKey: string;
}>) {
  return executePostgresSubjectTransactionV1({pool:input.pool,verifiedEvidence:input.verifiedEvidence,execute:async({client,resolvedSubject})=>{
    await assertNarrativeCommerceModeV1(client,input.mode);
    const {rows}=await client.query<{intent_id:string;reading_id:string;edition_ref:string;replayed:boolean}>(
      'select intent_id::text,reading_id::text,edition_ref,replayed from public.cmd_admit_saju_narrative_purchase_v1($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::text)',
      [resolvedSubject.subjectId,input.offerId,input.recordId,input.baseReadingId??null,input.idempotencyKey],
    );
    const row=rows[0];
    if(rows.length!==1||!row||typeof row.intent_id!=='string'||typeof row.reading_id!=='string'||typeof row.edition_ref!=='string'||typeof row.replayed!=='boolean')throw Error('NARRATIVE_ADMISSION_RESULT_INVALID');
    return Object.freeze({intentId:row.intent_id,readingId:row.reading_id,editionRef:row.edition_ref,replayed:row.replayed});
  }});
}

export async function fulfillVerifiedSajuNarrativeReceiptV1(input: Readonly<{
  pool: PostgresSubjectPoolV1;
  receiptId: string;
  evidence: VerifiedCommerceEvidenceV2;
  mode: NarrativeCommerceModeV1;
}>):Promise<NarrativeReceiptFulfillmentV1|undefined>{
  if(input.evidence.provider!=='portone_v2'||input.evidence.platform!=='web'||input.evidence.environment!=='production'||input.evidence.currentState!=='active')return undefined;
  return executePostgresCommerceInternalTransactionV1({pool:input.pool,execute:async({client})=>{
    await assertNarrativeCommerceModeV1(client,input.mode);
    const {rows}=await client.query<{outcome:unknown;grant_count:unknown}>(
      'select outcome,grant_count from public.internal_fulfill_verified_saju_narrative_receipt_v1($1::uuid)',[input.receiptId]);
    const row=rows[0];
    if(rows.length===1&&row){
      if(row.outcome==='not_narrative'&&row.grant_count===0)return row.outcome;
      if((row.outcome==='granted'||row.outcome==='replayed')&&row.grant_count===1)return row.outcome;
    }
    throw Error('NARRATIVE_FULFILLMENT_RESULT_INVALID');
  }});
}
