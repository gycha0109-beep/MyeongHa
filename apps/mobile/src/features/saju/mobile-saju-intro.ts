export const SAJU_FIRST_VISIT_MARKER='myeongha-saju-first-visit-v1.seen';
export const SAJU_HOME_INTRO='home';

export function createSajuIntroGate(marker:{exists():boolean;save():void}){
 let open=false,finished=false;
 return {
  begin(entry:unknown){
   if(entry!==SAJU_HOME_INTRO||open||finished)return false;
   try{if(marker.exists()){finished=true;return false;}}catch{finished=true;return false;}
   open=true;return true;
  },
  dismiss(){
   if(!open||finished)return false;
   open=false;finished=true;
   try{if(!marker.exists())marker.save();}catch{/* suppress repeat within this session */}
   return true;
  },
 };
}

export function tutorialScrollTarget(y:number){return Number.isFinite(y)?Math.max(0,y-12):0;}
