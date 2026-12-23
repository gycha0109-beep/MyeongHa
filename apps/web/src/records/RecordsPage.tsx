import { SajuPurchasePanel } from '../reading/SajuPurchasePanel.js';
import { narrativeRehearsal } from '../../../../packages/api-client/src/narrative-rehearsal.js';
import { useEffect } from 'react';
import {isDirectTrialPage} from '../reading/direct-trial-access.js';

export function RecordsPage() {
  useEffect(() => {
    if(!narrativeRehearsal.manualReview&&!isDirectTrialPage())void import('../../records-page.js');
  }, []);

  return (
    <div className="product-shell records-shell archive-draft">
      <section className="archive-hero" aria-label="기록">
        <div className="archive-hero-art" aria-hidden="true" />
        <div className="archive-hero-copy">
          <span className="archive-kicker">MY RECORDS</span>
          <h1>기록</h1>
          <p>나의 해설과 사주 기록을 한곳에.</p>
          <span className="archive-hero-note">흐르는 시간 속, 다시 펼쳐볼 수 있는 나의 이야기</span>
        </div>
        <span className="archive-hero-label" aria-hidden="true">MYEONGHA ARCHIVE</span>
      </section>
      <div className="archive-grid">
      <section className="records-report-home archive-card archive-reports" aria-label="구매한 해설서"><SajuPurchasePanel mode="library" /></section>

      {!narrativeRehearsal.manualReview&&!isDirectTrialPage()&&<div className="archive-card archive-saju"><div id="records-status" className="records-status" role="status">기록을 불러오는 중입니다…</div>

      <div id="records-content" hidden>
        <section id="saju-records" className="records-report-home">
          <div className="records-report-toolbar archive-card-head">
            <div><span className="archive-section-kicker">SAJU RECORDS</span><h3>보관된 사주 기록</h3><p>완료된 사주 풀이 이력을 확인하세요.</p></div>
            <span id="saju-records-count" className="records-report-count archive-count" role="status" aria-live="polite">기록 확인 중…</span>
          </div>
          <div className="archive-saju-spacer" aria-hidden="true" />
          <div id="saju-records-list" className="records-reading-grid" />
        </section>
      </div></div>}
      </div>
    </div>
  );
}
