/** Keep touch scrolling native. Mouse drag and edge dwell supplement, rather
 * than replace, real links, keyboard navigation, and trackpad scrolling. */
export function bindHomeCarousel(track:HTMLElement):()=>void {
  let drag:{id:number;x:number;left:number;moved:boolean}|null=null;
  let blockedClick=false;
  let frame=0, speed=0, lastFrame=0;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');

  function stopHover(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;speed=0;lastFrame=0;
    track.removeAttribute('data-edge-scroll');
  }
  function tick(time:number){
    if(!speed||drag||reduced.matches){stopHover();return;}
    const dt=lastFrame?Math.min(50,time-lastFrame):16;
    lastFrame=time;
    const before=track.scrollLeft;
    // A fractional speed accumulator is not necessary at 40–95px/s, but
    // use an integer pixel floor so low rates also work on integer CSSOMs.
    track.scrollLeft+=Math.sign(speed)*Math.max(1,Math.round(Math.abs(speed)*dt/1000));
    if((speed<0&&track.scrollLeft<=0)||(speed>0&&track.scrollLeft>=track.scrollWidth-track.clientWidth-1)||track.scrollLeft===before){stopHover();return;}
    frame=requestAnimationFrame(tick);
  }
  function hoverAt(clientX:number){
    if(reduced.matches||drag)return;
    const rect=track.getBoundingClientRect(),edge=Math.min(64,rect.width*.12),x=clientX-rect.left;
    const direction=x>=0&&x<edge?-1:x<=rect.width&&x>rect.width-edge?1:0;
    if(!direction||(direction<0&&track.scrollLeft<=1)||(direction>0&&track.scrollLeft>=track.scrollWidth-track.clientWidth-1)){stopHover();return;}
    const depth=direction<0?1-x/edge:1-(rect.width-x)/edge;
    speed=direction*(38+56*depth);
    if(!frame){track.setAttribute('data-edge-scroll','');frame=requestAnimationFrame(tick);}
  }
  function down(e:PointerEvent){
    if(!drag)blockedClick=false;
    if(e.pointerType!=='mouse'||e.button!==0||!e.isPrimary||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    stopHover();blockedClick=false;drag={id:e.pointerId,x:e.clientX,left:track.scrollLeft,moved:false};
  }
  function move(e:PointerEvent){
    if(e.pointerType!=='mouse')return;
    if(drag){
      if(e.pointerId!==drag.id)return;
      if(!(e.buttons&1)){end(e);return;}
      const dx=e.clientX-drag.x;
      if(!drag.moved&&Math.abs(dx)>=6){
        drag.moved=true;track.setAttribute('data-dragging','');
        try{track.setPointerCapture(e.pointerId);}catch{/* pointer may leave before capture */}
      }
      if(drag.moved){e.preventDefault();track.scrollLeft=drag.left-dx;}
      return;
    }
    if(e.buttons===0)hoverAt(e.clientX);
  }
  function end(e?:PointerEvent){
    if(!drag||(e&&e.pointerId!==drag.id))return;
    blockedClick=drag.moved;
    const id=drag.id;drag=null;track.removeAttribute('data-dragging');
    try{if(track.hasPointerCapture(id))track.releasePointerCapture(id);}catch{/* already released */}
  }
  function click(e:MouseEvent){
    if(blockedClick&&e.detail!==0){e.preventDefault();e.stopPropagation();blockedClick=false;}
  }
  function cancel(){end();stopHover();}
  function leave(){if(!drag?.moved){end();stopHover();}}
  function key(e:KeyboardEvent){
    const card=track.querySelector<HTMLElement>('.mhx-topic');
    if(!card||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();stopHover();
    const step=card.getBoundingClientRect().width+14,behavior=reduced.matches?'instant':'smooth';
    if(e.key==='Home'||e.key==='End')track.scrollTo({left:e.key==='Home'?0:track.scrollWidth,behavior});
    else track.scrollBy({left:e.key==='ArrowLeft'?-step:step,behavior});
  }
  const noDrag=(e:DragEvent)=>e.preventDefault();
  const wheel=()=>stopHover();
  track.addEventListener('pointerdown',down);
  track.addEventListener('pointermove',move,{passive:false});
  track.addEventListener('pointerleave',leave);
  track.addEventListener('pointercancel',end);
  track.addEventListener('lostpointercapture',end);
  track.addEventListener('click',click,true);
  track.addEventListener('dragstart',noDrag);
  track.addEventListener('keydown',key);
  track.addEventListener('wheel',wheel,{passive:true});
  window.addEventListener('pointerup',end);
  window.addEventListener('blur',cancel);
  reduced.addEventListener('change',stopHover);
  return()=>{
    cancel();track.removeEventListener('pointerdown',down);track.removeEventListener('pointermove',move);track.removeEventListener('pointerleave',leave);track.removeEventListener('pointercancel',end);
    track.removeEventListener('lostpointercapture',end);track.removeEventListener('click',click,true);track.removeEventListener('dragstart',noDrag);track.removeEventListener('keydown',key);track.removeEventListener('wheel',wheel);
    window.removeEventListener('pointerup',end);window.removeEventListener('blur',cancel);reduced.removeEventListener('change',stopHover);
  };
}
