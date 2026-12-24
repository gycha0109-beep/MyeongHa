import { getEditorialProductV2 } from '../../domain/src/saju-editorial-products-v2.js';
import { narrativeUiCopy } from './narrative-localization.js';
import { describe, it, expect } from 'vitest';
import { MyeongHaApiClientV1 } from './http.js';
import { NARRATIVE_SPECIALTIES, NARRATIVE_SECTIONS, narrativeCanPurchase, narrativeChapters, projectNarrativeReader, readNarrativeLibrary, narrativeGenerationKey, projectExpertV11Preview, projectNarrativeReaderForAuthority, EXPERT_V11_PREVIEW, type NarrativeOwnedItem } from './saju-narrative-surface.js';
import { buildSajuNarrativeCatalogResponseV1 } from '../../../apps/api/src/saju-narrative-catalog-http-v1.js';
import { handleSajuNarrativeServiceHttpV1 } from '../../../apps/api/src/saju-narrative-service-http-v1.js';
import { readSajuNarrativeCatalogV1 } from './saju-narrative.js';
import me from '../../../api/me.js';
const item: NarrativeOwnedItem={readingId:'11111111-1111-4111-8111-111111111111',specialtyId:'wealth',chapterId:null,jobId:null,status:'ready',purchasedAt:'2026-12-02T00:00:00Z'};
const artifact={readingId:item.readingId,authority:'official_signed',target:{kind:'base'},editionRef:'saju-specialty-wealth-base-v1'};
const sections=NARRATIVE_SECTIONS.map(s=>({chapterId:s[0],paragraphs:['Contract-only sample text.']}));
describe('shared specialist user surface',()=>{
 it('uses all nine canonical characters and obeys the actual held catalog',()=>{
  const catalog=buildSajuNarrativeCatalogResponseV1();
  expect(catalog.specialties.map(s=>[s.specialtyId,s.characterId])).toEqual(NARRATIVE_SPECIALTIES.map(s=>[s[0],s[1]]));
  expect(NARRATIVE_SPECIALTIES.every(s=>!narrativeCanPurchase(catalog,s[0]))).toBe(true);
  expect(NARRATIVE_SPECIALTIES.flatMap(s=>narrativeChapters(catalog,s[0])).every(c=>!c.canPurchase)).toBe(true);
  expect(new Set(NARRATIVE_SECTIONS.map(s=>s[0])).size).toBe(7);
 });
 it('reads catalog through the real me dispatch and the shared client envelope',async()=>{
  const client=new MyeongHaApiClientV1({origin:'https://fixture.invalid',fetchImpl:async(input,init)=>me.fetch(new Request(input,init))});
  expect((await readSajuNarrativeCatalogV1(client)).specialties).toHaveLength(9);
 });
 it('library HTTP verifies identity before returning data, rejects foreign query and method',async()=>{
  let reads=0;const identity={kind:'member'};
  const deps={identityVerifier:{verifyRequestIdentity:async(r:Request)=>r.headers.get('Authorization')==='Bearer fixture'?identity:null},library:{read:async(e:unknown)=>{expect(e).toBe(identity);reads++;return [item]}}};
  const url='https://fixture.invalid/api/saju/narrative/library';
  expect((await handleSajuNarrativeServiceHttpV1(new Request(url),deps)).status).toBe(401);
  expect((await handleSajuNarrativeServiceHttpV1(new Request(url+'?subjectId=other'),deps)).status).toBe(400);
  expect((await handleSajuNarrativeServiceHttpV1(new Request(url,{method:'POST'}),deps)).status).toBe(405);
  const response=await handleSajuNarrativeServiceHttpV1(new Request(url,{headers:{Authorization:'Bearer fixture'}}),deps);
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(await response.json()).toEqual({items:[item]});expect(reads).toBe(1);
 });
 it('validates library data and rejects cross-specialty chapter and invalid date',async()=>{
  const read=(value:unknown)=>readNarrativeLibrary(new MyeongHaApiClientV1({origin:'https://fixture.invalid',fetchImpl:async(_i,init)=>{expect(new Headers(init?.headers).get('authorization')).toBe('Bearer member');return Response.json({ok:true,data:{items:[value]}})}}),'member');
  expect(await read(item)).toEqual([item]);
  await expect(read({...item,chapterId:'career.promotion'})).rejects.toThrow();
  await expect(read({...item,purchasedAt:'invalid'})).rejects.toThrow();
  await expect(read({...item,status:'unexpected'})).rejects.toThrow();
 });
 it('reader requires exact target, edition, report and all sections without preview promotion',()=>{
  expect(projectNarrativeReader({artifact,sections},item)).toHaveLength(7);
  for(const a of [{...artifact,authority:'preview_only'},{...artifact,readingId:'other'},{...artifact,editionRef:'saju-specialty-career-base-v1'},{...artifact,target:{kind:'chapter',chapterId:'wealth.acquire'}}])expect(()=>projectNarrativeReader({artifact:a,sections},item)).toThrow();
  expect(()=>projectNarrativeReader({artifact,sections:sections.slice(1)},item)).toThrow();
  expect(()=>projectNarrativeReader({artifact,sections:[...sections.slice(1),sections[1]!]},item)).toThrow();
 });
 it('chapter reader is independent, generation idempotency is stable and target scoped',()=>{
  const chapter={...item,chapterId:'wealth.acquire'};
  const a={...artifact,target:{kind:'chapter',chapterId:'wealth.acquire'},editionRef:artifact.editionRef+':chapter:wealth.acquire'};
  expect(projectNarrativeReader({artifact:a,sections:[{chapterId:'wealth.acquire',paragraphs:['fixture']}]},chapter)).toHaveLength(1);
  expect(()=>projectNarrativeReader({artifact:a,sections:[{chapterId:'wealth.accumulate',paragraphs:['fixture']}]},chapter)).toThrow();
  expect(narrativeGenerationKey(chapter)).not.toBe(narrativeGenerationKey(item));
  expect(narrativeGenerationKey({...chapter})).toBe(narrativeGenerationKey(chapter));
 });
});

