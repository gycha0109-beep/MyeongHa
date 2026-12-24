// Removable direct-only experience. Reuses the existing official order and reader.
const pages = new Map([
  ['/reading-trial.html', '/reading.html'],
  ['/reading-trial-detail.html', '/reading-detail.html'],
  ['/records-trial.html', '/records.html'],
]);
const trialCookie='__Secure-myeongha-trial-v1';
const usableKey=key=>typeof key==='string'&&/^[a-f0-9]{64}$/u.test(key);
function hasTrialCookie(request,key){
  return (request.headers.get('Cookie')??'').split(';').some(part=>part.trim()===trialCookie+'='+key);
}
export async function serveSajuTrialRoute(request, { asset, api, accessKey }) {
  const url = new URL(request.url);
  const source = pages.get(url.pathname);
  if (source) {
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, {status:405, headers:{Allow:'GET, HEAD'}});
    const admit=request.method==='GET'&&usableKey(accessKey)&&url.searchParams.get('access')===accessKey;
    url.pathname = source;
    url.searchParams.delete('access');
    const response = await asset(new Request(url, request));
    const headers = new Headers(response.headers);
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    headers.set('Cache-Control', 'no-store');
    headers.set('Referrer-Policy', 'no-referrer');
    if(admit&&response.ok)headers.append('Set-Cookie',`${trialCookie}=${accessKey}; Path=/api/saju/trial/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`);
    return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
  }
  if (!url.pathname.startsWith('/api/saju/trial/')) return null;
  // The direct link carries its own access token. No invite entry form or special account.
  // The existing member identity still owns the order; the key only admits the trial route.
  if(!usableKey(accessKey)||(request.headers.get('X-Myeongha-Trial-Key')!==accessKey&&!hasTrialCookie(request,accessKey)))
    return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
  const name=url.pathname.slice('/api/saju/trial/'.length);
  const read=/^member-order\/[a-f0-9-]{36}(?:\/pdf)?$/u.test(name);
  const valid=((name==='catalog'||name==='member-orders')&&request.method==='GET')||(name==='checkout'&&request.method==='POST')||(read&&request.method==='GET');
  if (!valid || url.search) return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
  url.pathname = '/api/saju/narrative/'+name;
  return await api(new Request(url, request)) ?? new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
}
