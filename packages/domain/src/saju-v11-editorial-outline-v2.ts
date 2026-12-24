import { SAJU_EDITORIAL_BASE_PRICE_KRW_V2, SAJU_EDITORIAL_PAIR_PRICE_KRW_V2 } from './saju-editorial-products-v2.js';
import { SAJU_EXPERT_V11_PRODUCTS } from './saju-expert-v11-product-registry.generated.js';

export const EDITORIAL_OUTLINE_VERSION = 'myeongha-editorial-outline-20261208-v2' as const;
type Native = typeof SAJU_EXPERT_V11_PRODUCTS[number]['id'];
type Domain = typeof SAJU_EXPERT_V11_PRODUCTS[number]['domain'];
export type EvidenceGroup = 'domain-judgment'|'natal-structure'|'strengths-constraints'|'interactions'|'dayun-changes'|'period-flows'|'practical-guidance';
type Character = 'baekheon'|'taegyeom'|'yeoul'|'mira'|'seyeon'|'rahyeon'|'doyun'|'seorin'|'yunho';
type Focus = readonly [title:string, topics:readonly Native[], groups:readonly EvidenceGroup[], advice:true|undefined];
export type EditorialProduct = Readonly<{id:string;name:string;character:Character;domain:Domain|null;kind:'base'|'deep'|'seasonal'|'relationship'|'compatibility'|'annual'|'monthly';chapters:readonly {id:string;title:string;topics:readonly Native[];groups:readonly EvidenceGroup[];advice:boolean}[];nativeChapters:readonly Native[];priceKrw:number|null;releaseAuthorized:false}>;
const N=['natal-structure'] as const, S=['strengths-constraints'] as const, I=['interactions'] as const, D=['dayun-changes'] as const, P=['period-flows'] as const, O=['domain-judgment','natal-structure'] as const, A=['strengths-constraints','interactions','practical-guidance'] as const;
const NS=['natal-structure','strengths-constraints'] as const, SI=['strengths-constraints','interactions'] as const, DP=['dayun-changes','period-flows'] as const;
const topic=(title:string,topics:readonly Native[],groups:readonly EvidenceGroup[],advice?:true):Focus=>[title,topics,groups,advice];
const rows:EditorialProduct[]=[];
function add(id:string,name:string,character:Character,domain:Domain|null,kind:EditorialProduct['kind'],focus:readonly Focus[],priceKrw:number|null){
 const nativeChapters=[...new Set(focus.flatMap(f=>f[1]))];
 const chapters=focus.map(([title,topics,groups,advice],i)=>Object.freeze({id:id+'.'+String(i+1).padStart(2,'0'),title,topics:Object.freeze([...topics]),groups:Object.freeze([...groups]),advice:advice===true}));
 rows.push(Object.freeze({id,name,character,domain,kind,chapters:Object.freeze(chapters),nativeChapters:Object.freeze(nativeChapters),priceKrw,releaseAuthorized:false}));
}
function base(domain:Domain,name:string,character:Character,focus:readonly Focus[]){add(domain+'.base',name,character,domain,'base',focus,SAJU_EDITORIAL_BASE_PRICE_KRW_V2)}
const w=['wealth.acquire','wealth.accumulate','wealth.manage','wealth.invest'] as const;
const b=['business.aptitude','business.start','business.manage','business.partner','business.expand'] as const;
const c=['career.aptitude','career.employment','career.change','career.promotion','career.honor'] as const;
const a=['academic.learning','academic.exam','academic.admission','academic.major'] as const;
const r=['romance.new','romance.develop'] as const;
const m=['marriage.spouse','marriage.timing','marriage.conjugal'] as const;
const i=['interpersonal.benefactor','interpersonal.support','interpersonal.cooperate','interpersonal.compete'] as const;
const f=['family.parents','family.siblings','family.children','family.relations'] as const;
const h=['health.historical','health.balance','health.time'] as const;
base('wealth','재물운','baekheon',[
topic('돈복을 타고났을까?',w,O),topic('돈은 어디에서 들어오는가',[w[0]],NS),topic('버는 돈과 남는 돈',[w[0],w[1]],SI),topic('돈이 새어나가는 곳',[w[1],w[2],w[3]],SI),topic('당신의 특별한 돈 이야기',w,SI),topic('내 인생에서 돈이 들어오는 흐름',w,D),topic('앞으로 12개월의 재물운',w,P),topic('결국 돈을 남기는 사람은',w,A,true)]);
base('business','사업운','taegyeom',[
topic('장사할 팔자인가?',b,O),topic('무엇을 팔아야 돈이 될까?',[b[0],b[1]],NS,true),topic('혼자 할까, 함께할까?',[b[0],b[3]],SI),topic('사업이 흔들리는 순간',[b[2],b[4]],SI),topic('당신 사업운의 승부처',b,SI),topic('내 인생의 사업운은 어떻게 흘러갈까?',b,D),topic('앞으로 12개월의 사업운',b,P),topic('오래가는 사업을 하려면',b,A,true)]);
base('career','직업운','yeoul',[
topic('타고난 일복은 어떨까?',c,O),topic('당신이 가진 무기',[c[0]],NS),topic('직장이라는 세상에서',[c[1],c[3],c[4]],SI),topic('일이 뜻대로 풀리지 않을 때',[c[1],c[2],c[3]],SI),topic('나만의 직업 이야기',c,SI),topic('내 직업 인생의 큰 흐름',c,D),topic('앞으로 12개월의 직업운',c,P),topic('어떤 길을 선택해야 할까?',c,A,true)]);
base('academic','학업·진로운','mira',[
topic('나는 공부에 어떤 소질이 있을까?',a,O),topic('나에게 맞는 공부법',[a[0]],NS,true),topic('배운 것을 내 것으로 만드는 힘',[a[0]],SI),topic('시험에서 발휘되는 나의 강점',[a[1]],SI),topic('어떤 분야를 공부하면 좋을까?',[a[2],a[3]],SI,true),topic('내 학업과 진로의 큰 흐름',a,D),topic('앞으로 12개월의 학업운',a,P),topic('나만의 공부 전략',a,A,true)]);
base('romance','연애운','seyeon',[
topic('타고난 인연복',r,O),topic('마음을 주는 방식',[r[1]],NS),topic('어떤 사람과 잘 맞을까?',r,SI,true),topic('가까워질수록 생기는 문제',[r[1]],SI),topic('내 인연에서 가장 중요한 것',r,SI),topic('내 인생의 사랑은 어떻게 흘러갈까?',r,D),topic('앞으로 12개월의 연애운',r,P),topic('좋은 인연을 오래 지키려면',r,A,true)]);
base('marriage','결혼·배우자운','rahyeon',[
topic('나는 어떤 결혼운을 타고났을까?',m,O),topic('내 인생에서 배우자가 갖는 의미',[m[0]],NS),topic('결혼에서 내가 원하는 것',[m[0],m[2]],SI,true),topic('결혼생활에서 마주할 어려움',[m[2]],SI),topic('내 결혼운을 움직이는 것',[m[0],m[1]],SI),topic('인생의 어느 시기에 결혼운이 강해질까?',[m[1]],D),topic('앞으로 12개월의 결혼운',m,P),topic('행복한 결혼생활을 위해',m,A,true)]);
base('interpersonal','인간관계운','doyun',[
topic('나는 인복을 타고났을까?',i,O),topic('사람들과 어울리는 나만의 방식',[i[2],i[3]],NS),topic('내게 힘이 되어 주는 인연',[i[0],i[1]],SI),topic('함께할 사람과 경쟁할 사람',[i[2],i[3]],SI,true),topic('사람 때문에 힘들어지는 이유',i,SI),topic('내 인생의 인간관계 변화',i,D),topic('앞으로 12개월의 인간관계운',i,P),topic('곁에 두고 싶은 인연',i,A,true)]);
base('family','가족·육친운','seorin',[
topic('내가 타고난 가족 인연',f,O),topic('부모님과 나의 인연',[f[0]],NS),topic('형제자매와 나의 인연',[f[1]],NS),topic('자녀와 나의 인연',[f[2]],NS),topic('가족이 힘이 될 때와 부담이 될 때',[f[3]],SI),topic('살아가면서 달라지는 가족 인연',f,D),topic('앞으로 12개월의 가족운',f,P),topic('가족과 더 행복하게 지내려면',f,A,true)]);
base('health','건강운','yunho',[
topic('나는 어떤 건강운을 타고났을까?',h,O),topic('내가 타고난 기운의 특징',[h[0]],N),topic('나에게 부족하거나 넘치는 기운',[h[0],h[1]],NS),topic('나의 균형을 돕는 것과 방해하는 것',[h[1]],SI),topic('살아가면서 달라지는 건강운',[h[2]],D),topic('앞으로 12개월의 건강운',[h[2]],P),topic('건강한 일상을 만들어 가려면',h,A,true)]);
function deep(id:Native,titles:readonly string[],groups:readonly (readonly EvidenceGroup[])[]=[NS,S,I,DP,A]){
 const record=SAJU_EXPERT_V11_PRODUCTS.find(x=>x.id===id)!;
 const owner=rows.find(x=>x.kind==='base'&&x.domain===record.domain)!;
 if(titles.length!==groups.length)throw Error('EDITORIAL_GROUP_COUNT');
 add(id,record.title,owner.character,record.domain,'deep',titles.map((title,j)=>topic(title,[id],groups[j]!,j===titles.length-1?true:undefined)),4900);
}
deep(w[0],['나는 어떻게 돈을 버는 사람일까?','돈을 벌 때 발휘되는 나의 강점','돈벌이를 어렵게 만드는 것','앞으로 돈을 벌기 좋은 흐름','나에게 맞는 돈벌이 전략']);
deep(w[1],['나는 돈을 잘 모으는 사람일까?','재산을 늘리는 데 유리한 조건','돈이 좀처럼 모이지 않는 이유','앞으로 재산을 모으는 흐름','돈을 차곡차곡 쌓으려면']);
deep(w[2],['내가 가진 돈을 지키는 힘','돈을 관리하는 나의 성향','재산을 잃지 않으려면 무엇을 조심할까?','앞으로의 재산 관리 흐름','내 재산을 지키는 방법']);
deep(w[3],['나는 투자에 어떤 성향을 가지고 있을까?','투자할 때 발휘되는 나의 강점','욕심과 위험 사이에서','앞으로의 투자 관련 재물 흐름','투자에 앞서 생각해야 할 것']);
deep(b[0],['나는 사업가에 어울리는 사람일까?','사업에서 발휘되는 나의 재능','사업을 할 때 부딪히는 문제','앞으로의 사업운 변화','나에게 맞는 사업 방식']);
deep(b[1],['내 사주에는 창업의 기운이 있을까?','내 힘으로 사업을 일으키는 능력','창업할 때 조심해야 할 문제','창업을 생각해 볼 만한 시기','첫 사업을 준비한다면']);
deep(b[2],['나는 어떤 경영자가 될 수 있을까?','어떻게 해야 사업에서 돈을 남길까?','사업을 운영하면서 놓치기 쉬운 것','앞으로 사업을 운영하는 흐름','사업을 안정적으로 운영하려면']);
deep(b[3],['혼자 하는 사업과 함께하는 사업','동업에서 내가 잘하는 역할','돈과 책임 때문에 생기는 갈등','앞으로의 동업운','동업을 결정하기 전에']);
deep(b[4],['내 사업을 더 크게 키울 수 있을까?','사업이 성장하는 데 필요한 조건','무리한 확장을 조심해야 하는 이유','사업을 넓히기 좋은 흐름','확장을 결정하기 전에']);
deep(c[0],['나는 어떤 일에 소질이 있을까?','일할 때 발휘되는 나만의 재능','나와 맞지 않는 업무 방식','앞으로의 직업 적성 변화','나에게 맞는 직업을 찾으려면']);
deep(c[1],['내가 타고난 취업운','직장에서 인정받을 수 있는 나의 강점','취업을 준비할 때 어려움을 겪는 부분','앞으로의 취업운','취업 준비에서 집중해야 할 것']);
deep(c[2],['내 사주에서 살펴보는 직업의 변화','지금 직장에서 어려움을 겪는 이유','새로운 일의 가능성이 열리는 조건','이직을 고려해 볼 만한 시기','남을 것인가, 떠날 것인가'],[DP,SI,SI,DP,A]);
deep(c[3],['나는 높은 자리에 어울리는 사람일까?','더 큰 책임을 맡을 수 있는 나의 강점','높은 자리에 오를수록 조심해야 할 것','앞으로의 승진 관련 직업운','더 높은 자리를 준비하려면']);
deep(c[4],['나는 어떤 사회적 역할에 어울릴까?','책임 있는 자리에서 발휘되는 나의 힘','지위와 책임이 부담이 될 때','앞으로의 사회적 역할 변화','나만의 입지를 만들어 가려면']);
deep(a[0],['나는 어떤 방식으로 공부하는 사람일까?','이해하고 기억하는 나만의 방식','공부가 뜻대로 되지 않는 이유','앞으로의 학습운','나에게 맞는 공부법']);
deep(a[1],['내가 타고난 시험운','시험을 준비할 때 발휘되는 강점','시험 준비에서 놓치기 쉬운 것','앞으로의 시험 관련 학업운','시험을 효과적으로 준비하려면']);
deep(a[2],['나는 학업을 어떻게 이어가는 사람일까?','더 높은 수준의 공부를 준비하는 힘','새로운 학업 환경에서 겪을 수 있는 어려움','앞으로의 진학운','진학을 결정하기 전에']);
deep(a[3],['나는 어떤 공부에 소질이 있을까?','이론과 실습, 나에게 맞는 공부는?','내가 잘하는 공부와 어려워하는 공부','앞으로의 전공 관련 학업 흐름','나에게 맞는 전공을 찾으려면']);
deep(r[0],['나는 어떤 인연운을 타고났을까?','새로운 인연과 가까워지는 방식','좋은 인연을 놓치게 되는 이유','새로운 인연의 가능성을 살펴볼 시기','새로운 사랑을 시작하려면']);
deep(r[1],['나는 사랑을 어떻게 키워가는 사람일까?','두 사람 사이가 깊어지는 조건','관계가 좀처럼 진전되지 않는 이유','앞으로의 관계 발전 흐름','지금의 인연을 소중히 이어가려면']);
deep(m[0],['내 사주에서 배우자는 어떤 의미일까?','배우자와의 관계에서 중요하게 작용하는 것','배우자와 관계를 맺을 때의 강점과 어려움','앞으로의 배우자운','평생 함께할 인연을 생각한다면']);
deep(m[1],['나는 어떤 결혼운을 타고났을까?','결혼운이 좋아지는 조건','결혼을 어렵게 만드는 사주 속 요인','결혼운이 강해지는 시기','결혼을 결정하기 전에']);
deep(m[2],['나는 결혼생활에서 어떤 사람일까?','부부가 서로를 보완하는 방식','부부 사이에서 갈등이 생기는 이유','앞으로의 부부관계 흐름','오래도록 행복한 부부가 되려면']);
deep(i[0],['내 사주에는 귀인의 기운이 있을까?','내게 도움이 되는 인연의 조건','도움을 받기 어려워지는 이유','귀인운이 강해지는 시기','좋은 인연을 알아보려면']);
deep(i[1],['나는 얼마나 인복을 타고났을까?','사람을 통해 얻는 힘','사람이 오히려 부담이 될 때','앞으로의 인복 흐름','인복을 키워가는 방법']);
deep(i[2],['나는 사람들과 함께할 때 강할까?','함께 일할 때 내가 잘하는 역할','협력이 어려워지는 이유','앞으로의 협력운','좋은 동료와 함께하려면']);
deep(i[3],['나는 경쟁에 강한 사람일까?','경쟁에서 내가 가진 무기','경쟁이 오히려 나를 힘들게 할 때','앞으로의 경쟁 관련 운세','경쟁 속에서 나를 지키는 방법']);
deep(f[0],['내가 타고난 부모님과의 인연','부모님과 나 사이에서 힘이 되는 것','부모님과의 관계가 어려울 때','살아가면서 달라지는 부모님과의 인연','부모님과 더 좋은 관계를 맺으려면']);
deep(f[1],['내가 타고난 형제자매와의 인연','서로에게 힘이 되어 주는 관계','형제자매 사이에서 생기는 어려움','앞으로의 형제자매 관계 흐름','형제자매와 좋은 관계를 이어가려면']);
deep(f[2],['내 사주에서 자녀 인연이 갖는 의미','부모로서 자녀에게 줄 수 있는 것','자녀와의 관계에서 조심해야 할 부분','앞으로의 자녀 관련 운세','자녀와 행복한 관계를 맺으려면']);
deep(f[3],['내 인생에서 가족이 갖는 의미','가족이 내게 힘이 되는 순간','가족 때문에 마음이 힘들어질 때','앞으로의 가족관계 변화','가족과 함께 행복해지려면']);
add('health.seasonal','계절별 건강운','yunho','health','seasonal',[
topic('나에게 편안한 계절은?',[h[0],h[1],h[2]],NS,true),
...['봄이 찾아올 때','여름을 보내는 법','가을이 찾아올 때','겨울을 보내는 법','환절기에 달라지는 나의 기운'].map(t=>topic(t,[h[2]],P,true))],null);
function separate(id:string,name:string,who:Character,kind:EditorialProduct['kind'],titles:readonly string[],groups:readonly (readonly EvidenceGroup[])[],price:number|null){add(id,name,who,null,kind,titles.map((t,j)=>topic(t,[],groups[j]!,j===titles.length-1?true:undefined)),price)}
separate('relationship.pair','관계운','doyun','relationship',['두 사람은 어떤 인연일까?','서로에게 어떤 영향을 줄까?','함께할 때 좋은 점','서로 부딪히는 이유','관계에서 조심해야 할 것','이 인연을 이어가려면'],[O,I,S,I,SI,A],SAJU_EDITORIAL_PAIR_PRICE_KRW_V2);
separate('compatibility.pair','궁합','rahyeon','compatibility',['두 사람의 인연은 어떨까?','서로에게 끌리는 이유','함께할 때 좋은 점','왜 자꾸 엇갈릴까?','두 사람 사이의 결정적 변수','이 인연을 이어가려면'],[O,I,S,I,DP,A],SAJU_EDITORIAL_PAIR_PRICE_KRW_V2);
separate('year','올해의 운세','baekheon','annual',['올해는 어떤 해일까?','일과 돈의 흐름','사람과 마음의 흐름','언제 움직이고, 언제 기다릴까?','올해 놓치지 말아야 할 것'],[DP,P,P,P,A],5900);
separate('month','이달의 운세','seyeon','monthly',['이번 달은 어떤 달일까?','이번 달 찾아오는 기회','이번 달 조심할 일','이번 달을 잘 보내는 법'],[P,SI,SI,A],1900);
export const EDITORIAL_PRODUCTS:readonly EditorialProduct[]=Object.freeze(rows);
export function getEditorialProduct(id:string){const result=EDITORIAL_PRODUCTS.find(p=>p.id===id);if(!result)throw Error('EDITORIAL_PRODUCT_NOT_REGISTERED');return result}
export const LEGACY_HEALTH_DEEP_IDS=Object.freeze([...h]);
