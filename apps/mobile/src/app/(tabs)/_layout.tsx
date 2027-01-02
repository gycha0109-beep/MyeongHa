import { Tabs } from 'expo-router';
import { Image, StyleSheet, View, type ColorValue } from 'react-native';
import { MobileChatGuideHost } from '@/features/chat/MobileChatGuideHost';
import { MobileBrandHeader } from '@/ui/MobileBrandHeader';

import { useMobileTheme } from '@/ui/mobile-theme';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';

const iconByRoute = Object.freeze({
  index: require('../../../assets/brand/nav-home.png'),
  reading: require('../../../assets/brand/nav-saju.png'),
  chat: require('../../../assets/brand/nav-talk.png'),
  records: require('../../../assets/brand/nav-report.png'),
  my: require('../../../assets/brand/nav-my.png'),
});
function TabIcon({ route, color, focused }: { route: keyof typeof iconByRoute; color: ColorValue; focused:boolean }) {
  return <View style={styles.iconFrame}><Image source={iconByRoute[route]} accessible={false} style={[styles.icon,{tintColor:color}]} />{focused&&<View style={[styles.indicator,{backgroundColor:color}]} />}</View>;
}

export default function TabLayout() {
  const { colors } = useMobileTheme();
  const { t } = useMobileUiLocale();
  return (
    <MobileChatGuideHost><Tabs
      screenOptions={{
        headerShown: true,
        header: () => <MobileBrandHeader />,
        tabBarActiveTintColor: colors.navy,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: [styles.tabBar, { backgroundColor: colors.surface, borderTopColor: colors.border }],
        tabBarLabelStyle: styles.label,
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('홈'), tabBarIcon: ({ color,focused }) => <TabIcon route="index" color={color} focused={focused} /> }} />
      <Tabs.Screen name="reading" options={{ title: t('사주'), tabBarIcon: ({ color,focused }) => <TabIcon route="reading" color={color} focused={focused} /> }} />
      <Tabs.Screen name="chat" options={{ title: t('대화'), tabBarIcon: ({ color,focused }) => <TabIcon route="chat" color={color} focused={focused} /> }} />
      <Tabs.Screen name="records" options={{ title: t('기록'), tabBarIcon: ({ color,focused }) => <TabIcon route="records" color={color} focused={focused} /> }} />
      <Tabs.Screen name="my" options={{ href: null, title: t('마이'), tabBarIcon: ({ color,focused }) => <TabIcon route="my" color={color} focused={focused} /> }} />
    </Tabs></MobileChatGuideHost>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    minHeight: 62,
    paddingTop: 5,
    paddingBottom: 4,
    borderTopWidth: 1,
    borderTopColor: '#DCC9A8',
    backgroundColor: '#FBF7EF',
  },
  label: { fontSize: 12, fontWeight: '700' },
  iconFrame: {alignItems:'center',justifyContent:'center',width:44,height:32},
  icon: { width:25,height:25,resizeMode:'contain' },
  indicator:{position:'absolute',bottom:-1,height:2,width:15,borderRadius:2},
});
