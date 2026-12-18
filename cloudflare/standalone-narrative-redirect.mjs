export function standaloneNarrativeRedirectV1(request, url) {
  if (!['GET','HEAD'].includes(request.method)) return null;
  const canonical = url.pathname.toLowerCase().replace(/\/+$/u, '');
  if (!['/narrative','/narrative.html'].includes(canonical)) return null;
  const view = url.searchParams.get('view');
  // Exact legacy bookmarks still use the existing reader's entitlement checks.
  if (url.pathname === '/narrative.html' && (view === 'library' || (view === 'reader' && url.searchParams.get('reading')))) return null;
  return new Response(null,{status:302,headers:{Location:'/reading.html#saju-design-products-title','Cache-Control':'no-store'}});
}
