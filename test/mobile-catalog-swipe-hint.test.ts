import {describe,it,expect} from 'vitest';
import {createSwipeHintClaim,carouselCardWidth,visibleCarousel} from '../apps/mobile/src/features/reading/mobile-carousel-hint.js';
import {readFile} from 'node:fs/promises';

describe('native catalog first-use swipe hint',()=>{
 it('waits until a significant part of the row is truly visible',()=>{
  const viewport={x:0,y:90,width:390,height:700};
  const row={x:20,y:500,width:350,height:250};
  expect(visibleCarousel(row,viewport)).toBe(true);
  expect(visibleCarousel({...row,y:800},viewport)).toBe(false);
  expect(visibleCarousel({...row,y:700},viewport)).toBe(false);
  expect(visibleCarousel({...row,x:380},viewport)).toBe(false);
 });
 it('claims only once in one app and in a new app session using same marker',()=>{
  let persisted=false,saves=0;
  const options={exists:()=>persisted,save:()=>{saves++;persisted=true;}};
  const claim=createSwipeHintClaim(options);
  expect(claim()).toBe(true);
  expect(claim()).toBe(false);
  expect(createSwipeHintClaim(options)()).toBe(false);
  expect(saves).toBe(1);
 });
 it('fails closed on storage errors',()=>{
  const claim=createSwipeHintClaim({exists:()=>false,save:()=>{throw Error('write failed');}});
  expect(claim()).toBe(false);
  expect(claim()).toBe(false);
 });
 it('keeps a partial next-card cue across typical widths',()=>{
  for(const width of [280,320,340,350,360,390,430,600,768]){
   const card=carouselCardWidth(width);
   const full=Math.floor((width+12)/(card+12));
   expect(card).toBeLessThanOrEqual(171);
   expect(width-full*(card+12)).toBeGreaterThanOrEqual(24);
  }
 });
 it('uses real viewport, reduce motion, touch and scroll cancellation',async()=>{
  const [hook,catalog,screen]=await Promise.all([
   readFile(new URL('../apps/mobile/src/features/reading/use-catalog-swipe-hint.ts',import.meta.url),'utf8'),
   readFile(new URL('../apps/mobile/src/features/reading/MobileEditorialCatalog.tsx',import.meta.url),'utf8'),
   readFile(new URL('../apps/mobile/src/ui/MobileScreen.tsx',import.meta.url),'utf8'),
  ]);
  expect(hook).toContain('measureInWindow');
  expect(hook).toContain('isReduceMotionEnabled');
  expect(hook).toContain('AppState.currentState');
  expect(hook).toContain('stopAnimation');
  expect(catalog).toContain('onTouchStart={hint.interact}');
  expect(catalog).toContain('onScrollBeginDrag={hint.interact}');
  expect(screen).toContain('onScrollBeginDrag={onViewportScroll}');
 });
});
