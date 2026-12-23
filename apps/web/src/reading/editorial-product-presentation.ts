import type { EditorialProductV2 } from '../../../../packages/domain/src/saju-editorial-products-v2.js';
const themes:Record<string,{color:string;copy:string}> = {
 wealth:{color:'#c5a36a',copy:'재물을 얻고 지키는 흐름, 자신에게 맞는 자산의 방향'},
 business:{color:'#be7967',copy:'사업의 가능성과 운영, 적합한 시기와 확장 방향'},
 career:{color:'#829ab7',copy:'직업의 방향과 적성, 커리어의 성장과 전환'},
 academic:{color:'#a99bc8',copy:'학습 성향과 진로 선택, 학업의 성장 방향'},
 romance:{color:'#c78da3',copy:'인연의 흐름과 관계의 발전, 사랑의 방향'},
 marriage:{color:'#c6ae92',copy:'배우자와의 인연, 결혼의 흐름과 부부관계'},
 interpersonal:{color:'#83aa99',copy:'도움과 협력, 경쟁 속에서 읽는 관계의 흐름'},
 family:{color:'#bd9d75',copy:'가족과 가까운 인연, 관계의 지지와 부담'},
 health:{color:'#96ad86',copy:'생활의 균형과 건강 관리에 관한 전통 명리 해석'},
};
const standalone:Record<string,{color:string;copy:string;glyph:string}>={
 relationship:{color:'#83aa99',copy:'두 사람의 관계와 상호작용',glyph:'緣'},
 compatibility:{color:'#c78da3',copy:'두 사람의 궁합과 조화',glyph:'合'},
 year:{color:'#c5a36a',copy:'올해의 전체 흐름과 주요 시기',glyph:'歲'},
 month:{color:'#a99bc8',copy:'이달의 흐름과 생활 방향',glyph:'月'},
};
export function editorialProductPresentation(product:EditorialProductV2){return themes[product.domain??'']??standalone[product.id]??themes.wealth!;}
export function editorialProductGlyph(id:string){return standalone[id]?.glyph;}
