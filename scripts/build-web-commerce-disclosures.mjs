import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getEditorialApprovedSinglePriceKrwV2, getEditorialProductV2 } from '../packages/domain/src/saju-editorial-products-v2.ts';

const out = process.env.MYEONGHA_WEB_OUTPUT_DIR ?? 'public';
const operator = JSON.parse(await readFile(new URL('../apps/web/site-operator.json', import.meta.url), 'utf8'));
const phone = operator.phone?.trim();
if (!phone || !/^0(?:2|[3-6][1-5]|70|50[2-8])-\d{3,4}-\d{4}$/u.test(phone)) {
  throw new Error('site-operator.json phone must be a verified, non-mobile Korean contact number');
}
const esc = (value) => String(value).replace(/&/gu, '&amp;').replace(/</gu, '&lt;').replace(/>/gu, '&gt;').replace(/"/gu, '&quot;');
const contact = '<a href="mailto:' + esc(operator.email) + '">' + esc(operator.email) + '</a>';
const legalLinks = '<a href="/terms.html">이용약관</a><a href="/refund.html">환불·취소 정책</a><a href="/privacy.html">개인정보처리방침</a>';
const footer = '<footer class="mh-legal-footer" aria-label="사업자 정보 및 정책"><nav aria-label="정책 및 상품">' + legalLinks + '<a href="/saju-product.html">사주 해설 상품 안내</a></nav><dl>' +
  [['상호', esc(operator.name)], ['대표자', esc(operator.representative)], ['사업자등록번호', esc(operator.registrationNumber)], ['사업장 주소', esc(operator.address)], ['대표전화번호', '<a href="tel:+82' + phone.replace(/\D/gu, '').slice(1) + '">' + esc(phone) + '</a>'], ['이메일', contact]].map(([k,v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('') +
  '</dl></footer>';
const page = (title, body) => '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(title) + ' | 명하</title></head><body class="mh-legal-page"><main><a href="/">명하 홈</a><h1>' + esc(title) + '</h1>' + body + '</main></body></html>\n';

const supply = '결제가 확인되면 해설 생성이 즉시 시작됩니다. 발급이 완료되는 즉시 계정의 보관함에서 웹으로 열람하거나 PDF를 내려받을 수 있습니다. 신규 해설은 발급 완료일부터 1년간 온라인으로 보관합니다.';
const withdrawal = '해설이 실제로 제공되어 고객이 열람할 수 있게 된 뒤에는 구매 전 제한 사실을 명확히 알리고 관련 법령의 요건을 충족한 경우에 한해 단순 변심에 따른 청약철회가 제한될 수 있습니다. 결제 완료나 내부 생성 시작만으로는 이를 제한하지 않습니다. 아직 제공되지 않은 가분적 부분 및 법령에서 보장하는 청약철회에는 제한을 적용하지 않습니다.';
const fullRefund = '결제한 해설이 제공되지 않았거나 명하의 시스템 오류로 발급 또는 열람이 불가능한 경우 해당 결제 금액을 전액 환불합니다.';
const product = getEditorialProductV2('wealth.base');
const price = getEditorialApprovedSinglePriceKrwV2(product.id);
if (!Number.isSafeInteger(price) || price <= 0) throw new Error('Approved product price unavailable');
const reviewProducts=['wealth.base','career.base','romance.base'].map(id=>{
  const p=getEditorialProductV2(id);
  const amount=getEditorialApprovedSinglePriceKrwV2(id);
  if(!Number.isSafeInteger(amount)||amount<=0)throw Error('Approved price unavailable');
  return '<section><h2>'+esc(p.title)+' 해설서</h2><p><strong>'+amount.toLocaleString('ko-KR')+'원</strong> · 1회 결제</p><ol>'+p.sections.map(x=>'<li>'+esc(x.title)+'</li>').join('')+'</ol><button type="button" hidden data-review-product="'+esc(id)+'">신용카드 결제창 열기</button></section>';
}).join('');
const help = '<a href="/contact.html">온라인 문의</a> 또는 ' + contact;
const pages = {
  'terms.html': page('이용약관',
    '<h2>운영자와 서비스</h2><p>밖에(BAKKE)는 명하를 운영합니다. 유료 상품은 출생정보를 바탕으로 생성하는 개인 맞춤형 사주 해설 디지털 콘텐츠입니다. 상품별 범위와 가격은 구매 전에 표시합니다. 해설은 전통 명리 해석과 AI 생성 결과이며 전문 자문이나 결과 보장이 아닙니다.</p>' +
    '<h2>주문·제공 및 열람 기간</h2><p>' + supply + '</p><p>이용자는 본인 계정으로 해설을 열람합니다. 계정 도용 또는 다른 이용자의 해설에 대한 무단 접근을 금지합니다.</p>' +
    '<h2>취소·청약철회 및 환불</h2><p>' + withdrawal + ' ' + fullRefund + '</p><p>일반 청약철회 기간, 계약과 다른 제공에 대한 권리 및 신청 방법은 <a href="/refund.html">환불·취소 정책</a>을 따릅니다. 이 약관은 법령상 소비자 권리를 제한하지 않습니다.</p>'),
  'refund.html': page('환불·취소 정책',
    '<h2>제공 전 취소와 청약철회</h2><p>관계 법령에 따라 원칙적으로 계약 내용을 받은 날부터 7일 이내, 공급이 그보다 늦은 경우 공급받거나 공급이 시작된 날부터 7일 이내에 청약철회할 수 있습니다. 표시·광고 또는 계약 내용과 다르게 제공된 경우에는 공급받은 날부터 3개월 이내이며 그 사실을 안 날 또는 알 수 있었던 날부터 30일 이내에 청약철회할 수 있습니다.</p>' +
    '<h2>제공 후 단순 변심</h2><p>' + withdrawal + '</p><h2>미제공·오류 전액 환불</h2><p>' + fullRefund + ' 중복 청구가 확인되면 중복 결제분을 전액 환불합니다.</p>' +
    '<h2>환불 신청과 처리</h2><p>' + help + '로 주문번호와 사유를 보내주세요. 카드번호나 비밀번호는 보내지 마세요. 유효한 청약철회나 환불 사유가 확인되면 원 결제수단의 결제를 취소하고 법정 기한에 따라 환급합니다. 디지털 콘텐츠의 유효한 청약철회는 철회일로부터 3영업일 이내에 환급합니다.</p><p><a href="/terms.html">이용약관 보기</a></p>'),
  'privacy.html': page('개인정보처리방침',
    '<p>명하의 개인정보 처리자는 밖에(BAKKE)입니다.</p><h2>처리 항목·목적·보유 기간</h2><ul>' +
    '<li>계정·인증: 계정 식별자, 이메일 또는 로그인 제공자 식별정보와 세션 정보. 가입, 본인 확인, 로그인 및 접근 보호에 사용하며 서비스 이용 관계가 끝나면 법령상 보존 대상 외에는 파기합니다.</li>' +
    '<li>사주 계산·해설: 생년월일, 출생 시각(알고 있는 경우), 달력 기준, 성별(선택), 계산 결과 및 신청·발급 기록. 이용자가 신청한 계산·해설과 보관함 제공에 사용합니다. 계정에 저장한 출생정보는 삭제 요청 또는 계정 탈퇴 시까지, 신규 발급 해설은 발급일부터 1년, 내부 분석 근거는 1개월 보관 정책을 적용합니다.</li>' +
    '<li>대화 기능을 이용하는 경우: 입력한 대화와 채팅방 정보는 대화 제공에 사용하며, 이용 관계 종료 또는 적법한 삭제 요청 시 법정 보존 대상 외에는 파기합니다.</li>' +
    '<li>결제 기능을 이용하는 경우: 주문번호, 결제 식별자·금액·상태와 취소·환불 기록을 주문 확인, 해설 제공 및 환불에 사용합니다. 계약·청약철회, 대금결제 및 공급에 관한 기록은 5년 보관합니다. 카드번호와 카드 비밀번호는 명하가 직접 입력받지 않습니다.</li>' +
    '<li>고객지원: 회신 이메일, 문의 내용 및 처리 이력을 답변에 사용합니다. 소비자 불만·분쟁 처리 기록은 3년 보관합니다.</li></ul>' +
    '<h2>개인정보 처리 위탁</h2><ul><li>포트원(주식회사 코리아포트원): 결제 연동, 결제 결과 확인, 취소·환불 처리 지원. 운영 결제 기능 이용 시 적용됩니다.</li><li>Supabase: 회원 인증과 서비스 DB 운영. Cloudflare: 웹 서비스 운영 및 보안. Google Cloud: 사주 계산·해설 발급 서버 운영.</li></ul>' +
    '<h2>파기와 권리 행사</h2><p>처리 목적이 끝난 정보는 법령에 따라 파기하며, 법정 보존이 필요한 기록은 해당 목적에 한하여 보관합니다. 열람·정정·삭제·처리정지 요청은 ' + help + '로 접수할 수 있습니다. 개인정보 관련 문의도 같은 창구로 받습니다.</p>'),
  'saju-product.html': page('사주 해설 상품 안내',
    '<p>명하의 분야별 사주 해설은 출생정보를 기반으로 생성하는 개인 맞춤형 디지털 해설서입니다. 실운영 주문은 현재 받지 않습니다.</p>'+
    '<section id="pg-review-panel" hidden><h2>심사 전용 결제 검수</h2><p id="pg-review-status" role="status"></p><p id="pg-review-login" hidden><a href="/auth.html">로그인</a> 후 이 페이지를 다시 열어주세요.</p></section>'+
    reviewProducts+'<h2>제공 방식과 기간</h2><p>'+supply+'</p>'+
    '<h2 id="payment">결제 안내</h2><ol><li>상품과 정상가를 확인합니다.</li><li>본인 계정 로그인과 사주 입력 후 주문 내용을 확인합니다.</li><li>일반 결제가 가능한 경우 포트원 결제창에서 결제합니다.</li><li>발급 완료 후 본인 계정 보관함에서 해설을 열람합니다.</li></ol>'+
    '<p>'+fullRefund+' <a href="/refund.html">환불·취소 정책 전문 보기</a></p><p><a href="/reading.html">전체 사주 해설 목록</a></p><script type="module" src="/pg-review.js"></script>'),

};

for (const [file, content] of Object.entries(pages)) await writeFile(join(out, file), content);
await rm(join(out, 'owner-portone-sandbox.html'), { force: true });
for (const file of await readdir(out)) {
  if (!file.endsWith('.html') || file === 'error.html') continue;
  const path = join(out, file);
  const html = await readFile(path, 'utf8');
  if (!/<\/head>/iu.test(html) || !/<\/body>/iu.test(html)) throw new Error('Missing HTML document boundaries: ' + file);
  await writeFile(path, html.replace(/<\/head>/iu, '<link rel="stylesheet" href="/commerce-disclosures.css"></head>').replace(/<\/body>/iu, footer + '</body>'));
}
