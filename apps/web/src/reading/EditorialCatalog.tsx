import { SAJU_EDITORIAL_PRODUCTS_V2, type EditorialProductV2 } from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import './editorial-catalog.css';

const names: Record<string,string> = {baekheon:'백헌',taegyeom:'태겸',yeoul:'여울',mira:'미라',seyeon:'세연',rahyeon:'라현',doyun:'도윤',seorin:'서린',yunho:'윤호'};
const price=(p:EditorialProductV2)=>p.id==='year'?5900:p.id==='month'?1900:p.kind==='base'||p.route==='pair'?9900:4900;
const won=(p:EditorialProductV2)=>price(p).toLocaleString('ko-KR')+'원';
const scope=(p:EditorialProductV2)=>p.route==='pair'?'두 사람의 명식 · 향후 12개월':p.id==='year'?'해당 연도':p.id==='month'?'해당 월':'원국·대운 및 향후 12개월';
function Outline({product:p}:{product:EditorialProductV2}){
 return <ol className="editorial-outline">{p.sections.map(s=><li key={s.id}>{s.title}</li>)}</ol>;
}
function Card({product:p,additional=[]}:{product:EditorialProductV2;additional?:readonly EditorialProductV2[]}){
 return <article className="saju-design-product-card saju-editorial-card" data-editorial-product={p.id}>
   <header className="editorial-card-heading"><div><span className="editorial-byline">{names[p.character]??p.character}</span><h3>{p.title}</h3></div><strong className="editorial-price">{won(p)}</strong></header>
   <p className="editorial-scope">{p.kind==='base'?'기본 해설 · ':''}{scope(p)}</p>
   <details className="editorial-base-outline"><summary>해설 구성 <span>{p.sections.length}개 목차</span></summary><Outline product={p}/></details>
   {additional.length>0&&<details className="editorial-addons">
     <summary><span className="editorial-addons-heading">추가 해설 <strong>{additional.length}종</strong></span><span className="editorial-addon-preview">{additional.map(a=>a.title).join(' · ')}</span></summary>
     <div className="editorial-addon-list">{additional.map(a=><details key={a.id} className="editorial-addon" data-editorial-product={a.id}>
       <summary><span>{a.title}</span><strong>{won(a)}</strong></summary>
       <p className="editorial-scope">{scope(a)} · {a.sections.length}개 목차</p><Outline product={a}/>
     </details>)}</div>
   </details>}
 </article>;
}
export function EditorialCatalog(){
 const base=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='base'), deep=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='deep'), separate=SAJU_EDITORIAL_PRODUCTS_V2.filter(p=>p.kind==='separate');
 return <div className="editorial-catalog">
  <div className="editorial-catalog-intro"><p>관심 있는 분야의 기본 해설을 선택하고, 필요한 주제만 추가로 살펴보세요.</p><small>표시 가격은 판매 예정가이며 현재 신규 판매 및 발급은 준비 중입니다.</small></div>
  <section className="saju-design-product-group" aria-labelledby="editorial-basic"><h3 id="editorial-basic">분야별 해설 <span>기본 9종 · 추가 32종</span></h3><div className="editorial-product-grid">{base.map(p=><Card key={p.id} product={p} additional={deep.filter(a=>a.domain===p.domain)}/>)}</div></section>
  <section className="saju-design-product-group" aria-labelledby="editorial-separate"><h3 id="editorial-separate">독립 해설 <span>4종</span></h3><p className="editorial-independent-note">기본 해설 없이도 선택할 수 있는 상품입니다.</p><div className="editorial-product-grid editorial-independent-grid">{separate.map(p=><Card key={p.id} product={p}/>)}</div></section>
  <p className="editorial-retention-note">신규 해설서는 발급 완료일부터 1년간 온라인 보관되며 PDF를 무료로 다운로드할 수 있습니다.</p>
 </div>;
}
