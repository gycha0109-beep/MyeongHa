import { createReadStream } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { spawn } from 'node:child_process';

const root = resolve(process.cwd(), process.env.MYEONGHA_WEB_OUTPUT_DIR ?? 'public');
const chromeBin = process.env.CHROME_BIN ?? process.env.CHROME_PATH ?? 'chrome';
const mime = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.avif', 'image/avif'],
  ['.ico', 'image/x-icon'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
]);

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
// Synthetic, local-only authority fixture; never deployed to the public API.
const zodiacTestId = 'daily-zodiac-browser-member';
let zodiacAuthorityRequests = 0;
const zodiacToken = [
  Buffer.from(JSON.stringify({alg:'none',typ:'JWT'})).toString('base64url'),
  Buffer.from(JSON.stringify({sub:zodiacTestId,session_id:'daily-zodiac-session',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'),
  'localtest',
].join('.');


async function serve() {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const pathname = decodeURIComponent(url.pathname === '/' ? '/hall.html' : url.pathname);
      if (req.headers.authorization === 'Bearer ' + zodiacToken &&
        (pathname === '/api/me/birth-profile' || pathname === '/api/me/saju/calculation')) {
        zodiacAuthorityRequests++;
        const data = pathname === '/api/me/birth-profile' ?
          {birthProfile:{birthProfileId:'local-zodiac-profile',profileKind:'self',archivedAt:null,currentRevision:{revisionId:'local-zodiac-revision',revisionNo:1,input:{birthDate:'2002-06-10',timeKnown:true,birthTime:'13:15',calendarType:'solar',isLeapMonth:false,sex:null}}}} :
          {calculation:{birthRevisionRef:'local-zodiac-revision',snapshot:{pillars:{year:{status:'resolved',value:{branch:{value:'오',hanja:'午'}}}},completeness:{fullyResolved:true}}}};
        res.setHeader('Content-Type','application/json');
        res.end(JSON.stringify({ok:true,data}));
        return;
      }

      const relative = normalize(pathname).replace(/^[/\\]+/, '');
      const file = resolve(root, relative);
      assert(file.startsWith(`${root}${sep}`), 'request escaped static root');
      assert((await stat(file)).isFile(), 'not a file');
      res.setHeader('Content-Type', mime.get(extname(file).toLowerCase()) ?? 'application/octet-stream');
      createReadStream(file).pipe(res);
    } catch {
      res.statusCode = 404;
      res.end('Not found');
    }
  });

  await new Promise((done, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', done);
  });
  const address = server.address();
  assert(address && typeof address === 'object', 'static server address unavailable');
  return { server, origin: `http://127.0.0.1:${address.port}` };
}

async function devtoolsPort(profile, process) {
  for (let i = 0; i < 100; i += 1) {
    assert(process.exitCode === null, `Chrome exited early (${process.exitCode})`);
    try {
      const [port] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).trim().split(/\r?\n/);
      if (port) return Number(port);
    } catch {}
    await sleep(50);
  }
  throw new Error('Chrome DevTools port timeout');
}

