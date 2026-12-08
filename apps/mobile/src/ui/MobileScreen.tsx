import type { PropsWithChildren, ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { mobileColors } from '@/ui/mobile-colors';
import { useMobileThemedStyles } from '@/ui/use-mobile-themed-styles';
import { useMobileTheme } from '@/ui/mobile-theme';

type MobileScreenProps = PropsWithChildren<{
  title: string;
  eyebrow?: string;
  description?: ReactNode;
  banner?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}>;

export function MobileScreen({ title, eyebrow, description, banner, refreshing = false, onRefresh, children }: MobileScreenProps) {
  const styles = useMobileThemedStyles(staticStyles);
  const { colors, theme } = useMobileTheme();
  return (
    <View style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
      {banner ? <View style={{paddingHorizontal:24,paddingTop:8}}>{banner}</View> : null}
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={onRefresh === undefined ? undefined : (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.navy}
            colors={[colors.navy]}
          />
        )}
      >
        <View style={styles.header}>
          {eyebrow ? <Text style={[styles.eyebrow, { color: theme === 'light' ? '#89602C' : colors.gold }]}>{eyebrow}</Text> : null}
          <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>{title}</Text>
          {description ? <Text style={[styles.description, { color: colors.muted }]}>{description}</Text> : null}
        </View>
        {children}
      </ScrollView>
    </View>  );
}

export function FoundationCard({ title, body }: { title: string; body: string }) {
  const styles = useMobileThemedStyles(staticStyles);
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.cardBody}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: mobileColors.canvas },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 36, gap: 22 },
  header: { gap: 8 },
  eyebrow: { color: mobileColors.gold, fontSize: 13, fontWeight: '800', letterSpacing: 1.1 },
  title: { color: mobileColors.ink, fontSize: 36, lineHeight: 44, fontWeight: '800' },
  description: { color: mobileColors.muted, fontSize: 17, lineHeight: 27, fontWeight: '500' },
  card: { borderWidth: 1, borderColor: mobileColors.border, borderRadius: 18, backgroundColor: mobileColors.surface, padding: 22, gap: 10 },
  cardTitle: { color: mobileColors.ink, fontSize: 23, lineHeight: 30, fontWeight: '800' },
  cardBody: { color: mobileColors.muted, fontSize: 16, lineHeight: 25, fontWeight: '500' },
});
const staticStyles = styles;
