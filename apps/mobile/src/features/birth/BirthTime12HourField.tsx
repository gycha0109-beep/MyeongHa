import {useEffect,useState} from 'react';
import {Keyboard,Pressable,StyleSheet,Text,useWindowDimensions,View} from 'react-native';
import {type MobileBirthMeridiemV1} from './birth-clock-12hour.js';
import type {MobileUiLocale} from '@/ui/mobile-ui-copy';
import {mobileColors} from '@/ui/mobile-colors';
import {useMobileThemedStyles} from '@/ui/use-mobile-themed-styles';
import {useMobileUiLocale} from '@/ui/mobile-ui-locale';
import {useMobileTheme} from '@/ui/mobile-theme';
import {BirthPickerSheet} from './BirthPickerSheet';
function periodLabelFor(option:MobileBirthMeridiemV1,locale:MobileUiLocale):string{
 if(locale==='ja-JP')return option==='am'?'午前':'午後';
 if(locale==='zh-TW'||locale==='zh-CN')return option==='am'?'上午':'下午';
 if(locale==='en-US')return option==='am'?'AM':'PM';
 return option==='am'?'오전':'오후';
}
const HOURS=Array.from({length:12},(_,index)=>index+1);
const MINUTES=Array.from({length:12},(_,index)=>index*5);
const clockCopy:Record<MobileUiLocale,{title:string;hour:string;minute:string;minus:string;plus:string}> = {
 'ko-KR':{title:'출생시간 선택',hour:'시',minute:'분',minus:'1분 줄이기',plus:'1분 늘리기'},
 'en-US':{title:'Select birth time',hour:'Hour',minute:'Minute',minus:'One minute earlier',plus:'One minute later'},
 'ja-JP':{title:'出生時刻を選択',hour:'時',minute:'分',minus:'1分戻す',plus:'1分進める'},
 'zh-CN':{title:'选择出生时间',hour:'时',minute:'分',minus:'减少一分钟',plus:'增加一分钟'},
 'zh-TW':{title:'選擇出生時間',hour:'時',minute:'分',minus:'減少一分鐘',plus:'增加一分鐘'},
};
const two=(n:number)=>String(n).padStart(2,'0');
export function BirthTime12HourField({meridiem,hour12,minute,disabled,onMeridiemChange,onHourChange,onMinuteChange}:{
 meridiem:MobileBirthMeridiemV1;hour12:string;minute:string;disabled:boolean;
 onMeridiemChange:(value:MobileBirthMeridiemV1)=>void;onHourChange:(value:string)=>void;onMinuteChange:(value:string)=>void;
}){
 const styles=useMobileThemedStyles(staticStyles);const {locale,t}=useMobileUiLocale();const {colors}=useMobileTheme();
 const {width}=useWindowDimensions();
 const [hourModalVisible,setHourModalVisible]=useState(false);
 const [draftPeriod,setDraftPeriod]=useState<MobileBirthMeridiemV1>('am');
 const [draftHour,setDraftHour]=useState(12);
 const [draftMinute,setDraftMinute]=useState(0);
 const [step,setStep]=useState<'hour'|'minute'>('hour');
 useEffect(()=>{if(disabled)setHourModalVisible(false)},[disabled]);
 const copy=clockCopy[locale];
 const periodLabel=periodLabelFor(meridiem,locale);
 const hasTime=Boolean(hour12)&&!disabled;
 const size=Math.min(254,Math.max(210,width-72));
 const radius=size/2-26;
 const dialValues=step==='hour'?HOURS:MINUTES;
 const selectedValue=step==='hour'?draftHour:draftMinute;
 const angle=(step==='hour'?(draftHour%12)*30:draftMinute*6);
 const open=()=>{Keyboard.dismiss();setDraftPeriod(meridiem);setDraftHour(Number(hour12)||12);setDraftMinute(Number(minute)||0);setStep('hour');setHourModalVisible(true);};
 const confirm=()=>{onMeridiemChange(draftPeriod);onHourChange(two(draftHour));onMinuteChange(two(draftMinute));setHourModalVisible(false);};
 return <View style={disabled&&styles.disabled}>
  <Pressable testID="birth-hour-picker" disabled={disabled} accessibilityRole="button" accessibilityLabel={copy.title} accessibilityValue={{text:hasTime?periodLabel+' '+Number(hour12)+':'+two(Number(minute)):'-- : --'}} onPress={open} style={({pressed})=>[styles.inlineClock,pressed&&{opacity:.76}]}>
   <View style={styles.inlineGlyph} accessible={false}>
    <View style={styles.inlineGlyphLong}/><View style={styles.inlineGlyphShort}/>
   </View>
   <View style={styles.inlineReadout}>
    {hasTime&&<Text style={styles.meridiemText}>{periodLabel}</Text>}
    <Text style={[styles.hourValue,{color:hasTime?colors.navy:colors.muted}]}>{hasTime?String(Number(hour12))+' : '+two(Number(minute)):'-- : --'}</Text>
   </View>
   <Text style={styles.chevron}>›</Text>
  </Pressable>
  <BirthPickerSheet visible={hourModalVisible&&!disabled} onClose={()=>setHourModalVisible(false)} title={copy.title} closeAccessibilityLabel={t('닫기')}>
   <View style={styles.periodRow}>{(['am','pm'] as const).map(option=><Pressable key={option} accessibilityRole="radio" accessibilityState={{selected:draftPeriod===option}} onPress={()=>setDraftPeriod(option)} style={[styles.periodOption,draftPeriod===option&&styles.active]}><Text style={[styles.periodText,draftPeriod===option&&styles.activeText]}>{periodLabelFor(option,locale)}</Text></Pressable>)}</View>
   <View style={styles.readout}>
    <Pressable accessibilityRole="button" accessibilityState={{selected:step==='hour'}} onPress={()=>setStep('hour')} style={[styles.readoutPart,step==='hour'&&styles.readoutActive]}><Text style={styles.unit}>{copy.hour}</Text><Text style={styles.readoutNumber}>{draftHour}</Text></Pressable>
    <Text style={styles.readoutColon}>:</Text>
    <Pressable accessibilityRole="button" accessibilityState={{selected:step==='minute'}} onPress={()=>setStep('minute')} style={[styles.readoutPart,step==='minute'&&styles.readoutActive]}><Text style={styles.unit}>{copy.minute}</Text><Text style={styles.readoutNumber}>{two(draftMinute)}</Text></Pressable>
   </View>
   <View style={[styles.dial,{width:size,height:size,borderRadius:size/2}]}>
    <View pointerEvents="none" style={[styles.handPivot,{width:radius*2,height:radius*2,left:size/2-radius,top:size/2-radius,transform:[{rotate:angle+'deg'}]}]}><View style={[styles.hand,{height:radius-17,left:radius-1,top:17}]}/></View>
    <View pointerEvents="none" style={[styles.centerDot,{left:size/2-4,top:size/2-4}]}/>
    {step==='minute'&&Array.from({length:60},(_,i)=>{const a=i*Math.PI/30;return <View pointerEvents="none" key={'tick-'+i} style={[styles.tick,{left:size/2+Math.sin(a)*(size/2-6)-1,top:size/2-Math.cos(a)*(size/2-6)-1}]}/>})}
    {dialValues.map(value=>{const a=(step==='hour'?value%12:value/5)*Math.PI/6;const selected=value===selectedValue;return <Pressable key={value} testID={step==='hour'?'birth-hour-option-'+value:'birth-minute-option-'+value} accessibilityRole="button" accessibilityLabel={step==='hour'?String(value):two(value)} accessibilityState={{selected}} onPress={()=>{if(step==='hour'){setDraftHour(value);setStep('minute')}else setDraftMinute(value)}} style={[styles.dialNumber,{left:size/2+Math.sin(a)*radius-20,top:size/2-Math.cos(a)*radius-20},selected&&styles.active]}><Text style={[styles.dialNumberText,selected&&styles.activeText]}>{step==='hour'?value:two(value)}</Text></Pressable>})}
   </View>
   {step==='minute'&&<View style={styles.minuteStepper}>
    <Pressable accessibilityRole="button" accessibilityLabel={copy.minus} onPress={()=>setDraftMinute(v=>(v+59)%60)} style={styles.stepperButton}><Text style={styles.stepperSymbol}>−</Text></Pressable>
    <Text style={styles.stepperValue}>{two(draftMinute)} {copy.minute}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={copy.plus} onPress={()=>setDraftMinute(v=>(v+1)%60)} style={styles.stepperButton}><Text style={styles.stepperSymbol}>+</Text></Pressable>
   </View>}
   <Pressable accessibilityRole="button" onPress={confirm} style={styles.confirm}><Text style={styles.confirmText}>{t('확인')}</Text></Pressable>
  </BirthPickerSheet>
 </View>
}
const staticStyles=StyleSheet.create({
 inlineClock:{flexDirection:'row',alignItems:'center',justifyContent:'flex-start',minWidth:137,gap:8,borderWidth:1,borderColor:mobileColors.gold,backgroundColor:mobileColors.canvas,borderRadius:10,paddingHorizontal:11,minHeight:46},
 inlineGlyph:{width:19,height:19,borderRadius:10,borderWidth:1.5,borderColor:mobileColors.gold,position:'relative'},
 inlineGlyphLong:{position:'absolute',left:7,top:3,width:1.5,height:6,borderRadius:1,backgroundColor:mobileColors.gold},
 inlineGlyphShort:{position:'absolute',left:7,top:8,width:5,height:1.5,borderRadius:1,backgroundColor:mobileColors.gold},
 inlineReadout:{flexGrow:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5},
 hourValue:{color:mobileColors.navy,fontSize:16,fontWeight:'700',fontVariant:['tabular-nums']},
 meridiemText:{color:mobileColors.muted,fontSize:12,fontWeight:'600'},
 chevron:{color:mobileColors.gold,fontSize:21,fontWeight:'600',marginLeft:2},
 disabled:{opacity:0.52},
 periodRow:{flexDirection:'row',gap:4,padding:4,borderWidth:StyleSheet.hairlineWidth,borderColor:mobileColors.border,borderRadius:11,backgroundColor:mobileColors.surface},
 periodOption:{flex:1,minHeight:40,borderRadius:8,alignItems:'center',justifyContent:'center'},
 periodText:{color:mobileColors.muted,fontSize:15,fontWeight:'600'},
 active:{backgroundColor:mobileColors.navy},
 activeText:{color:mobileColors.surface,fontWeight:'800'},
 readout:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:14},
 readoutPart:{minWidth:75,paddingHorizontal:14,paddingVertical:5,borderRadius:8,alignItems:'center',borderWidth:1,borderColor:'transparent'},
 readoutActive:{borderColor:mobileColors.gold,backgroundColor:mobileColors.surface},
 unit:{color:mobileColors.muted,fontSize:11,fontWeight:'600'},
 readoutNumber:{color:mobileColors.ink,fontSize:28,fontWeight:'700',fontVariant:['tabular-nums']},
 readoutColon:{color:mobileColors.muted,fontSize:26,fontWeight:'600',paddingTop:10},
 dial:{alignSelf:'center',backgroundColor:mobileColors.surface,borderWidth:StyleSheet.hairlineWidth,borderColor:mobileColors.border,position:'relative'},
 dialNumber:{position:'absolute',width:40,height:40,borderRadius:20,alignItems:'center',justifyContent:'center'},
 dialNumberText:{color:mobileColors.ink,fontSize:16,fontWeight:'700'},
 handPivot:{position:'absolute'},
 hand:{position:'absolute',width:2,backgroundColor:mobileColors.gold,borderRadius:1},
 centerDot:{position:'absolute',width:8,height:8,borderRadius:4,backgroundColor:mobileColors.gold},
 tick:{position:'absolute',width:2,height:2,borderRadius:1,backgroundColor:mobileColors.border},
 minuteStepper:{alignItems:'center',justifyContent:'center',flexDirection:'row',gap:12},
 stepperButton:{width:42,height:38,borderWidth:StyleSheet.hairlineWidth,borderRadius:8,borderColor:mobileColors.border,alignItems:'center',justifyContent:'center'},
 stepperSymbol:{color:mobileColors.navy,fontSize:20,fontWeight:'700'},
 stepperValue:{fontSize:15,fontWeight:'700',color:mobileColors.ink,minWidth:60,textAlign:'center'},
 confirm:{height:49,borderRadius:7,alignItems:'center',justifyContent:'center',backgroundColor:mobileColors.navy},
 confirmText:{color:mobileColors.surface,fontSize:15,fontWeight:'700'}
});
