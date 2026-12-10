import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const read=(p:string)=>readFileSync(p,'utf8');

describe('customer frontend held routes',()=>{
  it('removes face and conversation navigation from visible web pages',()=>{
    for(const p of ['hall','reading','reading-detail','narrative','my','records','auth','contact']){
      expect(read('apps/web/'+p+'.html')).not.toMatch(/(?:product-nav-link|mobile-nav-link)[^>]*href="(?:face-reading|chat|chat-hub)\.html/);
    }
    expect(read('apps/web/src/home/HomePage.tsx')).not.toMatch(/href[^\n]*chat(?:-hub)?\.html/);
  });
  it('redirects former entry points without displaying held web content',()=>{
    for(const [p,dest] of [['face-reading','reading'],['chat','narrative'],['chat-hub','narrative']]){
      const html=read('apps/web/'+p+'.html');
      expect(html).toContain('content="0; url='+dest+'.html"');
      expect(html).toContain('<body hidden inert');
    }
  });
  it('keeps native entry points held and removes visible links',()=>{
    expect(read('apps/mobile/src/app/(tabs)/reading/face.tsx')).toContain('return <Redirect href="/reading" />');
    expect(read('apps/mobile/src/app/(tabs)/chat/index.tsx')).toContain('return <Redirect href="/narrative" />');
    expect(read('apps/mobile/src/app/(tabs)/chat/[threadId].tsx')).toContain('return <Redirect href="/narrative" />');
    expect(read('apps/mobile/src/app/(tabs)/_layout.tsx')).toMatch(/name="chat" options=\{\{ href: null/);
    expect(read('apps/mobile/src/features/reading/ReadingSubnav.tsx')).not.toContain("key: 'face'");
    expect(read('apps/mobile/src/features/my/MyComponents.tsx')).not.toContain("route: '/chat'");
  });
});
