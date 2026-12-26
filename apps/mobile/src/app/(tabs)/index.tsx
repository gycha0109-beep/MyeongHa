import { router } from 'expo-router';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { Pressable, Text, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import {
  HomeBrandHeader,
  HomeContinuationCard,
  HomeReadingTopics,
  HomeTodayCard,
} from '@/features/home/HomeComponents';
import { MobileEditorialCatalog } from '@/features/reading/MobileEditorialCatalog';
import { createMobileHomeViewModelV1 } from '@/features/home/home-view-model';
import { useMobileHomeV1 } from '@/features/home/use-mobile-home';
import { mobileColors } from '@/ui/mobile-colors';
import { useMobileThemedStyles } from '@/ui/use-mobile-themed-styles';
import { useMobileTheme } from '@/ui/mobile-theme';
import { MobileDailyZodiacFortune } from '@/features/home/MobileDailyZodiacFortune';

export default function HomeScreen() {
  const styles = useMobileThemedStyles(staticStyles);
  const { colors } = useMobileTheme();
  const { t } = useMobileUiLocale();
  const { snapshot, refresh } = useMobileHomeV1();
  const view = createMobileHomeViewModelV1(snapshot.state);

  return (
    <View style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={snapshot.refreshing}
            onRefresh={() => void refresh()}
            tintColor={colors.navy}
          />
        }
      >
        <HomeBrandHeader greeting={view.greeting} subheading={view.subheading} greetingUsesFallbackName={view.greetingUsesFallbackName} />
        <MobileEditorialCatalog home />
        <HomeTodayCard card={view.today} />
        <MobileDailyZodiacFortune snapshot={snapshot} onRefresh={refresh} />


      </ScrollView>
    </View>  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: mobileColors.canvas },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
    gap: 21,
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: mobileColors.border },
});
const staticStyles = styles;
