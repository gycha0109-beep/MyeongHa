import {SAJU_EDITORIAL_PRODUCTS_V2,type EditorialProductV2} from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import {findReaderPresentation} from '../../reader-presentation-catalog.js';
import {READING_RETENTION_DISCLOSURE} from '../../../../packages/api-client/src/saju-narrative-surface.js';
import {getSajuV11TemporalProductPolicyByComponentV1} from '../../../../packages/domain/src/saju-v11-temporal-product-policy-v1.js';

export const editorialProductHref=(id:string)=>'reading.html?product='+encodeURIComponent(id)+'#saju-design-products-title';
export function editorialProductPrice(product:EditorialProductV2):number|null{
 if(product.kind==='base')return 9900;
 if(product.id==='year'||product.id==='month')return getSajuV11TemporalProductPolicyByComponentV1(product.id).priceKrw;
 if(product.kind==='deep'&&product.route==='specialist')return 4900;
 return null;
}
const bases=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='base');
const separate=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='separate');
function price(product:EditorialProductV2){
 const amount=editorialProductPrice(product);
 return amount===null?'판매 조건 준비 중':amount.toLocaleString('ko-KR')+'원';
}
function period(product:EditorialProductV2){
 return product.id==='year'?'해당 연도':product.id==='month'?'해당 월':'타고난 구조와 생애의 큰 흐름 · 향후 12개월 정밀 분석';
}
function Card({product}:{product:EditorialProductV2}){
 const character=findReaderPresentation(product.character);
 return <article className="saju-editorial-product-card saju-design-product-card" data-editorial-product={product.id}>
  <header><span className="saju-design-topic-symbol" aria-hidden="true">{product.route==='pair'?'合':product.route==='temporal'?'運':'命'}</span><h3>{product.title}</h3></header>
  <p>{character?.name} · {product.sections.length}개 목차</p>
  <p className="saju-design-product-price">{price(product)}</p>
  <a href={editorialProductHref(product.id)} aria-label={product.title+' 상품 상세'}>상품 상세 보기</a>
 </article>;
}
export function SajuEditorialCatalog({selectedId}:{selectedId:string|null}){
 const selected=SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===selectedId);
 const character=selected?findReaderPresentation(selected.character):null;
 const related=selected?.domain?SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.domain===selected.domain&&p.id!==selected.id):[];
 return <section className="saju-design-products" aria-labelledby="saju-design-products-title">
  <h2 id="saju-design-products-title">사주 해석 상품</h2>
  {selectedId&&!selected&&<p role="alert">존재하지 않는 상품입니다.</p>}
  {selected&&<article className="saju-design-card saju-editorial-detail" data-editorial-selected={selected.id}>
   <a href="reading.html#saju-design-products-title">전체 상품</a>
   <header>{character&&<img src={character.portrait} alt="" width="96" height="96"/>}<div><p>{character?.name}</p><h3>{selected.title}</h3><p className="saju-design-product-price">{price(selected)}</p></div></header>
   <p>{period(selected)}</p>
   {selected.route==='pair'&&<p>두 사람의 출생 정보와 상대방의 유효한 동의가 필요합니다.</p>}
   {['business.partner','romance.develop','marriage.conjugal'].includes(selected.id)&&<p>두 사람을 함께 해석하는 경우 별도의 상대 정보와 동의가 필요하며, 승인된 양자 심화 가격은 9,900원입니다.</p>}
   <h4>해설서 목차</h4>
   <ol>{selected.sections.map(s=><li key={s.id}>{s.title}</li>)}</ol>
   <p>{READING_RETENTION_DISCLOSURE}</p>
   <button type="button" className="saju-primary-button" disabled>구매 및 새 해설 발급 준비 중</button>
   <p>새 상품의 실제 생성·발급 경로가 승인되기 전에는 결제할 수 없습니다.</p>
   <a href="narrative.html?view=library">구매한 전문 해설 보관함</a> · <a href="records.html">기존 사주 기록</a>
   {related.length>0&&<><h4>관련 해설 상품</h4><div className="saju-design-product-grid">{related.map(p=><a key={p.id} href={editorialProductHref(p.id)}>{p.title}</a>)}</div></>}
  </article>}
  {!selected&&<>
   <p>전문 분야 기본 해설과 원하는 주제의 심화 해설을 개별 선택할 수 있습니다.</p>
   {bases.map(base=>{
    const reader=findReaderPresentation(base.character);
    return <section className="saju-design-product-group" key={base.id} aria-labelledby={'editorial-group-'+base.id}>
     <h3 id={'editorial-group-'+base.id}>{reader?.name} · {base.title}</h3>
     <div className="saju-design-product-grid"><Card product={base}/>{SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='deep'&&p.domain===base.domain).map(p=><Card key={p.id} product={p}/>)}</div>
    </section>;
   })}
   <section className="saju-design-product-group" aria-labelledby="editorial-independent"><h3 id="editorial-independent">별도 해설</h3><div className="saju-design-product-grid">{separate.map(p=><Card key={p.id} product={p}/>)}</div></section>
  </>}
 </section>;
}
