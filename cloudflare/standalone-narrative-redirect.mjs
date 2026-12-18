export function standaloneNarrativeRedirectV1(request, url) {
  if (!['GET','HEAD'].includes(request.method)) return null;
  const canonical = url.pathname.toLowerCase().replace(/\/+$/u, '');
  if (!['/narrative','/narrative.html'].includes(canonical)) return null;
  // Retire only the separate shop; existing reader bookmarks still use the
  // regular reading page and its existing ownership checks.
  const view = url.searchParams.get('view');
  let location='/reading.html#saju-design-products-title';
  if (view === 'library') {
    location='/records.html?view=library';
  } else if (view === 'reader' && url.searchParams.get('reading')) {
    const params=new URLSearchParams({view:'reader'});
    for(const name of ['product','specialty','reading','chapter']){
      const value=url.searchParams.get(name);
      if(value)params.set(name,value);
    }
    location='/reading-detail.html?'+params.toString();
  }
  return new Response(null,{status:302,headers:{Location:location,'Cache-Control':'no-store'}});
}
