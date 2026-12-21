import {createMemberZeroPrivateUnwrapProviderV1} from '../apps/api/src/saju-member-zero-envelope-key-v1.ts';
import {createSajuMemberZeroReaderV1} from '../apps/api/src/saju-member-zero-reader-v1.ts';
import {createSajuNarrativeEnvironmentKeyProviderV1} from '../apps/api/src/saju-narrative-keyring-v1.ts';
import {createCloudflareSubjectPoolV1} from './cloudflare-hyperdrive-subject-pool.mjs';
import {approvedCloudflareAuthOriginV1,approvedCloudflareStage5HandoffV1,approvedCloudflarePostgresTargetV1} from './cloudflare-auth-db-api.mjs';
import {CLOUDFLARE_DIRECT_POSTGRES_CANDIDATE_LIMITS_V1} from '../apps/api/src/cloudflare-direct-postgres-candidate.ts';
import {parseProductionUserDataRuntimeConfigV1} from '../apps/api/src/production-user-data-runtime-config.ts';
import {createProductionRequestIdentityVerifierV1} from '../apps/api/src/production-request-identity-verifier.ts';

export function matchMemberOrderArchiveV1(url){
 if(url.search!=='')return null;
 if(url.pathname==='/api/saju/narrative/member-orders')return {readingId:null,pdf:false};
 const match=/^\/api\/saju\/narrative\/member-order\/([a-f0-9-]{36})(\/pdf)?$/u.exec(url.pathname);
 return match?{readingId:match[1],pdf:!!match[2]}:null;
}

export async function tryHandleCloudflareSajuMemberOrderArchiveV1(request,bindings){
 const route=matchMemberOrderArchiveV1(new URL(request.url));
 if(!route||!bindings?.MYEONGHA_MEMBER_ZERO_ARTIFACT_ACTIVE_KEY_REF||
   (bindings.MYEONGHA_MEMBER_ZERO_ARTIFACT_PRIVATE_JWK===undefined&&
    bindings.MYEONGHA_MEMBER_ZERO_ARTIFACT_KEYRING_JSON===undefined))return null;
 const origin=approvedCloudflareAuthOriginV1(request,bindings);
 if(!origin||!approvedCloudflareStage5HandoffV1(bindings,origin,false))
  return new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});
 const unavailable=()=>Response.json({error:'SAJU_ARCHIVE_UNAVAILABLE'},{status:503,headers:{'Cache-Control':'private, no-store'}});
 let pool;
 try{
  const config=parseProductionUserDataRuntimeConfigV1(bindings);
  if(!approvedCloudflarePostgresTargetV1(config,bindings))return unavailable();
  const identityVerifier=createProductionRequestIdentityVerifierV1({config});
  const delegatedPool={connect:()=>{
   pool??=createCloudflareSubjectPoolV1(config,bindings,CLOUDFLARE_DIRECT_POSTGRES_CANDIDATE_LIMITS_V1);
   return pool.connect();
  }};
  const keyProvider=bindings.MYEONGHA_MEMBER_ZERO_ARTIFACT_PRIVATE_JWK!==undefined
   ?createMemberZeroPrivateUnwrapProviderV1(bindings.MYEONGHA_MEMBER_ZERO_ARTIFACT_ACTIVE_KEY_REF,bindings.MYEONGHA_MEMBER_ZERO_ARTIFACT_PRIVATE_JWK)
   :createSajuNarrativeEnvironmentKeyProviderV1({
    MYEONGHA_SAJU_NARRATIVE_ARTIFACT_ACTIVE_KEY_REF:bindings.MYEONGHA_MEMBER_ZERO_ARTIFACT_ACTIVE_KEY_REF,
    MYEONGHA_SAJU_NARRATIVE_ARTIFACT_KEYRING_JSON:bindings.MYEONGHA_MEMBER_ZERO_ARTIFACT_KEYRING_JSON,
   });
  return await createSajuMemberZeroReaderV1({pool:delegatedPool,identityVerifier,keyProvider})(request,route.readingId,route.pdf);
 }catch{return unavailable();}finally{try{await pool?.close();}catch{/* Report outcome is already determined. */}}
}