describe('V1.1 isolated preview user boundary',()=>{
 const v11={...item,engineVersion:EXPERT_V11_PREVIEW,jobId:'22222222-2222-4222-8222-222222222222'};
 const a={readingId:v11.readingId,jobId:v11.jobId,engineVersion:EXPERT_V11_PREVIEW,authority:'preview_only',version:'myeongha-expert-v11-narrative-v1',product:{domain:'wealth',chapterId:null},period:{monthCount:1},scope:'single'};
 const rows=NARRATIVE_SECTIONS.map(s=>({id:s[0],title:'Fixture',perspective:'subject',state:'withheld',paragraphs:['Synthetic only'],evidenceIds:['a'.repeat(64)]}));
 it('keeps preview and official record projections separate',()=>{
  expect(projectExpertV11Preview({artifact:a,sections:rows},v11)).toHaveLength(7);
  expect(()=>projectNarrativeReaderForAuthority({artifact:a,sections:rows},v11,'preview_only')).toThrow();
  expect(()=>projectNarrativeReader({artifact:{...a,authority:'official_signed'},sections:rows},v11)).toThrow();
  expect(()=>projectExpertV11Preview({artifact:a,sections:rows},item)).toThrow();
 });
 it('rejects wrong reading, job, period, product, readiness and unknown states',()=>{
  for(const artifact of [{...a,readingId:'other'},{...a,jobId:'other'},{...a,period:{monthCount:2}},{...a,product:{domain:'career',chapterId:null}},{...a,authority:'official_signed'}])expect(()=>projectExpertV11Preview({artifact,sections:rows},v11)).toThrow();
  expect(()=>projectExpertV11Preview({artifact:a,sections:rows},{...v11,status:'revoked'})).toThrow();
  expect(()=>projectExpertV11Preview({artifact:a,sections:[{...rows[0]!,state:'guaranteed'},...rows.slice(1)]},v11)).toThrow();
  expect(()=>projectExpertV11Preview({artifact:a,sections:[{...rows[0]!,evidenceIds:['invalid']},...rows.slice(1)]},v11)).toThrow();
  expect(()=>projectExpertV11Preview({artifact:a,sections:[...rows.slice(1),rows[0]!]},v11)).toThrow();
 });
 it('renders the exact purchased editorial manuscript without exposing evidence metadata',()=>{
  const p=getEditorialProductV2('wealth.base');
  const owned={...v11,editorialProductId:p.id};
  const editorial={version:'customer-editorial-writer-v1',productId:p.id,character:p.character,sourceHash:'a'.repeat(64),promptHash:'b'.repeat(64),previewOnly:true,maySell:false,sections:p.sections.map(s=>({id:s.id,title:s.title,summary:'핵심 결론',keyPoint:'핵심 문장',reflectionQuestion:'최근 경험은 어떠셨나요?',paragraphs:['개인 해설 본문'],basis:'들어오는 돈과 손에 남는 돈을 따로 봤습니다.',evidenceIds:['a'.repeat(64)]}))};
  const artifact={...a,period:{monthCount:12},editorial};
  const result=projectExpertV11Preview({artifact,sections:[]},owned);
  expect(result.map(s=>s.id)).toEqual(p.sections.map(s=>s.id));
  expect(result[0]?.summary).toBe('핵심 결론');
  expect(result[0]?.basis).toBe('들어오는 돈과 손에 남는 돈을 따로 봤습니다.');
  expect(result[0]).not.toHaveProperty('evidenceIds');
  expect(()=>projectExpertV11Preview({artifact,sections:[]},v11)).toThrow();
  expect(()=>projectExpertV11Preview({artifact:{...artifact,period:{monthCount:1}},sections:[]},owned)).toThrow();
  expect(()=>projectExpertV11Preview({artifact:a,sections:rows},owned)).toThrow();
 });
 it('keeps seasonal health distinct from both historical health and base ownership',()=>{
  const p=getEditorialProductV2('health.seasonal');
  const owned={...v11,specialtyId:'health' as const,chapterId:p.id,editorialProductId:p.id};
  const editorial={version:'customer-editorial-writer-v1',productId:p.id,character:p.character,sourceHash:'a'.repeat(64),promptHash:'b'.repeat(64),previewOnly:true,maySell:false,sections:p.sections.map(s=>({id:s.id,title:s.title,summary:'계절별 흐름',keyPoint:'생활에서 확인할 사항',reflectionQuestion:'어떤 변화가 있었나요?',paragraphs:['개인 해설 본문'],evidenceIds:['a'.repeat(64)]}))};
  const artifact={...a,product:{domain:'health',chapterId:null},period:{monthCount:12},editorial};
  expect(projectExpertV11Preview({artifact,sections:[]},owned).map(s=>s.title)).toEqual(p.sections.map(s=>s.title));
  expect(()=>projectExpertV11Preview({artifact,sections:[]},{...owned,chapterId:null,editorialProductId:'health.base'})).toThrow();
  expect(()=>projectExpertV11Preview({artifact,sections:[]},{...owned,chapterId:'health.time',editorialProductId:'health.time'})).toThrow();
 });
 it('requires both directions for a pair preview',()=>{
  const pair={...v11,specialtyId:'romance' as const,chapterId:'romance.develop'};
  const artifact={...a,scope:'pair',product:{domain:'romance',chapterId:'romance.develop'}};
  const root={...rows[0]!,id:pair.chapterId,perspective:'pair'};
  const forward={...root,id:'subject_to_target',perspective:'subject_to_target'};
  const reverse={...root,id:'target_to_subject',perspective:'target_to_subject'};
  expect(projectExpertV11Preview({artifact,sections:[root,forward,reverse]},pair).map(x=>x.perspective)).toEqual(['pair','subject_to_target','target_to_subject']);
  expect(()=>projectExpertV11Preview({artifact,sections:[root,forward]},pair)).toThrow();
  expect(()=>projectExpertV11Preview({artifact,sections:[root,forward,{...reverse,perspective:'subject_to_target'}]},pair)).toThrow();
 });
 it('translates preview labels and all source states in the five supported locales',()=>{
  const keys=['V1.1 \u00b7 Preview only','Bounded support','Subject to counterpart','Counterpart to subject','Evidence references','Access is no longer available.',...['established','limited','conditional','conflicted','conditional_or_conflicted','mixed','not_established','withheld','missing'].map(x=>'Source state: '+x)];
  for(const locale of ['ko-KR','en-US','ja-JP','zh-TW','zh-CN'])for(const key of keys)
   expect(narrativeUiCopy(key,locale,()=>{throw Error('missing copy '+locale+' '+key)})).toBeTruthy();
 });
 it('translates the consumer-facing issued reading and birth registration labels in all supported locales',()=>{
  const keys=['발급된 해설서가 있습니다.','출생 정보를 등록해 주세요.','출생 정보 등록'];
  for(const locale of ['ko-KR','en-US','ja-JP','zh-TW','zh-CN'])for(const key of keys)
   expect(narrativeUiCopy(key,locale,()=>{throw Error('missing copy '+locale+' '+key)})).toBeTruthy();
 });
});
