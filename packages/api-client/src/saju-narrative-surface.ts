import { MyeongHaApiClientErrorV1, type MyeongHaApiClientV1 } from './http.js';
import type { SajuNarrativeCatalogV1, SajuNarrativeReaderResponseV1, SajuNarrativeJobStatusV1 } from './saju-narrative.js';
import { SAJU_EDITORIAL_PRODUCTS_V2 } from '../../domain/src/saju-editorial-products-v2.js';
import type { SajuNarrativeSpecialtyIdV1 } from '../../domain/src/saju-narrative-product-policy-v1.js';
export type NarrativeSpecialty = SajuNarrativeSpecialtyIdV1;
export const NARRATIVE_SPECIALTIES = [
  [
    "wealth",
    "baekheon",
    "재물운",
    "Wealth",
    "金運",
    "財運",
    "财运",
    "수입과 축재, 자산 관리의 흐름",
    "Income, accumulation and asset management"
  ],
  [
    "business",
    "taegyeom",
    "사업운",
    "Business",
    "事業運",
    "事業運",
    "事业运",
    "사업 기반과 확장, 위험 관리",
    "Business foundations, growth and risk"
  ],
  [
    "career",
    "yeoul",
    "직업운",
    "Career",
    "仕事運",
    "職涯運",
    "职业运",
    "직업 적성과 성장, 전환의 시기",
    "Aptitude, career growth and transitions"
  ],
  [
    "academic",
    "mira",
    "학업·시험운",
    "Study & exams",
    "学業・試験運",
    "學業・考試",
    "学业・考试",
    "학습 방향과 시험 준비의 흐름",
    "Learning direction and exam preparation"
  ],
  [
    "romance",
    "seyeon",
    "연애운",
    "Romance",
    "恋愛運",
    "戀愛運",
    "恋爱运",
    "인연과 애정 표현, 관계의 흐름",
    "Connections, affection and relationship patterns"
  ],
  [
    "marriage",
    "rahyeon",
    "결혼·배우자운",
    "Marriage",
    "結婚・配偶者運",
    "婚姻・伴侶",
    "婚姻・伴侣",
    "배우자와 결혼 생활의 구조",
    "Partnership and married life"
  ],
  [
    "interpersonal",
    "doyun",
    "인간관계운",
    "Relationships",
    "対人運",
    "人際關係",
    "人际关系",
    "사회적 관계와 갈등, 협력",
    "Social relationships, conflict and cooperation"
  ],
  [
    "family",
    "seorin",
    "가족·육친운",
    "Family",
    "家族運",
    "家庭・親屬",
    "家庭・亲属",
    "가족 구성원과 관계의 흐름",
    "Family relationships and patterns"
  ],
  [
    "health",
    "yunho",
    "건강운",
    "Wellbeing",
    "健康運",
    "健康運",
    "健康运",
    "생활 리듬과 건강 관련 성향 (의학적 진단 아님)",
    "Lifestyle and wellbeing tendencies, not medical diagnosis"
  ]
] as const;
const ids = new Set<string>(NARRATIVE_SPECIALTIES.map(x=>x[0]));
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const NARRATIVE_JOB_STATES = ['waiting_source','queued','leased','generating','validating','ready','retryable_failed','held','terminal_failed','revoked','deleted'] as const;
export const EXPERT_V11_PREVIEW = 'expert_v11_preview' as const;
export type NarrativeReaderSection = {id:string;paragraphs:string[];title?:string;state?:string;perspective?:string;evidenceCount?:number;summary?:string;keyPoint?:string;reflectionQuestion?:string;basis?:string};
export type NarrativeRetention = Readonly<{issuedAt:string;expiresAt:string;expired:boolean;pdfAvailable:boolean;notices:readonly {daysBefore:number;deliveredAt:string}[]}>;
export const READING_RETENTION_DISCLOSURE='신규 해설서는 발급 완료일부터 1년간 온라인 보관되며, 만료 후 서버의 완성본이 파기되어 열람·다운로드가 종료됩니다. 보관기간 중 PDF는 무료로 횟수 제한 없이 다운로드할 수 있고, 다운로드한 PDF는 기간 제한 없이 개인 소장할 수 있습니다. 만료 30일·7일·1일 전에 이메일과 서비스 내 알림으로 안내합니다. 기존 구매 조건과 법정 환불 권리는 변경되지 않습니다.';
export const READING_RETENTION_REMINDER='소중한 사주 해설서의 온라인 보관기간이 곧 종료됩니다. PDF로 저장하시면 언제든 다시 읽어보실 수 있습니다.';
export function narrativeRetentionDays(r:NarrativeRetention,now=Date.now()){return Math.max(0,Math.ceil((Date.parse(r.expiresAt)-now)/86400000))}
export async function downloadNarrativePdf(client:MyeongHaApiClientV1,bearer:string,item:NarrativeOwnedItem){
 if(!item.retention?.pdfAvailable||item.retention.expired||item.status!=='ready')throw Error('READING_PDF_UNAVAILABLE');
 const query=new URLSearchParams({__myeongha_narrative_route:'pdf',readingId:item.readingId,specialtyId:item.specialtyId,target:item.chapterId===null?'base':'chapter'});
 if(item.chapterId!==null)query.set('chapterId',item.chapterId);
 return client.requestReadingPdf('/api/me?'+query.toString(),bearer);
}
export type NarrativeOwnedItem = Readonly<{queueReason?:'resource_wait'|'worker_unavailable';retention?:NarrativeRetention;engineVersion?:typeof EXPERT_V11_PREVIEW;editorialProductId?:string;readingId:string;specialtyId:NarrativeSpecialty;chapterId:string|null;jobId:string|null;status:SajuNarrativeJobStatusV1['status']|'purchased';purchasedAt:string}>;
export function narrativeSpecialty(value:unknown): NarrativeSpecialty|null {
 return typeof value==='string'&&ids.has(value)?value as NarrativeSpecialty:null;
}
export function narrativeTarget(chapterId:string|null) {
 return chapterId===null?{kind:'base' as const}:{kind:'chapter' as const,chapterId};
}
function invalid():never {throw new MyeongHaApiClientErrorV1('malformed_response','NARRATIVE_SURFACE_INVALID','Narrative response is invalid.');}
export async function readNarrativeLibrary(client:MyeongHaApiClientV1,bearer:string):Promise<readonly NarrativeOwnedItem[]> {
 const data=await client.requestData({method:'GET',path:'/api/me?__myeongha_narrative_route=library',bearer,credentials:'omit'});
 if(!data||typeof data!=='object'||!('items' in data)||!Array.isArray(data.items))return invalid();
 return data.items.map((row:unknown)=>{
  if(!row||typeof row!=='object')return invalid();
  const r=row as Record<string,unknown>;const specialtyId=narrativeSpecialty(r.specialtyId);
  if(!specialtyId||typeof r.readingId!=='string'||!uuid.test(r.readingId)||
     (r.chapterId!==null&&(typeof r.chapterId!=='string'||!r.chapterId.startsWith(specialtyId+'.')||!/^[a-z0-9._-]+$/.test(r.chapterId)))||
     (r.jobId!==null&&(typeof r.jobId!=='string'||!uuid.test(r.jobId)))||
     (r.status!=='purchased'&&!NARRATIVE_JOB_STATES.includes(r.status as SajuNarrativeJobStatusV1['status']))||
     (r.engineVersion!==undefined&&r.engineVersion!==EXPERT_V11_PREVIEW)||
     typeof r.purchasedAt!=='string'||!Number.isFinite(Date.parse(r.purchasedAt)))return invalid();
  const editorial=r.editorialProductId===undefined?undefined:SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===r.editorialProductId&&(p.route==='specialist'||p.route==='seasonal')&&p.domain===specialtyId&&(p.kind==='base'?r.chapterId===null:r.chapterId===p.id));
  if(r.editorialProductId!==undefined&&(!editorial||r.engineVersion!==EXPERT_V11_PREVIEW))return invalid();
  let retention:NarrativeRetention|undefined;
   if(r.retention!==undefined){
    const x=r.retention as Record<string,unknown>;
    if(!x||typeof x!=='object'||typeof x.issuedAt!=='string'||typeof x.expiresAt!=='string'||!Number.isFinite(Date.parse(x.issuedAt))||!Number.isFinite(Date.parse(x.expiresAt))||Date.parse(x.expiresAt)<=Date.parse(x.issuedAt)||typeof x.expired!=='boolean'||typeof x.pdfAvailable!=='boolean'||(x.expired&&x.pdfAvailable)||!Array.isArray(x.notices)||x.notices.some(n=>!n||![30,7,1].includes(n.daysBefore)||typeof n.deliveredAt!=='string'||!Number.isFinite(Date.parse(n.deliveredAt))))return invalid();
    retention={issuedAt:x.issuedAt,expiresAt:x.expiresAt,expired:x.expired,pdfAvailable:x.pdfAvailable,notices:x.notices};
   }
   return Object.freeze({readingId:r.readingId,specialtyId,chapterId:r.chapterId,jobId:r.jobId,status:r.status,purchasedAt:r.purchasedAt,...(r.status==='queued'&&(r.queueReason==='resource_wait'||r.queueReason==='worker_unavailable')?{queueReason:r.queueReason}:{}),...(retention?{retention}:{}),...(editorial?{editorialProductId:editorial.id}:{}),...(r.engineVersion===EXPERT_V11_PREVIEW?{engineVersion:EXPERT_V11_PREVIEW}:{})} as NarrativeOwnedItem);
 });
}
export function narrativeCatalogProduct(catalog:SajuNarrativeCatalogV1|null,id:NarrativeSpecialty) {
 const expected=NARRATIVE_SPECIALTIES.find(x=>x[0]===id);
 return catalog?.specialties.find(x=>x.specialtyId===id&&x.characterId===expected?.[1])??null;
}
export function narrativeChapters(catalog:SajuNarrativeCatalogV1|null,id:NarrativeSpecialty) {
 return (catalog?.engineChapterCandidates??[]).flatMap(c=>typeof c.chapterId==='string'&&c.specialtyId===id&&c.chapterId.startsWith(id+'.')&&typeof c.title==='string'?
  [{id:c.chapterId,title:c.title,...(typeof c.meaningLimit==='string'?{meaningLimit:c.meaningLimit}:{}),...(typeof c.meaningSupport==='string'?{meaningSupport:c.meaningSupport}:{}),unavailable:c.officialSupport==='unsupported'||c.sourceSupport==='unsupported',canPurchase:catalog?.release.salesEnabled===true&&catalog.release.officialIssuanceEnabled===true&&c.saleEligible===true&&c.productReleaseAuthorized===true}]:[]);
}
export function narrativeCanPurchase(catalog:SajuNarrativeCatalogV1|null,id:NarrativeSpecialty) {
 return catalog?.release.salesEnabled===true&&catalog.release.officialIssuanceEnabled===true&&narrativeCatalogProduct(catalog,id)?.purchaseEnabled===true;
}
export const NARRATIVE_SECTIONS=[
  [
    "domain-judgment",
    "분야별 기본 판정",
    "Core assessment",
    "基本判断",
    "基本判斷",
    "基本判断"
  ],
  [
    "natal-structure",
    "타고난 성향과 구조",
    "Natal tendencies",
    "生来の傾向",
    "先天傾向",
    "先天倾向"
  ],
  [
    "strengths-constraints",
    "강점과 취약점",
    "Strengths and limitations",
    "強みと弱み",
    "優勢與限制",
    "优势与限制"
  ],
  [
    "interactions",
    "관련 요소의 상호작용",
    "Interactions",
    "要素の相互作用",
    "因素互動",
    "因素互动"
  ],
  [
    "dayun-changes",
    "대운에 따른 변화",
    "Long-term cycles",
    "大運の変化",
    "大運變化",
    "大运变化"
  ],
  [
    "period-flows",
    "시기별 흐름",
    "Timing and trends",
    "時期ごとの流れ",
    "時期走勢",
    "时期走势"
  ],
  [
    "practical-guidance",
    "현실적인 대응 방향",
    "Practical guidance",
    "実践的な指針",
    "實務建議",
    "实际建议"
  ]
] as const;
export function narrativeLanguageIndex(locale:string):2|3|4|5|6 {
 return locale==='en-US'?3:locale==='ja-JP'?4:locale==='zh-TW'?5:locale==='zh-CN'?6:2;
}
export function narrativeName(id:NarrativeSpecialty,locale:string) {
 return NARRATIVE_SPECIALTIES.find(x=>x[0]===id)?.[narrativeLanguageIndex(locale)]??'';
}
export function narrativeSectionName(id:string,locale:string) {
 const row=NARRATIVE_SECTIONS.find(x=>x[0]===id);
 return row ? (row[narrativeLanguageIndex(locale)-1] ?? null) : null;
}
export function projectNarrativeReader(data:SajuNarrativeReaderResponseV1,item:NarrativeOwnedItem) {
 return projectNarrativeReaderForAuthority(data,item,'official_signed');
}
export function projectNarrativeReaderForAuthority(data:SajuNarrativeReaderResponseV1,item:NarrativeOwnedItem,authority:'official_signed'|'preview_only'):NarrativeReaderSection[] {
 const a=data.artifact, target=a.target as Record<string,unknown>|null;
 if(item.engineVersion===EXPERT_V11_PREVIEW||a.engineVersion!==undefined||a.readingId!==item.readingId||a.authority!==authority||!target||
   target.kind!==(item.chapterId===null?'base':'chapter')||(item.chapterId!==null&&target.chapterId!==item.chapterId)||
   a.editionRef!=='saju-specialty-'+item.specialtyId+'-base-v1'+(item.chapterId===null?'':':chapter:'+item.chapterId))return invalid();
 const expected=item.chapterId===null?NARRATIVE_SECTIONS.map(x=>x[0]):[item.chapterId];
 if(data.sections.length!==expected.length)return invalid();
 return expected.map(id=>{
  const matches=data.sections.filter(s=>s.chapterId===id);
  const paragraphs=matches[0]?.paragraphs;
  if(matches.length!==1||!Array.isArray(paragraphs)||!paragraphs.length||!paragraphs.every(x=>typeof x==='string'&&x.trim().length))return invalid();
  return {id,paragraphs:paragraphs as string[]};
 });
}
export function narrativeActiveJob(status:NarrativeOwnedItem['status']) {
 return ['waiting_source','queued','leased','generating','validating'].includes(status);
}
export function narrativeGenerationKey(item:NarrativeOwnedItem) {
 return 'narrative-ui:'+item.readingId+':'+(item.chapterId??'base');
}


