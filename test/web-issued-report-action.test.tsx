import {renderToStaticMarkup} from 'react-dom/server';
import {describe,it,expect} from 'vitest';
import {IssuedReportAction} from '../apps/web/src/reading/IssuedReportAction.js';
import {readFileSync} from 'node:fs';

describe('issued report product detail',()=>{
 it('renders the approved book status and direct reader link, not a checkout button',()=>{
  const href='reading-trial-detail.html?memberOrder=44444444-4444-4444-8444-444444444444';
  const html=renderToStaticMarkup(<IssuedReportAction href={href}/>);
  expect(html).toContain('발급된 해설서가 있습니다.');
  expect(html).toContain('해설서 읽기');
  expect(html).toContain(`href="${href}"`);
  expect(html).not.toContain('<button');
 });
 it('only shows the issued status for a ready matching product and removes duplicate trial CTA',()=>{
  const panel=readFileSync('apps/web/src/reading/TrialCheckoutPanel.tsx','utf8');
  const catalog=readFileSync('apps/web/src/reading/EditorialCatalog.tsx','utf8');
  expect(panel).toContain("state.kind==='ready'&&existing?.phase==='ready'&&<IssuedReportAction");
  expect(panel).toContain("existing.phase!=='ready'");
  expect(catalog).toContain('!inlineCheckout&&<div className="editorial-detail-action">');
  expect(catalog).toContain('inlineTrial&&dialogVisible&&<TrialCheckoutPanel');
 });
});
