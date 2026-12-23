import { createHmac, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { SajuProductionCalculationIngressArtifactV1 } from '../../../packages/domain/src/index.js';
import type { VerifiedSubjectIdentityEvidenceV1 } from './subject-identity-resolver.js';
import { executePostgresSubjectTransactionV1, type PostgresSubjectPoolV1, type PostgresTransactionQueryV1 } from './postgres-subject-execution.js';

export type SajuCalculationCacheContextV1 = Readonly<{
  evidence: VerifiedSubjectIdentityEvidenceV1;
  subjectId: string;
  revisionId: string;
}>;
export interface SajuCalculationCacheV1 {
  get(context: SajuCalculationCacheContextV1, client?: PostgresTransactionQueryV1): Promise<SajuProductionCalculationIngressArtifactV1 | null>;
  put(context: SajuCalculationCacheContextV1, artifact: SajuProductionCalculationIngressArtifactV1): Promise<void>;
}

const SCHEMA = 'myeongha-saju-production-calculation-ingress-v1';
function validArtifact(value: unknown, revisionId: string): value is SajuProductionCalculationIngressArtifactV1 {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Partial<SajuProductionCalculationIngressArtifactV1>;
  return item.schemaVersion === SCHEMA && item.kind === 'saju_calculation_evidence' &&
    item.semanticAuthority === 'calculation_only' && item.interpretationAuthorized === false &&
    item.birthRevisionRef === revisionId && !!item.snapshot?.pillars && !!item.snapshot.provenance?.engine &&
    !!item.snapshot.completeness && !!item.source?.contentHash;
}
export function createSajuCalculationCacheV1(input: {
  pool: PostgresSubjectPoolV1;
  /** This release must follow the production engine, not an unrelated web build. */
  engineRelease: string;
  secret: string;
}): SajuCalculationCacheV1 {
  const release = 'chart-cache-v1:' + input.engineRelease;
  // Domain separation: the shared runtime secret is never reused as an AES key.
  const key = createHmac('sha256', input.secret).update('myeongha:saju-calculation-cache:aes-gcm:v1').digest();
  const aad = (ctx: SajuCalculationCacheContextV1) => Buffer.from(JSON.stringify([ctx.subjectId,ctx.revisionId,release]),'utf8');
  function seal(ctx: SajuCalculationCacheContextV1, artifact: SajuProductionCalculationIngressArtifactV1) {
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm',key,nonce);
    cipher.setAAD(aad(ctx));
    const bytes = Buffer.concat([cipher.update(JSON.stringify(artifact),'utf8'),cipher.final()]);
    return Buffer.concat([nonce,cipher.getAuthTag(),bytes]).toString('base64');
  }
  function unseal(ctx: SajuCalculationCacheContextV1, sealed: string): SajuProductionCalculationIngressArtifactV1 | null {
    const raw = Buffer.from(sealed,'base64');
    if(raw.length < 29 || sealed.length > 131072) return null;
    const decipher = createDecipheriv('aes-256-gcm',key,raw.subarray(0,12));
    decipher.setAAD(aad(ctx));
    decipher.setAuthTag(raw.subarray(12,28));
    const artifact: unknown = JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)),decipher.final()]).toString('utf8'));
    return validArtifact(artifact,ctx.revisionId)?artifact:null;
  }
  return {
    async get(ctx,client){
      async function read(c:PostgresTransactionQueryV1){
        const {rows}=await c.query<{sealed_artifact:string}>('select sealed_artifact from public.qry_saju_calculation_cache_v1($1::uuid,$2::uuid,$3::text)',[ctx.subjectId,ctx.revisionId,release]);
        return rows.length===1?rows[0]?.sealed_artifact??null:null;
      }
      try {
        let sealed:string|null;
        if(client){
          // Protect the already-authorized Birth read if a cache query fails.
          await client.query('SAVEPOINT saju_chart_cache');
          try {sealed=await read(client);await client.query('RELEASE SAVEPOINT saju_chart_cache');}
          catch {await client.query('ROLLBACK TO SAVEPOINT saju_chart_cache');await client.query('RELEASE SAVEPOINT saju_chart_cache');sealed=null;}
        } else {
          sealed=await executePostgresSubjectTransactionV1({pool:input.pool,verifiedEvidence:ctx.evidence,execute:async ({client,resolvedSubject})=>resolvedSubject.subjectId===ctx.subjectId?read(client):null});
        }
        return sealed?unseal(ctx,sealed):null;
      } catch { return null; } // Cache corruption, rotation or outage must not block fresh calculation.
    },
    async put(ctx,artifact){
      if(!validArtifact(artifact,ctx.revisionId)) return;
      try {
        const sealed=seal(ctx,artifact);
        if(sealed.length>131072) return;
        await executePostgresSubjectTransactionV1({pool:input.pool,verifiedEvidence:ctx.evidence,execute:async({client,resolvedSubject})=>{
          if(resolvedSubject.subjectId!==ctx.subjectId)return;
          await client.query('select public.cmd_saju_calculation_cache_v1($1::uuid,$2::uuid,$3::text,$4::text)',[ctx.subjectId,ctx.revisionId,release,sealed]);
        }});
      } catch { /* Cache write failure must not discard the successfully calculated chart. */ }
    },
  };
}

