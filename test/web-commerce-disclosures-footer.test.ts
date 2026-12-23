import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

it('renders the canonical public operator phone in every legal footer without an environment override', () => {
  const script = fileURLToPath(new URL('../scripts/build-web-commerce-disclosures.mjs', import.meta.url));
  const operator = JSON.parse(readFileSync(new URL('../apps/web/site-operator.json', import.meta.url), 'utf8'));
  const out = mkdtempSync(join(tmpdir(), 'myeongha-footer-'));
  const document = '<!doctype html><html><head></head><body></body></html>';
  try {
    for (const file of ['index.html', 'hall.html', 'reading.html', 'records.html', 'error.html']) {
      writeFileSync(join(out, file), document);
    }
    execFileSync(process.execPath, [script], {
      env: { ...process.env, MYEONGHA_WEB_OUTPUT_DIR: out, MYEONGHA_PUBLIC_SUPPORT_PHONE: '02-1234-5678' },
    });
    const files = readdirSync(out).filter(f => f.endsWith('.html') && f !== 'error.html');
    expect(files).toHaveLength(8);
    for (const file of files) {
      const markup = readFileSync(join(out, file), 'utf8');
      const footer = markup.match(/<footer class="mh-legal-footer"[\s\S]*?<\/footer>/u)?.[0];
      expect(footer, file).toBeTruthy();
      expect(footer, file).toContain('070-8064-5409');
      expect(footer, file).toContain('href="tel:+827080645409"');
      expect(footer, file).not.toContain('02-1234-5678');
      for (const value of [operator.name, operator.representative, operator.registrationNumber, operator.address, operator.email]) {
        expect(footer, file).toContain(value);
      }
    }
  } finally {
    for (const name of readdirSync(out)) unlinkSync(join(out, name));
    rmdirSync(out);
  }
});

