import {useCallback,useRef,useState} from 'react';
import {AppState,Pressable,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {nativeMobileRuntimeV1 as runtime} from '@/core/runtime/native-mobile-runtime';
import {subscribeMobileSubjectCredentialChangesV1} from '@/core/session/mobile-subject-credential-changes';
import {useMobileTheme} from '@/ui/mobile-theme';
import {useMobileUiLocale} from '@/ui/mobile-ui-locale';
import {syncedMobileCopy} from '@/ui/mobile-synced-copy';
import {SAJU_EDITORIAL_PRODUCTS_V2} from '../../../../../packages/domain/src/saju-editorial-products-v2';
type Row=Record<string,unknown>;
type History={purchases:Row[];passes:Row[];credits:Row[];events:Row[];usage:Row[];hasMore:boolean};
function obj(x:unknown):x is Row{return !!x&&typeof x==='object'&&!Array.isArray(x)}
export function parseMobileCommerceHistory(x:unknown):History{
 if(!obj(x)||typeof x.hasMore!=='boolean')throw Error('INVALID_COMMERCE_HISTORY');
 const arrays=['purchases','passes','credits','events','usage'] as const;
 const entries=arrays.map(k=>{const rows=x[k];if(!Array.isArray(rows)||!rows.every(obj))throw Error('INVALID_COMMERCE_HISTORY');return [k,rows]});
 return {...Object.fromEntries(entries),hasMore:x.hasMore} as History;
}
export function MobileCommerceHistory({receiptsOnly=false}:{receiptsOnly?:boolean}){
 const {colors}=useMobileTheme();const {locale}=useMobileUiLocale();const t=(s:string)=>syncedMobileCopy(s,locale);
 const [mode,setMode]=useState<'orders'|'passes'|null>(null),[data,setData]=useState<History|null>(null),[error,setError]=useState(false),[loading,setLoading]=useState(false);
 const epoch=useRef(0),focus=useRef(false);
 const clear=useCallback(()=>{epoch.current++;setData(null);setMode(null);setError(false);setLoading(false)},[]);
 useFocusEffect(useCallback(()=>{focus.current=true;const unsub=subscribeMobileSubjectCredentialChangesV1(clear);const app=AppState.addEventListener('change',s=>{if(s!=='active')clear()});return()=>{focus.current=false;unsub();app.remove();clear()}},[clear]));
 const load=async(next:'orders'|'passes')=>{const n=++epoch.current;setMode(next);setData(null);setError(false);setLoading(true);try{
  const owner=(await runtime.memberSession.read())?.user.id;if(!owner)throw Error('MEMBER_REQUIRED');
  const response=await runtime.memberSession.withMemberBearer(bearer=>runtime.apiClient.requestData({method:'GET',path:'/api/me/commerce-history',bearer}));
  if(focus.current&&n===epoch.current&&(await runtime.memberSession.read())?.user.id===owner)setData(parseMobileCommerceHistory(response));
 }catch{if(focus.current&&n===epoch.current)setError(true)}finally{if(focus.current&&n===epoch.current)setLoading(false)}};
 const label=(x:unknown)=>typeof x==='string'?(SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===x)?.title??x):'해설서';
 const date=(x:unknown)=>typeof x==='string'&&Number.isFinite(Date.parse(x))?new Date(x).toLocaleDateString(locale):'—';
 const row=(r:Row,index:number,title:string,lines:string[])=> <View key={String(r.id??index)} style={[styles.row,{borderColor:colors.border}]}><Text style={{color:colors.ink,fontWeight:'700'}}>{t(title)}</Text>{lines.map((line,i)=><Text key={i} style={{color:colors.muted}}>{line}</Text>)}</View>;
 return <View style={[styles.panel,{borderColor:colors.border,backgroundColor:colors.surface}]}>
  <Pressable accessibilityRole="button" onPress={()=>mode==='orders'?clear():void load('orders')}><Text style={[styles.heading,{color:colors.ink}]}>{t(receiptsOnly?'결제 내역':'구매 내역')}  {mode==='orders'?'−':'+'}</Text></Pressable>
  {!receiptsOnly&&<Pressable accessibilityRole="button" onPress={()=>mode==='passes'?clear():void load('passes')}><Text style={[styles.heading,{color:colors.ink}]}>{t('내 이용권')}  ↗</Text></Pressable>}
  {loading&&<Text style={{color:colors.muted}}>{t('내역을 확인하는 중입니다…')}</Text>}
  {error&&mode&&<Pressable accessibilityRole="button" onPress={()=>void load(mode)}><Text style={{color:colors.seal}}>{t('조회하지 못했습니다.')} · {t('다시 시도')}</Text></Pressable>}
  {data&&mode==='orders'&&(data.purchases.length?data.purchases.map((p,i)=>row(p,i,label(p.productKey),[date(p.date),p.status==='revoked'?t('결제 취소 또는 권한 회수'):t('결제 확인'),p.amount!==null&&p.amount!==undefined?String(p.amount)+' '+String(p.currency??''):t('금액 미확인')])):<Text style={{color:colors.muted}}>{t('확인된 결제 내역이 없습니다.')}</Text>)}
  {data&&mode==='passes'&&<>{data.passes.length+data.credits.length===0&&<Text style={{color:colors.muted}}>{t('확인된 이용권이 없습니다.')}</Text>}{data.passes.map((p,i)=>row(p,i,label(p.key),[t(p.status==='active'?'이용 가능':'이용 종료'),date(p.validUntil)]))}{data.credits.map((p,i)=>row(p,i,'대화 이용권',[t('발급')+' '+String(p.issued??'—')+' / '+t('잔여')+' '+String(p.remaining??'—'),date(p.validUntil)]))}{data.usage.map((p,i)=>row(p,i,'대화 사용',[String(p.credits??'—'),date(p.date)]))}{data.events.map((p,i)=>row(p,i,label(p.key),[String(p.event??''),date(p.date)]))}</>}
  {data?.hasMore&&<Text style={{color:colors.muted}}>{t('최근 100건을 표시합니다.')}</Text>}
 </View>
}
const styles=StyleSheet.create({panel:{borderTopWidth:StyleSheet.hairlineWidth,paddingVertical:13,gap:10},heading:{fontWeight:'600',fontSize:14},row:{borderTopWidth:StyleSheet.hairlineWidth,paddingVertical:11,gap:5}});
