import {MobileFadeModal} from '@/ui/MobileFadeModal';
import {AppState,ActivityIndicator,Image,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {router,useFocusEffect,useLocalSearchParams} from 'expo-router';
import {useCallback,useEffect,useRef,useState} from 'react';
import {MyeongHaApiClientErrorV1,readNarrativeLibrary,downloadNarrativePdf,narrativeRetentionDays,NARRATIVE_SPECIALTIES,narrativeName,type NarrativeOwnedItem,type ReadingHistoryItemV1} from '@myeongha/api-client';
import {MobileReportChapterSidebar,useMobileReportChapterNavigation} from './MobileReportChapterNavigation';
import {MobileReportText,MobileReportFontProvider} from './MobileReportTypography';
import {MobileArchiveReportCard,type ArchiveReportPage} from './MobileArchiveReportCard';
import {groupReportLibrary,reportGroupPages} from '../../../../web/src/reading/report-library-groups';
import {MobilePremiumReportContent,MobileReportSidebarIdentity} from './MobilePremiumReportContent';
import {readMobilePublicReportLibrary} from './mobile-public-report-library';
import {LOCAL_REPORT_PREVIEW_ENABLED,LOCAL_REPORT_PREVIEW_ROW,LOCAL_REPORT_PREVIEW_ID,LOCAL_REPORT_PREVIEW_DEEP_ID,LOCAL_REPORT_PREVIEW_DOYUN_ID} from './local-report-preview';
import {MobileMemberSessionErrorV1} from '@/core/session/mobile-member-session';
import {approvedReadingTitleV1,formatRecordDateV1,readingIsArchiveOpenableV1,readingStateLabelV1,readingTitleV1} from './records-view-model';
import {nativeMobileRuntimeV1 as runtime} from '@/core/runtime/native-mobile-runtime';
import {subscribeMobileSubjectCredentialChangesV1} from '@/core/session/mobile-subject-credential-changes';
import {useMobileTheme} from '@/ui/mobile-theme';
import {useMobileUiLocale} from '@/ui/mobile-ui-locale';
import {MobileBrandTitle} from '@/ui/MobileBrandType';
import {MobileScreen} from '@/ui/MobileScreen';
import {syncedMobileCopy} from '@/ui/mobile-synced-copy';
import {saveAndOpenReadingPdf} from '@/features/narrative/narrative-pdf-storage';
import {SAJU_EDITORIAL_PRODUCTS_V2} from '../../../../../packages/domain/src/saju-editorial-products-v2';
import {readMobileReport,readMobileReportPdf,readMobileReportOrders,type MobileReportOrder,type MobileReport} from './mobile-current-report-service';
const title=(id:string)=>SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===id)?.title??'해설서';
const statuses={queued:'발급 대기 중',generating:'해설 생성 중',held:'발급 보류',ready:'해설서 읽기'} as const;
export function MobileCurrentReportLibrary(){
 const {colors}=useMobileTheme();const {locale,t}=useMobileUiLocale();const tr=(s:string)=>syncedMobileCopy(s,locale);
 const requested=useLocalSearchParams<{memberOrder?:string}>().memberOrder;
 const requestedPending=useRef<string|null>(null);
 useEffect(()=>{requestedPending.current=typeof requested==='string'?requested:null},[requested]);
 const [rows,setRows]=useState<readonly ReadingHistoryItemV1[]>([]),[state,setState]=useState<'loading'|'ready'|'error'|'login'>('loading'),[selected,setSelected]=useState<string|null>(null),[report,setReport]=useState<MobileReport|null>(null),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [narrativeItems,setNarrativeItems]=useState<readonly NarrativeOwnedItem[]>([]),[orders,setOrders]=useState<readonly MobileReportOrder[]>([]),[partial,setPartial]=useState(false);
 const reportScroll=useRef<ScrollView>(null);
 const chapterNavigation=useMobileReportChapterNavigation(reportScroll);
 const epoch=useRef(0),focused=useRef(false),pending=useRef(false),owner=useRef<string|null>(null),selection=useRef<string|null>(null);
 const clear=useCallback(()=>{epoch.current++;pending.current=false;owner.current=null;selection.current=null;setRows([]);setNarrativeItems([]);setOrders([]);setPartial(false);setSelected(null);setReport(null);setNotice('');setState('loading');setBusy(false)},[]);
 const refresh=useCallback(async()=>{
  if(!focused.current||pending.current||AppState.currentState!=='active')return;
  const n=epoch.current;pending.current=true;
  const current=()=>focused.current&&n===epoch.current&&AppState.currentState==='active';
  try{
   const s=await runtime.memberSession.read();if(!current())return;
   if(!s?.user.id){clear();if(LOCAL_REPORT_PREVIEW_ENABLED){setRows([LOCAL_REPORT_PREVIEW_ROW]);setState('ready')}else{setState('login')}return}
   if(owner.current!==null&&owner.current!==s.user.id){clear();return}
   owner.current=s.user.id;
   const loaded=await runtime.memberSession.withMemberBearer(b=>Promise.allSettled([readMobilePublicReportLibrary(runtime.apiClient,b),readNarrativeLibrary(runtime.apiClient,b),readMobileReportOrders(runtime.config.apiOrigin,b)]));
   const [publicResult,narrativeResult,orderResult]=loaded;
   if(publicResult.status==='rejected'&&narrativeResult.status==='rejected'&&orderResult.status==='rejected')throw publicResult.reason;
   const items=publicResult.status==='fulfilled'?publicResult.value:[];
   const narratives=narrativeResult.status==='fulfilled'?narrativeResult.value:[];
   const memberOrders=orderResult.status==='fulfilled'?orderResult.value:[];
   const next=await runtime.memberSession.read();if(!current()||next?.user.id!==s.user.id)return;
   setRows(LOCAL_REPORT_PREVIEW_ENABLED?[LOCAL_REPORT_PREVIEW_ROW,...items]:items);setNarrativeItems(narratives);setOrders(memberOrders);setPartial(loaded.some(r=>r.status==='rejected'));setState('ready');
   // A previously issued catalog order is a separate reader, not a public archive source.
   if(requestedPending.current){
    const requestedId=requestedPending.current;requestedPending.current=null;
    if(items.some(x=>x.readingId===requestedId&&readingIsArchiveOpenableV1(x.productResponseState))){
     router.push({pathname:'/reading/[readingId]',params:{readingId:requestedId}});
    }else{
     selection.current=requestedId;setSelected(requestedId);setReport(null);setNotice('');
    }
   }
   const id=selection.current;
   if(id){
    try{
     const result=await runtime.memberSession.withMemberBearer(b=>readMobileReport(runtime.config.apiOrigin,b,id));const confirm=await runtime.memberSession.read();
     if(current()&&selection.current===id&&confirm?.user.id===s.user.id){setReport(result);setNotice('')}
    }catch{if(current()&&selection.current===id){setReport(null);setNotice('해설서를 확인할 수 없습니다.')}}
   }
  }catch(error){if(current()){
   if(error instanceof MobileMemberSessionErrorV1||(error instanceof MyeongHaApiClientErrorV1&&error.status===401)){clear();setState('login')}
   else setState('error');
   setReport(null)
  }}
  finally{if(n===epoch.current)pending.current=false}
 },[clear]);
 useFocusEffect(useCallback(()=>{focused.current=true;void refresh();const interval=setInterval(()=>{if(selection.current)void refresh()},7000);const remove=subscribeMobileSubjectCredentialChangesV1(()=>{clear();void refresh()});const app=AppState.addEventListener('change',s=>{if(s==='active')void refresh();else clear()});return()=>{focused.current=false;clearInterval(interval);remove();app.remove();clear()}},[refresh,clear]));
 const open=(row:ReadingHistoryItemV1)=>{if(readingIsArchiveOpenableV1(row.productResponseState))router.push({pathname:'/reading/[readingId]',params:{readingId:row.readingId}})};
 const close=()=>{selection.current=null;setSelected(null);setReport(null);setNotice('')};
 const pdf=async()=>{const id=selection.current,s=owner.current,n=epoch.current;if(!id||!s||busy||report?.phase!=='ready')return;setBusy(true);try{
  const bytes=await runtime.memberSession.withMemberBearer(b=>readMobileReportPdf(runtime.config.apiOrigin,b,id));
  if(n===epoch.current&&selection.current===id&&focused.current&&AppState.currentState==='active'&&(await runtime.memberSession.read())?.user.id===s)await saveAndOpenReadingPdf(bytes,'myeongha-'+report.productId);
 }catch{if(n===epoch.current)setNotice('PDF를 다운로드하지 못했습니다.')}finally{if(n===epoch.current)setBusy(false)}};
 const groups=groupReportLibrary(narrativeItems);
 const openMember=(id:string)=>{selection.current=id;setSelected(id);setReport(null);setNotice('');void refresh()};
 const downloadOwned=async(i:NarrativeOwnedItem)=>{const s=owner.current,n=epoch.current;if(!s||busy||i.status!=='ready'||i.retention?.expired||!i.retention?.pdfAvailable)return;setBusy(true);try{const bytes=await runtime.memberSession.withMemberBearer(b=>downloadNarrativePdf(runtime.apiClient,b,i));if(n===epoch.current&&focused.current&&AppState.currentState==='active'&&(await runtime.memberSession.read())?.user.id===s)await saveAndOpenReadingPdf(bytes,'myeongha-'+(i.chapterId??i.specialtyId))}catch{if(n===epoch.current)setNotice('PDF를 다운로드하지 못했습니다.')}finally{if(n===epoch.current)setBusy(false)}};
 const product=(i:NarrativeOwnedItem)=>SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===(i.editorialProductId??i.chapterId??i.specialtyId+'.base'));
 const ownedPage=(i:NarrativeOwnedItem):ArchiveReportPage=>{const p=product(i),ready=i.status==='ready'&&!i.retention?.expired;const expired=i.retention?.expired||i.status==='deleted'||i.status==='revoked';const active=['waiting_source','queued','leased','generating','validating'].includes(i.status);return {id:i.readingId+':'+(i.chapterId??'base'),title:p?tr(p.title):narrativeName(i.specialtyId,locale)+(i.chapterId?' · '+tr('심화 해설'):''),domain:p?.domain??i.specialtyId,character:p?.character??NARRATIVE_SPECIALTIES.find(x=>x[0]===i.specialtyId)?.[1],kind:i.chapterId?'심화 해설':p?.kind==='separate'?'특별 해설':'분야별 해설',date:i.purchasedAt,status:expired?'보관 만료':ready?'열람 가능':active?'해설 생성 중':i.status==='purchased'?'생성 가능':'상태 확인',ready,...(i.retention?{retention:{days:narrativeRetentionDays(i.retention),issuedAt:i.retention.issuedAt,expiresAt:i.retention.expiresAt,expired:i.retention.expired}}:{}),...(expired?{note:'온라인 보관기간이 종료되었습니다. 내려받은 PDF는 계속 소장할 수 있습니다.'}: {onOpen:()=>router.push({pathname:'/narrative',params:{view:'reader',specialty:i.specialtyId,reading:i.readingId,...(i.chapterId?{chapter:i.chapterId}:{})}})}),...(ready&&i.retention?.pdfAvailable?{onPdf:()=>void downloadOwned(i)}:{})}};
 const previewPages:ArchiveReportPage[]=[{id:LOCAL_REPORT_PREVIEW_ID,title:'직업 · 커리어',kind:'분야별 해설',domain:'career',character:'yeoul',date:LOCAL_REPORT_PREVIEW_ROW.completedAt,status:'열람 가능',ready:true,preview:true,onOpen:()=>router.push({pathname:'/reading/[readingId]',params:{readingId:LOCAL_REPORT_PREVIEW_ID}})},{id:LOCAL_REPORT_PREVIEW_DEEP_ID,title:'이직 · 커리어 변화',kind:'심화 해설',domain:'career',character:'yeoul',date:LOCAL_REPORT_PREVIEW_ROW.completedAt,status:'열람 가능',ready:true,preview:true,onOpen:()=>router.push({pathname:'/reading/[readingId]',params:{readingId:LOCAL_REPORT_PREVIEW_DEEP_ID}})}];
 const covered=new Set(narrativeItems.filter(i=>i.chapterId===null&&i.status==='ready'&&!i.retention?.expired).map(i=>i.readingId));
 const visibleRows=rows.filter(i=>i.readingId!==LOCAL_REPORT_PREVIEW_ID&&!covered.has(i.readingId));
 const knownIds=covered;
 const visibleOrders=orders.filter(i=>!knownIds.has(i.readingId)&&!visibleRows.some(r=>r.readingId===i.readingId));
 const reportTr=(s:string)=>syncedMobileCopy(s,report?.reportLocale??locale);
 return <MobileScreen title={tr('기록')} eyebrow={tr('MY RECORDS')} decorativeHeader="archive" description={tr('나의 사주 해설을 한곳에.')} onRefresh={()=>void refresh()} refreshing={state==='loading'}>
  {!selected&&notice&&<Text accessibilityLiveRegion="polite" style={{color:colors.seal}}>{tr(notice)}</Text>}
  {state==='loading'&&rows.length===0&&<ActivityIndicator color={colors.navy}/>}
  {state==='login'&&<Pressable style={[styles.card,{borderColor:colors.border,backgroundColor:colors.surface}]} onPress={()=>router.push('/my')}><Text style={{color:colors.ink}}>{tr('로그인 후 다시 열어 주세요.')}</Text></Pressable>}
  {state==='error'&&<Pressable style={[styles.card,{borderColor:colors.border,backgroundColor:colors.surface}]} onPress={()=>void refresh()}><Text style={{color:colors.ink}}>{tr('해설서를 확인할 수 없습니다.')} · {tr('다시 시도')}</Text></Pressable>}
  {state==='ready'&&rows.length===0&&groups.length===0&&visibleOrders.length===0&&!partial&&<View style={[styles.card,{borderColor:colors.border,backgroundColor:colors.surface}]}><View style={styles.emptyTop}><Image source={require('../../../assets/brand/nav-report.png')} resizeMode="contain" accessible={false} style={[styles.recordIcon,{tintColor:colors.gold}]}/><View style={{flex:1,gap:7}}><MobileBrandTitle style={[styles.h2,{color:colors.ink}]}>{tr('아직 발급된 해설서가 없습니다.')}</MobileBrandTitle><Pressable accessibilityRole="button" style={[styles.archiveAction,{borderColor:colors.border}]} onPress={()=>router.push('/reading')}><Text style={{color:colors.navy,fontWeight:'700'}}>{tr('전체 해설 보기')} →</Text></Pressable></View></View></View>}
  {state==='ready'&&partial&&<Pressable accessibilityRole="button" onPress={()=>void refresh()}><Text style={{color:colors.muted,fontSize:12}}>{tr('일부 해설서를 확인할 수 없습니다.')} · {tr('다시 시도')}</Text></Pressable>}
  {state==='ready'&&(LOCAL_REPORT_PREVIEW_ENABLED||groups.length+visibleRows.length+visibleOrders.length>0)&&<MobileReportFontProvider><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12}}><View style={{flex:1,gap:5}}><Text style={{color:colors.gold,fontSize:11,letterSpacing:1.2}}>{tr('MY LIBRARY')}</Text><MobileReportText style={{color:colors.ink,fontSize:23,lineHeight:31}}>{tr('내 해설서')}</MobileReportText></View><View style={{borderColor:colors.border,borderWidth:1,paddingHorizontal:12,paddingVertical:7,borderRadius:6}}><Text style={{color:colors.muted,fontSize:12}}>{LOCAL_REPORT_PREVIEW_ENABLED&&groups.length+visibleRows.length+visibleOrders.length===0?tr('검수용')+' · 2'+tr('권'):`${groups.length+visibleRows.length+visibleOrders.length+(LOCAL_REPORT_PREVIEW_ENABLED?2:0)}${tr('권')}`}</Text></View></View></MobileReportFontProvider>}
  {state==='ready'&&LOCAL_REPORT_PREVIEW_ENABLED&&<><MobileArchiveReportCard pages={previewPages}/><MobileArchiveReportCard pages={[{id:LOCAL_REPORT_PREVIEW_DOYUN_ID,title:"인간관계운",kind:"분야별 해설",domain:"interpersonal",character:"doyun",date:LOCAL_REPORT_PREVIEW_ROW.completedAt,status:"열람 가능",ready:true,preview:true,onOpen:()=>router.push({pathname:"/reading/[readingId]",params:{readingId:LOCAL_REPORT_PREVIEW_DOYUN_ID}})}]}/></>}
  {state==='ready'&&groups.map(group=><MobileArchiveReportCard key={group.key} pages={reportGroupPages(group).map(ownedPage)}/>)}
  {state==='ready'&&visibleRows.map(row=>{const ready=readingIsArchiveOpenableV1(row.productResponseState);return <MobileArchiveReportCard key={row.readingId} pages={[{id:row.readingId,title:approvedReadingTitleV1(row.sajuDomain,row.approvedComponent,locale)??t(readingTitleV1(row.sajuDomain)),domain:row.approvedComponent??row.sajuDomain,character:row.readerCharacterIds.length===1?row.readerCharacterIds[0]:undefined,kind:'분야별 해설',date:row.completedAt,status:ready?'열람 가능':t(readingStateLabelV1(row.productResponseState)),ready,...(ready?{onOpen:()=>open(row)}:{})}]}/>})}
  {state==='ready'&&visibleOrders.map(order=>{const p=SAJU_EDITORIAL_PRODUCTS_V2.find(x=>x.id===order.productId);return <MobileArchiveReportCard key={order.readingId} pages={[{id:order.readingId,title:tr(title(order.productId)),domain:p?.domain??'',character:p?.character,kind:p?.kind==='deep'?'심화 해설':p?.kind==='separate'?'특별 해설':'분야별 해설',date:order.orderedAt,status:order.phase==='ready'?'열람 가능':tr(statuses[order.phase]),ready:order.phase==='ready',onOpen:()=>openMember(order.readingId)}]}/>})}
  <MobileFadeModal nativeFadeOnly visible={selected!==null} animationType="slide" onRequestClose={close} presentationStyle="pageSheet"><View style={[styles.modal,{backgroundColor:colors.canvas}]}><Pressable accessibilityRole="button" onPress={close} style={styles.close}><Text style={{color:colors.ink,fontSize:24}}>×</Text></Pressable><ScrollView ref={reportScroll} onScroll={chapterNavigation.onScroll} scrollEventThrottle={32} contentContainerStyle={{paddingBottom:40}}>
    {report?report.phase==='ready'?<MobilePremiumReportContent title={reportTr(title(report.productId))} domain={SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===report.productId)?.domain??''} characterKey={SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===report.productId)?.character} chapters={(report.sections??[]).map(sec=>({...sec,title:reportTr(sec.title)}))} navigation={chapterNavigation} />:<View style={{padding:20}}><MobileBrandTitle style={[styles.title,{color:colors.ink}]}>{reportTr(title(report.productId))}</MobileBrandTitle><Text style={{color:colors.muted}}>{tr(statuses[report.phase])}</Text></View>:notice?null:<ActivityIndicator color={colors.navy}/>}
    {notice&&<Text style={{color:colors.seal}}>{tr(notice)}</Text>}
  </ScrollView>{report?.phase==='ready'&&<MobileReportChapterSidebar navigation={chapterNavigation} identity={<MobileReportSidebarIdentity title={reportTr(title(report.productId))} characterKey={SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===report.productId)?.character} date={orders.find(o=>o.readingId===report.readingId)?.orderedAt?.slice(0,10)} actions={report.pdfAvailable?<Pressable accessibilityRole="button" disabled={busy} onPress={()=>void pdf()} style={[styles.card,{backgroundColor:colors.surface,borderColor:colors.border}]}><Text style={{color:colors.navy,fontWeight:'700'}}>{tr('PDF 다운로드')}</Text></Pressable>:null}/>}/>}</View></MobileFadeModal>
 </MobileScreen>
}
const styles=StyleSheet.create({card:{borderRadius:14,borderWidth:1,padding:18,gap:8},emptyTop:{flexDirection:'row',gap:15,alignItems:'flex-start'},recordIcon:{width:40,height:40},archiveAction:{alignSelf:'flex-start',minHeight:44,justifyContent:'center',paddingHorizontal:13,borderWidth:1,borderRadius:8},h2:{fontSize:19,fontWeight:'700'},modal:{flex:1,paddingTop:30},close:{alignSelf:'flex-end',padding:16},document:{paddingHorizontal:22,paddingBottom:40,gap:18},title:{fontSize:32,fontWeight:'700'},chapter:{borderWidth:1,borderRadius:14,padding:18,gap:14},prose:{fontSize:16,lineHeight:26}});
