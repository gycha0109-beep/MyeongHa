import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EditorialCatalog } from './EditorialCatalog.js';

describe('special report catalog prices', () => {
  it('shows KRW 8,900 on both pair product cards and their detail dialogs', () => {
    const markup=renderToStaticMarkup(<EditorialCatalog />);
    for(const id of ['relationship','compatibility']) {
      const article=markup.match(new RegExp(`<article[^>]*data-editorial-product="${id}"[\\s\\S]*?<\\/article>`,'u'))?.[0];
      expect(article).toBeTruthy();
      expect(article).toMatch(/class="editorial-price"[^>]*>8,900원/);
      expect(article).toMatch(/class="editorial-detail-price"[\s\S]*?<strong>8,900원<\/strong>/);
      expect(article).not.toContain('9,900원');
      expect(article).toMatch(/class="editorial-detail-action"[\s\S]*?<button[^>]*disabled/);
    }
  });
});