async function cdp(port) {
  const response = await fetch(`http://127.0.0.1:${port}/json/new?about%3Ablank`, { method: 'PUT' });
  assert(response.ok, `Chrome target create failed: ${response.status}`);
  const target = await response.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, reject) => {
    ws.addEventListener('open', done, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data));
    if (!message.id || !pending.has(message.id)) return;
    const request = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) request.reject(new Error(`${request.method}: ${message.error.message}`));
    else request.resolve(message.result ?? {});
  });

  const send = (method, params = {}) => new Promise((done, reject) => {
    const requestId = ++id;
    pending.set(requestId, { method, resolve: done, reject });
    ws.send(JSON.stringify({ id: requestId, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    assert(!result.exceptionDetails, `Runtime.evaluate failed: ${result.exceptionDetails?.text ?? 'unknown'}`);
    return result.result?.value;
  };

  await Promise.all([send('Page.enable'), send('Runtime.enable')]);
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  return { send, evaluate, close: () => ws.close() };
}

async function waitForPage(client, pathname, selector, timeout = 10_000) {
  const selectorLiteral = JSON.stringify(selector);
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const state = await client.evaluate(`(() => ({
      pathname: location.pathname,
      readyState: document.readyState,
      found: Boolean(document.querySelector(${selectorLiteral})),
    }))()`);
    if (state?.pathname === pathname && state.readyState === 'complete' && state.found) return;
    await sleep(50);
  }
  throw new Error(`Timed out waiting for ${pathname} ${selector}`);
}

async function waitForVisible(client, selector, timeout = 5_000) {
  const selectorLiteral = JSON.stringify(selector);
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const visible = await client.evaluate(`(() => {
      const el = document.querySelector(${selectorLiteral});
      if (!el || el.hidden) return false;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0;
    })()`);
    if (visible) return;
    await sleep(50);
  }
  throw new Error(`Timed out waiting for visible ${selector}`);
}

async function artifact(client, suffix = '') {
  const dir = resolve(process.cwd(), 'artifacts');
  await mkdir(dir, { recursive: true });
  const shot = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  if (shot.data) {
    await writeFile(join(dir, `web-reading-browser-smoke${suffix}.png`), Buffer.from(shot.data, 'base64'));
  }
  const diagnostics = await client.evaluate(`(() => ({
    href: location.href,
    title: document.title,
    readyState: document.readyState,
    bodyClass: document.body?.className ?? null,
    bodyText: document.body?.innerText ?? '',
    htmlPrefix: document.documentElement?.outerHTML?.slice(0, 2500) ?? '',
  }))()`);
  await writeFile(
    join(dir, `web-reading-browser-smoke${suffix}.json`),
    `${JSON.stringify(diagnostics, null, 2)}\n`,
  );
}

async function navigate(client, origin, pathname, selector) {
  const result = await client.send('Page.navigate', { url: `${origin}${pathname}` });
  assert(!result.errorText, `Navigation failed for ${pathname}: ${result.errorText}`);
  await waitForPage(client, pathname.split('?')[0], selector);
  await sleep(120);
}

async function inspectSharedHeader(client) {
  return client.evaluate(`(() => {
    const rect = selector => document.querySelector(selector)?.getBoundingClientRect();
    const css = selector => {
      const node = document.querySelector(selector);
      return node ? getComputedStyle(node) : null;
    };
    const header = rect('.product-header');
    return {
      height: header?.height ?? 0,
      innerHeight: rect('.product-header-inner')?.height ?? 0,
      brandFont: css('.product-brand-name')?.fontSize ?? '',
      navFont: css('.product-nav-link')?.fontSize ?? '',
      navGap: css('.product-nav')?.gap ?? '',
      navDisplay: css('.product-nav')?.display ?? '',
      navHeight: rect('.product-nav')?.height ?? 0,
      iconWidth: rect('.product-icon-button')?.width ?? 0,
      themeWidth: rect('.product-theme-toggle')?.width ?? 0,
      profileHeight: rect('.product-profile')?.height ?? 0,
      localeWidth: rect('.ui-locale-select')?.width ?? 0,
      texture: css('.product-header')?.backgroundImage ?? '',
      cssLoaded: [...document.styleSheets].some(sheet => sheet.href?.endsWith('/shared-product-header.css')),
      themeMask: getComputedStyle(document.querySelector('.product-theme-toggle-mark'), '::before').maskImage,
      localeMask: getComputedStyle(document.querySelector('.ui-locale-picker'), '::before').maskImage,
      notificationMask: document.querySelector('.product-icon-button') ? getComputedStyle(document.querySelector('.product-icon-button'), '::before').maskImage : '',
      profileMask: getComputedStyle(document.querySelector('.product-profile-mark'), '::before').maskImage,
      notificationTransform: document.querySelector('.product-icon-button') ? getComputedStyle(document.querySelector('.product-icon-button'), '::before').transform : '',
      unreadBadgeDisplay: document.querySelector('.product-icon-button') ? getComputedStyle(document.querySelector('.product-icon-button'), '::after').display : 'none',
      hasReport: !!document.querySelector('.product-report-link'),
      controlOrder: [...(document.querySelector('.product-utilities')?.children ?? [])].map(node =>
        node.classList.contains('product-theme-toggle') ? 'theme' :
        node.classList.contains('product-icon-button') ? 'notification' :
        node.classList.contains('product-profile') ? 'profile' :
        node.classList.contains('ui-locale-picker') ? 'locale' : 'unexpected').join(','),
    };
  })()`);
}

async function verifySharedHeaderGeometry(client, origin, routes, expectedHeight) {
  let baseline = null;
  for (const pathname of routes) {
    await navigate(client, origin, pathname, '.product-header');
    await waitForVisible(client, '.product-header .ui-locale-select');
    const header = await inspectSharedHeader(client);
    assert(header.cssLoaded, `Shared header CSS missing on ${pathname}`);
    assert([header.themeMask, header.localeMask, header.profileMask]
      .every(mask => mask.includes('/assets/myeongha-icons/') && mask.includes('.png')),
      `Shared header original PNG icons missing on ${pathname}: ${JSON.stringify(header)}`);
    assert(header.unreadBadgeDisplay === 'none', `Unexpected unread badge on ${pathname}`);
    assert(!header.hasReport && header.controlOrder === 'theme,profile,locale',
      `Header control order mismatch on ${pathname}: ${JSON.stringify(header)}`);
    assert(Math.abs(header.height - expectedHeight) <= 1 && Math.abs(header.innerHeight - (expectedHeight - 1)) <= 2,
      `Unexpected header height on ${pathname}: ${JSON.stringify(header)}`);
    if (expectedHeight === 92) {
      assert(header.navDisplay === 'flex' && header.profileHeight > 0, `Desktop header is missing nav/profile on ${pathname}`);
    } else {
      assert(header.navDisplay === 'none' && header.profileHeight > 0, `Mobile header must hide desktop nav and keep icon-only My on ${pathname}`);
    }
    assert(header.iconWidth===0, `Unexpected notification control on ${pathname}`);
    if (!baseline) { baseline = header; continue; }
    for (const key of ['height','innerHeight','brandFont','navFont','navGap','navDisplay','navHeight','themeWidth','profileHeight','localeWidth']) {
      const ok = typeof header[key] === 'number'
        ? Math.abs(header[key] - baseline[key]) <= 1
        : header[key] === baseline[key];
      assert(ok, `Shared header ${key} mismatch on ${pathname}: ${JSON.stringify({ home: baseline[key], current: header[key] })}`);
    }
  }
}

// Test uncached first-frame geometry, not just the fully loaded page.
async function verifyColdHeaderFirstPaint(client, origin) {
  await client.send('Network.enable');
  const tracker = await client.send('Page.addScriptToEvaluateOnNewDocument', {
    source: "(() => {\n  const samples = [];\n  window.__mhHeaderFirstPaint = samples;\n  const start = performance.now();\n  function capture() {\n    const nav = document.querySelector('.product-nav');\n    const header = document.querySelector('.product-header');\n    if (nav && header && document.body && getComputedStyle(document.body).visibility !== 'hidden') {\n      const rect = nav.getBoundingClientRect();\n      const controls = document.querySelector('.product-utilities');\n      if (rect.width > 0) samples.push({\n        x: rect.x, width: rect.width, headerX: header.getBoundingClientRect().x,\n        theme: controls?.querySelectorAll('.product-theme-toggle').length ?? 0,\n        locale: controls?.querySelectorAll('[data-ui-locale-picker]').length ?? 0,\n      });\n    }\n    if (performance.now() - start < 2300) requestAnimationFrame(capture);\n  }\n  requestAnimationFrame(capture);\n})();",
  });
  await client.send('Network.setCacheDisabled', { cacheDisabled: true });
  try {
    for (const pathname of ['/hall.html', '/reading.html', '/chat-hub.html']) {
      await navigate(client, origin, pathname, '.product-header');
      await sleep(250);
      const samples = await client.evaluate('window.__mhHeaderFirstPaint ?? []');
      assert(samples.length > 1, 'No first-paint header samples for ' + pathname);
      assert(samples.every((frame) => frame.theme === 1 && frame.locale === 1),
        'Header controls appeared late on ' + pathname + ': ' + JSON.stringify(samples.slice(0, 8)));
      for (const field of ['x', 'width', 'headerX']) {
        const values = samples.map((frame) => frame[field]);
        const drift = Math.max(...values) - Math.min(...values);
        assert(drift <= 1.5, 'Cold-load header ' + field + ' shifted ' + drift + 'px on ' + pathname
          + ': ' + JSON.stringify(samples.slice(0, 8)));
      }
      const hydrated = await client.evaluate(`(() => ({
        themeBound: document.querySelector('.product-theme-toggle')?.dataset.themeBound,
        localeMounted: document.querySelector('[data-ui-locale-picker]')?.dataset.uiLocaleMounted,
      }))()`);
      assert(hydrated.themeBound === 'true' && hydrated.localeMounted === 'true',
        'Static header controls are not interactive on ' + pathname + ': ' + JSON.stringify(hydrated));
    }
  } finally {
    await client.send('Network.setCacheDisabled', { cacheDisabled: false });
    await client.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: tracker.identifier });
  }
}

