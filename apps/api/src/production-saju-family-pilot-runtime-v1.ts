import {createSajuFamilyPilotV1} from './saju-family-pilot-v1.js';
import {createPostgresSajuFamilyPilotReaderV1,createPostgresSajuFamilyPilotStoreV1} from './saju-family-pilot-postgres-v1.js';
import {executePostgresSubjectTransactionV1,type PostgresSubjectPoolV1} from './postgres-subject-execution.js';
import {createProductionRequestIdentityVerifierV1} from './production-request-identity-verifier.js';
import {parseProductionUserDataRuntimeConfigV1,type ProductionUserDataRuntimeEnvV1} from './production-user-data-runtime-config.js';
import type {SajuNarrativeArtifactKeyProviderV1} from './saju-narrative-artifact-crypto-v1.js';

/** Install only on the existing authenticated serving origin, and only when the
 * dedicated issuer, database migration/roles and key provider are verified.
 * Does not modify any paid offer or make the standalone shop routable. */
export function createProductionSajuFamilyPilotRuntimeV1(input:{
 env:ProductionUserDataRuntimeEnvV1;
 pool:PostgresSubjectPoolV1;
 issuerAvailable:()=>Promise<boolean>;
 wakeIssuer?:()=>Promise<boolean>;
 keyProvider:SajuNarrativeArtifactKeyProviderV1;
 pilotEnabled:boolean;
}){
 const config=parseProductionUserDataRuntimeConfigV1(input.env);
 const verifier=createProductionRequestIdentityVerifierV1({config});
 return async function handleFamilyPilotRequest(request:Request):Promise<Response|undefined>{
  const u=new URL(request.url);
  if(!input.pilotEnabled||!/^\/api\/saju\/family-pilot\/(?:availability|redeem|readings\/[^/]+(?:\/pdf)?)$/u.test(u.pathname))return undefined;
  try{
   const evidence=await verifier.verifyRequestIdentity(request);
   if(evidence?.kind!=='member')return Response.json({error:'AUTHENTICATION_REQUIRED'},{status:401,headers:{'Cache-Control':'private, no-store'}});
   const getMember=()=>executePostgresSubjectTransactionV1({pool:input.pool,verifiedEvidence:evidence,execute:async({client,resolvedSubject})=>{
    if(resolvedSubject.subjectKind!=='member')return null;
    const {rows}=await client.query<{current_revision_id:string|null}>('select current_revision_id::text from public.qry_self_birth_profile_current_v1($1::uuid)',[resolvedSubject.subjectId]);
    if(rows.length>1)throw Error('FAMILY_PILOT_CURRENT_BIRTH_INTEGRITY');
    return {subjectId:resolvedSubject.subjectId,birthRevisionId:rows[0]?.current_revision_id??null};
   }});
   const handle=createSajuFamilyPilotV1({verifiedMember:getMember,issuerAvailable:input.issuerAvailable,
    ...(input.wakeIssuer?{wakeIssuer:input.wakeIssuer}:{}),
    store:createPostgresSajuFamilyPilotStoreV1(input.pool,evidence),
    readArtifact:createPostgresSajuFamilyPilotReaderV1(input.pool,evidence,input.keyProvider)});
   return handle(request);
  }catch{return Response.json({error:'FAMILY_PILOT_UNAVAILABLE'},{status:503,headers:{'Cache-Control':'private, no-store'}});}
 };
}
