import {router} from 'expo-router';
import {useEffect,useRef,useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {MobileScreen} from '@/ui/MobileScreen';
import {useMobileTheme} from '@/ui/mobile-theme';
import {useMobileUiLocale} from '@/ui/mobile-ui-locale';
import {subscribeMobileSubjectCredentialChangesV1} from '@/core/session/mobile-subject-credential-changes';
import {nativeMobileRuntimeV1 as runtime} from '@/core/runtime/native-mobile-runtime';
import {createMobileChatTurnIdV1} from '@/features/chat/mobile-chat-turn-id';
import {CONTACT_CATEGORIES,sendMobileContact,validateContact,type ContactDraft} from '@/features/my/mobile-contact-service';
import {contactMobileText} from '@/features/my/mobile-contact-copy';

const blank:ContactDraft={category:'',name:'',email:'',subject:'',message:'',consent:false};
export default function ContactScreen(){
 const {colors}=useMobileTheme();const {locale}=useMobileUiLocale();const t=(source:string)=>contactMobileText(source,locale);
 const [draft,setDraft]=useState<ContactDraft>(blank),[expanded,setExpanded]=useState(false),[pending,setPending]=useState(false),[notice,setNotice]=useState<{sent:boolean;message:string}|null>(null);
 const id=useRef<string|null>(null),lock=useRef(false),epoch=useRef(0);
 useEffect(()=>{let active=true;const refresh=()=>{const n=++epoch.current;id.current=null;setDraft(blank);setNotice(null);void runtime.memberSession.read().then(session=>{if(active&&n===epoch.current&&session?.user.email)setDraft(prev=>prev.email?prev:{...prev,email:session.user.email!})}).catch(()=>undefined)};refresh();const unsub=subscribeMobileSubjectCredentialChangesV1(refresh);return()=>{active=false;epoch.current++;unsub()}},[]);
 function update<K extends keyof ContactDraft>(key:K,value:ContactDraft[K]){if(lock.current)return;id.current=null;setNotice(null);setDraft(prev=>({...prev,[key]:value}))}
 async function submit(){if(lock.current)return;const invalid=validateContact(draft);if(invalid){setNotice({sent:false,message:invalid});return}lock.current=true;setPending(true);setNotice(null);id.current??=createMobileChatTurnIdV1();const n=epoch.current;const submissionId=id.current;
  try{const result=await runtime.subjectSession.withActiveBearer(b=>sendMobileContact(runtime.config.apiOrigin,b,draft,submissionId));if(n!==epoch.current)return;setNotice(result);if(result.sent){id.current=null;setDraft({...blank,email:draft.email})}}
  catch{if(n===epoch.current)setNotice({sent:false,message:'네트워크 오류가 발생했습니다. 연결을 확인한 뒤 다시 시도해주세요.'})}
  finally{lock.current=false;setPending(false)}
 }
 const field=(key:'name'|'email'|'subject'|'message',label:string,max:number,placeholder:string)=><View style={st.field}><Text style={[st.label,{color:colors.ink}]}>{t(label)}</Text><TextInput value={draft[key]} onChangeText={v=>update(key,v)} editable={!pending} maxLength={max} multiline={key==='message'} autoCapitalize={key==='email'?'none':'sentences'} keyboardType={key==='email'?'email-address':'default'} placeholder={t(placeholder)} placeholderTextColor={colors.muted} style={[st.input,{color:colors.ink,borderColor:colors.border,backgroundColor:colors.surface},key==='message'&&st.message]}/></View>;
 const category=CONTACT_CATEGORIES.find(([key])=>key===draft.category);
 return <MobileScreen title={t('문의하기')} description={t('확인 후 입력하신 이메일로 답변드리겠습니다.')}>
  <Pressable accessibilityRole="button" onPress={()=>router.back()} style={st.back}><Text style={{color:colors.gold,fontWeight:'600'}}>{t('← 마이페이지로 돌아가기')}</Text></Pressable>
  <View style={st.field}><Text style={[st.label,{color:colors.ink}]}>{t('문의 유형')}</Text><Pressable disabled={pending} accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(!expanded)} style={[st.select,{borderColor:colors.border,backgroundColor:colors.surface}]}><Text style={{color:colors.ink}}>{t(category?.[1]??'문의 유형을 선택해주세요')}</Text><Text style={{color:colors.gold}}>⌄</Text></Pressable>
  {expanded&&<View style={{borderBottomWidth:1,borderColor:colors.border}}>{CONTACT_CATEGORIES.map(([value,label])=><Pressable key={value} accessibilityRole="radio" accessibilityState={{selected:value===draft.category}} onPress={()=>{update('category',value);setExpanded(false)}} style={[st.select,{borderColor:colors.border,borderWidth:0,borderBottomWidth:StyleSheet.hairlineWidth}]}><Text style={{color:colors.ink}}>{t(label)}</Text><Text style={{color:colors.gold}}>{value===draft.category?'✓':''}</Text></Pressable>)}</View>}</View>
  {field('name','이름 또는 호칭',60,'답변 시 불러드릴 이름')}
  {field('email','답변받을 이메일',254,'example@email.com')}
  {field('subject','제목',120,'문의 제목을 입력해주세요')}
  {field('message','문의 내용',4000,'발생한 상황이나 궁금한 내용을 자세히 작성해주세요.')}
  <Text style={{fontSize:12,lineHeight:19,color:colors.muted}}>{t('비밀번호, 인증번호, 결제카드 전체 번호 등 민감한 정보는 입력하지 마세요.')}</Text>
  <Pressable accessibilityRole="checkbox" accessibilityState={{checked:draft.consent}} disabled={pending} onPress={()=>update('consent',!draft.consent)} style={st.consent}><View style={[st.check,{borderColor:colors.gold,backgroundColor:draft.consent?colors.gold:'transparent'}]}><Text style={{color:colors.canvas,fontWeight:'800'}}>{draft.consent?'✓':''}</Text></View><Text style={{flex:1,color:colors.ink,fontSize:13,lineHeight:20}}>{t('문의 처리 및 답변을 위해 입력한 이메일과 문의 내용이 운영자에게 전달되는 데 동의합니다.')}</Text></Pressable>
  {notice&&<Text accessibilityLiveRegion="polite" style={{color:notice.sent?colors.gold:colors.seal,fontWeight:'600',lineHeight:23}}>{t(notice.message)}</Text>}
  <Pressable accessibilityRole="button" disabled={pending} onPress={()=>void submit()} style={[st.send,{backgroundColor:colors.navy,opacity:pending?.6:1}]}><Text style={{color:colors.canvas,fontWeight:'700'}}>{t(pending?'문의 전송 중…':'문의 보내기')}</Text></Pressable>
 </MobileScreen>
}
const st=StyleSheet.create({back:{alignSelf:'flex-start',minHeight:35,justifyContent:'center'},field:{gap:6},label:{fontWeight:'600',fontSize:14},input:{borderWidth:StyleSheet.hairlineWidth,borderRadius:8,paddingHorizontal:12,paddingVertical:11,minHeight:45,fontSize:15},message:{minHeight:150,textAlignVertical:'top'},select:{minHeight:45,borderWidth:StyleSheet.hairlineWidth,borderRadius:8,paddingHorizontal:12,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},consent:{flexDirection:'row',gap:11,alignItems:'flex-start'},check:{width:21,height:21,borderWidth:1,borderRadius:4,alignItems:'center',justifyContent:'center'},send:{minHeight:49,alignItems:'center',justifyContent:'center',borderRadius:8}});
