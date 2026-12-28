import { existsSync, readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const read=(p:string)=>readFileSync(p,'utf8');

describe('customer frontend held routes',()=>{
  it('removes face and conversation navigation from visible web pages',()=>{
    for(const p of ['hall','reading','reading-detail','my','records','auth','contact']){
      expect(read('apps/web/'+p+'.html')).not.toMatch(/(?:product-nav-link|mobile-nav-link)[^>]*href="(?:face-reading|chat|chat-hub)\.html/);
    }
    expect(existsSync('apps/web/narrative.html')).toBe(false);
    expect(read('apps/web/src/home/HomePage.tsx')).not.toMatch(/href[^\n]*chat(?:-hub)?\.html/);
  });
  it('redirects former entry points without displaying held web content',()=>{
    for(const p of ['face-reading','chat','chat-hub']){
      const html=read('apps/web/'+p+'.html');
      expect(html).toMatch(/<meta http-equiv="refresh" content="0; url=reading\.html"/u);
      expect(html).toMatch(/<body hidden inert style="display:none!important"/u);
      expect(html).not.toMatch(/content="0; url=(?:narrative|chat|face-reading)\.html"/u);
    }
  });
  it('keeps legacy native entry points held while exposing the canonical free chat',()=>{
    expect(read('apps/mobile/src/app/(tabs)/reading/face.tsx')).toContain('return <Redirect href="/reading" />');
    expect(read('apps/mobile/src/app/(tabs)/chat/index.tsx')).toContain('return <NativeFreeChatScreen />');
    expect(read('apps/mobile/src/app/(tabs)/chat/[threadId].tsx')).toContain('return <Redirect href="/chat" />');
    expect(read('apps/mobile/src/app/(tabs)/_layout.tsx')).not.toMatch(/name="chat" options=\{\{ href: null/);
    expect(read('apps/mobile/src/app/(tabs)/_layout.tsx')).toMatch(/name="my" options=\{\{ href: null/);
    expect(read('apps/mobile/src/features/reading/ReadingSubnav.tsx')).not.toContain("key: 'face'");
    expect(read('apps/mobile/src/features/my/MyComponents.tsx')).not.toContain("route: '/chat'");
  });
});
