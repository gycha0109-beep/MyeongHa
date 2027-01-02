import type { PropsWithChildren, ReactNode, RefObject } from 'react';
import { Image, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import {MobileReportFontProvider,MobileReportText} from '@/features/records/MobileReportTypography';
import { MobileBrandTitle } from '@/ui/MobileBrandType';
import { mobileColors } from '@/ui/mobile-colors';
import { useMobileThemedStyles } from '@/ui/use-mobile-themed-styles';
import { useMobileTheme } from '@/ui/mobile-theme';

type MobileScreenProps = PropsWithChildren<{
  title: string;
  eyebrow?: string;
  description?: ReactNode;
  banner?: ReactNode;
  decorativeHeader?: "archive"|"saju";
  refreshing?: boolean;
  onRefresh?: () => void;
  viewportRef?: RefObject<View | null>;
  scrollRef?: RefObject<ScrollView | null>;
  onViewportScroll?: () => void;
}>;

export function MobileScreen({ title, eyebrow, description, banner, decorativeHeader, refreshing = false, onRefresh, children, viewportRef, scrollRef, onViewportScroll }: MobileScreenProps) {
  const styles = useMobileThemedStyles(staticStyles);
  const { colors, theme } = useMobileTheme();
  const headerArt=decorativeHeader==='archive'?require('../../assets/brand/records-archive.webp'):decorativeHeader==='saju'?(theme==='dark'?require('../../assets/brand/saju-dark.webp'):require('../../assets/brand/saju-light.webp')):null;
  return (
    <View ref={viewportRef} collapsable={false} style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
      {banner ? <View style={{paddingHorizontal:24,paddingTop:8}}>{banner}</View> : null}
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        onScroll={onViewportScroll}
        onScrollBeginDrag={onViewportScroll}
        scrollEventThrottle={onViewportScroll ? 32 : undefined}
        refreshControl={onRefresh === undefined ? undefined : (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.navy}
            colors={[colors.navy]}
          />
        )}
      >
        <View style={[styles.header,headerArt&&[styles.decorativeHeader,{backgroundColor:colors.surface,borderColor:colors.border}]]}>
          {headerArt&&<View pointerEvents="none" style={styles.headerArtFrame}>
            <Image source={headerArt} resizeMode="cover" accessible={false} style={[styles.headerArt,{opacity:theme==='dark'?.76:.43}]}/>
            <Image source={theme==='dark'?require('../../assets/brand/hero-fade-dark.png'):require('../../assets/brand/hero-fade-light.png')} resizeMode="stretch" accessible={false} style={[styles.headerArt,{tintColor:colors.surface}]}/>
            {decorativeHeader==='archive'&&<Image source={theme==='dark'?require('../../assets/brand/portrait-fade-dark.png'):require('../../assets/brand/portrait-fade-light.png')} resizeMode="stretch" accessible={false} style={[styles.headerBottomBlend,{tintColor:colors.surface}]}/>}
          </View>}
          {eyebrow ? <Text style={[styles.eyebrow, { color: theme === 'light' ? '#89602C' : colors.gold }]}>{eyebrow}</Text> : null}
          {decorativeHeader==='archive'?<MobileReportFontProvider><MobileReportText accessibilityRole="header" style={[styles.title,{color:colors.ink}]}>{title}</MobileReportText></MobileReportFontProvider>:<MobileBrandTitle accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>{title}</MobileBrandTitle>}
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
  content: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 36, gap: 22 },
  header: { gap: 8 },
  decorativeHeader:{minHeight:151,padding:19,borderRadius:14,borderWidth:1,overflow:'hidden',justifyContent:'center'},
  headerArtFrame:{position:'absolute',top:0,right:0,bottom:0,left:0},
  headerArt:{position:'absolute',top:0,right:0,bottom:0,left:0,width:'100%',height:'100%'},
  headerBottomBlend:{position:'absolute',bottom:0,left:0,width:'100%',height:'28%',opacity:.82},
  eyebrow: { color: mobileColors.gold, fontSize: 13, fontWeight: '800', letterSpacing: 1.1 },
  title: { color: mobileColors.ink, fontSize: 32, lineHeight: 42, fontWeight: '800' },
  description: { color: mobileColors.muted, fontSize: 17, lineHeight: 27, fontWeight: '500' },
  card: { borderWidth: 1, borderColor: mobileColors.border, borderRadius: 18, backgroundColor: mobileColors.surface, padding: 22, gap: 10 },
  cardTitle: { color: mobileColors.ink, fontSize: 23, lineHeight: 30, fontWeight: '800' },
  cardBody: { color: mobileColors.muted, fontSize: 16, lineHeight: 25, fontWeight: '500' },
});
const staticStyles = styles;
