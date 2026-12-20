import {describe,it,expect} from 'vitest';
import {editorialProseExcerpts,monthlyObservations,projectEditorialContentV1} from './saju-customer-editorial-content-v1.js';
describe('customer writing input',()=>{
 it('keeps actual meaning and removes unresolved research statements without reversing them',()=>{
  const input=['산출·표현이 불성립합니다. 역할·규범의 실제 작용이 확인됩니다.','2027년 4월 5일 병화가 강화됩니다. 시간 출처 종료는 역할 종료가 아닙니다.','외부 역할 요구와 준비 기능은 각각 국소적으로 확인되지만 전체 경로는 유보입니다.'];
  expect(editorialProseExcerpts(input)).toEqual(['책임을 맡고 기준을 지키는 활동의 실제 작용이 확인됩니다.','2027년 4월 5일 병화가 강화됩니다.']);
 });
 it('keeps real qualifying details',()=>{
  expect(editorialProseExcerpts(['병화의 작용은 목의 도움을 받는 경우 강해집니다.'])).toEqual(['병화의 작용은 목의 도움을 받는 경우 강해집니다.']);
 });
});

it('preserves observed monthly spans across the actual Seoul calendar without treating a time-source ending as an event',()=>{
 const period={startMonth:{year:2026,month:12},monthCount:12};
 const entry={observed:{start:'2026-12-06T15:00:00Z',endExclusive:'2027-01-05T15:00:00Z'},layers:[{kind:'monthly',pillar:'경자'}],record:{certainty:'confirmed',state:'maintained',conditions:['original condition'],target:'甲'}};
 const result=monthlyObservations([entry,{...entry,record:{...entry.record,state:'source_ended'}},{...entry,record:{...entry.record,certainty:'conditional'}}],period);
 expect(result.map(x=>x.month)).toEqual(['2026-12','2027-01']);
 expect(result.every(x=>x.state==='maintained')).toBe(true);
 expect(result[0]?.conditions).toEqual(['original condition']);
});

it('keeps a signed withheld-only chapter in the outline without promoting weaker material',()=>{
 const chapter='romance.develop';
 const preview={source:{sections:[{coverage:'linked',evidenceIds:['native','detail']}],evidence:[
  {id:'native',rows:[{engineChapter:chapter,title:'관계 발전',root:true,state:'withheld',paragraphs:['이 관계의 진행은 판단할 수 없습니다.']}]},
  {id:'detail',rows:[{engineChapter:chapter,ref:{path:['findings'],role:'subject'},metadata:{},value:[{state:'established',meaning:'긍정 단정 금지'}]}]},
 ]}} as unknown as Parameters<typeof projectEditorialContentV1>[0];
 const result=projectEditorialContentV1(preview);
 expect(result.source.sections[0]?.evidenceIds).toEqual(['native']);
 expect(result.source.evidence[0]?.rows[0]).toMatchObject({state:'withheld',paragraphs:[]});
 expect(JSON.stringify(result)).not.toContain('긍정 단정 금지');
});


it('keeps separate monthly evidence and preserves legacy prose when a report reuses one calendar',()=>{
 const period={startMonth:{year:2026,month:12},monthCount:2};
 const engineChapter='wealth.acquire';
 const native={engineChapter,title:'Legacy note',paragraphs:['Keep the signed meaning. Keep the explicit condition.']};
 const monthly=(start:string,endExclusive:string,target:string)=>({
  observed:{start,endExclusive},layers:[{kind:'monthly'}],
  record:{certainty:'confirmed',state:'maintained',target}
 });
 const rowA=monthly('2026-12-01T00:00:00Z','2026-12-31T15:00:00Z','first');
 const rowB=monthly('2026-12-31T15:00:00Z','2027-01-31T15:00:00Z','second');
 const records=(value:typeof rowA)=>({engineChapter,ref:{path:['axes','example','records'],role:'subject'},metadata:{claimType:'EXPERT_CHAPTER_MEANING_REVIEW'},value:[value]});
 const preview={source:{period,sections:[{coverage:'linked',evidenceIds:['native','a','b']}],evidence:[
  {id:'native',rows:[native]},{id:'a',rows:[records(rowA)]},{id:'b',rows:[records(rowB)]},
 ]}} as unknown as Parameters<typeof projectEditorialContentV1>[0];
 const result=projectEditorialContentV1(preview);
 expect(result.source.sections[0]?.evidenceIds).toEqual(['native','a','b']);
 expect(result.source.evidence[0]?.rows[0]?.paragraphs).toEqual(editorialProseExcerpts(native.paragraphs));
 expect(result.source.evidence[1]?.rows[0]?.monthlyObservations).toEqual(monthlyObservations([rowA],period));
 expect(result.source.evidence[2]?.rows[0]?.monthlyObservations).toEqual(monthlyObservations([rowB],period));
 expect(monthlyObservations([rowA,rowB],period).map(x=>x.month)).toEqual(['2026-12','2027-01']);
});
