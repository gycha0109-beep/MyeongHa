import { useCallback, useRef, useState, useEffect } from 'react';
import { AppState, Image, Pressable, Text, View, StyleSheet } from 'react-native';
import {saveAndOpenReadingPdf} from './narrative-pdf-storage';
import {downloadNarrativePdf,narrativeRetentionDays,READING_RETENTION_DISCLOSURE,READING_RETENTION_REMINDER} from '@myeongha/api-client';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { readSajuNarrativeCatalogV1, readNarrativeLibrary, readCurrentBirthProfileV1, requestSajuNarrativeGenerationV1, readSajuNarrativeJobStatusV1, readSajuNarrativeArtifactV1, NARRATIVE_SPECIALTIES, NARRATIVE_SECTIONS, narrativeSpecialty, narrativeTarget, narrativeName, narrativeSectionName, narrativeChapters, narrativeCanPurchase, narrativeActiveJob, narrativeGenerationKey, projectNarrativeReader, MyeongHaApiClientErrorV1, type NarrativeOwnedItem, type NarrativeSpecialty, type SajuNarrativeCatalogV1, type CurrentBirthProfileV1 } from '@myeongha/api-client';
import { nativeMobileRuntimeV1 } from '@/core/runtime/native-mobile-runtime';
import { subscribeMobileSubjectCredentialChangesV1 } from '@/core/session/mobile-subject-credential-changes';
import { resolveMobileChatPortraitV1 } from '@/features/chat/chat-character-portraits';
import { findMobileReaderPresentationV1, type MobileReaderPresentationIdV1 } from '@/features/reading/mobile-reader-presentation';
import { MobileScreen } from '@/ui/MobileScreen';
import { useMobileTheme } from '@/ui/mobile-theme';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { narrativeUiCopy, narrativeDescription, narrativeChapterCopy } from '../../../../../packages/api-client/src/narrative-localization.js';
import { MobileMemberSessionErrorV1 } from '@/core/session/mobile-member-session';
import { narrativeRehearsal, type NarrativePairOptions } from '../../../../../packages/api-client/src/narrative-rehearsal.js';

