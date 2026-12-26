import { useEffect, useRef, useState } from 'react';
import { findReaderPresentation } from '../../reader-presentation-catalog.js';
import { resolveCharacterDisplayNameV1 } from '../../character-display-locale.js';
import { getUiLocale } from '../../ui-i18n.js';
import { SAJU_EDITORIAL_PRODUCTS_V2, SAJU_EDITORIAL_BASE_PRICE_KRW_V2 } from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import { editorialProductPresentation } from '../reading/editorial-product-presentation.js';
import { readingProductHref } from '../reading/reading-product-routes.js';
import { DailyZodiac, dailyZodiacUiV1 } from './DailyZodiac.js';

import { bindHomeCarousel } from './home-carousel.js';

const homeProducts = SAJU_EDITORIAL_PRODUCTS_V2.filter(product => product.kind === 'base');

export function HomePage() {
  const [locale, setLocale] = useState(() => getUiLocale());
  const topics = useRef<HTMLDivElement>(null);
  useEffect(() => topics.current ? bindHomeCarousel(topics.current) : undefined, []);
  useEffect(() => {
    const syncLocale = () => setLocale(getUiLocale());
    document.addEventListener('myeongha:localechange', syncLocale);
    syncLocale();
    return () => document.removeEventListener('myeongha:localechange', syncLocale);
  }, []);

  return (
    <div className="mhx-home">
      <section className="mhx-hero" aria-labelledby="mhx-hero-title">
        <div className="mhx-hero-inner">
          <p className="mhx-eyebrow">흐르는 시간을, 더 나은 이야기로</p>
          <h1 id="mhx-hero-title" className="mhx-hero-heading">
            <span className="mhx-hero-heading-line">요즘, 무엇이 가장</span>
            <em className="mhx-hero-heading-line">궁금하세요?</em>
          </h1>
          <p className="mhx-hero-subtitle">내 사주를 확인하고, 궁금한 주제의 전문 해설을 찾아보세요.</p>
          <div className="mhx-hero-actions">
            <a className="mhx-primary-link" href="reading.html">내 사주 확인하기 <span aria-hidden="true">→</span></a>
            <a className="mhx-secondary-link" href="records.html">내 해설서 보관함 <span aria-hidden="true">↗</span></a>
          </div>
        </div>
        <span className="mhx-hero-signature" aria-hidden="true">M Y E O N G H A</span>
      </section>

      <section className="mhx-characters" aria-labelledby="mhx-characters-title">
        <div className="mhx-section-head">
          <div>
            <h2 id="mhx-characters-title" className="mhx-section-title">나에게 필요한 해설</h2>
            <p>9가지 전문 분야. 좌우로 넘기며 원하는 해설을 찾아보세요.</p>
          </div>
          <div className="mhx-section-actions">
            <span className="mhx-sale-status">판매 준비 중</span>
            <span className="mhx-gallery-price"><small>분야별 해설</small> {SAJU_EDITORIAL_BASE_PRICE_KRW_V2.toLocaleString('ko-KR')}원</span>
            <a className="mhx-all-link" href="reading.html#saju-design-products-title">전체 해설 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
        <div ref={topics} className="mhx-topics" tabIndex={0} role="region" aria-label="사주 관심 주제">
          {homeProducts.map((product) => {
            const id = product.id;
            const key = product.character;
            const reader = findReaderPresentation(key);
            if (!reader) return null;
            const presentation = editorialProductPresentation(product);
            const name = resolveCharacterDisplayNameV1(reader.key, locale) ?? reader.name;
            return (
              <a key={id} className="mhx-topic" data-product={id} href={readingProductHref({view:'detail',product:id})}>
                <div className="mhx-character-art" data-character={reader.key} aria-hidden="true">
                  <img src={reader.portrait} alt="" loading="lazy" decoding="async" draggable={false} />
                </div>
                <div className="mhx-topic-copy">
                  <span className="mhx-reader-name"><span data-ui-react-owned>{name}</span></span>
                  <h3>{product.title}</h3>
                  <p>{presentation.copy}</p>
                  <span className="mhx-topic-accent" aria-hidden="true" />
                </div>
                <span className="mhx-topic-arrow" aria-hidden="true">↗</span>
              </a>
            );
          })}
        </div>
      </section>

      <section className="mhx-section" aria-labelledby="mhx-today-title">
        <h2 id="mhx-today-title" className="mhx-section-title">일상 속 명하</h2>
        <div className="mhx-content-grid">
          <button type="button" className="mhx-content-card" onClick={() => document.dispatchEvent(new Event('myeongha:open-daily-zodiac'))}>
            <span className="mhx-content-icon" aria-hidden="true">☼</span>
            <span className="mhx-content-copy"><strong data-ui-react-owned>{dailyZodiacUiV1(locale).title}</strong><small data-ui-react-owned>{dailyZodiacUiV1(locale).subtitle}</small></span>
            <span className="mhx-content-arrow" aria-hidden="true">›</span>
          </button>
          <a className="mhx-content-card" href={readingProductHref({view:'detail',product:'month'})}>
            <span className="mhx-content-icon" aria-hidden="true">月</span>
            <span className="mhx-content-copy"><strong>이번 달 사주 해설</strong><small>판매 준비 중 · 구성 살펴보기</small></span>
            <span className="mhx-content-arrow" aria-hidden="true">›</span>
          </a>
          <a className="mhx-content-card" href="my.html#my-birth-title">
            <span className="mhx-content-icon" aria-hidden="true">♙</span>
            <span className="mhx-content-copy"><strong>출생 정보 관리</strong><small>저장된 명식 정보 확인</small></span>
            <span className="mhx-content-arrow" aria-hidden="true">›</span>
          </a>
        </div>
      </section>
      <DailyZodiac />
    </div>
  );
}
