import { useEffect, useLayoutEffect, useState } from 'react';
import { BirthTimeFields, BirthPrivacyConsent, BirthDatePicker, BirthSexFields } from '../birth/BirthInputFields.js';
import { initializeSajuHub } from '../../saju-hub.js';
import { EditorialCatalog } from './EditorialCatalog.js';
import { ApprovedSajuCheckoutPanel } from '../commerce/ApprovedSajuCheckoutPanel.js';
import type { ApprovedSajuCheckoutPanelPorts } from '../commerce/approved-saju-sandbox-checkout.js';
import type { ApprovedSajuOfferV1 } from './approved-saju-catalog.js';
import { APPROVED_SAJU_CATALOG_GROUPS_V1, APPROVED_SAJU_CATALOG_V1, getApprovedSajuOfferV1 } from './approved-saju-catalog.js';
import { resolveReadingAvailabilityV1 } from './reading-availability.js';

const hrefByOfferId: Readonly<Record<string, string>> = Object.freeze({
  career: 'reading-detail.html?topic=career',
  business: 'reading-detail.html?topic=business',
  wealth: 'reading-detail.html?topic=money',
  relationship: 'reading-detail.html?topic=love',
  year: 'reading-detail.html?scope=year',
  month: 'reading-detail.html?scope=month',
});
const symbolByOfferId: Readonly<Record<string, string>> = Object.freeze({
  career: '✎', business: '商', wealth: '◇', relationship: '✿', year: '歲', month: '月',
});