type Section=ReturnType<typeof projectNarrativeReader>[number];
const runtime=nativeMobileRuntimeV1;
const statuses:Record<NarrativeOwnedItem['status'],string>={purchased:'구매 완료',waiting_source:'생성 준비',queued:'생성 요청 접수',leased:'해설 생성 중',generating:'해설 생성 중',validating:'결과 확인 중',ready:'열람 가능',retryable_failed:'재시도 가능',held:'확인이 필요한 문제',terminal_failed:'생성 실패',revoked:'권한 없음',deleted:'권한 없음'};
const param=(x:string|string[]|undefined)=>typeof x==='string'?x:null;
const go=(params:Record<string,string>)=>router.push({pathname:'/narrative',params});
const open=(i:NarrativeOwnedItem)=>go({view:'reader',specialty:i.specialtyId,reading:i.readingId,...(i.chapterId?{chapter:i.chapterId}:{})});
const extraPortraits:Record<string,number>={seorin:require('../../../assets/characters/seorin-portrait.webp'),mira:require('../../../assets/characters/mira-portrait.webp'),doyun:require('../../../assets/characters/doyoon-portrait.webp')};
export default function NarrativeScreen() {
 const params=useLocalSearchParams<{view?:string;specialty?:string;reading?:string;chapter?:string}>();
 const mode=param(params.view)??'catalog',specialty=narrativeSpecialty(param(params.specialty)),reading=param(params.reading),chapter=param(params.chapter);
 const {colors}=useMobileTheme();const {locale,t:baseT}=useMobileUiLocale();const t=(s:string)=>narrativeUiCopy(s,locale,baseT);
 const [catalog,setCatalog]=useState<SajuNarrativeCatalogV1|null>(null);
 const [catalogStatus,setCatalogStatus]=useState<'loading'|'ready'|'error'>('loading');
 const [state,setState]=useState<'loading'|'ready'|'login'|'error'>('loading');
 const [items,setItems]=useState<readonly NarrativeOwnedItem[]>([]);
 const [birth,setBirth]=useState<CurrentBirthProfileV1|null>(null);
 const [sections,setSections]=useState<Section[]|null>(null);
 const [notice,setNotice]=useState('');const [busy,setBusy]=useState(false);
 const [pdfNotice,setPdfNotice]=useState('');const [pdfBusy,setPdfBusy]=useState(false);
 const [pair,setPair]=useState<NarrativePairOptions|null>(null);
 const [sectionIndex,setSectionIndex]=useState<number|null>(null);
 const epoch=useRef(0),focused=useRef(false),credentialEpoch=useRef(0),pdfOperationActive=useRef(false);
 const selected=items.find(i=>i.readingId===reading&&i.specialtyId===specialty&&i.chapterId===chapter);
 const reload=useCallback(async()=>{
  if(!focused.current)return;const n=++epoch.current;const current=()=>focused.current&&n===epoch.current;
  setItems([]);setBirth(null);setSections(null);setPair(null);setSectionIndex(null);setState('loading');setNotice('');setBusy(false);
  try{const member=await runtime.memberSession.read();if(!current())return;if(!member){setState('login');return}
   const result=await runtime.memberSession.withMemberBearer(async bearer=>{
    const [library,profile,pairOptions]=await Promise.all([readNarrativeLibrary(runtime.apiClient,bearer),mode==='detail'?readCurrentBirthProfileV1(runtime.apiClient,bearer):Promise.resolve(null),specialty==='romance'&&narrativeRehearsal.pairOptions?narrativeRehearsal.pairOptions(runtime.apiClient,bearer):Promise.resolve(null)]);
    if(!current())return null;
    const i=library.find(x=>x.readingId===reading&&x.specialtyId===specialty&&x.chapterId===chapter);
    let content:Section[]|null=null;let readerError=false;
    if(mode==='reader'&&i?.status==='ready'){try{const result=await readSajuNarrativeArtifactV1(runtime.apiClient,bearer,i.readingId,i.specialtyId,narrativeTarget(i.chapterId));content=narrativeRehearsal.enabled?narrativeRehearsal.project(result,i):projectNarrativeReader(result,i)}catch{readerError=true}}
    return {library,profile,content,readerError,pairOptions};
   });
   if(!current()||!result)return;
   setItems(result.library);setBirth(result.profile);setPair(result.pairOptions);setSections(result.content);setState('ready');if(result.readerError)setNotice('해설을 불러오지 못했습니다.');
  }catch(e){if(current()){setState(e instanceof MobileMemberSessionErrorV1||e instanceof MyeongHaApiClientErrorV1&&[401,403].includes(e.status??0)?'login':'error');setItems([]);setBirth(null);setSections(null)}}
 },[mode,specialty,reading,chapter]);
 const refreshCatalog=useCallback(async()=>{setCatalogStatus('loading');try{setCatalog(await readSajuNarrativeCatalogV1(runtime.apiClient));setCatalogStatus('ready')}catch{setCatalog(null);setCatalogStatus('error')}},[]);
 const clearReading=useCallback(()=>{epoch.current++;setItems([]);setBirth(null);setSections(null);setPair(null);setState('loading');setSectionIndex(null)},[]);
 useFocusEffect(useCallback(()=>{focused.current=true;void refreshCatalog();void reload();return()=>{focused.current=false;clearReading()}},[reload,refreshCatalog,clearReading]));
 useEffect(()=>subscribeMobileSubjectCredentialChangesV1(()=>{credentialEpoch.current++;setPdfNotice('');clearReading();if(focused.current&&AppState.currentState==='active')void reload()}),[reload,clearReading]);
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>{if(state==='active'&&focused.current)void reload();else if(state!=='active')clearReading()});return()=>sub.remove()},[reload,clearReading]);
 useEffect(()=>{credentialEpoch.current++;setPdfNotice('')},[mode,specialty,reading,chapter]);
 useEffect(()=>{if(mode!=='reader'||!selected||selected.status!=='ready')return;let cancelled=false;let pending=false;const n=epoch.current;const timer=setInterval(async()=>{if(cancelled||pending||!focused.current||AppState.currentState!=='active')return;pending=true;try{const rows=await runtime.memberSession.withMemberBearer(bearer=>readNarrativeLibrary(runtime.apiClient,bearer));if(!cancelled&&n===epoch.current&&!rows.some(i=>i.readingId===selected.readingId&&i.specialtyId===selected.specialtyId&&i.chapterId===selected.chapterId&&i.jobId===selected.jobId&&i.status==='ready'&&i.engineVersion===selected.engineVersion)){setSections(null);setItems(rows);setNotice('Access is no longer available.')}}catch{if(!cancelled&&n===epoch.current){setSections(null);setItems([]);setState('error')}}finally{pending=false}},10000);return()=>{cancelled=true;clearInterval(timer)}},[mode,selected]);
 const active=mode!=='catalog'&&items.some(i=>narrativeActiveJob(i.status)&&(mode!=='reader'||i===selected));
 useEffect(()=>{if(!active)return;const timer=setTimeout(()=>void reload(),10000);return()=>clearTimeout(timer)},[active,items,reload]);
 const generate=async(i:NarrativeOwnedItem)=>{
  if(busy||(!narrativeRehearsal.enabled&&!catalog?.release.officialIssuanceEnabled)||!['purchased','retryable_failed'].includes(i.status))return;
  const n=epoch.current;setBusy(true);
  try{await runtime.memberSession.withMemberBearer(async bearer=>{if(n!==epoch.current||!focused.current)return;const job=await requestSajuNarrativeGenerationV1(runtime.apiClient,bearer,{readingId:i.readingId,specialtyId:i.specialtyId,target:narrativeTarget(i.chapterId),requestIdempotencyKey:narrativeGenerationKey(i)});if(n===epoch.current)await readSajuNarrativeJobStatusV1(runtime.apiClient,bearer,job.jobId)});if(n===epoch.current)void reload()}
  catch{if(n===epoch.current)setNotice('요청을 확인하지 못했습니다. 구매권은 보존됩니다.')}
  finally{if(n===epoch.current)setBusy(false)}
 };
 const purchase=async(id:NarrativeSpecialty,chapterId:string|null,readingId:string|null,consentId?:string)=>{
  if(!narrativeRehearsal.enabled||busy||state!=='ready')return;const n=epoch.current;setBusy(true);
  try{await runtime.memberSession.withMemberBearer(async bearer=>{if(n===epoch.current&&focused.current)await narrativeRehearsal.purchase(runtime.apiClient,bearer,id,chapterId,readingId,consentId)});if(n===epoch.current)void reload()}
  catch{if(n===epoch.current)setNotice('Isolated purchase failed.')}
  finally{if(n===epoch.current)setBusy(false)}
 };
 const pairAction=async(accept:boolean)=>{
  if(!narrativeRehearsal.enabled||!narrativeRehearsal.pairConsent||busy||state!=='ready')return;
  const n=epoch.current;setBusy(true);
  try{await runtime.memberSession.withMemberBearer(async bearer=>{if(n===epoch.current&&focused.current)await narrativeRehearsal.pairConsent!(runtime.apiClient,bearer,accept)});if(n===epoch.current)void reload()}
  catch{if(n===epoch.current)setNotice('Consent action failed.')}finally{if(n===epoch.current)setBusy(false)}
 };
 const name=(id:NarrativeSpecialty)=>narrativeName(id,locale);
 const character=(id:NarrativeSpecialty)=>t(findMobileReaderPresentationV1(NARRATIVE_SPECIALTIES.find(x=>x[0]===id)?.[1] as MobileReaderPresentationIdV1).name);
 const chapterTitle=(id:NarrativeSpecialty,c:string|null)=>c===null?t('기본 해설'):narrativeChapterCopy(c,narrativeChapters(catalog,id).find(x=>x.id===c)?.title??t('심화 해설'),locale);
 const sectionTitle=(s:Section,id:NarrativeSpecialty,c:string|null)=>narrativeSectionName(s.id,locale)??(s.perspective==='subject_to_target'?t('Subject to counterpart'):s.perspective==='target_to_subject'?t('Counterpart to subject'):s.id===c?chapterTitle(id,c):s.title??chapterTitle(id,c));
 const cardStyle=[styles.card,{backgroundColor:colors.surface,borderColor:colors.border}];
 const txt=(s:string)=> <Text style={[styles.body,{color:colors.ink}]}>{t(s)}</Text>;
 const action=(label:string,onPress:()=>void,disabled=false,testID?:string)=><Pressable testID={testID} accessibilityRole="button" accessibilityLabel={t(label)} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[styles.button,{borderColor:colors.border,opacity:disabled?.6:1}]}><Text style={[styles.buttonText,{color:colors.ink}]}>{t(label)}</Text></Pressable>;
 const personal=state==='loading'?txt('확인 중'):state==='login'?<View style={cardStyle}>{txt('로그인이 필요합니다.')}{action('로그인',()=>router.push('/my'))}</View>:state==='error'?<View style={cardStyle}>{txt('정보를 불러오지 못했습니다.')}{action('다시 시도',()=>void reload())}</View>:null;
 const download=async(i:NarrativeOwnedItem)=>{
  if(busy||pdfOperationActive.current)return;pdfOperationActive.current=true;setPdfNotice('');setPdfBusy(true);const n=epoch.current,credential=credentialEpoch.current;
  const sameCredential=()=>credential===credentialEpoch.current;
  try{
   const bytes=await runtime.memberSession.withMemberBearer(bearer=>downloadNarrativePdf(runtime.apiClient,bearer,i));
   if(!sameCredential()||n!==epoch.current||!focused.current||AppState.currentState!=='active')return;
   await saveAndOpenReadingPdf(bytes,'myeongha-'+i.specialtyId+'-'+(i.chapterId??'base'),receipt=>{
    if(sameCredential())setPdfNotice(receipt.location==='selected folder'?'PDF를 선택한 폴더에 저장했습니다. PDF 앱에서 열 수 있습니다.':'PDF를 앱 문서에 저장했습니다.');
   });
  }catch(error){if(__DEV__)console.warn('READING_PDF_SAVE_FAILED',error instanceof Error?error.message:String(error));if(sameCredential())setPdfNotice(error instanceof Error&&error.message==='READING_PDF_SAVE_CANCELLED'?'PDF 저장을 취소했습니다.':'PDF를 저장하지 못했습니다. 현재 열람 권한과 저장 위치를 확인해 주세요.')}
  finally{pdfOperationActive.current=false;setPdfBusy(false)}
 };
 const retentionControls=(i:NarrativeOwnedItem)=>i.retention&&<View>{txt('발급일: '+new Date(i.retention.issuedAt).toLocaleDateString(locale,{timeZone:'Asia/Seoul'}))}{txt('보관 만료일: '+new Date(i.retention.expiresAt).toLocaleDateString(locale,{timeZone:'Asia/Seoul'}))}{i.retention.expired?txt('온라인 보관기간 종료'):<>{txt('남은 보관기간: '+narrativeRetentionDays(i.retention)+'일')}{(i.retention.notices.length>0||narrativeRetentionDays(i.retention)<=30)&&txt(READING_RETENTION_REMINDER)}{i.retention.pdfAvailable&&i.status==='ready'&&action('PDF 무료 다운로드',()=>void download(i),busy||pdfBusy,'narrative-download-pdf')}</>}</View>;
 const itemCard=(i:NarrativeOwnedItem)=><View key={i.readingId+':'+(i.chapterId??'base')} style={cardStyle}><Text accessibilityRole="header" style={[styles.h2,{color:colors.ink}]}>{name(i.specialtyId)} · {chapterTitle(i.specialtyId,i.chapterId)}</Text>{txt(character(i.specialtyId)+' · '+new Date(i.purchasedAt).toLocaleDateString(locale))}{txt(i.engineVersion==='expert_v11_preview'?'V1.1 · Preview only':'V1 · Existing record')}{<Text accessibilityLiveRegion="polite" style={[styles.body,{color:colors.ink}]}>{t(i.retention?.expired?'온라인 보관기간 종료':statuses[i.status])}</Text>}{retentionControls(i)}{i.status==='ready'&&!i.retention?.expired?action('해설 읽기',()=>open(i),false,'narrative-read-'+i.specialtyId+'-'+(i.chapterId??'base')):['purchased','retryable_failed'].includes(i.status)?action(i.status==='purchased'?'해설 생성 요청':'다시 시도',()=>void generate(i),busy||(!narrativeRehearsal.enabled&&!catalog?.release.officialIssuanceEnabled),'narrative-generate-'+i.specialtyId+'-'+(i.chapterId??'base')):null}</View>;
 return <MobileScreen eyebrow="MYEONGHA · SPECIALIST READINGS" title={mode==='library'?t('내 해설 보관함'):specialty?name(specialty):t('당신의 삶을 읽는 아홉 가지 시선')} description={t('전문 분야를 선택하고, 나만의 해설을 기록으로 남기세요.')} onRefresh={()=>{void reload();void refreshCatalog()}} banner={pdfNotice?<View testID="narrative-pdf-notice" accessibilityRole="alert" accessibilityLiveRegion="polite" style={cardStyle}>{txt(pdfNotice)}{action('확인',()=>setPdfNotice(''))}</View>:undefined}>
 {narrativeRehearsal.enabled&&txt('ISOLATED REHEARSAL · SYNTHETIC PURCHASE / PREVIEW ONLY')}
 <View style={styles.links}>{action('전문 분야',()=>go({view:'catalog'}),false,'narrative-nav-catalog')}{action('내 해설 보관함',()=>go({view:'library'}),false,'narrative-nav-library')}{action('기존 기록',()=>router.push('/records'),false,'narrative-nav-legacy')}</View>
 {notice&&<View accessibilityRole="alert" accessibilityLiveRegion="polite" style={cardStyle}>{txt(notice)}{action('다시 시도',()=>void reload())}</View>}
 {catalogStatus==='error'&&<View style={cardStyle}>{txt('상품 상태를 불러오지 못했습니다.')}{action('다시 시도',()=>void refreshCatalog())}</View>}
 {mode==='catalog'&&<>{NARRATIVE_SPECIALTIES.map(row=><Pressable key={row[0]} testID={'narrative-specialty-'+row[0]} accessibilityRole="button" accessibilityLabel={name(row[0])+' '+character(row[0])} onPress={()=>go({view:'detail',specialty:row[0]})} style={[...cardStyle,styles.character]}><Image source={resolveMobileChatPortraitV1(row[1])??extraPortraits[row[1]]} style={styles.image} resizeMode="cover" accessible={false}/><View style={styles.info}>{txt(character(row[0]))}<Text accessibilityRole="header" style={[styles.h2,{color:colors.ink}]}>{name(row[0])}</Text>{txt(narrativeDescription(row[0],locale))}{txt(catalogStatus==='loading'?'확인 중':narrativeCanPurchase(catalog,row[0])?'구매 가능':'제공 준비 중')}</View></Pressable>)}<View style={cardStyle}>{txt('기간별 운세')}{action('올해의 운세',()=>router.push({pathname:'/reading/scene',params:{reader:'seyeon',topic:'year'}}))}{action('이달의 운세',()=>router.push({pathname:'/reading/scene',params:{reader:'seyeon',topic:'month'}}))}</View></>}
 {mode==='detail'&&specialty&&<><View style={cardStyle}><Text accessibilityRole="header" style={[styles.h2,{color:colors.ink}]}>{character(specialty)} · {name(specialty)}</Text><Image source={resolveMobileChatPortraitV1(NARRATIVE_SPECIALTIES.find(x=>x[0]===specialty)![1])??extraPortraits[NARRATIVE_SPECIALTIES.find(x=>x[0]===specialty)![1]]} style={styles.image} resizeMode="cover" accessible={false}/>{txt(narrativeDescription(specialty,locale))}{txt('독립 기본 해설 · 7개 구성')}{txt('가격 및 판매 준비 중')}{txt(READING_RETENTION_DISCLOSURE)}</View><View style={cardStyle}><Text accessibilityRole="header" style={[styles.h2,{color:colors.ink}]}>{t('기본 해설 구성')}</Text>{NARRATIVE_SECTIONS.map((s,i)=><Text key={s[0]} style={[styles.body,{color:colors.ink}]}>{i+1}. {narrativeSectionName(s[0],locale)}</Text>)}</View><View style={cardStyle}><Text accessibilityRole="header" style={[styles.h2,{color:colors.ink}]}>{t('출생 정보 및 구매 상태')}</Text>{personal}{state==='ready'&&<>{txt(birth?'저장된 출생 정보 확인 완료':'출생 정보가 필요합니다.')}{birth&&txt(birth.currentRevision.input.birthDate+' · '+(birth.currentRevision.input.birthTime??t('시간 정보 없음')))}{action(birth?'출생 정보 확인':'출생 정보 등록',()=>router.push('/birth'))}{txt(items.some(i=>i.specialtyId===specialty&&i.chapterId===null)?'구매한 해설이 있습니다.':'구매 전')}</>}{txt(READING_RETENTION_DISCLOSURE)}{action('현재 구매할 수 없습니다.',()=>undefined,true)}{narrativeRehearsal.enabled&&state==='ready'&&birth&&!items.some(i=>i.specialtyId===specialty&&i.chapterId===null)&&action('Rehearsal purchase (no payment)',()=>void purchase(specialty,null,null),busy,'narrative-rehearsal-buy-'+specialty)}</View>{narrativeRehearsal.enabled&&specialty==='romance'&&pair&&(pair.canConsent||pair.canRevoke)&&<View style={cardStyle}>{txt('Synthetic counterpart consent')}{txt('Romantic partner · two existing birth revisions · preview only')}{pair.canConsent?action('Accept synthetic pair invitation',()=>void pairAction(true),busy,'v11-pair-consent'):action('Revoke synthetic pair consent',()=>void pairAction(false),busy,'v11-pair-revoke')}</View>}{items.filter(i=>i.specialtyId===specialty&&i.chapterId===null).map(itemCard)}<View style={cardStyle}><Text accessibilityRole="header" style={[styles.h2,{color:colors.ink}]}>{t('심화 챕터')}</Text>{narrativeChapters(catalog,specialty).map(c=><View key={c.id} style={styles.chapter}>{txt(narrativeChapterCopy(c.id,c.title,locale))}{c.meaningSupport?.includes('bounded')&&txt('Bounded support')}{c.meaningLimit&&txt(t('Source text · Korean')+': '+c.meaningLimit)}{txt(c.unavailable?'현재 제공하지 않음':'제공 준비 중')}</View>)}{['romance','marriage','interpersonal'].includes(specialty)&&<>{txt('궁합 · 두 사람의 출생 정보 필요')}{txt('제공 준비 중')}</>}</View></>}
 {mode==='library'&&<>{personal}{state==='ready'&&(items.length?items.map(itemCard):txt('구매한 전문 해설이 없습니다.'))}<View style={cardStyle}>{txt('이전에 구매한 해설은 기존 기록에서 그대로 열람할 수 있습니다.')}{action('기존 기록 열기',()=>router.push('/records'))}</View></>}
 {mode==='reader'&&<>{personal}{state==='ready'&&(!selected||selected.status==='revoked'||selected.status==='deleted')&&<View accessibilityRole="alert" accessibilityLiveRegion="polite" testID="narrative-access-denied">{txt('열람 권한을 확인할 수 없습니다.')}</View>}{selected&&<>{itemCard(selected)}{sections&&<View testID="narrative-reader-content" style={cardStyle}>{selected.engineVersion==='expert_v11_preview'&&txt('Preview content is in Korean.')}<Text accessibilityRole="header" style={[styles.h2,{color:colors.ink}]}>{t('목차')}</Text>{action('전체 해설 읽기',()=>setSectionIndex(null),false,'narrative-toc-all')}{sections.map((s,i)=><View key={s.id}>{action(sectionTitle(s,selected.specialtyId,selected.chapterId),()=>setSectionIndex(i),false,'narrative-toc-'+i)}</View>)}{sections.filter((_,i)=>sectionIndex===null||sectionIndex===i).map(s=><View key={s.id} testID={`narrative-section-${s.id}`} style={styles.section}><Text accessibilityRole="header" style={[styles.h2,{color:colors.ink}]}>{sectionTitle(s,selected.specialtyId,selected.chapterId)}</Text>{s.state&&txt(t('Source state: '+s.state)+' ? '+t('Evidence references')+': '+s.evidenceCount)}{s.paragraphs.map((p,i)=><Text key={i} style={[styles.paragraph,{color:colors.ink}]}>{p}</Text>)}</View>)}</View>}{selected.chapterId!==null&&action('기본 해설',()=>go({view:'reader',specialty:selected.specialtyId,reading:selected.readingId}))}<View style={cardStyle}>{txt('심화 챕터')}{narrativeChapters(catalog,selected.specialtyId).map(c=>{const owned=items.find(i=>i.readingId===selected.readingId&&i.specialtyId===selected.specialtyId&&i.chapterId===c.id);return <View key={c.id} style={styles.chapter}>{txt(narrativeChapterCopy(c.id,c.title,locale))}{owned?action(statuses[owned.status],()=>open(owned),false,'narrative-chapter-'+c.id):<>{txt(c.unavailable?'현재 제공하지 않음':'제공 준비 중')}{narrativeRehearsal.enabled&&selected.chapterId===null&&selected.status==='ready'&&!c.unavailable&&(selected.engineVersion==='expert_v11_preview'||selected.specialtyId==='wealth'&&c.id==='wealth.acquire')&&action('Rehearsal chapter purchase',()=>void purchase(selected.specialtyId,c.id,selected.readingId),busy,'narrative-rehearsal-buy-'+c.id)}{narrativeRehearsal.enabled&&selected.engineVersion==='expert_v11_preview'&&selected.chapterId===null&&selected.status==='ready'&&c.id==='romance.develop'&&pair?.consentId&&action('Purchase pair preview · romantic partner',()=>void purchase(selected.specialtyId,c.id,selected.readingId,pair.consentId!),busy,'v11-pair-purchase')}</>}</View>})}</View></>}{action('보관함으로 돌아가기',()=>go({view:'library'}))}</>}
 </MobileScreen>;
}
const styles=StyleSheet.create({card:{borderWidth:1,borderRadius:16,padding:18,gap:12},character:{flexDirection:'row',alignItems:'center',padding:12},image:{width:100,height:136,borderRadius:12},info:{flex:1,gap:4},body:{fontSize:15,lineHeight:24},h2:{fontSize:21,fontWeight:'700',lineHeight:29},button:{minHeight:48,borderWidth:1,borderRadius:10,padding:12,justifyContent:'center'},buttonText:{fontSize:15,fontWeight:'600'},links:{gap:8},chapter:{gap:6,borderBottomWidth:StyleSheet.hairlineWidth,paddingVertical:10,borderColor:'#8e8175'},section:{marginTop:22,gap:12},paragraph:{fontSize:17,lineHeight:30}});
