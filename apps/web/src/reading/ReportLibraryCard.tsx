import {useSajuEditorialLocale,sajuUi,sajuCount} from './saju-editorial-locale.js';
import type {CSSProperties,ReactNode} from 'react';
import {findReaderPresentation} from '../../reader-presentation-catalog.js';
import {SAJU_EDITORIAL_PRODUCTS_V2} from '../../../../packages/domain/src/saju-editorial-products-v2.js';
import {narrativeRetentionDays,type NarrativeRetention} from '../../../../packages/api-client/src/saju-narrative-surface.js';
import './report-library.css';
const colors:Record<string,string>={wealth:'#c5a36a',business:'#be7967',career:'#829ab7',academic:'#a99bc8',romance:'#c78da3',marriage:'#c6ae92',interpersonal:'#83aa99',family:'#bd9d75',health:'#96ad86',relationship:'#83aa99',compatibility:'#c78da3',year:'#c5a36a',month:'#a99bc8'};
export type LibraryCategory='all'|'base'|'separate';
export function ReportLibraryCard({productId,title,character,status,retention,purchasedAt,children,navigation,queueReason}:{productId:string;title:string;character?:string;status:string;retention?:NarrativeRetention|undefined;purchasedAt:string;children?:ReactNode;navigation?:ReactNode;queueReason?:'resource_wait'|'worker_unavailable'|undefined}){
 const locale=useSajuEditorialLocale();const t=(source:string)=>sajuUi(source,locale);
 const p=SAJU_EDITORIAL_PRODUCTS_V2.find(x=>x.id===productId);
 const reader=p?findReaderPresentation(p.character):undefined;
 const expired=retention?.expired||status==='deleted';
 const processing=['waiting_source','queued','leased','generating','validating'].includes(status);
 const failed=['held','terminal_failed','retryable_failed'].includes(status);
 const ready=status==='ready'&&!expired;
 const state=expired?'보관 만료':ready?'열람 가능':processing?status==='queued'?'생성 대기':status==='validating'?'결과 확인 중':'해설 생성 중':failed?'생성 실패':status==='purchased'?'생성 가능':'권한 없음';
 const tone=expired?'expired':ready?'ready':processing?'working':failed?'failed':'pending';
 const date=(v:string)=>new Date(v).toLocaleDateString(locale,{timeZone:'Asia/Seoul'});
 return <article className="mh-library-card" data-state={tone} style={{'--report-accent-source':colors[p?.domain??productId]??'#c5a36a'} as CSSProperties}>
  <div className="mh-library-cover">{reader&&<img src={reader.portrait} alt="" loading="lazy"/>}<div className="mh-library-cover-copy"><span className="mh-library-kind">{t(p?.kind==='deep'?'심화 해설':p?.kind==='separate'?'특별 해설':'분야별 해설')}</span><h3>{t(title)}</h3><p>{t(reader?.name??character??'명하')}</p></div></div>
  {navigation}<div className="mh-library-body"><div className="mh-library-status-row"><span className="mh-library-status" role="status"><i aria-hidden="true"/>{t(state)}</span><span>{t('구매')} {date(purchasedAt)}</span></div>
  {ready&&retention&&<div className="mh-library-retention"><div><span>{t('보관 남은 기간')}</span><strong>{sajuCount('{count}일',narrativeRetentionDays(retention),locale)}</strong></div><div className="mh-library-meter" aria-hidden="true"><i style={{width:Math.max(0,Math.min(100,narrativeRetentionDays(retention)/365*100))+'%'}}/></div><small>{t('발급')} {date(retention.issuedAt)} · {t('만료')} {date(retention.expiresAt)}</small></div>}
  {processing&&<p className="mh-library-message">{t(status==='queued'&&queueReason==='resource_wait'?'서버 자원을 확보하는 중입니다. 준비되면 자동으로 생성을 시작합니다.':status==='queued'&&queueReason==='worker_unavailable'?'생성 서버 확인이 필요합니다. 구매권은 보존됩니다.':'해설서를 준비하고 있습니다. 완료되면 이곳에서 읽을 수 있습니다.')}</p>}
  {failed&&<p className="mh-library-message">{t(status==='retryable_failed'?'추가 결제 없이 다시 생성할 수 있습니다.':'구매권은 보존됩니다. 처리 상태를 확인해야 합니다.')}</p>}
  {expired&&<p className="mh-library-message">{t('온라인 보관기간이 종료되었습니다. 내려받은 PDF는 계속 소장할 수 있습니다.')}</p>}
  {children&&<div className="mh-library-actions">{children}</div>}</div>
 </article>;
}
