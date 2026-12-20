import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const manifest=JSON.parse(readFileSync('package.json','utf8'));
function result(mode: 'governance'|'db', defaults: Record<string, string>, overrides: Record<string, string>) {
  const command=manifest.scripts['verify:on-demand-results'];
  expect(command).toBe('node scripts/ci/verify-on-demand-results.mjs');
  const script=command.slice('node '.length);
  return spawnSync(process.execPath,[script, mode],{
    encoding:'utf8',env:{...process.env,...defaults,...overrides},
  }).status;
}
const governanceDefaults={
  SCOPE_RESULT:'success',CONTRACTS_SELECTED:'false',CONTRACTS_RESULT:'skipped',
  DEPENDENCIES_SELECTED:'false',DEPENDENCY_RESULT:'skipped',
};
const governanceResult=(overrides:Record<string,string>)=>result('governance',governanceDefaults,overrides);

describe('required on-demand Governance result',()=>{
  it('allows only checks that were not selected to be skipped',()=>{
    expect(governanceResult({})).toBe(0);
  });
  it('fails when a required contract check was skipped or failed',()=>{
    for(const outcome of ['skipped','failure']){
      expect(governanceResult({CONTRACTS_SELECTED:'true',CONTRACTS_RESULT:outcome})).toBe(1);
    }
    expect(governanceResult({CONTRACTS_SELECTED:'true',CONTRACTS_RESULT:'success'})).toBe(0);
  });
  it('fails when the required dependency review did not pass',()=>{
    expect(governanceResult({DEPENDENCIES_SELECTED:'true',DEPENDENCY_RESULT:'skipped'})).toBe(1);
    expect(governanceResult({DEPENDENCIES_SELECTED:'true',DEPENDENCY_RESULT:'success'})).toBe(0);
  });
  it('fails closed when scope calculation failed or a selection is unknown',()=>{
    expect(governanceResult({SCOPE_RESULT:'failure'})).toBe(1);
    expect(governanceResult({DEPENDENCIES_SELECTED:''})).toBe(1);
  });
});

describe('required on-demand DB results',()=>{
  function ciResult(overrides:Record<string,string>){
    const defaults:Record<string,string>={SCOPE_RESULT:'success',FOUNDATION_RESULT:'success',DB_SELECTED:'false',DB_RESULT:'skipped'};
    for(let index=0;index<5;index++){
      defaults['DB_SELECTED_'+index]='false';
      defaults['DB_TRACK_'+index]='skipped';
    }
    return result('db',defaults,overrides);
  }
  it('allows unselected DB suites to be skipped',()=>{
    expect(ciResult({})).toBe(0);
    expect(ciResult({DB_TRACK_0:'failure'})).toBe(1);
  });
  it('requires selected authority core and every selected suite to pass',()=>{
    expect(ciResult({FOUNDATION_RESULT:'failure'})).toBe(1);
    expect(ciResult({DB_SELECTED:'true'})).toBe(1);
    expect(ciResult({DB_SELECTED:'true',DB_RESULT:'success'})).toBe(0);
    for(let index=0;index<5;index++){
      expect(ciResult({['DB_SELECTED_'+index]:'true'})).toBe(1);
      expect(ciResult({['DB_SELECTED_'+index]:'true',['DB_TRACK_'+index]:'success'})).toBe(0);
      expect(ciResult({['DB_SELECTED_'+index]:'true',['DB_TRACK_'+index]:'failure'})).toBe(1);
    }
  });
});
