// Temporary direct-only experience. Shares the normal Saju UI and preview runtime.
const pages = new Map([
  ['/reading-trial.html', '/reading.html'],
  ['/reading-trial-detail.html', '/reading-detail.html'],
]);
export async function serveSajuTrialRoute(request, { asset, api }) {
  const url = new URL(request.url);
  const source = pages.get(url.pathname);
  if (source) {
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, {status:405, headers:{Allow:'GET, HEAD'}});
    url.pathname = source;
    const response = await asset(new Request(url, request));
    const headers = new Headers(response.headers);
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    headers.set('Cache-Control', 'no-store');
    return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
  }
  if (url.pathname !== '/api/saju/trial/reading') return null;
  if (request.method !== 'POST' || url.search) return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
  // Use the existing identity, birth-profile, producer, and emergency checks.
  url.pathname = '/api/me/saju/preview-reading';
  return api(new Request(url, request));
}
