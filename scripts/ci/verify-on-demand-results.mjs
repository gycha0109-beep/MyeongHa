// On-demand result gate for the checks selected and run by the operator.
// This only validates outcomes; it does not run suites or confer merge/deploy approval.
const requireSuccess=(result,label)=>{
  if(result!=='success')throw Error(label+' did not pass');
};
const requireSelected=(selected,result,label)=>{
  if(selected!=='true'&&selected!=='false')throw Error(label+' selection is unknown');
  if(selected==='true')requireSuccess(result,label);
  else if(result!=='success'&&result!=='skipped')throw Error(label+' has an invalid outcome');
};

try{
  const [mode,...extra]=process.argv.slice(2);
  const e=process.env;
  if(extra.length||!['governance','db'].includes(mode))throw Error('Expected governance or db');
  requireSuccess(e.SCOPE_RESULT,'Scope calculation');
  if(mode==='governance'){
    requireSelected(e.CONTRACTS_SELECTED,e.CONTRACTS_RESULT,'Governance contracts');
    requireSelected(e.DEPENDENCIES_SELECTED,e.DEPENDENCY_RESULT,'Dependency review');
  }else{
    requireSuccess(e.FOUNDATION_RESULT,'Foundation');
    requireSelected(e.DB_SELECTED,e.DB_RESULT,'DB authority core');
    for(let index=0;index<5;index++)requireSelected(e['DB_SELECTED_'+index],e['DB_TRACK_'+index],'DB suite '+index);
  }
}catch(error){
  console.error(error instanceof Error?error.message:'Verification results unavailable');
  process.exitCode=1;
}
