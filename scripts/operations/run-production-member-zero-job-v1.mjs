// Cloud Run Jobs command. No payload, key, birth record or provider reply goes to logs.
import {executeProductionMemberZeroJobMainV1} from '../../dist/apps/api/src/production-saju-member-zero-job-main-v1.js';
try{process.exitCode=await executeProductionMemberZeroJobMainV1();}
catch{console.error('Ordinary member job did not pass preflight or execution.');process.exitCode=1;}
