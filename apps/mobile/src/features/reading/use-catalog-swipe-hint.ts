import {File,Paths} from 'expo-file-system';
import {AccessibilityInfo,Animated,AppState,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {useCallback,useRef,type RefObject} from 'react';
import {createSwipeHintClaim,SWIPE_NUDGE_MARKER,TUTORIAL_NUDGE_MARKER,visibleCarousel,type WindowRect} from './mobile-carousel-hint';

const marker = (name=SWIPE_NUDGE_MARKER) => new File(Paths.document,name);
const claim = createSwipeHintClaim({
 exists:() => marker().exists,
 save:() => {const file=marker();file.create({overwrite:false});file.write('1');},
});

const guidedClaim=createSwipeHintClaim({exists:()=>marker(TUTORIAL_NUDGE_MARKER).exists,save:()=>{const file=marker(TUTORIAL_NUDGE_MARKER);file.create({overwrite:false});file.write('1');}});

const measure = (view:View|null):Promise<WindowRect|null>=>new Promise(resolve=>{
 if(!view){resolve(null);return;}
 view.measureInWindow((x,y,width,height)=>resolve({x,y,width,height}));
});

export function useCatalogSwipeHint(carouselRef:RefObject<View|null>,viewportRef:RefObject<View|null>|undefined,interactionRef:RefObject<(()=>void)|null>|undefined,enabled:boolean,guided=false){
 const shift = useRef(new Animated.Value(0)).current;
 const animation=useRef<Animated.CompositeAnimation|null>(null);
 const automaticConsumed=useRef(false),guidedConsumed=useRef(false);
 const consumed=guided?guidedConsumed:automaticConsumed;
 const takeClaim=useCallback(()=>{if(!guided)return claim();automaticConsumed.current=true;claim();return guidedClaim();},[guided]);
 const lastParentMotion=useRef(0);
 const stop = useCallback(()=>{
  animation.current?.stop();
  animation.current=null;
  shift.stopAnimation();
  shift.setValue(0);
 },[shift]);
 const interact = useCallback(()=>{
  if(!consumed.current){consumed.current=true;takeClaim();}
  stop();
 },[stop,consumed,takeClaim]);

 useFocusEffect(useCallback(()=>{
  if(consumed.current||!viewportRef||!enabled)return;
  let active=true, checking=false,stable=0,lastY:number|null=null;
  const reset=()=>{stable=0;lastY=null;};
  const onParentMotion=()=>{lastParentMotion.current=Date.now();reset();stop();};
  if(interactionRef)interactionRef.current=onParentMotion;
  const onBackground=AppState.addEventListener('change',state=>{if(state!=='active'){reset();stop();}});
  const check=async()=>{
   if(!active||consumed.current||checking||Date.now()-lastParentMotion.current<400||AppState.currentState!=='active')return;
   checking=true;
   try{
    const [card,viewport]=await Promise.all([measure(carouselRef.current),measure(viewportRef.current)]);
    if(!active||consumed.current||Date.now()-lastParentMotion.current<400||AppState.currentState!=='active')return;
    if(!card||!viewport||!visibleCarousel(card,viewport)){reset();return;}
    // Two stable samples avoid spending the one-time hint while scrolling
    // quickly past the product row.
    stable=lastY!==null&&Math.abs(lastY-card.y)<=2?stable+1:1;lastY=card.y;
    if(stable<2)return;
    const reduceMotion=await AccessibilityInfo.isReduceMotionEnabled().catch(()=>true);
    if(!active||consumed.current||Date.now()-lastParentMotion.current<400||AppState.currentState!=='active')return;
    consumed.current=true;
    if(!takeClaim()||reduceMotion)return;
    const reduceSubscription=AccessibilityInfo.addEventListener('reduceMotionChanged',enabled=>{if(enabled)stop();});
    animation.current=Animated.sequence([
     Animated.timing(shift,{toValue:-24,duration:280,useNativeDriver:true,isInteraction:false}),
     Animated.timing(shift,{toValue:0,duration:350,useNativeDriver:true,isInteraction:false}),
    ]);
    animation.current.start(()=>{reduceSubscription.remove();animation.current=null;shift.setValue(0);});
   }finally{checking=false;}
  };
  const timer=setInterval(()=>{if(consumed.current)clearInterval(timer);else void check();},250);
  void check();
  return()=>{active=false;clearInterval(timer);onBackground.remove();if(interactionRef?.current===onParentMotion)interactionRef.current=null;stop();};
 },[carouselRef,viewportRef,interactionRef,enabled,shift,stop,consumed,takeClaim]));

 return {shift,interact};
}
