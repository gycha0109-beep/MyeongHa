import { useEffect, useState } from 'react';
import { getEditorialProductV2 } from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import { findReaderPresentation } from '../../reader-presentation-catalog.js';
import { NarrativeReaderArticle } from './NarrativeReaderArticle.js';
import './narrative.css';

type Section={id:string;title:string;summary:string;keyPoint:string;reflectionQuestion:string;paragraphs:string[]};
type Product={productId:string;title:string;sections:Section[]};
type Customer={id:string;birthLabel:string;products:Product[]};
type Dataset={schema:'myeongha-doyoon-eight-review-v1';syntheticOnly:true;runId:number;customers:Customer[]};
const purchaseSets=[
 ['interpersonal.base'],
 ['interpersonal.base','interpersonal.benefactor'],
 ['interpersonal.base','interpersonal.support'],
 ['interpersonal.base','interpersonal.cooperate'],
 ['interpersonal.base','interpersonal.compete'],
 ['interpersonal.base','interpersonal.benefactor','interpersonal.support','interpersonal.cooperate','interpersonal.compete'],
 ['interpersonal.base','relationship'],
 ['relationship']
] as const;
function record(value:unknown):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('INVALID_REVIEW_RECORD');
 return value as Record<string,unknown>;
}
function str(value:unknown):string{
 if(typeof value!=='string'||!value.trim())throw Error('INVALID_REVIEW_TEXT');
 return value;
}
function array(value:unknown):unknown[]{
 if(!Array.isArray(value))throw Error('INVALID_REVIEW_ARRAY');
 return value;
}
export function parseDoyoonEditorialReview(value:unknown):Dataset{
 const root=record(value),runId=root.runId;
 if(root.schema!=='myeongha-doyoon-eight-review-v1'||root.syntheticOnly!==true||root.officialIssueAuthorized!==false||typeof runId!=='number'||!Number.isSafeInteger(runId)||runId<1)throw Error('INVALID_REVIEW_AUTHORITY');
 const customers=array(root.customers);
 if(customers.length!==8)throw Error('INVALID_REVIEW_CUSTOMER_COUNT');
 return {schema:root.schema,syntheticOnly:true,runId,customers:customers.map((value,i)=>{
  const c=record(value),id='D0'+(i+1),expected=purchaseSets[i]!;
  if(c.id!==id)throw Error('INVALID_REVIEW_CUSTOMER');
  const products=array(c.products);
  if(products.length!==expected.length)throw Error('INVALID_REVIEW_PURCHASES');
  return {id,birthLabel:str(c.birthLabel),products:products.map((value,j)=>{
   const p=record(value),productId=expected[j]!,catalog=getEditorialProductV2(productId);
   if(p.productId!==productId||p.title!==catalog.title||catalog.character!=='doyun')throw Error('INVALID_REVIEW_PRODUCT');
   const sections=array(p.sections);
   if(sections.length!==catalog.sections.length)throw Error('INVALID_REVIEW_OUTLINE');
   return {productId,title:catalog.title,sections:sections.map((value,k)=>{
    const s=record(value),chapter=catalog.sections[k]!;
    if(s.id!==chapter.id||s.title!==chapter.title)throw Error('INVALID_REVIEW_SECTION');
    const paragraphs=array(s.paragraphs).map(str);
    if(!paragraphs.length)throw Error('INVALID_REVIEW_PARAGRAPHS');
    return {id:chapter.id,title:chapter.title,summary:str(s.summary),keyPoint:str(s.keyPoint),reflectionQuestion:str(s.reflectionQuestion),paragraphs};
   })};
  })};
 })};
}
export function DoyoonEditorialReview(){
 const [dataset,setDataset]=useState<Dataset|null>(null);
 const [customerIndex,setCustomerIndex]=useState(0);
 const [productIndex,setProductIndex]=useState(0);
 const [status,setStatus]=useState<'loading'|'ready'|'missing'>('loading');
 const [notice,setNotice]=useState('');
 const portrait=findReaderPresentation('doyun')?.portrait;
 useEffect(()=>{
  const controller=new AbortController();
  void fetch('./editorial-review/doyoon-eight.json',{signal:controller.signal,cache:'no-store',credentials:'omit'})
   .then(async r=>{if(!r.ok)throw Error('DATA_UNAVAILABLE');return parseDoyoonEditorialReview(await r.json())})
   .then(d=>{if(!controller.signal.aborted){setDataset(d);setStatus('ready')}})
   .catch(()=>{if(!controller.signal.aborted)setStatus('missing')});
  return ()=>controller.abort();
 },[]);
 const customer=dataset?.customers[customerIndex],product=customer?.products[productIndex];
 async function importDataset(file:File|undefined){
  if(!file)return;
  try{
   if(file.size>2_000_000)throw Error('FILE_TOO_LARGE');
   const d=parseDoyoonEditorialReview(JSON.parse(await file.text()));
   setDataset(d);setCustomerIndex(0);setProductIndex(0);setStatus('ready');setNotice('');
  }catch{setNotice('검수용 파일 형식 또는 상품 구성이 일치하지 않습니다.');}
 }
 return <div className="narrative-shell" data-ui-react-owned>
  <header className="narrative-heading">
   <span className="narrative-kicker">MYEONGHA · EDITORIAL REVIEW</span>
   <h1>도윤 해설서 검수</h1>
   <p role="status">가상 고객 8명의 실제 생성 결과 · 판매 및 공식 발급과 분리된 검수 화면</p>
   <nav className="narrative-links" aria-label="명하 메뉴"><a href="narrative.html">전문 해설로 돌아가기</a><a href="reading.html">내 사주</a></nav>
  </header>
  <section className="narrative-detail">
   {portrait&&<img src={portrait} alt="도윤"/>}
   <div><h2>도윤 · 인간관계와 인연</h2><p>실제 명하 열람 화면에서 고객별 해설 원문을 비교합니다. 현재 문체 및 시각화는 검수 대상이며 합격한 상품이 아닙니다.</p>
   {dataset&&<p className="narrative-review-meta">실제 생성 기록 {dataset.runId} · 고객 8명</p>}</div>
  </section>
  {status==='loading'&&<p role="status">검수 자료를 불러오는 중입니다.</p>}
  {status==='missing'&&<p role="status">기본 검수 자료를 불러오지 못했습니다. 검수용 JSON 파일을 선택해 주세요.</p>}
  <section className="narrative-card narrative-review-picker">
   <label>검수용 결과 파일 교체 <input type="file" accept=".json,application/json" onChange={e=>void importDataset(e.currentTarget.files?.[0])}/></label>
   {notice&&<p role="alert">{notice}</p>}
   {dataset&&<>
    <h2>고객 선택</h2>
    <div className="narrative-review-cases">{dataset.customers.map((c,i)=><button key={c.id} type="button" aria-pressed={i===customerIndex} onClick={()=>{setCustomerIndex(i);setProductIndex(0)}}><strong>고객 {i+1}</strong><span>{c.products.map(p=>p.title).join(' · ')}</span></button>)}</div>
   </>}
  </section>
  {customer&&product&&<>
   <section className="narrative-card narrative-review-picker">
    <h2>고객 {customerIndex+1}의 해설서</h2><p>{customer.birthLabel} · 가상 명식</p>
    <div className="narrative-links" aria-label="구매 상품">{customer.products.map((p,i)=><button key={p.productId} type="button" aria-pressed={i===productIndex} onClick={()=>setProductIndex(i)}>{p.title}</button>)}</div>
   </section>
   <section className="narrative-card"><h2>{product.title}</h2><p>실제 생성된 원문 · {product.sections.length}개 목차</p></section>
   <NarrativeReaderArticle key={customer.id+':'+product.productId} sections={product.sections} language="ko"/>
  </>}
 </div>;
}
