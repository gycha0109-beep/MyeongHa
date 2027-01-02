import {useCallback,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {AccessibilityInfo,Animated,Easing,Modal,Platform,StyleSheet,type ModalProps} from 'react-native';
import {subscribeMobileSubjectCredentialChangesV1} from '@/core/session/mobile-subject-credential-changes';

type Props=ModalProps&{nativeFadeOnly?:boolean;retainOnClose?:boolean};
export const MOBILE_MODAL_FADE_MS=220;
export function useMobileReducedMotion(){
 const [reduced,setReduced]=useState(true);
 useEffect(()=>{let active=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(active)setReduced(v)}).catch(()=>{});const s=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{active=false;s.remove()}},[]);
 return reduced;
}

export function MobileFadeModal({visible=true,nativeFadeOnly=false,retainOnClose=false,animationType,presentationStyle,children,onShow,onRequestClose,...props}:Props){
 const reduced=useMobileReducedMotion();
 const custom=Platform.OS==='android'&&!nativeFadeOnly;
 const opacity=useRef(new Animated.Value(0)).current;
 const showing=useRef(false),requested=useRef(visible),epoch=useRef(0),last=useRef<ReactNode>(null);
 const [presented,setPresented]=useState(visible),[interactive,setInteractive]=useState(false);
 requested.current=visible;
 const animate=useCallback((open:boolean)=>{
  const n=++epoch.current;
  opacity.stopAnimation();
  setInteractive(false);
  const done=()=>{if(n!==epoch.current||requested.current!==open)return;if(open)setInteractive(true);else{showing.current=false;last.current=null;setPresented(false);}};
  if(reduced){opacity.setValue(open?1:0);done();return;}
  Animated.timing(opacity,{toValue:open?1:0,duration:MOBILE_MODAL_FADE_MS,easing:Easing.inOut(Easing.cubic),useNativeDriver:true,isInteraction:false}).start(({finished})=>{if(finished)done()});
 },[opacity,reduced]);
 useLayoutEffect(()=>{
  if(!custom)return;
  if(visible){
   last.current=children;
   setPresented(true);
   if(showing.current)animate(true);
  }else if(showing.current){animate(false);}
  else{last.current=null;setPresented(false);}
 },[custom,visible,animate]);
 useLayoutEffect(()=>{if(custom&&visible)last.current=children},[custom,visible,children]);
 useEffect(()=>()=>{epoch.current++;opacity.stopAnimation();last.current=null},[opacity]);
 useEffect(()=>subscribeMobileSubjectCredentialChangesV1(()=>{
  if(!custom||!retainOnClose)return;
  // A credential change invalidates any retained presentation immediately.
  last.current=null;if(!requested.current){epoch.current++;opacity.stopAnimation();showing.current=false;setInteractive(false);setPresented(false);}
 }),[custom,opacity,retainOnClose]);
 if(!custom)return <Modal {...props} presentationStyle={presentationStyle} visible={visible} animationType={reduced?'none':Platform.OS==='android'?'fade':animationType??'fade'} onShow={onShow} onRequestClose={onRequestClose}>{children}</Modal>;
 return <Modal {...props} presentationStyle="overFullScreen" transparent visible={visible||presented} animationType="none" onShow={event=>{
   showing.current=true;
   if(requested.current)animate(true);else animate(false);
   onShow?.(event);
  }} onRequestClose={event=>{if(requested.current)onRequestClose?.(event)}}>
   <Animated.View style={[styles.surface,{opacity}]} pointerEvents={visible&&interactive?'auto':'none'} accessibilityViewIsModal importantForAccessibility={visible&&interactive?'auto':'no-hide-descendants'}>
    {visible||!retainOnClose?children:last.current}
   </Animated.View>
 </Modal>;
}
const styles=StyleSheet.create({surface:{flex:1}});
