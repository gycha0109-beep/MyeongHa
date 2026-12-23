import { describe, expect, it, vi } from 'vitest';
import { createSajuCalculationCacheV1 } from './saju-calculation-cache-v1.js';
import type { PostgresSubjectPoolV1, PostgresSubjectConnectionV1, PostgresTransactionQueryV1 } from './postgres-subject-execution.js';
import type { SajuProductionCalculationIngressArtifactV1 } from '../../../packages/domain/src/index.js';
const subjectId='11111111-1111-4111-8111-111111111111',revisionId='22222222-2222-4222-8222-222222222222';
const otherRevision='33333333-3333-4333-8333-333333333333';
const evidence={kind:'member',verifiedAuthUserId:'44444444-4444-4444-8444-444444444444'} as const;
const ctx={subjectId,revisionId,evidence};
const artifact={schemaVersion:'myeongha-saju-production-calculation-ingress-v1',kind:'saju_calculation_evidence',semanticAuthority:'calculation_only',interpretationAuthorized:false,birthRevisionRef:revisionId,source:{contentHash:'fixture-hash'},snapshot:{pillars:{},provenance:{engine:{name:'fixture',version:'1'}},completeness:{},snapshotId:'private-marker'}} as unknown as SajuProductionCalculationIngressArtifactV1;
function fixture(){
 let stored:{subject:string;revision:string;release:string;sealed:string}|null=null;
 const query=vi.fn(async (sql:string,args:readonly unknown[]=[])=>{
  if(sql.includes('begin_member_subject_context_v1')) return {rows:[{subjectId,subjectKind:'member'}]};
  if(sql.includes('qry_saju_calculation_cache_v1')){
   return {rows:stored&&stored.subject===args[0]&&stored.revision===args[1]&&stored.release===args[2]?[{sealed_artifact:stored.sealed}]:[]};
  }
  if(sql.includes('cmd_saju_calculation_cache_v1')){
   stored={subject:String(args[0]),revision:String(args[1]),release:String(args[2]),sealed:String(args[3])};
  }
  return {rows:[]};
 });
 const client={query,release:()=>{}} as unknown as PostgresSubjectConnectionV1;
 const pool={connect:async()=>client} as PostgresSubjectPoolV1;
 return {pool,client:client as PostgresTransactionQueryV1,stored:()=>stored,corrupt:()=>{if(stored)stored.sealed=Buffer.from('bad').toString('base64');}};
}
describe('encrypted current chart cache',()=>{
 it('reuses only the same active revision and engine release, without plaintext storage',async()=>{
  const f=fixture();
  const cache=createSajuCalculationCacheV1({pool:f.pool,engineRelease:'release-a',secret:'fixture-secret'});
  expect(await cache.get(ctx,f.client)).toBeNull();
  await cache.put(ctx,artifact);
  expect(f.stored()?.sealed).not.toContain('private-marker');
  expect(await cache.get(ctx,f.client)).toEqual(artifact);
  expect(await cache.get({...ctx,revisionId:otherRevision},f.client)).toBeNull();
  expect(await createSajuCalculationCacheV1({pool:f.pool,engineRelease:'release-b',secret:'fixture-secret'}).get(ctx,f.client)).toBeNull();
  expect(await createSajuCalculationCacheV1({pool:f.pool,engineRelease:'release-a',secret:'rotated-secret'}).get(ctx,f.client)).toBeNull();
  f.corrupt();
  expect(await cache.get(ctx,f.client)).toBeNull();
 });
 it('does not persist a mismatched revision or substitute another subject',async()=>{
  const f=fixture(),cache=createSajuCalculationCacheV1({pool:f.pool,engineRelease:'release-a',secret:'fixture-secret'});
  await cache.put({...ctx,revisionId:otherRevision},artifact);
  expect(f.stored()).toBeNull();
  await cache.put({...ctx,subjectId:otherRevision},artifact);
  expect(f.stored()).toBeNull();
 });
});

