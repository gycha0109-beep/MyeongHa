import { SajuPurchasePanel } from '../reading/SajuPurchasePanel.js';
import { narrativeRehearsal } from '../../../../packages/api-client/src/narrative-rehearsal.js';
import { useEffect } from 'react';
import {isDirectTrialPage} from '../reading/direct-trial-access.js';

export function RecordsPage() {
  const trialArchive = narrativeRehearsal.manualReview || isDirectTrialPage();
  useEffect(() => {
    if(!trialArchive)void import('../../records-page.js');
  }, []);

  return (
    <div className="product-shell records-shell archive-draft">
      <section className="archive-hero" aria-label="기록">
        <div className="archive-hero-art" aria-hidden="true" />
        <div className="archive-hero-copy">
          <span className="archive-kicker">MY RECORDS</span>
          <h1>기록</h1>
          <p>나의 사주 해설을 한곳에.</p>
          <span className="archive-hero-note">흐르는 시간 속, 다시 펼쳐볼 수 있는 나의 이야기</span>
        </div>
        <span className="archive-hero-label" aria-hidden="true">MYEONGHA ARCHIVE</span>
      </section>
      <div className="archive-grid archive-single-library">
      {/* The real current public record collection is /api/readings. The
          independent trial archive has its own owner-scoped issued-report/PDF
          service. Do not mount both (or the unmounted future paid library) and
          present duplicate archives or misreport a failed request as empty. */}
      {trialArchive ? <section className="records-report-home archive-card archive-reports" aria-label="내 해설서"><SajuPurchasePanel mode="library" /></section> : <div className="archive-card archive-saju"><div id="records-status" className="records-status" role="status">기록을 불러오는 중입니다…</div>

      <div id="records-content" hidden>
        <section id="saju-records" className="records-report-home">
          <div className="records-report-toolbar archive-card-head">
            <div><span className="archive-section-kicker">MY LIBRARY</span><h3>내 해설서</h3><p>저장된 사주 해설을 다시 펼쳐보세요.</p></div>
            <span id="saju-records-count" className="records-report-count archive-count" role="status" aria-live="polite">기록 확인 중…</span>
          </div>
          <div id="saju-records-list" className="records-reading-grid" />
        </section>
      </div></div>}
      </div>
    </div>
  );
}