async function verifyDarkPage(client, origin, pathname, selector, { toggle = true, artifactSuffix = null } = {}) {
  await navigate(client, origin, pathname, selector);
  const cleanPath = pathname.split('?')[0];
  const selectorLiteral = JSON.stringify(selector);
  const state = await client.evaluate(`(() => {
    const rootStyle = getComputedStyle(document.documentElement);
    const target = document.querySelector(${selectorLiteral});
    const targetRect = target?.getBoundingClientRect();
    const themeButton = document.querySelector('.product-theme-toggle');
    const buttonRect = themeButton?.getBoundingClientRect();
    return {
      pathname: location.pathname,
      theme: document.documentElement.dataset.theme ?? null,
      colorScheme: document.documentElement.style.colorScheme,
      storedTheme: localStorage.getItem('myeongha.productTheme.v1'),
      paperBase: rootStyle.getPropertyValue('--mh-paper-base').trim(),
      inkStrong: rootStyle.getPropertyValue('--mh-ink-strong').trim(),
      styles: [...document.styleSheets].map((sheet) => sheet.href ? new URL(sheet.href).pathname : 'inline'),
      targetVisible: Boolean(target && targetRect && targetRect.width > 0 && targetRect.height > 0 && getComputedStyle(target).display !== 'none'),
      toggleVisible: Boolean(themeButton && buttonRect && buttonRect.width > 0 && buttonRect.height > 0 && getComputedStyle(themeButton).display !== 'none'),
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  })()`);

  assert(state.pathname === cleanPath, `Unexpected dark theme pathname: ${state.pathname}`);
  assert(state.theme === 'dark', `Dark theme did not persist on ${cleanPath}: ${state.theme}`);
  assert(state.colorScheme === 'dark', `Dark color-scheme missing on ${cleanPath}: ${state.colorScheme}`);
  assert(state.storedTheme === 'dark', `Dark theme preference missing on ${cleanPath}`);
  assert(state.styles.includes('/product-theme.css'), `Dark theme stylesheet missing on ${cleanPath}`);
  assert(state.paperBase === '#0b151a', `Dark paper token not active on ${cleanPath}: ${state.paperBase}`);
  assert(state.inkStrong === '#f7efe5', `Dark ink token not active on ${cleanPath}: ${state.inkStrong}`);
  assert(state.targetVisible, `Dark theme target is not visible on ${cleanPath}: ${selector}`);
  if (toggle) assert(state.toggleVisible, `Theme toggle is not visible on ${cleanPath}`);
  assert(state.overflow <= 2, `Horizontal overflow on ${cleanPath}: ${state.overflow}px`);
  if (artifactSuffix) await artifact(client, artifactSuffix);
  return state;
}

for (const file of [
  'hall.html', 'reading.html', 'reading-detail.html', 'reading-detail-route.js', 'chat-hub.html', 'chat.html',
  'records.html', 'my.html', 'product-theme.js', 'product-theme.css',
  'golden-master.css', 'golden-master-lock.css',
]) {
  await stat(join(root, file));
}