export function ReadingPage({ approvedCheckout }: { approvedCheckout?: ApprovedSajuCheckoutPanelPorts } = {}) {
  const [chartExpanded, setChartExpanded] = useState(false);
  const [birthSelection,setBirthSelection]=useState<{date:string;kind:'solar'|'lunar';leap:boolean}>({date:'',kind:'solar',leap:false});
  const [chartTab, setChartTab] = useState<'pillars' | 'elements'>('pillars');
  const [selectedElement, setSelectedElement] = useState<string | null>(null);
  const [checkoutSelection, setCheckoutSelection] = useState<{ offerId: ApprovedSajuOfferV1['id']; sequence: number } | null>(null);
  useEffect(() => {
    if (!checkoutSelection || approvedCheckout === undefined) return;
    document.getElementById('approved-checkout-title')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [checkoutSelection, approvedCheckout]);
  useEffect(() => {
    const onElementSelected = (event: Event) => {
      setSelectedElement((event as CustomEvent<{ element: string | null }>).detail.element);
    };
    document.addEventListener('myeongha:saju-element-selected', onElementSelected);
    return () => document.removeEventListener('myeongha:saju-element-selected', onElementSelected);
  }, []);
  useLayoutEffect(() => {
    initializeSajuHub();
  }, []);

  return (
    <div className="gm-shell">
      <h1 className="gm-page-title saju-design-sr-title">사주</h1>
      <div className="saju-status" id="saju-status" data-state="loading" role="status">당신의 사주를 펼치고 있습니다…</div>
      <button id="saju-calculation-retry" className="saju-calculation-retry" type="button" hidden>
        저장된 출생정보로 계산 다시 시도
      </button>

      <section className="saju-empty" id="saju-empty" hidden aria-labelledby="saju-empty-title">
        <div className="saju-empty-art" aria-hidden="true">
          <span className="saju-empty-orbit" />
          <span className="saju-empty-mark">命</span>
        </div>
        <div className="saju-empty-card">
          <span className="saju-section-kicker">처음 시작하기</span>
          <h2 id="saju-empty-title">아직 등록된 사주가 없습니다.</h2>
          <p>태어난 정보를 입력하면 명하가 현재 세션의 자기 명식을 계산합니다. 로그인하지 않아도 먼저 확인할 수 있습니다.</p>

          <form className="saju-birth-form" id="saju-birth-form" noValidate>
            <div className="saju-form-grid">
              <div className="saju-field">
                <span>생년월일</span>
                <div className="saju-date-fields mh-hidden-control" aria-hidden="true" role="group" aria-label="생년월일">
                  <input id="saju-birth-year" className="saju-date-part saju-date-year" type="text" inputMode="numeric" autoComplete="bday-year" maxLength={4} pattern="[0-9]{4}" placeholder="YYYY" aria-label="출생 연도" required />
                  <span className="saju-date-separator" aria-hidden="true">.</span>
                  <input id="saju-birth-month" className="saju-date-part" type="text" inputMode="numeric" autoComplete="bday-month" maxLength={2} pattern="[0-9]{1,2}" placeholder="MM" aria-label="출생 월" required />
                  <span className="saju-date-separator" aria-hidden="true">.</span>
                  <input id="saju-birth-day" className="saju-date-part" type="text" inputMode="numeric" autoComplete="bday-day" maxLength={2} pattern="[0-9]{1,2}" placeholder="DD" aria-label="출생 일" required />
                </div>
              <BirthDatePicker calendar={()=>document.querySelector<HTMLInputElement>('input[name="saju-calendar"]:checked')?.value==='lunar'?'lunar':'solar'} displayValue={birthSelection.date} displayCalendar={birthSelection.kind} displayLeap={birthSelection.leap} readLeap={()=>Boolean(document.querySelector<HTMLInputElement>('#saju-leap-month')?.checked)} readValue={()=>['year','month','day'].map(part=>(document.getElementById('saju-birth-'+part) as HTMLInputElement).value).join('-')} onSelect={(date,kind,leap)=>{document.querySelector<HTMLInputElement>('input[name="saju-calendar"][value="'+kind+'"]')?.click();const leapInput=document.querySelector<HTMLInputElement>('#saju-leap-month');if(leapInput)leapInput.checked=leap;setBirthSelection({date,kind,leap});const parts=date.split('-');['year','month','day'].forEach((part,i)=>{(document.getElementById('saju-birth-'+part) as HTMLInputElement).value=parts[i]!;});document.getElementById('saju-birth-day')?.dispatchEvent(new Event('input',{bubbles:true}));}} />
              </div>
              <label className="saju-field">
                <span>출생시간</span>
                <BirthTimeFields prefix="saju-birth-time" />
              </label>
            </div>

            <div className="saju-form-options">
              <label><input id="saju-time-unknown" type="checkbox" /> 출생시간을 모릅니다</label>
              <div className="saju-calendar-options mh-hidden-control" aria-hidden="true" role="group" aria-label="달력 기준">
                <label><input type="radio" name="saju-calendar" value="solar" defaultChecked /> 양력</label>
                <label><input type="radio" name="saju-calendar" value="lunar" /> 음력</label>
                <label id="saju-leap-wrap" hidden><input id="saju-leap-month" type="checkbox" /> 윤달</label>
              </div>
            </div>

            <div className="saju-field saju-field-select mh-birth-sex-row">
              <span>성별 입력</span>
              <BirthSexFields id="saju-birth-sex" name="saju-birth-sex" />
            </div>

            <BirthPrivacyConsent id="saju-birth-privacy-consent" />
            <div className="saju-form-error" id="saju-form-error" hidden role="alert" />
            <button className="saju-primary-button" id="saju-create-button" type="submit">
              <span>내 사주 만들기</span><span aria-hidden="true">→</span>
            </button>
            <p className="saju-guest-note"><span aria-hidden="true">◇</span> 게스트로 먼저 볼 수 있으며, 저장·동기화가 필요할 때 계정 연결을 사용합니다.</p>
          </form>
        </div>
      </section>


      <section id="saju-hub" className={`saju-design-preview saju-personal-chart${chartExpanded ? ' is-expanded' : ' is-compact'}`} hidden aria-label="나의 사주">
        <div className="saju-design-core">
          <section className="saju-design-card saju-design-birth-card" aria-labelledby="saju-design-birth-title">
            <header className="saju-design-card-heading">
              <span className="saju-design-eyebrow" aria-hidden="true">MY SAJU</span>
              <h2 id="saju-design-birth-title">나의 사주</h2>
            </header>
            <dl className="saju-design-birth-fields">
              <div className="saju-birth-date-line"><dt className="saju-design-sr-title">생년월일</dt><dd id="saju-birth-date-display">확인 중</dd></div>
              <div className="saju-birth-time-line"><dt className="saju-design-sr-title">달력 기준</dt><dd id="saju-birth-calendar-display">확인 중</dd><dt className="saju-design-sr-title">출생 시간</dt><dd id="saju-birth-time-display">확인 중</dd></div>
              <div className="saju-birth-sex-line"><dt>성별</dt><dd id="saju-birth-sex-display">확인 중</dd></div>
              <div className="saju-birth-place-line" hidden={!chartExpanded}><dt>출생지</dt><dd id="saju-birth-place-display">제공되지 않음</dd></div>
            </dl>
            <p id="saju-birth-summary" hidden>확인 중</p>
            <a className="saju-design-edit" href="my.html#my-birth-title">✎ 입력 정보 확인</a>
            <div className="saju-design-chart-foot" hidden={!chartExpanded}>
              <div className="saju-day-master"><span>일간</span><strong id="saju-day-master">—</strong><small id="saju-day-master-meta">확인 중</small></div>
            </div>
          </section>

          <section className="saju-design-card saju-design-chart-card" aria-labelledby="saju-design-chart-title">
            <header className="saju-design-card-heading saju-chart-heading" hidden={!chartExpanded}>
              <h3 id="saju-design-chart-title">나의 사주 명식</h3>
              <span id="saju-completeness-title" className="saju-calculation-badge" aria-live="polite">계산 확인 중</span>
              <span id="saju-completeness-copy" className="saju-design-sr-title">확인 중</span>
            </header>
            <div id="saju-chart-detail-controls" className="saju-design-chart-tabs" role="tablist" hidden={!chartExpanded} aria-label="나의 사주 명식" onKeyDown={(event) => {
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home' && event.key !== 'End') return;
              event.preventDefault();
              const nextTab = event.key === 'Home' ? 'pillars'
                : event.key === 'End' ? 'elements'
                  : chartTab === 'pillars' ? 'elements' : 'pillars';
              setChartTab(nextTab);
              const selector = nextTab === 'pillars' ? '#saju-pillars-tab' : '#saju-elements-tab';
              event.currentTarget.querySelector<HTMLButtonElement>(selector)?.focus();
            }}>
              <button id="saju-pillars-tab" type="button" role="tab" aria-controls="saju-pillars-panel" aria-selected={chartTab === 'pillars'} tabIndex={chartTab === 'pillars' ? 0 : -1} className={chartTab === 'pillars' ? 'is-selected' : ''} onClick={() => setChartTab('pillars')}>사주팔자</button>
              <button id="saju-elements-tab" type="button" role="tab" aria-controls="saju-elements-panel" aria-selected={chartTab === 'elements'} tabIndex={chartTab === 'elements' ? 0 : -1} className={chartTab === 'elements' ? 'is-selected' : ''} onClick={() => setChartTab('elements')}>오행 분포</button>
            </div>
            <div className="saju-design-chart-content">
              <div id="saju-pillars-panel" role={chartExpanded ? 'tabpanel' : undefined} aria-labelledby={chartExpanded ? 'saju-pillars-tab' : undefined} tabIndex={chartExpanded ? 0 : undefined} hidden={chartTab !== 'pillars'}>
                <div id="saju-pillar-grid" className="saju-pillar-grid saju-design-pillars" aria-label="사주 네 기둥" />
                <p id="saju-pillar-selection-note" className="saju-pillar-selection-note" hidden aria-live="polite" />
              </div>
              <div id="saju-elements-panel" className="saju-design-elements-panel" role="tabpanel" aria-labelledby="saju-elements-tab" tabIndex={0} hidden={chartTab !== 'elements'}>
                <p className="saju-elements-description">사주 여덟 글자에 담긴 오행의 개수입니다. 기운의 강약을 뜻하지는 않습니다.</p>
                <div id="saju-element-radar" className="saju-element-radar" />
                <div id="saju-element-bars" className="saju-element-choices" role="group" aria-label="오행 선택" />
                <div className="saju-element-actions">
                  <p id="saju-element-feedback" className="saju-element-feedback" aria-live="polite">오행을 선택하면 관련 천간·지지를 명식에서 강조합니다.</p>
                  <button id="saju-view-selected-pillars" className="saju-element-show-button" type="button" disabled={!selectedElement} onClick={() => setChartTab('pillars')}>명식에서 보기</button>
                </div>
              </div>
            </div>
            <button className="saju-chart-expand" aria-expanded={chartExpanded} aria-controls="saju-chart-detail-controls saju-pillars-panel saju-elements-panel" type="button" onClick={() => {
              if (chartExpanded) setChartTab('pillars');
              setChartExpanded(!chartExpanded);
            }}>{chartExpanded ? '명식 접기' : '명식 자세히 보기'} <span aria-hidden="true">{chartExpanded ? '−' : '›'}</span></button>
          </section>
        </div>

        <section className="saju-design-products" aria-labelledby="saju-design-products-title">
          <h2 id="saju-design-products-title">사주 해설 상품</h2>
          {approvedCheckout === undefined ? <EditorialCatalog/> : <p>기존 상품의 비공개 테스트 결제 확인</p>}
          {approvedCheckout !== undefined && checkoutSelection !== null && (
            <ApprovedSajuCheckoutPanel ports={approvedCheckout} selection={checkoutSelection} />
          )}
          {approvedCheckout !== undefined && APPROVED_SAJU_CATALOG_GROUPS_V1.map((group) => (
            <section className="saju-design-product-group" key={group.id} aria-labelledby={`approved-saju-group-${group.id}`}>
              <h3 id={`approved-saju-group-${group.id}`}>{group.title}</h3>
              <div className="saju-design-product-grid">
                {APPROVED_SAJU_CATALOG_V1.filter((offer) => offer.type === group.id).map((offer) => {
                  const href = hrefByOfferId[offer.id];
                  const availability = href ? resolveReadingAvailabilityV1(href) : null;
                  return (
                    <article className="saju-design-product-card" key={offer.id}>
                      <header><span className="saju-design-topic-symbol" aria-hidden="true">{symbolByOfferId[offer.id] ?? (offer.type === 'comparison' ? '合' : '命')}</span><h3>{offer.title}</h3></header>
                      <p className="saju-design-product-price">{offer.priceKrw.toLocaleString('ko-KR')}원</p>
                      {offer.includes && <p className="saju-design-product-scope">구성: {offer.includes.map((id) => getApprovedSajuOfferV1(id)?.title).join(' + ')}</p>}
                      {availability?.kind === 'preview'
                        ? <><span className={`reading-topic-availability is-${availability.kind}`}>개인 명식 프리뷰</span><a href={href}>명식 확인하기</a></>
                        : approvedCheckout === undefined
                          ? <><span className="reading-topic-availability is-unavailable">정식 풀이 연결 준비 중</span><p className="saju-design-product-scope">공식 풀이와 구매한 상품의 전달 경로를 연결 중입니다.</p></>
                          : <span className="reading-topic-availability is-unavailable">정식 판매 전 테스트 전용</span>}
                      {approvedCheckout !== undefined && (
                        <button type="button" className="saju-design-product-test-button"
                          aria-label={`${offer.title} 테스트 결제 진행`}
                          onClick={() => setCheckoutSelection((current) => ({
                            offerId: offer.id, sequence: (current?.sequence ?? 0) + 1,
                          }))}>
                          테스트 결제·발급 확인
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </section>

        <span id="saju-flow-year" hidden aria-hidden="true" />
      </section>
    </div>
  );
}
