/** A deferred job has not consumed a generation attempt. Yield rather than
 * burning the batch budget or declaring the worker permanently unavailable. */
export async function drainLocalNarrativeBatch(run:()=>Promise<string>,observe:(state:string)=>void){
 for(let n=0;n<16;n++){
  const state=await run();observe(state);
  if(state==='deferred'||state==='idle')return 15000;
 }
 return 1000;
}
