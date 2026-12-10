import {generateKeyPairSync,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {getEditorialProductV2} from '../../../packages/domain/src/saju-editorial-products-v2.js';
import {prepareCustomerCharacterFirstPreviewV1} from './saju-customer-character-writing-v1.js';
import {bindBusinessPartnerSelectionV1} from './saju-customer-independent-reading-source-v1.js';
import {assertV3Isolated,loadPinnedExpertV11V3,v3Trust,v3TemporaryRoot,v3Cleanup,executeV3Child,EXPERT_V11_V3_REQUEST,type V3Request} from './saju-expert-v11-v3-adapter.js';
import type {Person,ChapterId,Period} from './saju-expert-v11-service-adapter.js';

type Context='friend'|'family'|'colleague'|'romantic_partner'|'married_couple';
export type EditorialPreviewInput={productId:string;subject:Person;target?:Person;relationshipContext?:Context;businessSelection?:unknown;referenceDateTime:string};
export function editorialPreviewPeriod(productId:string,referenceDateTime:string):Period{
 const date=new Date(referenceDateTime);
 if(!Number.isFinite(date.getTime()))throw Error('EDITORIAL_REFERENCE_INVALID');
 const korea=new Date(date.getTime()+9*3600000);
 const year=korea.getUTCFullYear(),month=korea.getUTCMonth()+1;
 return {startMonth:{year,month:productId==='year'?1:month},monthCount:productId==='month'?1:12};
}
/** Fresh native engine calculation. Only a server-side authenticated caller may supply Person. */
export async function prepareFreshEditorialPreview(input:EditorialPreviewInput){
 assertV3Isolated();
 const product=getEditorialProductV2(input.productId),period=editorialPreviewPeriod(product.id,input.referenceDateTime),requestId=randomUUID();
 const common={referenceDateTime:input.referenceDateTime,period,requestId,subject:input.subject};
 if(input.target&&input.target.personRef===input.subject.personRef)throw Error('EDITORIAL_SAME_PERSON');
 if(product.route==='pair'){
  if(!input.target||!input.relationshipContext)throw Error('EDITORIAL_CONSENT_REQUIRED');
  if(product.id!=='relationship'&&product.id!=='compatibility')throw Error('EDITORIAL_PAIR_PRODUCT');
  return prepareCustomerCharacterFirstPreviewV1({productId:product.id,independent:{...common,target:input.target,relationshipContext:input.relationshipContext}});
 }
 if(product.route==='temporal'){
  if(input.target||input.relationshipContext)throw Error('EDITORIAL_SINGLE_ONLY');
  return prepareCustomerCharacterFirstPreviewV1({productId:product.id,independent:common});
 }
 if(product.route==='seasonal'){
  if(input.target||input.relationshipContext)throw Error('EDITORIAL_SINGLE_ONLY');
  return prepareCustomerCharacterFirstPreviewV1({productId:product.id,seasonal:{personRef:input.subject.personRef,birth:input.subject.birth,referenceDateTime:input.referenceDateTime,period}});
 }
 if(product.id==='business.partner'&&input.target){
  if(input.relationshipContext!=='colleague')throw Error('EDITORIAL_BUSINESS_CONTEXT');
  return prepareCustomerCharacterFirstPreviewV1({productId:'business.partner',businessPartner:bindBusinessPartnerSelectionV1(input.businessSelection,{...common,target:input.target})});
 }
 if(!product.domain)throw Error('EDITORIAL_DOMAIN_REQUIRED');
 const context=input.relationshipContext;
 if(input.target&&context!=='romantic_partner'&&context!=='married_couple')throw Error('EDITORIAL_PAIR_CONTEXT');
 if(!input.target&&context)throw Error('EDITORIAL_TARGET_REQUIRED');
 const domain=product.domain as V3Request['domains'][number];
 const request:V3Request={version:EXPERT_V11_V3_REQUEST,mode:'isolated_service_delivery',requestId,attemptId:randomUUID(),requesterRef:'editorial-ui-local',referenceDateTime:input.referenceDateTime,period,subject:input.subject,domains:[domain],chapters:[...product.engineIds] as ChapterId[],...(input.target&&(context==='romantic_partner'||context==='married_couple')?{target:{...input.target,relationshipContext:context}}:{})};
 const engine=loadPinnedExpertV11V3(),engineKey=generateKeyPairSync('ed25519'),requestKey=generateKeyPairSync('ed25519'),trust=v3Trust(engineKey.publicKey,requestKey.publicKey);
 const authorization=engine.authorizeServiceRequest(request,trust,requestKey.privateKey);
 const root=v3TemporaryRoot(request.attemptId),directory=join(root,'delivery');
 try{
  await executeV3Child({operation:'generate',directory,request,authorization},{trust,engineSigningKey:engineKey.privateKey,heartbeat:async()=>{},spool:{root,jobId:request.attemptId}});
  return prepareCustomerCharacterFirstPreviewV1({productId:product.id,specialist:{engine,trust,authorization,request,directory,engineProduct:{domain,chapterId:product.kind==='base'?null:product.id as ChapterId}}});
 }finally{v3Cleanup(root)}
}

type Prepared=Awaited<ReturnType<typeof prepareFreshEditorialPreview>>;
type Row=Record<string,unknown>;
function compact(value:Row){
 if(Array.isArray(value.paragraphs))return {title:value.title,engineChapter:value.engineChapter,state:value.state,coverage:value.coverage,paragraphs:value.paragraphs,evidence:value.evidence};
 if(value.ref&&typeof value.ref==='object'&&['string','number','boolean'].includes(typeof value.value)){
  const ref=value.ref as Row;return {engineChapter:value.engineChapter,role:ref.role,path:ref.path,observation:ref.observation,kind:ref.kind,value:value.value};
 }
 return value;
}
export function editorialWriterRequest(prepared:Prepared){
 const product=getEditorialProductV2(prepared.productId);
 const dir='docs/architecture/saju-editorial-questions-v1';
 const designs=['base.json','deep-work-study.json','deep-relationships-special.json'].flatMap(file=>(JSON.parse(readFileSync(join(dir,file),'utf8')) as {products:{productId:string;sections:{sectionId:string;questions:string[]}[]}[]}).products);
 const design=designs.find(p=>p.productId===product.id);
 if(!design||design.sections.length!==product.sections.length||design.sections.some((s,i)=>s.sectionId!==product.sections[i]?.id))throw Error('EDITORIAL_QUESTION_MISMATCH');
 const examples=(JSON.parse(readFileSync('.github/saju-character-api-review-20261209/approved-examples.json','utf8')) as {examples:{character:string;chapters:unknown[]}[]}).examples.find(x=>x.character===product.character);
 if(!examples)throw Error('EDITORIAL_VOICE_EXAMPLE_MISSING');
 const evidence=prepared.source.evidence.map(e=>({id:e.id,rows:e.rows.map(compact)}));
 const system=[prepared.system,'고객에게 말하는 자연스러운 한국어로 집필한다. 전문 명리 용어, 내부 판정명, 근거 코드, 필드명, 기술 상태를 본문에 노출하지 않는다. 승인 예문은 인격과 말투만 학습하고 다른 사람의 해석 내용은 복사하지 않는다. 실제 근거와 적용 조건, 한계를 지키며 없는 사건이나 판단을 만들지 않는다. 질문은 집필 방향이며 근거가 아니다. 문단 수를 강제하거나 분량을 채우지 않는다. 모든 목차를 순서대로 정확히 한 번 작성한다. 출력 JSON: {"sections":[{"id":"목차 ID","paragraphs":["본문"]}]}'].join('\n\n');
 const user=JSON.stringify({styleOnly:examples.chapters,outline:design.sections,source:{...prepared.source,evidence}});
 if(Buffer.byteLength(user,'utf8')>500000)throw Error('EDITORIAL_SOURCE_TOO_LARGE');
 return {model:'deepseek/deepseek-v4.1-flash-1017',messages:[{role:'system',content:system},{role:'user',content:user}],temperature:0.7,max_tokens:6500,stream:false,response_format:{type:'json_object'},reasoning:{enabled:false},provider:{max_price:{prompt:0.30,completion:1.20},allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:true}};
}
export function validateEditorialWriterOutput(productId:string,raw:unknown){
 const product=getEditorialProductV2(productId);
 const parsed=raw as {sections?:{id?:unknown;paragraphs?:unknown}[]}|null;
 if(!parsed||!Array.isArray(parsed.sections)||parsed.sections.length!==product.sections.length)throw Error('EDITORIAL_OUTPUT_INVALID');
 return product.sections.map((section,index)=>{
  const output=parsed.sections![index];
  if(output?.id!==section.id||!Array.isArray(output.paragraphs)||output.paragraphs.length===0||!output.paragraphs.every(p=>typeof p==='string'&&p.trim()))throw Error('EDITORIAL_OUTPUT_INVALID');
  return {id:section.id,title:section.title,paragraphs:output.paragraphs as string[]};
 });
}
export async function generateFreshEditorialPreview(input:EditorialPreviewInput){
 assertV3Isolated();
 const key=process.env.OPENROUTER_API_KEY;
 if(process.env.MYEONGHA_EDITORIAL_UI_PREVIEW!=='explicit-local-only'||!key)throw Error('EDITORIAL_PROVIDER_HELD');
 const prepared=await prepareFreshEditorialPreview(input);
 const response=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',redirect:'error',headers:{authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify(editorialWriterRequest(prepared)),signal:AbortSignal.timeout(180000)});
 if(!response.ok)throw Error('EDITORIAL_PROVIDER_FAILED');
 const result=await response.json() as {model?:string;choices?:{finish_reason?:string;message?:{content?:string}}[];usage?:{cost?:number}};
 const choice=result.choices?.[0];
 if(result.model!=='deepseek/deepseek-v4.1-flash-1017'||choice?.finish_reason!=='stop'||typeof choice.message?.content!=='string')throw Error('EDITORIAL_PROVIDER_INCOMPLETE');
 return {productId:prepared.productId,title:prepared.title,character:prepared.character,sections:validateEditorialWriterOutput(prepared.productId,JSON.parse(choice.message.content)),previewOnly:true,officialIssueAuthorized:false,maySell:false};
}
