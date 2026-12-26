import {AppState,ActivityIndicator,Image,Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {router,useFocusEffect,useLocalSearchParams} from 'expo-router';
import {useCallback,useEffect,useRef,useState} from 'react';
import {readNarrativeLibrary,narrativeName,type NarrativeOwnedItem} from '@myeongha/api-client';
import {nativeMobileRuntimeV1 as runtime} from '@/core/runtime/native-mobile-runtime';
import {subscribeMobileSubjectCredentialChangesV1} from '@/core/session/mobile-subject-credential-changes';
import {useMobileTheme} from '@/ui/mobile-theme';
import {useMobileUiLocale} from '@/ui/mobile-ui-locale';
import {MobileBrandTitle} from '@/ui/MobileBrandType';
import {MobileScreen} from '@/ui/MobileScreen';
import {syncedMobileCopy} from '@/ui/mobile-synced-copy';
import {saveAndOpenReadingPdf} from '@/features/narrative/narrative-pdf-storage';
import {SAJU_EDITORIAL_PRODUCTS_V2} from '../../../../../packages/domain/src/saju-editorial-products-v2';
import {readMobileReportOrders,readMobileReport,readMobileReportPdf,type MobileReport,type MobileReportOrder} from './mobile-current-report-service';
const title=(id:string)=>SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===id)?.title??'해설서';
const statuses={queued:'발급 대기 중',generating:'해설 생성 중',held:'발급 보류',ready:'해설서 읽기'} as const;
export function MobileCurrentReportLibrary(){
 const {colors}=useMobileTheme();const {locale}=useMobileUiLocale();const tr=(s:string)=>syncedMobileCopy(s,locale);
 const requested=useLocalSearchParams<{memberOrder?:string}>().memberOrder;
 const requestedPending=useRef<string|null>(null);
 useEffect(()=>{requestedPending.current=typeof requested==='string'?requested:null},[requested]);
 const [legacy,setLegacy]=useState<readonly NarrativeOwnedItem[]>([]);
 const [rows,setRows]=useState<MobileReportOrder[]>([]),[state,setState]=useState<'loading'|'ready'|'error'|'login'>('loading'),[selected,setSelected]=useState<string|null>(null),[report,setReport]=useState<MobileReport|null>(null),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const epoch=useRef(0),focused=useRef(false),pending=useRef(false),owner=useRef<string|null>(null),selection=useRef<string|null>(null);
 const clear=useCallback(()=>{epoch.current++;pending.current=false;owner.current=null;selection.current=null;setRows([]);setLegacy([]);setSelected(null);setReport(null);setNotice('');setState('loading');setBusy(false)},[]);
 const refresh=useCallback(async()=>{
  if(!focused.current||pending.current||AppState.currentState!=='active')return;
  const n=epoch.current;pending.current=true;
  const current=()=>focused.current&&n===epoch.current&&AppState.currentState==='active';
  try{
   const s=await runtime.memberSession.read();if(!current())return;
   if(!s?.user.id){clear();setState('login');return}
   if(owner.current!==null&&owner.current!==s.user.id){clear();return}
   owner.current=s.user.id;
   const [currentResult,legacyResult]=await runtime.memberSession.withMemberBearer(b=>Promise.allSettled([readMobileReportOrders(runtime.config.apiOrigin,b),readNarrativeLibrary(runtime.apiClient,b)]));
   const next=await runtime.memberSession.read();if(!current()||next?.user.id!==s.user.id)return;
   const items=currentResult.status==='fulfilled'?currentResult.value:[];
   if(currentResult.status==='fulfilled')setRows(items);
   if(legacyResult.status==='fulfilled')setLegacy(legacyResult.value.filter(x=>!items.some(y=>y.readingId===x.readingId&&y.productId===x.editorialProductId)));
   setState(currentResult.status==='fulfilled'&&legacyResult.status==='fulfilled'?'ready':'error');
   if(requestedPending.current&&items.some(x=>x.readingId===requestedPending.current)){selection.current=requestedPending.current;setSelected(requestedPending.current);requestedPending.current=null;}
   const id=selection.current;
   if(id){const result=await runtime.memberSession.withMemberBearer(b=>readMobileReport(runtime.config.apiOrigin,b,id));const confirm=await runtime.memberSession.read();if(current()&&selection.current===id&&confirm?.user.id===s.user.id)setReport(result)}
  }catch{if(current()){setState('error');setReport(null)}}
  finally{if(n===epoch.current)pending.current=false}
 },[clear]);
 useFocusEffect(useCallback(()=>{focused.current=true;void refresh();const interval=setInterval(()=>void refresh(),7000);const remove=subscribeMobileSubjectCredentialChangesV1(()=>{clear();void refresh()});const app=AppState.addEventListener('change',s=>{if(s==='active')void refresh();else clear()});return()=>{focused.current=false;clearInterval(interval);remove();app.remove();clear()}},[refresh,clear]));
 const open=(row:MobileReportOrder)=>{selection.current=row.readingId;setReport(null);setNotice('');setSelected(row.readingId);void refresh()};
 const close=()=>{selection.current=null;setSelected(null);setReport(null);setNotice('')};
 const pdf=async()=>{const id=selection.current,s=owner.current,n=epoch.current;if(!id||!s||busy||report?.phase!=='ready')return;setBusy(true);try{
  const bytes=await runtime.memberSession.withMemberBearer(b=>readMobileReportPdf(runtime.config.apiOrigin,b,id));
  if(n===epoch.current&&selection.current===id&&focused.current&&AppState.currentState==='active'&&(await runtime.memberSession.read())?.user.id===s)await saveAndOpenReadingPdf(bytes,'myeongha-'+report.productId);
 }catch{if(n===epoch.current)setNotice('PDF를 다운로드하지 못했습니다.')}finally{if(n===epoch.current)setBusy(false)}};
 const reportTr=(s:string)=>syncedMobileCopy(s,report?.reportLocale??locale);
 return <MobileScreen title={tr('기록')} eyebrow="MY ARCHIVE" decorativeHeader="archive" description={tr('나의 해설서를 다시 열어보세요.')} onRefresh={()=>void refresh()} refreshing={state==='loading'}>
  {state==='loading'&&rows.length===0&&<ActivityIndicator color={colors.navy}/>}
  {state==='login'&&<Pressable style={[styles.card,{borderColor:colors.border,backgroundColor:colors.surface}]} onPress={()=>router.push('/my')}><Text style={{color:colors.ink}}>{tr('로그인 후 다시 열어 주세요.')}</Text></Pressable>}
  {state==='error'&&<Pressable style={[styles.card,{borderColor:colors.border,backgroundColor:colors.surface}]} onPress={()=>void refresh()}><Text style={{color:colors.ink}}>{tr('해설서를 확인할 수 없습니다.')} · {tr('다시 시도')}</Text></Pressable>}
  {state==='ready'&&rows.length===0&&legacy.length===0&&<View style={[styles.card,{borderColor:colors.border,backgroundColor:colors.surface}]}><View style={styles.emptyTop}><Image source={require('../../../assets/brand/nav-report.png')} resizeMode="contain" accessible={false} style={[styles.recordIcon,{tintColor:colors.gold}]}/><View style={{flex:1,gap:7}}><MobileBrandTitle style={[styles.h2,{color:colors.ink}]}>{tr('아직 발급된 해설서가 없습니다.')}</MobileBrandTitle><Pressable accessibilityRole="button" style={[styles.archiveAction,{borderColor:colors.border}]} onPress={()=>router.push('/reading')}><Text style={{color:colors.navy,fontWeight:'700'}}>{tr('전체 해설 보기')} →</Text></Pressable></View></View></View>}
  {rows.map(row=><Pressable key={row.readingId} accessibilityRole="button" onPress={()=>open(row)} style={[styles.card,{borderColor:colors.border,backgroundColor:colors.surface}]}><Text style={{color:colors.gold,fontSize:12}}>{new Date(row.orderedAt).toLocaleDateString(locale)}</Text><MobileBrandTitle style={[styles.h2,{color:colors.ink}]}>{tr(title(row.productId))}</MobileBrandTitle><Text style={{color:colors.navy,fontWeight:'700'}}>{tr(statuses[row.phase])} ↗</Text></Pressable>)}
  {legacy.map(row=><Pressable key={row.readingId+':'+(row.editorialProductId??row.chapterId??row.specialtyId)} accessibilityRole="button" onPress={()=>router.push({pathname:'/narrative',params:{view:'reader',specialty:row.specialtyId,reading:row.readingId,...(row.chapterId?{chapter:row.chapterId}:{})}})} style={[styles.card,{borderColor:colors.border,backgroundColor:colors.surface}]}><Text style={{color:colors.gold,fontSize:12}}>{new Date(row.purchasedAt).toLocaleDateString(locale)}</Text><Text style={[styles.h2,{color:colors.ink}]}>{tr(row.editorialProductId?title(row.editorialProductId):narrativeName(row.specialtyId,locale))}</Text><Text style={{color:colors.navy,fontWeight:'700'}}>{tr(row.status==='ready'?'해설서 읽기':'발급 상태 확인')} ↗</Text></Pressable>)}
  <Modal visible={selected!==null} animationType="slide" onRequestClose={close} presentationStyle="pageSheet"><View style={[styles.modal,{backgroundColor:colors.canvas}]}><Pressable accessibilityRole="button" onPress={close} style={styles.close}><Text style={{color:colors.ink,fontSize:24}}>×</Text></Pressable><ScrollView contentContainerStyle={styles.document}>
    {report?<><Text style={{color:colors.gold,letterSpacing:3}}>MYEONGHA</Text><MobileBrandTitle style={[styles.title,{color:colors.ink}]}>{reportTr(title(report.productId))}</MobileBrandTitle>{report.phase==='ready'?<>{report.sections?.map((sec,i)=><View key={sec.id} style={[styles.chapter,{borderColor:colors.border,backgroundColor:colors.surface}]}><Text style={{color:colors.gold,fontSize:12}}>{String(i+1).padStart(2,'0')}</Text><Text style={[styles.h2,{color:colors.ink}]}>{reportTr(sec.title)}</Text>{sec.summary&&<Text style={[styles.prose,{color:colors.ink}]}>{sec.summary}</Text>}{sec.keyPoint&&<Text style={[styles.prose,{color:colors.navy,fontWeight:'700'}]}>{sec.keyPoint}</Text>}{sec.paragraphs.map((p,j)=><Text key={j} style={[styles.prose,{color:colors.ink}]}>{p}</Text>)}{sec.reflectionQuestion&&<Text style={[styles.prose,{color:colors.muted}]}>{sec.reflectionQuestion}</Text>}{sec.basis&&<Text style={[styles.prose,{color:colors.muted}]}>{sec.basis}</Text>}</View>)}{report.pdfAvailable&&<Pressable accessibilityRole="button" disabled={busy} onPress={()=>void pdf()} style={[styles.card,{backgroundColor:colors.surface,borderColor:colors.border}]}><Text style={{color:colors.navy,fontWeight:'700'}}>{tr('PDF 다운로드')}</Text></Pressable>}</>:<Text style={{color:colors.muted}}>{tr(statuses[report.phase])}</Text>}</>:state==='error'?<Text style={{color:colors.muted}}>{tr('해설서를 확인할 수 없습니다.')}</Text>:<ActivityIndicator color={colors.navy}/>}
    {notice&&<Text style={{color:colors.seal}}>{tr(notice)}</Text>}
  </ScrollView></View></Modal>
 </MobileScreen>
}
const styles=StyleSheet.create({card:{borderRadius:14,borderWidth:1,padding:18,gap:8},emptyTop:{flexDirection:'row',gap:15,alignItems:'flex-start'},recordIcon:{width:40,height:40},archiveAction:{alignSelf:'flex-start',minHeight:44,justifyContent:'center',paddingHorizontal:13,borderWidth:1,borderRadius:8},h2:{fontSize:19,fontWeight:'700'},modal:{flex:1,paddingTop:30},close:{alignSelf:'flex-end',padding:16},document:{paddingHorizontal:22,paddingBottom:40,gap:18},title:{fontSize:32,fontWeight:'700'},chapter:{borderWidth:1,borderRadius:14,padding:18,gap:14},prose:{fontSize:16,lineHeight:26}});
