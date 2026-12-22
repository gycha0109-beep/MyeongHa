// Removable direct-only experience. Reuses the existing official order and reader.
const pages = new Map([
  ['/reading-trial.html', '/reading.html'],
  ['/reading-trial-detail.html', '/reading-detail.html'],
  ['/records-trial.html', '/records.html'],
]);
export async function serveSajuTrialRoute(request, { asset, api, accessKey }) {
  const url = new URL(request.url);
  const source = pages.get(url.pathname);
  if (source) {
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, {status:405, headers:{Allow:'GET, HEAD'}});
    url.pathname = source;
    const response = await asset(new Request(url, request));
    const headers = new Headers(response.headers);
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    headers.set('Cache-Control', 'no-store');
    headers.set('Referrer-Policy', 'no-referrer');
    if(source==='/reading.html')headers.set('Content-Security-Policy',"default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; script-src 'self' https://cdn.portone.io; style-src 'self' 'unsafe-inline'; connect-src 'self' https://checkout-service.prod.iamport.co https://*.portone.io https://*.kcp.co.kr; img-src 'self' data: https:; font-src 'self'; frame-src https:; form-action 'self' https:");
    return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
  }
  if (!url.pathname.startsWith('/api/saju/trial/')) return null;
  // The direct link carries its own access token. No invite entry form or special account.
  // The existing member identity still owns the order; the key only admits the trial route.
  if(typeof accessKey!=='string'||accessKey.length<32||request.headers.get('X-Myeongha-Trial-Key')!==accessKey)
    return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
  const name=url.pathname.slice('/api/saju/trial/'.length);
  const read=/^member-order\/[a-f0-9-]{36}(?:\/pdf)?$/u.test(name);
  const valid=((name==='catalog'||name==='member-orders')&&request.method==='GET')||(['checkout','payment-confirm','payment-retry'].includes(name)&&request.method==='POST')||(read&&request.method==='GET');
  if (!valid || url.search) return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
  url.pathname = '/api/saju/narrative/'+name;
  return await api(new Request(url, request)) ?? new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
}
