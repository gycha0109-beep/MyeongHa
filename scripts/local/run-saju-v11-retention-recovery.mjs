import {readFileSync,writeFileSync} from 'node:fs';
import {createPrivateKey,createPublicKey} from 'node:crypto';
import {Pool} from 'pg';
import {captureIsolatedRecoveryBundle,reconcileIsolatedRecoveryBundle} from '../../dist/apps/api/src/saju-v11-retention-recovery-bundle.js';
if(process.env.NODE_ENV==='production'||process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE!=='explicit-local-only'||process.env.MYEONGHA_EXPERT_V11_DB!=='explicit-local-only')throw Error('RETENTION_RECOVERY_ISOLATED_ONLY');
const [mode,ledger,keyFile,signerFile,boundary]=process.argv.slice(2);
if(!['capture','replay'].includes(mode)||!ledger||!keyFile||!signerFile||(mode==='replay'&&!boundary))throw Error('RECOVERY_ARGUMENTS_REQUIRED');
const f=JSON.parse(readFileSync(process.env.MYEONGHA_NARRATIVE_FIXTURE_FILE,'utf8'));
if(f.database!=='myeongha_saju_sandbox_v1'||!/^myeongha-narrative-fixture-[a-f0-9]{12}$/u.test(f.name)||!Number.isInteger(f.port)||f.port<1024||f.port>65535)throw Error('RETENTION_FIXTURE_INVALID');
const encryptionKey=readFileSync(keyFile);if(encryptionKey.length!==32)throw Error('RECOVERY_ENCRYPTION_KEY_REQUIRED');
const pool=new Pool({host:'127.0.0.1',port:f.port,database:f.database,user:'postgres',password:f.password,max:1,connectionTimeoutMillis:5000});
try{
 if(mode==='capture'){
  const sealed=await captureIsolatedRecoveryBundle(pool,createPrivateKey(readFileSync(signerFile)),encryptionKey);
  writeFileSync(ledger,sealed,{flag:'wx',mode:0o600});
  console.log('ISOLATED_RECOVERY_BUNDLE_CAPTURED');
 }else{
  const result=await reconcileIsolatedRecoveryBundle(pool,readFileSync(ledger),createPublicKey(readFileSync(signerFile)),encryptionKey,boundary);
  console.log(JSON.stringify(result));
 }
}finally{encryptionKey.fill(0);await pool.end()}