import {createContext,useContext,useMemo,useRef,useState,type ReactNode,type Dispatch,type SetStateAction} from 'react';
import {StyleSheet,View,type LayoutRectangle} from 'react-native';
type GuideLayer={setOverlay:Dispatch<SetStateAction<ReactNode>>;frame:LayoutRectangle|null};
const Context=createContext<GuideLayer|null>(null);
export function MobileChatGuideHost({children}:{children:ReactNode}){
 const ref=useRef<View>(null),[frame,setFrame]=useState<LayoutRectangle|null>(null),[overlay,setOverlay]=useState<ReactNode>(null);
 const context=useMemo(()=>({setOverlay,frame}),[frame]);
 return <Context.Provider value={context}><View ref={ref} style={s.root} onLayout={()=>ref.current?.measureInWindow((x,y,width,height)=>setFrame({x,y,width,height}))}>{children}<View pointerEvents="box-none" style={s.layer}>{overlay}</View></View></Context.Provider>;
}
export function useMobileChatGuideLayer(){return useContext(Context)}
const s=StyleSheet.create({root:{flex:1},layer:{position:'absolute',left:0,right:0,top:0,bottom:0,zIndex:100,elevation:10}});
