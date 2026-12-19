import { execFileSync, spawnSync } from 'node:child_process';
import { accessSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const WEB_CD = Object.freeze({
  branch: 'main',
  worker: 'myeongha',
  config: 'wrangler.jsonc',
  version: '4.152.0',
});

export function assertMainWebCdEnvironment({ workersCi, branch, sha, checkoutSha }) {
  if (workersCi !== '1' || branch !== WEB_CD.branch ||
      !/^[a-f0-9]{40}$/u.test(sha ?? '') || sha !== checkoutSha) {
    throw new Error('Cloudflare live web CD requires the exact merged main commit from Workers Builds.');
  }
}

function isExactLiveServiceBinding(services) {
  return services === undefined || (Array.isArray(services) && services.length === 1 &&
    Object.keys(services[0] ?? {}).length === 3 &&
    services[0].binding === 'MYEONGHA_MEMBER_ZERO_ISSUER_CONTROL' &&
    services[0].service === 'myeongha-member-zero-control' &&
    services[0].entrypoint === 'MemberZeroControl');
}
export function assertMainWebConfig(config) {
  if (config?.name !== WEB_CD.worker ||
      !Array.isArray(config?.compatibility_flags) ||
      config.compatibility_flags.length !== 1 ||
      config.compatibility_flags[0] !== 'nodejs_compat' ||
      config?.main !== './cloudflare/myeongha-worker.mjs' ||
      config?.workers_dev !== true ||
      config?.preview_urls !== true ||
      config?.assets?.directory !== './public' ||
      config?.assets?.binding !== 'ASSETS' ||
      config?.assets?.run_worker_first !== true ||
      config?.assets?.html_handling !== 'none' ||
      config?.assets?.not_found_handling !== 'none' ||
      !isExactLiveServiceBinding(config?.services) ||
      config?.route !== undefined || config?.routes !== undefined) {
    throw new Error('Single Worker must serve web assets and sealed API routes with only the pinned private issuer-control binding when configured.');
  }
}

function deploy() {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const checkoutSha = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: root, encoding: 'utf8',
  }).trim();
  if (process.env.WRANGLER_CI_OVERRIDE_NAME !== WEB_CD.worker) {
    throw new Error('Cloudflare Workers Builds target must be myeongha; refusing to deploy an unrelated Worker.');
  }
  assertMainWebCdEnvironment({
    workersCi: process.env.WORKERS_CI,
    branch: process.env.WORKERS_CI_BRANCH,
    sha: process.env.WORKERS_CI_COMMIT_SHA,
    checkoutSha,
  });
  assertMainWebConfig(JSON.parse(readFileSync(resolve(root, WEB_CD.config), 'utf8')));
  for (const path of ['public/index.html', 'public/hall.html', 'public/reading.html', 'public/saju-preview-landing.css']) {
    accessSync(resolve(root, path));
  }
  const args = ['--yes', `wrangler@${WEB_CD.version}`, 'deploy', '--config', WEB_CD.config, '--keep-vars'];
  console.log(`Cloudflare merged-main single Worker CD: ${checkoutSha} -> ${WEB_CD.worker}`);
  const child = spawnSync('npx', args, {
    cwd: root, stdio: 'inherit', env: process.env,
  });
  if (child.error) throw child.error;
  if (child.status !== 0) throw new Error(`Live web deployment failed: exit ${child.status ?? 'unknown'}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) deploy();
