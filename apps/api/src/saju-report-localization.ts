import {SAJU_EDITORIAL_COPY_V1} from '../../web/ui-i18n-saju-editorial-copy-v1.js';
import {localizedReportMonth,type SajuReportLocale} from '../../../packages/domain/src/saju-report-locale.js';
type Others=Exclude<SajuReportLocale,'ko-KR'>;
type Row=readonly [string,string,string,string];
const copies:Record<string,Row>={
 '개인 소장용 해설서':['Personal reading','個人保管用鑑定書','個人收藏解讀','个人收藏解读'],
 '해설서 정보':['Reading details','鑑定書情報','解讀資訊','解读信息'],
 '해설 분야':['Reading topic','鑑定分野','解讀主題','解读主题'],
 '담당 해설':['Your reader','担当鑑定者','解讀師','解读师'],
 '발급일':['Issued on','発行日','發行日','发行日'],
 '분석 기준일':['Reference date','分析基準日','分析基準日','分析基准日'],
 '분석 기간':['Reading period','分析期間','分析期間','分析期间'],
 '시험용 미리보기 · 공식 발급본 아님':['Test preview · not an official report','試験用プレビュー・正式発行版ではありません','測試預覽・非正式發行版','测试预览・非正式发行版'],
 '스스로에게 묻는 질문':['A question for yourself','自分への問いかけ','問問自己','问问自己'],
 '부록 · 이 사주의 근거':['Appendix · basis of this reading','付録・この四柱推命の根拠','附錄・本八字解讀的依據','附录・本八字解读的依据'],
 '핵심 정리':['Key takeaways','要点まとめ','重點整理','重点整理'],
 '계속':['Continued','続き','續','续'],
 '사주가 전하는 흐름, 당신만의 길을 비추는 해설서':['A reading that illuminates your own path','運の流れから、あなたの道を照らす鑑定書','以八字的流轉照亮你的道路','以八字的流转照亮你的道路'],
 '개인 소장용 · 전통 명리 해석이며 의료·법률·투자 등 전문적 판단을 대체하지 않습니다.':['For personal use · Traditional Saju interpretation, not a substitute for medical, legal or investment advice.','個人保管用・伝統的な四柱推命の解釈であり、医療・法律・投資などの専門的判断に代わるものではありません。','個人收藏・傳統命理詮釋，不代替醫療、法律、投資等專業判斷。','个人收藏・传统命理解读，不代替医疗、法律、投资等专业判断。'],
 '백헌':['Baekheon','ベクホン','Baekheon','Baekheon'],'태겸':['Taegyeom','テギョム','Taegyeom','Taegyeom'],'여울':['Yeoul','ヨウル','Yeoul','Yeoul'],'세연':['Seyeon','セヨン','Seyeon','Seyeon'],'서린':['Seorin','ソリン','Seorin','Seorin'],'라현':['Rahyeon','ラヒョン','Rahyeon','Rahyeon'],'미라':['Mira','ミラ','Mira','Mira'],'윤호':['Yunho','ユノ','Yunho','Yunho'],'도윤':['Doyun','ドユン','Doyun','Doyun'],
 '명 하':['MYEONGHA','命河','命河','命河'],'명하':['MyeongHa','命河','命河','命河'],
};
const idx:Record<Others,number>={'en-US':0,'ja-JP':1,'zh-TW':2,'zh-CN':3};
export function reportText(source:string,locale:SajuReportLocale):string{
 if(locale==='ko-KR')return source;
 return copies[source]?.[idx[locale]]??SAJU_EDITORIAL_COPY_V1.get(source)?.[locale]??source;
}
export function reportPeriod(y:number,m:number,ey:number,em:number,locale:SajuReportLocale){return localizedReportMonth(`${y}년 ${m}월`,locale)+' ~ '+localizedReportMonth(`${ey}년 ${em}월`,locale);}
export function reportByline(name:string,locale:SajuReportLocale,kind:'expert'|'key'){
 if(locale==='ko-KR')return name+(kind==='expert'?'의 전문 해설서':'의 핵심 해석');
 const localized=reportText(name,locale);
 if(locale==='en-US')return kind==='expert'?`Expert reading by ${localized}`:`Key interpretation by ${localized}`;
 if(locale==='ja-JP')return localized+(kind==='expert'?'の専門鑑定書':'の核心解釈');
 return localized+(locale==='zh-CN'?(kind==='expert'?'的专业解读':'的核心解读'):(kind==='expert'?'的專業解讀':'的核心解讀'));
}
