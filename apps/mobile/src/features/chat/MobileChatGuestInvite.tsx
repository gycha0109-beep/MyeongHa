import {Pressable,StyleSheet,Text,View} from 'react-native';
import {MobileFadeModal} from '@/ui/MobileFadeModal';
import {MobileBrandTitle} from '@/ui/MobileBrandType';
import {useMobileTheme} from '@/ui/mobile-theme';
import {useMobileUiLocale} from '@/ui/mobile-ui-locale';

const copy={
 'ko-KR':{title:'로그인하고 명하의 캐릭터에게 직접 사주를 물어보세요.',body:'로그인하고 궁금한 이야기를 나눠보세요.',login:'로그인 / 회원가입',later:'나중에'},
 'en-US':{title:'Ask MyeongHa’s guides about your Saju!',body:'Sign in to start a conversation about what matters to you.',login:'Sign in / sign up',later:'Not now'},
 'ja-JP':{title:'命河の案内人に四柱推命を聞いてみましょう！',body:'ログインして気になることを話してみましょう。',login:'ログイン / 新規登録',later:'あとで'},
 'zh-CN':{title:'向命河的向导询问四柱命理吧！',body:'登录后聊聊你想了解的事。',login:'登录 / 注册',later:'稍后'},
 'zh-TW':{title:'向命河的嚮導詢問四柱命理吧！',body:'登入後聊聊你想了解的事。',login:'登入 / 註冊',later:'稍後'}
} as const;

export function MobileChatGuestInvite({visible,onDismiss,onLogin}:{visible:boolean;onDismiss:()=>void;onLogin:()=>void}){
 const {colors}=useMobileTheme(),{locale}=useMobileUiLocale(),c=copy[locale]??copy['ko-KR'];
 return <MobileFadeModal visible={visible} transparent onRequestClose={onDismiss}>
  <View style={s.overlay}>
   <View accessibilityViewIsModal testID="chat-guest-invite" style={[s.sheet,{backgroundColor:colors.surface,borderColor:colors.gold}]}>
    <Text style={[s.kicker,{color:colors.gold}]}>MYEONGHA · CHAT</Text>
    <MobileBrandTitle style={[s.title,{color:colors.ink}]}>{c.title}</MobileBrandTitle>
    <Text style={[s.body,{color:colors.muted}]}>{c.body}</Text>
    <Pressable testID="chat-guest-login" accessibilityRole="button" onPress={onLogin} style={[s.primary,{backgroundColor:colors.navy}]}><Text style={[s.primaryText,{color:colors.canvas}]}>{c.login}</Text></Pressable>
    <Pressable testID="chat-guest-later" accessibilityRole="button" onPress={onDismiss} style={s.later}><Text style={{fontSize:14,color:colors.muted,fontWeight:'600'}}>{c.later}</Text></Pressable>
   </View>
  </View>
 </MobileFadeModal>;
}
const s=StyleSheet.create({overlay:{flex:1,backgroundColor:'rgba(9,20,26,.6)',alignItems:'center',justifyContent:'center',padding:22},sheet:{width:'100%',maxWidth:420,borderRadius:22,borderWidth:1,padding:27,gap:15,elevation:8},kicker:{fontSize:11,letterSpacing:1.8,fontWeight:'700'},title:{fontSize:25,lineHeight:36},body:{fontSize:15,lineHeight:24,marginBottom:10},primary:{minHeight:52,borderRadius:12,alignItems:'center',justifyContent:'center',paddingHorizontal:10},primaryText:{fontSize:15,fontWeight:'700'},later:{minHeight:44,alignItems:'center',justifyContent:'center'}});
