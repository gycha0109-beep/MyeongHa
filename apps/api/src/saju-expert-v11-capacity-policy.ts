import {availableParallelism,freemem,totalmem} from 'node:os';
const GiB=1024**3;
/** The three-slot setting is only available inside the disposable capacity fixture.
 * Historical isolated/serial operation is not expanded. */
export function v3CapacityTrialSlots(env:NodeJS.ProcessEnv=process.env):2|3{
 return env.MYEONGHA_V3_CAPACITY_TRIAL==='explicit-local-only'&&env.MYEONGHA_V3_PARALLEL_TRIAL==='explicit-local-only'&&env.MYEONGHA_V3_BOUNDED_RESOURCE_TRIAL==='explicit-local-only'&&env.MYEONGHA_V3_CAPACITY_LANES==='3'?3:2;
}
export function v3CapacityTrialResources(slots:2|3,resources={parallelism:availableParallelism(),totalBytes:totalmem(),freeBytes:freemem()}){
 // Keep the previous 2-slot guard. Test 3 slots only with additional headroom,
 // never by reducing the existing child heap or free-memory safety thresholds.
 const minimumFreeBytes=(slots===3?8:6)*GiB;
 return {...resources,slots,minimumFreeBytes,admitted:resources.freeBytes>=minimumFreeBytes&&(slots===2||resources.parallelism>=4&&resources.totalBytes>=12*GiB)};
}

/** One additional in-flight archive is permitted only in the three-engine
 * disposable comparison. The engine and legacy-exclusion guards are separate. */
export function v3CapacityPipelineTrial(env:NodeJS.ProcessEnv=process.env){
 return v3CapacityTrialSlots(env)===3&&env.MYEONGHA_V3_CAPACITY_PIPELINE_TRIAL==='explicit-local-only';
}
export function v3CapacityTrialJobSlots(env:NodeJS.ProcessEnv=process.env){
 return v3CapacityTrialSlots(env)+(v3CapacityPipelineTrial(env)?1:0);
}
