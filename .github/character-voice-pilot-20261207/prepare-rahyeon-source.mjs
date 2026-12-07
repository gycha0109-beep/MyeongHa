import fs from 'node:fs';
import crypto from 'node:crypto';
const [input,rawPath,output]=process.argv.slice(2);
const p=JSON.parse(fs.readFileSync(input,'utf8'));
const raw=fs.readFileSync(rawPath);
const d=JSON.parse(raw);
const digest=crypto.createHash('sha256').update(raw).digest('hex');
if(!p.syntheticOnly||!d.syntheticOnly||p.localTrace.inputSha256!==digest||p.localTrace.archiveHash!==d.archiveHash||p.specialty!=='marriage'||p.character.characterId!=='rahyeon')throw Error('SOURCE_MISMATCH');
const unique=a=>[...new Set(a)];
const rec=p.records.filter(r=>r.subject!=='general');
const sourceRecords=rec.map(r=>{
 let v=r.meaning;
 const orig=d.values[p.localTrace.aliasToOriginal[r.id]].value;
 const val=orig?.value??orig;
 if(Array.isArray(v)&&Array.isArray(val)&&val.some(x=>x?.occurrence)){
   v=val.map(x=>({occurrence:x.occurrence&&{slot:x.occurrence.slot,stem:x.occurrence.stem,tenGod:x.occurrence.tenGod,channel:x.occurrence.channel},functional:x.functional,localPaths:x.localPaths?.map(({method,phase,state,rootPositions,visiblePositions})=>({method,phase,state,rootPositions,visiblePositions})),methodPaths:[...new Map((x.methodPaths??[]).map(y=>[JSON.stringify([y.action,y.conditions,y.state]),{action:y.action,conditions:y.conditions,state:y.state,certainty:y.certainty,direction:y.direction}])).values()]}));
 }else if(v?.evidence?.length){
   v={id:v.id,meaning:v.meaning,state:v.state,holdReasons:v.holdReasons,evidence:v.evidence.map(e=>({period:e.period,target:e.original?.native?.target,state:e.original?.native?.state,certainty:e.original?.native?.certainty,conditions:e.original?.native?.conditions,root:e.original?.root&&{slot:e.original.root.slot,stem:e.original.root.stem,baseline:e.original.root.baseline,actualState:e.original.root.actualState}}))};
 }else if(v?.paragraphs){
   v={...v,paragraphs:unique(v.paragraphs)};
 }else if(Array.isArray(val)&&val.some(x=>x?.recordKey)){
   v={summaryOfLocalRecords:unique(val.map(x=>[x.certainty,x.state].join('/'))),scope:'원국 관련 개별 운 작용 상태 목록. 전체 혼인운 판단이나 사건을 뜻하지 않음.'};
 }else if(val?.changes&&val?.current){
   v={changes:unique(val.changes.map(x=>[x.change?.certainty,x.change?.state,x.change?.causeStatus].join('/'))),scope:'개별 경로의 시간 변화 상태 요약. 원인 및 혼인 사건을 새로 판정하지 않음.'};
 }
 return {id:r.id,subject:r.subject,value:v};
});
const sourceIds=new Set(sourceRecords.map(r=>r.id));
const sections=p.sections.map(s=>({id:s.id,title:s.title,purpose:s.purpose,sourceIds:s.sourceIds.filter(x=>sourceIds.has(x)),states:unique(s.selections.map(x=>x.state))}));
const panels=p.productChapters.map(c=>({chapter:c.chapter,title:c.title,limit:c.limit,state:c.tree.meaningState??c.tree.state,sourceIds:c.tree.sourceIds,paragraphs:unique(c.tree.paragraphs??[]),children:c.tree.children.map(x=>({title:x.title,state:x.meaningState??x.state,paragraphs:unique(x.paragraphs??[]),sourceIds:x.sourceIds}))}));
const fmt=x=>new Date(Date.parse(x)+9*3600000).toISOString().slice(0,16).replace('T',' ')+' KST';
const frames=p.chronology.scenarios.flatMap(s=>s.frames.map(f=>({start:fmt(f.start),endExclusive:fmt(f.endExclusive),layers:f.layers.map(l=>({kind:l.kind,pillar:l.pillar,start:fmt(l.start),endExclusive:fmt(l.endExclusive)}))})));
const packet={syntheticOnly:true,engineCommit:d.engineCommit,archiveHash:d.archiveHash,receiptHash:d.receiptHash,inputSha256:digest,sourceFieldCount:p.records.length,sourceRecords,sections,panels,frames,omittedSourceIds:p.records.filter(r=>!sourceIds.has(r.id)).map(r=>r.id),projectionNote:'배우자 분야와 직접 관련된 엔진 해석 및 선택 근거를 전달. 일반 분야의 별도 판정 및 상세 경로·중복 기록 일부는 원본에 보존하며, 미전달을 부재로 해석하지 않는다.'};
fs.writeFileSync(output,JSON.stringify(packet,null,2),{flag:'wx'});
console.log(JSON.stringify({sourceFields:p.records.length,projected:sourceRecords.length,chapters:sections.length,frames:frames.length,bytes:Buffer.byteLength(JSON.stringify(packet)),omitted:packet.omittedSourceIds,providerCalls:0}));
