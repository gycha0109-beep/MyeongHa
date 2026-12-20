import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync, realpathSync } from 'node:fs';
import type { Server } from 'node:http';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createSajuProductionCalculationHttpAdapterV1 } from '../../apps/api/src/saju-production-calculation-http-adapter.js';

// Same approved chart transport pin as verify-current-saju-postgres-e2e.mjs.
// This is independent of the V11 engine pin used to write the editorial reports.
const chartPin = '2bb797f0ca05775ccaaa36814c041ae4262ac872';

export async function startNarrativeRehearsalChart() {
  if (process.env.NODE_ENV === 'production'
    || process.env.MYEONGHA_LOCAL_NARRATIVE_REHEARSAL !== 'explicit-local-only'
    || process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE !== 'explicit-local-only'
    || process.env.MYEONGHA_CUSTOMER_EDITORIAL_UI !== 'explicit-local-only') {
    throw Error('REHEARSAL_CHART_LOCAL_EDITORIAL_ONLY');
  }
  const root = realpathSync(process.env.MYEONGHA_REHEARSAL_CHART_SAJU_ROOT
    ?? resolve('..', 'MyeongHa-Saju-Pinned-Local'));
  const git = (...args: string[]) => execFileSync('git', ['-C', root, ...args], {
    encoding: 'utf8', timeout: 10000, windowsHide: true,
  }).trim();
  if (git('rev-parse', 'HEAD') !== chartPin || git('status', '--porcelain', '--untracked-files=no')
    || JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).name !== 'myeonghwa-saju-engine') {
    throw Error('REHEARSAL_CHART_SAJU_PIN_REQUIRED');
  }
  const dist = pathToFileURL(join(root, 'dist', 'production-calculation-process.js')).href;
  const mod = await import(/* @vite-ignore */ dist) as {
    createMyeonghwaProductionCalculationProcessV1(config: Record<string, string>): {server: Server};
  };
  const bearerToken = randomBytes(32).toString('base64url');
  const {server} = mod.createMyeonghwaProductionCalculationProcessV1({
    SAJU_PRODUCTION_SERVICE_BEARER: bearerToken, SAJU_PRODUCTION_HOST: '127.0.0.1', PORT: '3000',
  });
  const close = async () => {
    if (!server.listening) return;
    server.closeAllConnections();
    await new Promise<void>((ok, fail) => server.close(error => error ? fail(error) : ok()));
  };
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string' || address.address !== '127.0.0.1') {
      throw Error('REHEARSAL_CHART_NONLOCAL_ADDRESS');
    }
    return {close, adapter: createSajuProductionCalculationHttpAdapterV1({
      baseUrl: 'http://127.0.0.1:' + address.port, bearerToken,
    })};
  } catch (error) {
    await close();
    throw error;
  }
}
