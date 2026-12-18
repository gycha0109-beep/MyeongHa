// Cloud Run Jobs command. No payload, key, birth record or provider reply goes to logs.
import {executeProductionFamilyPilotJobMainV1} from '../../dist/apps/api/src/production-saju-family-pilot-job-main-v1.js';
try{process.exitCode=await executeProductionFamilyPilotJobMainV1();}
catch{console.error('Family pilot job did not pass preflight or execution.');process.exitCode=1;}
