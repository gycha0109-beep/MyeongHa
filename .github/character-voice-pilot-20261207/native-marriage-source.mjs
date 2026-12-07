import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const pin='1645af4aa896337d53aab88da3ff325182b4a9e0';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const kst=s=>new Date(Date.parse(s)+9*3600000).toISOString().replace('Z','+09:00');
const occurrence=o=>({slot:o.slot,channel:o.channel,stem:o.stem,tenGod:o.tenGod});
const dedup=xs=>[...new Map(xs.map(x=>[JSON.stringify(x),x])).values()];
const keep=(rows,states)=>rows.filter(r=>states.includes(r.state));
function functions(rows){
 return rows.map(f=>({
  occurrence:occurrence(f.occurrence),
  strength:keep(f.strength,['effective','restricted']).map(({state,phase,roots})=>({state,phase,roots})),
  function:keep(f.functional,['working','limited']),
  localPaths:keep(f.localPaths,['effective','damaged','conditional']).map(({method,state,phase,rootPositions,visiblePositions})=>({method,state,phase,rootPositions,visiblePositions})),
  methods:f.methodPaths.filter(m=>m.certainty==='confirmed').map(({method,state,direction,action,conditions,risks})=>({method,state,direction,action,conditions,risks})),
  relationships:f.relations,
  contact:f.contacts.map(({kind})=>({kind,structuralOnly:true})),
  stemSettlements:f.stemSettlements.map(({state,pairControlEffective})=>({state,pairControlEffective}))
 }));
}
function temporal(t,frames){
 if(!t)return [];
 return t.periods.map(p=>{
  const collect=rows=>dedup(rows.filter(r=>r.certainty==='confirmed').flatMap(r=>{
   const frame=frames.get(r.frameId);
   const rec=frame?.records.find(x=>x.key===r.recordKey);
   if(!rec)throw Error('NATIVE_RECORD_MISSING');
   return [{method:rec.method,kind:rec.kind,target:rec.target,role:rec.role,state:rec.state,conditions:rec.conditions,...(r.start?{from:kst(r.start),until:kst(r.endExclusive)}:{})}];
  }));
  return {kind:p.kind,pillar:p.pillar,from:kst(p.effectiveStart),until:kst(p.effectiveEndExclusive),independent:collect(p.independent),observed:collect(p.observed)};
 }).filter(p=>p.independent.length||p.observed.length);
}
function changes(t){
 return t?dedup(t.changes.filter(x=>x.change.certainty==='confirmed').map(({at,change:c})=>({at:kst(at),method:c.method,target:c.target,before:c.beforeStates,after:c.afterStates,state:c.state,causeStatus:c.causeStatus}))):[];
}
export function projectNativeMarriage(prepared,reading){
 const kin=prepared.context.kin.find(k=>k.rule.role==='spouse');
 const synthesis=prepared.context.kinMeaning.find(k=>k.role==='spouse');
 const domain=reading.domains.find(p=>p.id==='marriage');
 if(!kin||!synthesis||!domain)throw Error('NATIVE_MARRIAGE_MISSING');
 const c=prepared.person.chronology.scenarios[0];
 const frames=new Map([...c.frames,...c.parentFrames].map(f=>[f.id,f]));
 const timing=reading.product.reviews.filter(r=>r.track===3&&r.result.chapterId==='marriage.timing').flatMap(r=>r.result.findings);
 const established=timing.filter(f=>f.state==='established'||f.state==='limited').map(f=>({
  kind:f.id,state:f.state,meaning:f.meaning,
  applications:dedup(f.evidence.map(e=>({period:e.period?{from:kst(e.period.start),until:kst(e.period.endExclusive)}:null,targets:e.keys,record:{method:e.original?.method,kind:e.original?.kind,target:e.original?.target,role:e.original?.role,state:e.original?.state,conditions:e.original?.conditions}})))
 }));
 const snapshot=prepared.person.snapshot;
 const meaning={
  natal:{pillars:Object.fromEntries(Object.entries(snapshot.pillars).filter(([,p])=>p.status==='resolved').map(([k,p])=>[k,{stem:p.value.stem.value,branch:p.value.branch.value}])),spouseStarAssignment:kin.rule.stars,spouseStars:kin.stars.map(occurrence),palace:kin.palaceOccurrences.map(occurrence)},
  spouseFunctions:functions(kin.functions),
  palaceFunctions:functions(kin.palaceFunctions),
  pressure:synthesis.pressure.map(({cause,state})=>({cause,state})),
  remedies:synthesis.medicines.map(({explanation,state})=>({explanation,state})),
  spouseTime:temporal(kin.starTemporal,frames),
  palaceTime:temporal(kin.palaceTemporal,frames),
  spouseChanges:changes(kin.starTemporal),
  palaceChanges:changes(kin.palaceTemporal),
  marriageTiming:established
 };
 // Keep proof and omitted administrative/pending states separate from prose.
 const provenance={snapshotId:reading.snapshotId,calculationHash:reading.calculationHash,domainClaimIds:domain.claimIds,spouseClaimId:kin.claim.claimId,synthesisClaimId:synthesis.claim.claimId,timing:timing.map(f=>({id:f.id,state:f.state,evidence:f.evidence.map(e=>({claimIds:e.claimIds,recordRefs:e.recordRefs,frameIds:e.frameIds,sourceRefs:e.sourceRefs}))})),nativeDigest:hash({domain,kin,synthesis,timing})};
 return {meaning,provenance};
}
if(process.argv[2]){
 const root=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]);
 if(execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim()!==pin)throw Error('PIN_MISMATCH');
 const {prepareExpertReading,runExpertReading}=await import(pathToFileURL(path.join(root,'dist/reading/expert-reading-registry.js')).href);
 // Existing engine regression fixture with a proven direct spouse-palace path.
 const birth={calendarType:'solar',date:{year:1989,month:5,day:30},time:{known:true,hour:4,minute:30},sexForTraditionalCalculation:'female'};
 const reference='2026-02-15T03:00:00.000Z',period={startMonth:{year:2026,month:2},monthCount:1};
 const prepared=prepareExpertReading('synthetic-rahyeon-native',birth,reference,period);
 const reading=runExpertReading(prepared,{domains:['marriage'],chapters:['marriage.spouse','marriage.timing'],product:{}});
 const {meaning,provenance}=projectNativeMarriage(prepared,reading);
 const result={schema:'native-marriage-reading-v1',syntheticOnly:true,engineCommit:pin,domain:'marriage',period,reference,meaning,provenance};
 fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({fixture:'existing engine regression sample 1989-05-30 04:30 female',domain:'marriage',monthCount:period.monthCount,nativeSpouseStars:meaning.natal.spouseStars.length,nativePalaceFunctions:meaning.palaceFunctions.length,establishedTiming:meaning.marriageTiming.length,meaningBytes:Buffer.byteLength(JSON.stringify(meaning)),providerCalls:0,source:out}));
}