// The V1.1 response is intentionally not a V1 signed artifact. Only the isolated
// rehearsal composition imports this projector; the production Reader rejects it.
export function projectExpertV11Preview(data:SajuNarrativeReaderResponseV1,item:NarrativeOwnedItem):NarrativeReaderSection[] {
 const a=data.artifact, product=a.product as Record<string,unknown>|null, period=a.period as Record<string,unknown>|null;
 if(item.engineVersion!==EXPERT_V11_PREVIEW||item.status!=='ready'||!item.jobId||
    a.engineVersion!==EXPERT_V11_PREVIEW||a.authority!=='preview_only'||a.readingId!==item.readingId||
    a.jobId!==item.jobId||a.version!=='myeongha-expert-v11-narrative-v1'||
    !product||product.domain!==item.specialtyId||product.chapterId!==(item.editorialProductId==='health.seasonal'&&item.chapterId==='health.seasonal'?null:item.chapterId)||
    !period||!['single','pair'].includes(String(a.scope)))return invalid();
 if(a.editorial!==undefined){
  const e=a.editorial as Record<string,unknown>|null;
  const p=SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===e?.productId);
  if(!e||!p||item.editorialProductId!==p.id||e.version!=='customer-editorial-writer-v1'||e.previewOnly!==true||e.maySell!==false||
     (p.route!=='specialist'&&p.route!=='seasonal')||p.domain!==item.specialtyId||(p.kind==='base'?item.chapterId!==null:item.chapterId!==p.id)||
     p.character!==e.character||period.monthCount!==12||a.scope!=='single'||data.sections.length!==0||
     typeof e.sourceHash!=='string'||!(/^[a-f0-9]{64}$/u.test(e.sourceHash))||typeof e.promptHash!=='string'||!(/^[a-f0-9]{64}$/u.test(e.promptHash))||
     !Array.isArray(e.sections)||e.sections.length!==p.sections.length)return invalid();
  const rows=e.sections as unknown[];
  const nonempty=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
  return p.sections.map((expected,i)=>{
   const value=rows[i];if(!value||typeof value!=='object'||Array.isArray(value))return invalid();
   const s=value as Record<string,unknown>;
   if(s.id!==expected.id||s.title!==expected.title||!nonempty(s.summary)||!nonempty(s.keyPoint)||!nonempty(s.reflectionQuestion)||
      !Array.isArray(s.paragraphs)||!s.paragraphs.length||!s.paragraphs.every(nonempty)||
      !Array.isArray(s.evidenceIds)||!s.evidenceIds.every(nonempty))return invalid();
   return {id:expected.id,title:expected.title,paragraphs:s.paragraphs as string[],summary:s.summary,keyPoint:s.keyPoint,reflectionQuestion:s.reflectionQuestion,...(nonempty(s.basis)&&s.evidenceIds.length>0?{basis:s.basis}:{} )};
  });
 }
 if(item.editorialProductId!==undefined||period.monthCount!==1||!data.sections.length||data.sections.length>256)return invalid();
 const states=['established','limited','conditional','conflicted','conditional_or_conflicted','mixed','not_established','withheld','missing'];
 const perspectives=['subject','pair','subject_to_target','target_to_subject'];
 const ids=new Set<string>();
 const result=data.sections.map(s=>{
  if(typeof s.id!=='string'||!s.id||ids.has(s.id)||typeof s.title!=='string'||!s.title.trim()||
     !states.includes(String(s.state))||!perspectives.includes(String(s.perspective))||
     !Array.isArray(s.paragraphs)||!s.paragraphs.length||!s.paragraphs.every(x=>typeof x==='string'&&x.trim())||
     !Array.isArray(s.evidenceIds)||!s.evidenceIds.every(x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x)))return invalid();
  ids.add(s.id);
  if(a.scope==='single'&&s.perspective!=='subject')return invalid();
  return {id:s.id,title:s.title,state:String(s.state),perspective:String(s.perspective),paragraphs:s.paragraphs as string[],evidenceCount:s.evidenceIds.length};
 });
 if(item.chapterId===null){
  if(a.scope!=='single'||result.length!==NARRATIVE_SECTIONS.length||result.some((s,i)=>s.id!==NARRATIVE_SECTIONS[i]?.[0]))return invalid();
 }else{
  const root=item.chapterId;
  if(result[0]?.id!==root||result.some(s=>s.id!==root&&!s.id.startsWith(root+'/')&&
    !(a.scope==='pair'&&['subject_to_target','target_to_subject'].includes(s.id))))return invalid();
  if(a.scope==='pair'&&(!result.some(s=>s.id==='subject_to_target'&&s.perspective==='subject_to_target')||
    !result.some(s=>s.id==='target_to_subject'&&s.perspective==='target_to_subject')))return invalid();
 }
 return result;
}
