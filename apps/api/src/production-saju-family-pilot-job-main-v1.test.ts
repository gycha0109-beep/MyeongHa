import {generateKeyPairSync} from 'node:crypto';
import {expect,it} from 'vitest';
import {productionFamilyPilotJobSettingsV1} from './production-saju-family-pilot-job-main-v1.js';
const pub=()=>generateKeyPairSync('ed25519').publicKey.export({format:'der',type:'spki'}).toString('base64');
const config={NODE_ENV:'production',MYEONGHA_FAMILY_PILOT_ISSUER_MODE:'private-single-claim-v1',
 CLOUD_RUN_JOB:'myeongha-family-pilot-issuer',CLOUD_RUN_TASK_INDEX:'0',CLOUD_RUN_TASK_COUNT:'1',CLOUD_RUN_TASK_ATTEMPT:'0',
 MYEONGHA_PILOT_SOURCE_URL:'https://source-a.run.app/internal/family-pilot/source/v1',
 MYEONGHA_PILOT_SOURCE_AUDIENCE:'myeongha-family',MYEONGHA_PILOT_RELEASE_REF:'qa-1',
 MYEONGHA_PILOT_ENGINE_COMMIT:'c'.repeat(40),MYEONGHA_PILOT_ENGINE_VERSION:'p2',
 MYEONGHA_PILOT_ENGINE_ISSUER:'saju',MYEONGHA_PILOT_ENGINE_KEY_ID:'saju-1',MYEONGHA_PILOT_ENGINE_PUBLIC_KEY:pub(),
 MYEONGHA_PILOT_RELEASE_ISSUER:'operator',MYEONGHA_PILOT_RELEASE_KEY_ID:'operator-1',MYEONGHA_PILOT_RELEASE_PUBLIC_KEY:pub(),
 MYEONGHA_PILOT_PROVIDER_BUDGET:'250000',MYEONGHA_PILOT_ARTIFACT_KEY:Buffer.alloc(32,7).toString('base64'),
 MYEONGHA_PILOT_ARTIFACT_KEY_ID:'family-pilot-1',MYEONGHA_PILOT_DB_HOST:'db.example.com',
 MYEONGHA_PILOT_DB_NAME:'pilot',MYEONGHA_PILOT_DB_PASSWORD:'fixture-password',MYEONGHA_PILOT_MODEL_KEY:'fixture-model'};
it('reads one bounded production workload with independent public proofs',()=>{
 const c=productionFamilyPilotJobSettingsV1(config);
 expect(c.providerBudgetMicroUsd).toBe(250000);
 expect(c.trust.engine.verificationKey.equals(c.trust.release.verificationKey)).toBe(false);
});
it('rejects parallel or repeated Cloud Run jobs, alternate source targets, excess budget and shared key roles',()=>{
 for(const diff of [{CLOUD_RUN_TASK_COUNT:'2'},{CLOUD_RUN_TASK_ATTEMPT:'1'},{NODE_ENV:'test'},
   {MYEONGHA_PILOT_SOURCE_URL:'https://not-cloud-run.test/internal/family-pilot/source/v1'},
   {MYEONGHA_PILOT_SOURCE_URL:'https://issuer.run.app/api/calculations'},
   {MYEONGHA_PILOT_DB_HOST:'db.example.com?sslmode=disable'},{MYEONGHA_PILOT_PROVIDER_BUDGET:'250001'},
   {MYEONGHA_PILOT_RELEASE_PUBLIC_KEY:config.MYEONGHA_PILOT_ENGINE_PUBLIC_KEY}]){
  expect(()=>productionFamilyPilotJobSettingsV1({...config,...diff})).toThrow('FAMILY_PILOT_JOB_CONFIGURATION');
 }
});

it('routes only the verified Supabase session host with an exact tenant suffix',()=>{
 const good=productionFamilyPilotJobSettingsV1({...config,MYEONGHA_PILOT_DB_HOST:'aws-0-ap-southeast-1.pooler.supabase.com'});
 expect(good.loginRole).toBe('myeongha_family_pilot_issuer_v1.cnsfpcdiyofqvhpcegfc');
 expect(good.pooled).toBe(true);
 expect(productionFamilyPilotJobSettingsV1(config).loginRole).toBe('myeongha_family_pilot_issuer_v1');
 expect(()=>productionFamilyPilotJobSettingsV1({...config,MYEONGHA_PILOT_DB_HOST:'other.pooler.supabase.com'})).toThrow('FAMILY_PILOT_JOB_CONFIGURATION');
});
