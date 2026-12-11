import { SAJU_EDITORIAL_PRODUCTS_V2, type EditorialProductV2 } from '../../../../packages/domain/src/saju-editorial-products-v2.js';

const names: Record<string,string> = {baekheon:'백헌',taegyeom:'태겸',yeoul:'여울',mira:'미라',seyeon:'세연',rahyeon:'라현',doyun:'도윤',seorin:'서린',yunho:'윤호'};
const price=(p:EditorialProductV2)=>p.id==='year'?5900:p.id==='month'?1900:p.kind==='base'||p.route==='pair'?9900:4900;
function Card({product:p}:{product:EditorialProductV2}){
 return <article className="saju-design-product-card saju-editorial-card" data-editorial-product={p.id}>
   <header><h3>{p.title}</h3></header>
   <p className="saju-design-product-scope">{names[p.character]??p.character} · {p.sections.length}개 목차</p>
   <p className="saju-design-product-price" style={{color:'inherit'}}>{price(p).toLocaleString('ko-KR')}원 <small>판매 예정가</small></p>
   <p className="saju-design-product-scope">{p.route==='pair'?'두 사람의 명식 · 향후 12개월':p.id==='year'?'해당 연도':p.id==='month'?'해당 월':'원국·대운 및 향후 12개월'}</p>
   <details><summary>해설 구성 보기</summary><ol>{p.sections.map(s=><li key={s.id}>{s.title}</li>)}</ol><p>판매 준비 중 · 발급 완료일부터 1년간 온라인 보관, 무료 PDF 다운로드</p></details>
 </article>;
}
export function EditorialCatalog(){
 const base=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='base'), deep=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='deep'), separate=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='separate');
 return <>
  <p>기본 9종 · 심화 32종 · 독립 4종. 현재 상품 구성과 예정 가격을 확인할 수 있습니다. 신규 판매 및 발급은 준비 중입니다.</p>
  <section className="saju-design-product-group" aria-labelledby="editorial-basic"><h3 id="editorial-basic">기본 해설 9종</h3><div className="saju-design-product-grid">{base.map(p=><Card key={p.id} product={p}/>)}</div></section>
  <section className="saju-design-product-group" aria-labelledby="editorial-deep"><h3 id="editorial-deep">심화 해설 32종</h3>{base.map(b=><section key={b.id} className="saju-editorial-category"><h4>{b.title}</h4><div className="saju-design-product-grid">{deep.filter(p=>p.domain===b.domain).map(p=><Card key={p.id} product={p}/>)}</div></section>)}</section>
  <section className="saju-design-product-group" aria-labelledby="editorial-separate"><h3 id="editorial-separate">독립 해설 4종</h3><div className="saju-design-product-grid">{separate.map(p=><Card key={p.id} product={p}/>)}</div></section>
 </>;
}
