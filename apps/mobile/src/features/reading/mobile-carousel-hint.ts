export const SWIPE_NUDGE_MARKER='myeongha-catalog-swipe-v1.seen';
export const TUTORIAL_NUDGE_MARKER='myeongha-saju-tutorial-swipe-v1.seen';

export interface WindowRect {x:number;y:number;width:number;height:number}
export function visibleCarousel(card:WindowRect, viewport:WindowRect):boolean {
 const width=Math.min(card.x+card.width,viewport.x+viewport.width)-Math.max(card.x,viewport.x);
 const height=Math.min(card.y+card.height,viewport.y+viewport.height)-Math.max(card.y,viewport.y);
 return card.width>0&&card.height>0&&viewport.width>0&&viewport.height>0
  && width>=card.width*.8 && height>=Math.min(card.height*.65,160);
}

// Keep the existing card width and height wherever possible, but guarantee a
// peek of the next card on typical phone widths instead of ending flush.
export function carouselCardWidth(width:number,gap=12,nativeWidth=171):number {
 if(!Number.isFinite(width)||width<=0) return nativeWidth;
 const count=Math.max(1,Math.floor(width/(nativeWidth+gap)));
 const desiredCount=width>=340&&count===1?2:count;
 return Math.min(nativeWidth,Math.max(130,Math.floor((width-desiredCount*gap-24)/desiredCount)));
}

export function createSwipeHintClaim(marker:{exists():boolean;save():void}){
 let consumed=false;
 return () => {
  if(consumed)return false;
  consumed=true;
  try {
   if(marker.exists())return false;
   marker.save();
   return true;
  }catch{return false;} // do not repeatedly surprise on storage failure
 };
}