const { server, origin } = await serve();
const profile = await mkdtemp(join(tmpdir(), 'myeongha-browser-smoke-'));
const chrome = spawn(chromeBin, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
let chromeError = '';
chrome.stderr.setEncoding('utf8');
chrome.stderr.on('data', (chunk) => { chromeError += chunk; });
let client;

try {
  client = await cdp(await devtoolsPort(profile, chrome));

  await navigate(client, origin, '/hall.html', '.mhx-hero');
  const hallState = await client.evaluate(`(() => {
    const inspect = (selector, minW, minH) => {
      const el = document.querySelector(selector);
      if (!el) return { selector, exists: false };
      const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
      return { selector, exists: true, width: Math.round(r.width), height: Math.round(r.height),
        visible: r.width >= minW && r.height >= minH && s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0 };
    };
    const shell = document.querySelector('.mhx-home')?.getBoundingClientRect();
    const products = [...document.querySelectorAll('.mhx-topics .mhx-topic')];
    const productRects = products.map((item) => item.getBoundingClientRect());
    return {
      pathname: location.pathname,
      bodyText: document.body.innerText,
      styles: [...document.styleSheets].map((sheet) => sheet.href ? new URL(sheet.href).pathname : 'inline'),
      heroHref: document.querySelector('.mhx-hero-actions .mhx-primary-link')?.getAttribute('href') ?? '',
      monthHref: document.querySelector('.mhx-content-grid .mhx-content-card:nth-child(2)')?.getAttribute('href') ?? '',
      shellWidth: shell ? Math.round(shell.width) : 0,
      contentWidth: document.documentElement.clientWidth,
      productCount: products.length,
      galleryScrollable: document.querySelector('.mhx-topics').scrollWidth > document.querySelector('.mhx-topics').clientWidth,
      productTopBands: productRects.map((rect) => Math.round(rect.top)),
      oldSidebars: document.querySelectorAll('.home-sidebar, .gm-sidebar').length,
      overflow: document.documentElement.scrollWidth - innerWidth,
      elements: [
        inspect('.product-header', 100, 40), inspect('.mhx-hero', 900, 300),
        inspect('.mhx-characters', 900, 220), inspect('.mhx-topics', 600, 140),
        inspect('.mhx-content-grid', 900, 70),
      ],
    };
  })()`);

  assert(hallState.pathname === '/hall.html', `Expected /hall.html, got ${hallState.pathname}`);
  for (const css of ['/product.css', '/golden-master.css', '/product-theme.css', '/golden-master-lock.css', '/home-moonlight.css']) {
    assert(hallState.styles.includes(css), `Home Golden Master stylesheet not loaded: ${css}`);
  }
  for (const el of hallState.elements) {
    assert(el.exists && el.visible, `Home Golden Master element unavailable: ${el.selector}`);
  }
  assert(hallState.shellWidth <= hallState.contentWidth && hallState.shellWidth >= hallState.contentWidth-150, `Home hero container must match the scrollable viewport: shell=${hallState.shellWidth}, content=${hallState.contentWidth}`);
  assert(hallState.productCount === 9 && hallState.galleryScrollable, `Home must expose all nine products in a scrollable gallery, got ${hallState.productCount}`);
  assert(hallState.productTopBands.length === 9 && hallState.productTopBands.every((top) => top === hallState.productTopBands[0]), `Home product cards must form one scrollable row of nine: ${JSON.stringify(hallState.productTopBands)}`);
  assert(hallState.oldSidebars === 0, `Home Golden Master reintroduced sidebar layout: ${hallState.oldSidebars}`);
  assert(hallState.overflow <= 2, `Home Golden Master horizontal overflow: ${hallState.overflow}px`);
  assert(hallState.bodyText.includes('요즘, 무엇이 가장') && hallState.bodyText.includes('궁금하세요?'), 'Home topic-first headline missing');
  assert(hallState.bodyText.includes('나에게 필요한 해설') && hallState.bodyText.includes('내 해설서 보관함'), 'Home action-first hierarchy missing');
  assert(hallState.heroHref === 'reading.html', `Home preview entry must route to the Saju hub: ${hallState.heroHref}`);
  assert(!hallState.bodyText.includes('연화') && !hallState.bodyText.includes('대화 시작 완료'), 'Home must not invent Character or relationship state');
  assert(hallState.bodyText.includes('이번 달 사주 해설') && hallState.bodyText.includes('판매 준비 중 · 구성 살펴보기'), 'Home must distinguish monthly unavailable from current public readings');
  assert(hallState.monthHref === 'reading.html?view=detail&product=month', `Home monthly feature must link to the Saju hub, got ${hallState.monthHref}`);
  assert(!hallState.bodyText.includes('이달의 운세 전체보기') && !hallState.bodyText.includes('오늘의 흐름은 사주 화면에서 직접 펼쳐볼 수 있습니다.'), 'Home must not claim blocked monthly Reading availability');
  assert(!hallState.bodyText.includes('전체 사주') && hallState.bodyText.includes('직업운') && hallState.bodyText.includes('재물운') && hallState.bodyText.includes('연애운'), 'Home public Saju gallery missing or retired product visible');
  assert(!hallState.bodyText.includes('최근 대화 기록은 아직 홈에 연결되지 않았습니다.'), 'Home must not render redundant placeholder conversation card');
  const directEntry = await client.evaluate(`(() => {
    const hrefFor = (key) => document.querySelector('.mhx-character-art[data-character="' + key + '"]')?.closest('.mhx-topic')?.getAttribute('href');
    return {
      seyeon: hrefFor('seyeon'), baekheon: hrefFor('baekheon'), yeoul: hrefFor('yeoul'),
      staleRecent: !!document.querySelector('.mhx-recent-card'),
      floatingZodiac: !!document.querySelector('.daily-zodiac-overlay'),
    };
  })()`);
  assert(directEntry.seyeon === 'reading.html?view=detail&product=romance.base' && directEntry.baekheon === 'reading.html?view=detail&product=wealth.base' && directEntry.yeoul === 'reading.html?view=detail&product=career.base', `Home character direct entry mismatch: ${JSON.stringify(directEntry)}`);
  assert(!directEntry.staleRecent && !directEntry.floatingZodiac, `Retired Home UI still visible: ${JSON.stringify(directEntry)}`);
  await client.evaluate(`document.querySelector('.mhx-content-grid button.mhx-content-card')?.click()`);
  await waitForVisible(client, '.daily-zodiac-reveal');
  const fortune = await client.evaluate(`(() => ({
    text: document.querySelector('#daily-zodiac-reveal-message')?.textContent?.trim() ?? '',
    intermediate: !!document.querySelector('.daily-zodiac-panel'),
  }))()`);
  assert(fortune.text && !fortune.intermediate, `Home zodiac did not open directly: ${JSON.stringify(fortune)}`);
  assert(await client.evaluate(`document.querySelector('.daily-zodiac-action')?.getAttribute('href') === 'auth.html?next=hall.html'`), 'Guest zodiac must direct the visitor to authentication');
  await client.evaluate(`document.querySelector('.daily-zodiac-reveal-close')?.click()`);
  await client.evaluate(`localStorage.setItem('myeongha.memberSession.v1', ${JSON.stringify(JSON.stringify({accessToken:zodiacToken,user:{id:zodiacTestId},expiresAt:new Date(Date.now()+3600_000).toISOString()}))});document.querySelector('.mhx-content-grid button.mhx-content-card')?.click()`);
  await waitForVisible(client, '.daily-zodiac-date');
  const actualZodiac = await client.evaluate(`(() => ({date:document.querySelector('.daily-zodiac-date')?.textContent, text:document.querySelector('#daily-zodiac-reveal-message')?.textContent}))()`);
  assert(actualZodiac.date?.includes('말띠') && actualZodiac.text?.split('.').filter(Boolean).length===2, `Authorized zodiac did not show a resolved sign and two sentences: ${JSON.stringify(actualZodiac)}`);
  const authorizedRequests = zodiacAuthorityRequests;
  assert(authorizedRequests > 0, 'The first authorized zodiac reveal did not verify current birth authority');
  await client.evaluate(`document.querySelector('.daily-zodiac-reveal-close')?.click()`);
  await client.evaluate(`document.querySelector('.mhx-content-grid button.mhx-content-card')?.click()`);
  await waitForVisible(client, '.daily-zodiac-date');
  const reopenedZodiac = await client.evaluate(`(() => ({date:document.querySelector('.daily-zodiac-date')?.textContent, text:document.querySelector('#daily-zodiac-reveal-message')?.textContent}))()`);
  await sleep(200);
  assert(reopenedZodiac.date === actualZodiac.date && reopenedZodiac.text === actualZodiac.text &&
    zodiacAuthorityRequests === authorizedRequests, 'Reopening the confirmed daily zodiac changed its result or made a new authority request');
  await client.evaluate(`document.dispatchEvent(new CustomEvent('myeongha:localechange',{detail:{locale:'en-US'}}));`);
  await sleep(100);
  assert(await client.evaluate(`document.querySelector('.daily-zodiac-date')?.textContent?.includes('Horse')`) &&
    zodiacAuthorityRequests === authorizedRequests, 'Changing zodiac locale unexpectedly made an authority request or retained Korean sign');
  await client.evaluate(`document.dispatchEvent(new CustomEvent('myeongha:localechange',{detail:{locale:'ko-KR'}}));`);


  await client.evaluate(`localStorage.removeItem('myeongha.memberSession.v1');window.dispatchEvent(new StorageEvent('storage',{key:'myeongha.memberSession.v1'}));`);
  await waitForVisible(client,'.daily-zodiac-action');
  assert(await client.evaluate(`!document.querySelector('.daily-zodiac-date')&&document.querySelector('.daily-zodiac-action')?.getAttribute('href')==='auth.html?next=hall.html'`),'Account switch leaked the previous zodiac result');
  await client.evaluate(`document.querySelector('.daily-zodiac-reveal-close')?.click()`);
  await artifact(client, '-home');
  console.log('Daily zodiac browser: guest CTA, confirmed sign, two sentences, no request on same-day reopen, and account-switch isolation passed.');

  await verifySharedHeaderGeometry(client, origin,
    ['/hall.html','/reading.html','/face-reading.html','/chat-hub.html','/chat.html','/records.html','/my.html','/reading-detail.html','/auth.html'], 92);

  await verifyColdHeaderFirstPaint(client, origin);

  await navigate(client, origin, '/reading.html', '#saju-empty');
  await waitForVisible(client, '#saju-empty');
  const sajuState = await client.evaluate(`(() => {
    const visible = (selector) => {
      const el = document.querySelector(selector); if (!el || el.hidden) return false;
      const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
    };
    const rendered = (selector) => {
      const el = document.querySelector(selector); if (!el) return false;
      const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
    };
    return {
      pathname: location.pathname,
      bodyText: document.body.innerText,
      styles: [...document.styleSheets].map((sheet) => sheet.href ? new URL(sheet.href).pathname : 'inline'),
      empty: visible('#saju-empty'), form: visible('#saju-birth-form'), button: visible('#saju-create-button'),
      hubHidden: document.querySelector('#saju-hub')?.hidden, hubRendered: rendered('#saju-hub'),
      backdrop: getComputedStyle(document.querySelector('.gm-saju-main')).backgroundImage,
      panelBackdrop: getComputedStyle(document.querySelector('#saju-empty')).backgroundImage,
      panelBorder: getComputedStyle(document.querySelector('#saju-empty')).borderTopWidth,
      mainWidth: document.querySelector('.gm-saju-main').getBoundingClientRect().width,
      viewportWidth: document.documentElement.clientWidth,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  })()`);
  assert(sajuState.pathname === '/reading.html', `Expected /reading.html, got ${sajuState.pathname}`);
  for (const css of ['/product.css', '/saju-hub.css', '/golden-master.css', '/golden-master-lock.css']) {
    assert(sajuState.styles.includes(css), `Saju stylesheet not loaded: ${css}`);
  }
  assert(sajuState.empty && sajuState.form && sajuState.button, 'Saju onboarding is not fully visible');
  assert(sajuState.hubHidden === true && sajuState.hubRendered === false, 'Saju populated state must fail closed without a Birth Profile');
  assert(sajuState.bodyText.includes('아직 등록된 사주가 없습니다.') && sajuState.bodyText.includes('내 사주 만들기'), 'Saju onboarding copy missing');
  assert(sajuState.backdrop.includes('saju-empty-light.avif') && sajuState.panelBackdrop === 'none' && sajuState.panelBorder === '0px' && Math.abs(sajuState.mainWidth - sajuState.viewportWidth) <= 2, `Light Saju artwork must cover the full page body, not the inner registration panel: ${JSON.stringify(sajuState)}`);
  assert(sajuState.overflow <= 2, `Saju horizontal overflow: ${sajuState.overflow}px`);
  await artifact(client, '-saju');

  await sleep(180);
  const pickerOpen = await client.evaluate(`(() => {
    const anchor = [...document.querySelectorAll('a[href^="reading-detail.html"]')]
      .find((item) => item.getAttribute('href')?.includes('topic=career'));
    if (!(anchor instanceof HTMLAnchorElement)) return { triggerFound: false };
    anchor.click();
    const dialog = document.querySelector('[data-reading-reader-picker]');
    return {
      triggerFound: true,
      open: dialog instanceof HTMLDialogElement && dialog.open,
      optionCount: dialog?.querySelectorAll('[data-reader-key]').length ?? 0,
      enabledCount: dialog?.querySelectorAll('[data-reader-key]:not(:disabled)').length ?? 0,
      seyeonEnabled: !(dialog?.querySelector('[data-reader-key="seyeon"]')?.disabled ?? true),
      othersDisabled: [...(dialog?.querySelectorAll('[data-reader-key]:not([data-reader-key="seyeon"])') ?? [])].every((item) => item.disabled),
      visibleKeys: [...(dialog?.querySelectorAll('[data-reader-key]') ?? [])].map((item) => item.dataset.readerKey),
      note: dialog?.querySelector('.reading-reader-picker-note')?.textContent?.trim() ?? '',
      target: dialog?.querySelector('[data-reader-picker-target]')?.textContent?.trim() ?? '',
    };
  })()`);
  assert(pickerOpen.triggerFound && pickerOpen.open, 'Saju Reading entry did not open the Reader picker');
  // Only six Readers are publicly listed. The three hidden ones remain in the
  // canonical catalog and must not be removed from historical identity routes.
  const launchReaderKeys = ['seyeon', 'baekheon', 'yeoul', 'rahyeon', 'taegyeom', 'yunho'];
  assert(pickerOpen.optionCount === launchReaderKeys.length &&
    JSON.stringify(pickerOpen.visibleKeys) === JSON.stringify(launchReaderKeys),
    `Saju picker must list exactly six public Readers: ${JSON.stringify(pickerOpen)}`);
  assert(pickerOpen.enabledCount === 1 && pickerOpen.seyeonEnabled && pickerOpen.othersDisabled, `Only Seyeon Preview must be selectable: ${JSON.stringify(pickerOpen)}`);
  assert(pickerOpen.note.includes('이 선택은 프리뷰 화면 연출에만 적용됩니다.'), `Reader presentation-only note missing: ${pickerOpen.note}`);
  await artifact(client, '-saju-reader-picker');

  await client.evaluate(`(() => {
    const button = document.querySelector('[data-reader-key="seyeon"]');
    if (!(button instanceof HTMLButtonElement)) throw new Error('Seyeon Reader option missing');
    button.click();
    return true;
  })()`);
  await waitForPage(client, '/reading-detail.html', '.reading-route-state');
  // The Reading scene loads after React mounts; wait for the runtime contract, not just the shell.
  for (let index = 0; index < 80; index += 1) {
    const ready = await client.evaluate("document.body.dataset.readerSelection === 'explicit' && document.body.dataset.readerPresentation === 'reading-scene-v1'");
    if (ready) break;
    await new Promise(done => setTimeout(done, 50));
  }
  const selectedReaderRoute = await client.evaluate(`(() => {
    const params = new URLSearchParams(location.search);
    return {
      pathname: location.pathname,
      topic: params.get('topic'),
      scope: params.get('scope'),
      reader: params.get('reader'),
      readerDataset: document.body.dataset.reader ?? '',
      selectionDataset: document.body.dataset.readerSelection ?? '',
      presentationDataset: document.body.dataset.readerPresentation ?? '',
      readerName: document.querySelector('[data-reader-name]')?.textContent?.trim() ?? '',
    };
  })()`);
  assert(selectedReaderRoute.topic === 'career' && selectedReaderRoute.scope === null, `Reader picker lost the selected public Reading route identity: ${JSON.stringify(selectedReaderRoute)}`);
  assert(selectedReaderRoute.reader === 'seyeon', `Reader picker did not bind Seyeon into the URL: ${JSON.stringify(selectedReaderRoute)}`);
  assert(selectedReaderRoute.readerDataset === 'seyeon' && selectedReaderRoute.selectionDataset === 'explicit', `Reading runtime did not consume explicit Reader selection: ${JSON.stringify(selectedReaderRoute)}`);
  assert(selectedReaderRoute.presentationDataset === 'reading-scene-v1' && selectedReaderRoute.readerName === '세연', `Reader Reading Scene v1 did not activate: ${JSON.stringify(selectedReaderRoute)}`);

  await client.evaluate(`(() => {
    sessionStorage.setItem('myeongha.readingHandoff.v1', JSON.stringify({
      reader: 'baekheon',
      topic: 'temperament',
      scope: 'original',
      readingText: '전체 사주',
    }));
    return true;
  })()`);
  await navigate(client, origin, '/chat.html?character=baekheon&from=reading&reader=baekheon&topic=temperament&scope=original', '.character-room-v2');
  const ignoredLegacyReadingHandoff = await client.evaluate(`(() => ({
    entry: document.body.dataset.chatEntry ?? '',
    character: document.body.dataset.character ?? '',
    authority: document.body.dataset.characterAuthority ?? '',
    contextHidden: document.querySelector('[data-context-pill]')?.hidden ?? false,
    threadHidden: document.querySelector('[data-thread-bar]')?.hidden ?? false,
    dialogue: document.querySelector('[data-dialogue-line]')?.textContent?.trim() ?? '',
  }))()`);
  assert(ignoredLegacyReadingHandoff.entry === '' && ignoredLegacyReadingHandoff.character === 'baekheon', `Legacy Reading handoff changed Chat entry identity: ${JSON.stringify(ignoredLegacyReadingHandoff)}`);
  assert(ignoredLegacyReadingHandoff.authority === 'presentation_hint_only', `Legacy Reading handoff escaped presentation-only Character authority: ${JSON.stringify(ignoredLegacyReadingHandoff)}`);
  assert(ignoredLegacyReadingHandoff.contextHidden && ignoredLegacyReadingHandoff.threadHidden, `Legacy Reading handoff exposed continuation context: ${JSON.stringify(ignoredLegacyReadingHandoff)}`);
  assert(!ignoredLegacyReadingHandoff.dialogue.includes('읽기에서 이어왔군요.'), `Legacy Reading handoff reused removed continuation dialogue: ${ignoredLegacyReadingHandoff.dialogue}`);

  await navigate(client, origin, '/chat.html?threadId=123e4567-e89b-42d3-a456-426614174000', '.character-room-v2');
  const threadOnlyChat = await client.evaluate(`(() => ({
    character: document.body.dataset.character ?? '',
    authority: document.body.dataset.characterAuthority ?? '',
    name: document.querySelector('[data-dialogue-name]')?.textContent?.trim() ?? '',
    title: document.querySelector('[data-character-title]')?.textContent?.trim() ?? '',
    dialogue: document.querySelector('[data-dialogue-line]')?.textContent?.trim() ?? '',
  }))()`);
  assert(threadOnlyChat.character === '' && threadOnlyChat.authority === 'thread_identity_pending', `Thread-only Chat invented presentation Character authority: ${JSON.stringify(threadOnlyChat)}`);
  assert(threadOnlyChat.name === '대화 상대' && threadOnlyChat.title === '서버 확인 중', `Thread-only Chat leaked the static default Character: ${JSON.stringify(threadOnlyChat)}`);
  assert(!threadOnlyChat.dialogue.includes('백헌'), `Thread-only Chat reused Baekheon presentation before authority resolution: ${JSON.stringify(threadOnlyChat)}`);

  await navigate(client, origin, '/chat.html?threadId=123e4567-e89b-42d3-a456-426614174000&character=baekheon', '.character-room-v2');
  const conflictingThreadHintChat = await client.evaluate(`(() => ({
    character: document.body.dataset.character ?? '',
    authority: document.body.dataset.characterAuthority ?? '',
    name: document.querySelector('[data-dialogue-name]')?.textContent?.trim() ?? '',
    title: document.querySelector('[data-character-title]')?.textContent?.trim() ?? '',
  }))()`);
  assert(conflictingThreadHintChat.character === '' && conflictingThreadHintChat.authority === 'thread_identity_pending', `Thread-bound Chat accepted a presentation Character hint: ${JSON.stringify(conflictingThreadHintChat)}`);
  assert(conflictingThreadHintChat.name === '대화 상대' && conflictingThreadHintChat.title === '서버 확인 중', `Thread-bound Chat rendered a conflicting presentation Character before authority resolution: ${JSON.stringify(conflictingThreadHintChat)}`);

  await navigate(client, origin, '/chat.html?threadId=not-a-thread&character=baekheon', '.character-room-v2');
  await sleep(100);
  const invalidThreadChat = await client.evaluate(`(() => ({
    character: document.body.dataset.character ?? '',
    authority: document.body.dataset.characterAuthority ?? '',
    name: document.querySelector('[data-dialogue-name]')?.textContent?.trim() ?? '',
    status: document.querySelector('[data-compose-status]')?.textContent?.trim() ?? '',
    loading: document.querySelector('[data-room-loading]')?.textContent?.trim() ?? '',
    introHidden: document.querySelector('[data-chat-intro]')?.hidden === true,
    retryHidden: document.querySelector('[data-room-retry]')?.hidden === true,
  }))()`);
  assert(invalidThreadChat.character === '' && invalidThreadChat.authority === 'thread_identity_invalid', `Invalid thread route fell back to presentation Character authority: ${JSON.stringify(invalidThreadChat)}`);
  assert(invalidThreadChat.name === '대화 상대', `Invalid thread route leaked a presentation Character: ${JSON.stringify(invalidThreadChat)}`);
  assert(invalidThreadChat.status === '대화 주소가 올바르지 않습니다. 연결자를 다시 선택해 주세요.'
    && invalidThreadChat.loading === invalidThreadChat.status
    && invalidThreadChat.introHidden && invalidThreadChat.retryHidden,
    `Invalid thread route did not fail closed visibly: ${JSON.stringify(invalidThreadChat)}`);

  await navigate(client, origin, '/records.html?tab=saju&from=reading&reader=baekheon&topic=temperament&scope=original', '#saju-records');
  const readingRecordsHandoff = await client.evaluate(`(() => {
    const tab = document.querySelector('#saju-records-tab');
    const panel = document.querySelector('#saju-records');
    return {
      entry: document.body.dataset.recordsEntry ?? '',
      selected: tab?.getAttribute('aria-selected') ?? '',
      panelHidden: panel instanceof HTMLElement ? panel.hidden : true,
    };
  })()`);
  assert(readingRecordsHandoff.entry === 'reading-handoff', `Records did not mark Reading handoff entry: ${JSON.stringify(readingRecordsHandoff)}`);
  assert(readingRecordsHandoff.panelHidden === false, `Reading handoff did not open Saju records tab: ${JSON.stringify(readingRecordsHandoff)}`);

  await navigate(client, origin, '/reading.html', '#saju-empty');
  await waitForVisible(client, '#saju-empty');

  await client.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(150);
  const mobileSaju = await client.evaluate(`(() => {
    const visible = (selector) => {
      const el = document.querySelector(selector); if (!el || el.hidden) return false;
      const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
    };
    return { width: innerWidth, empty: visible('#saju-empty'), form: visible('#saju-birth-form'), bottomNav: visible('.mobile-bottom-nav'),
      backdrop: getComputedStyle(document.querySelector('.gm-saju-main')).backgroundImage,
      panelBackdrop: getComputedStyle(document.querySelector('#saju-empty')).backgroundImage,
      mainWidth: document.querySelector('.gm-saju-main').getBoundingClientRect().width,
      viewportWidth: document.documentElement.clientWidth,
      overflow: document.documentElement.scrollWidth - innerWidth };
  })()`);
  assert(mobileSaju.width === 390 && mobileSaju.empty && mobileSaju.form && mobileSaju.bottomNav, 'Mobile Saju onboarding is not fully visible');
  assert(mobileSaju.overflow <= 2, `Mobile Saju horizontal overflow: ${mobileSaju.overflow}px`);
  assert(mobileSaju.backdrop.includes('saju-empty-light.avif') && mobileSaju.panelBackdrop === 'none' && Math.abs(mobileSaju.mainWidth - mobileSaju.viewportWidth) <= 2, `Mobile Saju artwork must fill the content viewport: ${JSON.stringify(mobileSaju)}`);
  await artifact(client, '-saju-mobile');

  await verifySharedHeaderGeometry(client, origin,
    ['/hall.html','/reading.html','/chat-hub.html','/my.html'], 86);

  // Stage 5 mobile readability: the narrowest supported viewport must not
  // squeeze the brand beneath utilities or clip the six bottom-nav entries.
  await client.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 740, deviceScaleFactor: 1, mobile: true });
  for (const pathname of ['/hall.html','/reading.html','/chat-hub.html','/records.html','/my.html']) {
    await navigate(client, origin, pathname, '.product-header');
    const narrow = await client.evaluate(`(() => {
      const box = (selector) => document.querySelector(selector)?.getBoundingClientRect();
      const header = box('.product-header-inner');
      const brand = box('.product-brand');
      const utilities = box('.product-utilities');
      const bottom = box('.mobile-bottom-nav');
      const pendingCopy = document.querySelector('.chat-pending-copy');
      return {
        width: innerWidth,
        overflow: document.documentElement.scrollWidth - innerWidth,
        headerLeft: header?.left ?? -1,
        headerRight: header?.right ?? -1,
        brandRight: brand?.right ?? -1,
        utilitiesLeft: utilities?.left ?? -1,
        utilitiesRight: utilities?.right ?? -1,
        bottomVisible: Boolean(bottom && bottom.height > 0),
        bottomItems: document.querySelectorAll('.mobile-bottom-nav .mobile-nav-link').length,
        pendingCopySize: pendingCopy ? parseFloat(getComputedStyle(pendingCopy).fontSize) : null,
      };
    })()`);
    assert(narrow.width === 320 && narrow.headerLeft >= 0 && narrow.headerRight <= 321,
      `Narrow mobile header must fit viewport on ${pathname}: ${JSON.stringify(narrow)}`);
    assert(narrow.brandRight <= narrow.utilitiesLeft + 1 && narrow.utilitiesRight <= 321,
      `Narrow mobile brand/utilities overlap on ${pathname}: ${JSON.stringify(narrow)}`);
    assert(narrow.bottomVisible && narrow.bottomItems === 6 && narrow.overflow <= 2,
      `Narrow mobile reading/navigation overflow on ${pathname}: ${JSON.stringify(narrow)}`);
    if (pathname === '/chat-hub.html') {
      assert(narrow.pendingCopySize !== null && narrow.pendingCopySize >= 14,
        `Narrow mobile Chat continuation notice is too small: ${JSON.stringify(narrow)}`);
    }
  }

  await client.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await navigate(client, origin, '/reading-detail.html?scope=year', '.reading-route-state');
  await waitForVisible(client, '.reading-route-state');
  const readingState = await client.evaluate(`(() => {
    const visible = (selector) => {
      const el = document.querySelector(selector); if (!el || el.hidden) return false;
      const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0;
    };
    const stage = document.querySelector('[data-reading-stage]');
    const stageStyle = stage ? getComputedStyle(stage) : null;
    return {
      pathname: location.pathname,
      bodyText: document.body.innerText,
      topic: document.body.dataset.readingTopicKey ?? '',
      scope: document.body.dataset.readingScopeKey ?? '',
      routeState: document.body.dataset.readingRouteState ?? '',
      productTitle: document.querySelector('[data-reading-product-title]')?.textContent?.trim() ?? '',
      stateTitle: document.querySelector('[data-reading-state-title]')?.textContent?.trim() ?? '',
      stateCopy: document.querySelector('[data-reading-state-copy]')?.textContent?.trim() ?? '',
      hubHref: document.querySelector('.reading-back-to-hub')?.getAttribute('href') ?? '',
      routeVisible: visible('.reading-route-state'),
      stageHidden: stage?.hidden === true,
      stageRendered: Boolean(stage && stage.getBoundingClientRect().width > 0 && stageStyle?.display !== 'none'),
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  })()`);
  assert(readingState.routeVisible, 'Reading authority-blocked route state is not visible');
  assert(readingState.topic === 'general' && readingState.scope === 'year', `Unexpected yearly Reading route: ${readingState.topic}/${readingState.scope}`);
  assert(readingState.routeState === 'blocked_by_authority', `Unexpected Reading authority state: ${readingState.routeState}`);
  assert(readingState.stageHidden && !readingState.stageRendered, 'Blocked Reading placeholder stage must remain hidden');
  assert(readingState.stateTitle.includes('올해 읽기는 아직 준비 중입니다.'), `Unexpected yearly blocked title: ${readingState.stateTitle}`);
  assert(readingState.stateCopy.includes('다른 주제의 풀이로 대신 보여드리지 않습니다.'), 'Blocked Reading must disclose no cross-topic substitution');
  assert(readingState.hubHref === 'reading.html', `Reading detail does not return to Saju hub: ${readingState.hubHref}`);
  assert(!readingState.bodyText.includes('다음 읽기') && !readingState.bodyText.includes('내 명식 보기'), 'Blocked Reading leaked dormant result actions');
  assert(readingState.overflow <= 2, `Reading detail horizontal overflow: ${readingState.overflow}px`);
  await artifact(client, '-reading-detail');

  await navigate(client, origin, '/reading-detail.html?topic=career', '.reading-route-state');
  const careerReading = await client.evaluate(`(() => ({
    topic: document.body.dataset.readingTopicKey ?? '',
    scope: document.body.dataset.readingScopeKey ?? '',
    routeState: document.body.dataset.readingRouteState ?? '',
    title: document.querySelector('[data-reading-state-title]')?.textContent?.trim() ?? '',
    productTitle: document.querySelector('[data-reading-product-title]')?.textContent?.trim() ?? '',
  }))()`);
  assert(careerReading.topic === 'career' && careerReading.scope === 'original', `Career route collapsed: ${JSON.stringify(careerReading)}`);
  assert(careerReading.routeState === 'preview_requires_profile' && careerReading.title.includes('직업 · 커리어'), 'Career Preview profile gate lost route identity');

  await navigate(client, origin, '/reading-detail.html?topic=money', '.reading-route-state');
  const moneyReading = await client.evaluate(`(() => ({
    topic: document.body.dataset.readingTopicKey ?? '',
    scope: document.body.dataset.readingScopeKey ?? '',
    routeState: document.body.dataset.readingRouteState ?? '',
    title: document.querySelector('[data-reading-state-title]')?.textContent?.trim() ?? '',
  }))()`);
  assert(moneyReading.topic === 'money' && moneyReading.scope === 'original', `Money route collapsed: ${JSON.stringify(moneyReading)}`);
  assert(moneyReading.routeState === 'preview_requires_profile' && moneyReading.title.includes('재물'), 'Money Preview profile gate lost route identity');

  await navigate(client, origin, '/reading-detail.html?topic=unknown-reading', '.reading-route-state');
  const invalidReading = await client.evaluate(`(() => ({
    topic: document.body.dataset.readingTopicKey ?? '',
    scope: document.body.dataset.readingScopeKey ?? '',
    routeState: document.body.dataset.readingRouteState ?? '',
    title: document.querySelector('[data-reading-state-title]')?.textContent?.trim() ?? '',
    copy: document.querySelector('[data-reading-state-copy]')?.textContent?.trim() ?? '',
  }))()`);
  assert(invalidReading.routeState === 'invalid', `Unknown Reading did not fail closed: ${JSON.stringify(invalidReading)}`);
  assert(!invalidReading.topic && !invalidReading.scope, 'Invalid Reading retained semantic route identity');
  assert(invalidReading.copy.includes('자동 대체하지 않았습니다.'), 'Invalid Reading did not disclose fallback refusal');

  await client.evaluate(`(() => { localStorage.setItem('myeongha.productTheme.v1', 'dark'); return true; })()`);
  const darkHome = await verifyDarkPage(client, origin, '/hall.html', '.mhx-hero', { artifactSuffix: '-dark-home' });

  const toggleState = await client.evaluate(`(() => {
    const button = document.querySelector('.product-theme-toggle');
    button.click();
    const light = { theme: document.documentElement.dataset.theme, stored: localStorage.getItem('myeongha.productTheme.v1'),
      pressed: button.getAttribute('aria-pressed'), headerImage: getComputedStyle(document.querySelector('.product-header')).backgroundImage };
    button.click();
    const dark = { theme: document.documentElement.dataset.theme, stored: localStorage.getItem('myeongha.productTheme.v1'),
      pressed: button.getAttribute('aria-pressed'), headerImage: getComputedStyle(document.querySelector('.product-header')).backgroundImage };
    return { light, dark };
  })()`);
  assert(toggleState.light.theme === 'light' && toggleState.light.stored === 'light' && toggleState.light.pressed === 'false', 'Theme toggle did not switch to light');
  assert(toggleState.dark.theme === 'dark' && toggleState.dark.stored === 'dark' && toggleState.dark.pressed === 'true', 'Theme toggle did not switch back to dark');
  assert(toggleState.light.headerImage.includes('myeongha-header-light-texture-v2.webp') &&
    toggleState.dark.headerImage.includes('myeongha-header-dark-texture-v2.webp'),
    `Shared header must switch approved light and dark paper texture assets: ${JSON.stringify(toggleState)}`);

  const darkSaju = await verifyDarkPage(client, origin, '/reading.html', '#saju-empty', { artifactSuffix: '-dark-saju' });
  const darkSajuBackdrop = await client.evaluate(`(() => ({ main: getComputedStyle(document.querySelector('.gm-saju-main')).backgroundImage,
    panel: getComputedStyle(document.querySelector('#saju-empty')).backgroundImage }))()`);
  assert(darkSajuBackdrop.main.includes('saju-empty-dark.avif') && darkSajuBackdrop.panel === 'none', `Dark Saju artwork must be full-bleed: ${JSON.stringify(darkSajuBackdrop)}`);
  const darkReading = await verifyDarkPage(client, origin, '/reading-detail.html?scope=year', '.reading-route-state', { artifactSuffix: '-dark-reading-detail' });
  const darkChatHub = await verifyDarkPage(client, origin, '/chat-hub.html', '.conversation-people .chat-person-card', { artifactSuffix: '-dark-chat-hub' });
  const darkChatRoom = await verifyDarkPage(client, origin, '/chat.html', '.conversation-chat-panel', { artifactSuffix: '-dark-chat-room' });
  await navigate(client, origin, '/chat.html?character=seyeon', '.conversation-chat-panel');
  let darkSeyeonAvatar = null;
  for (let retry = 0; retry < 30; retry++) {
    darkSeyeonAvatar = await client.evaluate(`(() => {
      const avatar = document.querySelector('.conversation-message-avatar[data-character="seyeon"]');
      if (!avatar) return null;
      const style = getComputedStyle(avatar);
      return { theme: document.documentElement.dataset.theme, image: style.backgroundImage,
        size: style.backgroundSize, position: style.backgroundPosition, repeat: style.backgroundRepeat };
    })()`);
    if (darkSeyeonAvatar) break;
    await sleep(100);
  }
  assert(darkSeyeonAvatar?.theme === 'dark' && darkSeyeonAvatar.image.includes('seyeon-portrait-v2.webp')
    && darkSeyeonAvatar.size === 'cover' && darkSeyeonAvatar.repeat === 'no-repeat',
    `Dark Seyeon chat avatar must match the light portrait cover crop: ${JSON.stringify(darkSeyeonAvatar)}`);
  const darkRecords = await verifyDarkPage(client, origin, '/records.html', '.records-main');
  const darkMy = await verifyDarkPage(client, origin, '/my.html', '.my-main');

  await client.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const darkMobileHome = await verifyDarkPage(client, origin, '/hall.html', '.mhx-hero', { artifactSuffix: '-dark-home-mobile' });
  const darkMobileSaju = await verifyDarkPage(client, origin, '/reading.html', '#saju-empty', { artifactSuffix: '-dark-saju-mobile' });
  const darkMobileSajuBackdrop = await client.evaluate(`(() => ({ main: getComputedStyle(document.querySelector('.gm-saju-main')).backgroundImage,
    panel: getComputedStyle(document.querySelector('#saju-empty')).backgroundImage }))()`);
  assert(darkMobileSajuBackdrop.main.includes('saju-empty-dark.avif') && darkMobileSajuBackdrop.panel === 'none', `Dark mobile Saju artwork must be full-bleed: ${JSON.stringify(darkMobileSajuBackdrop)}`);
  const darkMobileChat = await verifyDarkPage(client, origin, '/chat.html', '.conversation-chat-panel', { toggle: false, artifactSuffix: '-dark-chat-room-mobile' });
  const mobileChatState = await client.evaluate(`(() => ({
    theme: document.documentElement.dataset.theme,
    width: innerWidth,
    overflow: document.documentElement.scrollWidth - innerWidth,
    roomHeaderAbsent: document.querySelector('.conversation-room-header') === null,
    chatPanelVisible: (() => {
      const el = document.querySelector('.conversation-chat-panel');
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none';
    })(),
  }))()`);
  assert(mobileChatState.theme === 'dark' && mobileChatState.width === 390, 'Dark mobile Conversation theme did not persist');
  assert(mobileChatState.overflow <= 2, `Dark mobile Conversation horizontal overflow: ${mobileChatState.overflow}px`);
  assert(mobileChatState.roomHeaderAbsent && mobileChatState.chatPanelVisible, 'Dark mobile Conversation room kept duplicate subheader or lost the chat panel');

  console.log(JSON.stringify({
    status: 'MyeongHa_WEB_BROWSER_RENDER_PASS',
    home: hallState,
    saju: sajuState,
    mobileSaju,
    reading: readingState,
    readingRoutes: { career: careerReading, money: moneyReading, invalid: invalidReading },
    dark: { home: darkHome, saju: darkSaju, reading: darkReading, chatHub: darkChatHub, chatRoom: darkChatRoom, records: darkRecords, my: darkMy, mobileHome: darkMobileHome, mobileSaju: darkMobileSaju, mobileChat: darkMobileChat },
  }));
} catch (error) {
  if (client) { try { await artifact(client, '-failure'); } catch {} }
  if (chromeError.trim()) console.error(chromeError.trim());
  throw error;
} finally {
  client?.close();
  if (chrome.exitCode === null) {
    const exited = new Promise((done) => chrome.once('exit', done));
    chrome.kill('SIGTERM');
    await Promise.race([exited, sleep(2_000)]);
  }
  await new Promise((done) => server.close(done));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
