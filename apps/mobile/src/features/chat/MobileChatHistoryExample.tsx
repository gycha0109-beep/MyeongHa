import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useMobileTheme} from '@/ui/mobile-theme';
import {useMobileUiLocale} from '@/ui/mobile-ui-locale';

const copy={
 'ko-KR':{title:'대화 제목을 수정하거나 기록을 삭제할 수 있어요.',label:'예시 · 지난 대화',note:'실제 대화 기록이 아닌 연습용 예시입니다.',rename:'수정',remove:'삭제',hint:'예시 대화를 눌러 다음 단계로 이동하세요.'},
 'en-US':{title:'You can edit chat titles or delete chat history.',label:'Example · Past conversation',note:'This is an example, not your actual history.',rename:'Edit',remove:'Delete',hint:'Tap the example conversation to continue.'},
 'ja-JP':{title:'会話のタイトルを編集したり履歴を削除できます。',label:'例 · 過去の会話',note:'実際の履歴ではなく練習用の例です。',rename:'編集',remove:'削除',hint:'例の会話をタップして次へ進みましょう。'},
 'zh-CN':{title:'你可以修改对话标题或删除记录。',label:'示例 · 过去的对话',note:'这是练习示例，并非真实记录。',rename:'编辑',remove:'删除',hint:'点击示例对话继续。'},
 'zh-TW':{title:'你可以修改對話標題或刪除記錄。',label:'範例 · 過去的對話',note:'這是練習範例，並非真實記錄。',rename:'編輯',remove:'刪除',hint:'點擊範例對話繼續。'}
} as const;

export function MobileChatHistoryExample({onAdvance}:{onAdvance:()=>void}){
 const {colors}=useMobileTheme(),{locale}=useMobileUiLocale(),c=copy[locale]??copy['ko-KR'];
 return <View testID="chat-history-example" style={s.root}>
  <View style={[s.guide,{borderColor:colors.gold,backgroundColor:colors.canvas}]}><Text style={[s.kicker,{color:colors.gold}]}>03 / 04</Text><Text accessibilityRole="header" style={[s.title,{color:colors.ink}]}>{c.title}</Text><Text style={[s.note,{color:colors.muted}]}>{c.note}</Text></View>
  <View style={[s.row,{borderColor:colors.border}]}><Pressable accessibilityRole="button" testID="chat-history-example-row" onPress={onAdvance} style={s.item}><Text style={[s.label,{color:colors.ink}]}>{c.label}</Text></Pressable><View accessibilityLabel={c.rename} style={[s.control,{borderColor:colors.border}]}><Text style={{color:colors.ink,fontWeight:'700'}}>{c.rename}</Text></View><View accessibilityLabel={c.remove} style={[s.control,{borderColor:colors.border}]}><Text style={{color:colors.ink,fontWeight:'700'}}>{c.remove}</Text></View></View>
  <Text style={[s.note,{color:colors.muted}]}>{c.hint}</Text>
 </View>;
}
const s=StyleSheet.create({root:{gap:12},guide:{borderWidth:1,borderRadius:10,padding:12,gap:6},kicker:{fontSize:11,letterSpacing:1,fontWeight:'700'},title:{fontSize:16,lineHeight:22,fontWeight:'700'},note:{fontSize:13,lineHeight:19},row:{flexDirection:'row',alignItems:'center',gap:8,borderBottomWidth:StyleSheet.hairlineWidth,minHeight:62},item:{flex:1,minHeight:44,justifyContent:'center'},label:{fontSize:15,fontWeight:'600'},control:{minHeight:40,borderWidth:1,borderRadius:9,paddingHorizontal:10,alignItems:'center',justifyContent:'center'}});
