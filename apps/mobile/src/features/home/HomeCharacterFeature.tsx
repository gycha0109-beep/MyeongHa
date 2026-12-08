import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { resolveMobileChatPortraitV1 } from '@/features/chat/chat-character-portraits';
import { MOBILE_READER_VISIBLE_LAUNCH_PRESENTATIONS_V1 } from '@/features/reading/mobile-reader-presentation';
import { useMobileTheme } from '@/ui/mobile-theme';
import { MobileUiText } from '@/ui/MobileUiText';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';

/**
 * Product-only editorial entrance to the character hub.
 * Uses the bundled canonical character portrait. This never grants Chat
 * access, implies a working AI response, or exposes held thread history.
 */
const HOME_OTHER_FEATURED_READERS_V1 = Object.freeze(
  MOBILE_READER_VISIBLE_LAUNCH_PRESENTATIONS_V1.filter(({ key }) => key === 'baekheon' || key === 'yeoul'),
);

export function HomeCharacterFeature() {
  const { colors } = useMobileTheme();
  const { t } = useMobileUiLocale();
  const portrait = resolveMobileChatPortraitV1('seyeon');
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeading}>
        <Text style={[styles.kicker, { color: colors.gold }]}>YOUR STORY, MYEONGHA</Text>
        <MobileUiText style={[styles.sectionTitle, { color: colors.ink }]}>아홉 가지 전문 해설</MobileUiText>
      </View>
      <View style={styles.hero}>
        <View pointerEvents="none" style={styles.imageCrop}>
          {portrait !== null ? (
            <Image source={portrait} resizeMode="cover" style={styles.portrait} accessible={false} />
          ) : null}
          <View style={styles.imageShade} />
        </View>
        <View pointerEvents="none" style={styles.innerBorder} />
        <View style={styles.heroContent}>
          <MobileUiText style={styles.heroEyebrow}>MEET SEYEON · 세연</MobileUiText>
          <MobileUiText style={styles.heroTitle}>당신의 삶을 읽는 아홉 가지 시선</MobileUiText>
          <MobileUiText style={styles.heroDescription}>전문 분야를 선택하고 해설을 기록으로 남기세요.</MobileUiText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('전문 분야 선택 화면으로 이동')}
            onPress={() => router.push('/narrative')}
            style={({ pressed }) => [styles.heroAction, pressed && styles.actionPressed]}
          >
            <MobileUiText style={styles.heroActionText}>전문 분야 둘러보기</MobileUiText>
            <Text style={styles.heroActionArrow} accessible={false}>→</Text>
          </Pressable>
        </View>
      </View>
      <View style={styles.featuredReaderList}>
        {HOME_OTHER_FEATURED_READERS_V1.map((reader) => {
          const readerPortrait = resolveMobileChatPortraitV1(reader.key);
          return (
            <Pressable
              key={reader.key}
              accessibilityRole="button"
              accessibilityLabel={t(reader.name)}
              onPress={() => router.push('/narrative')}
              style={({ pressed }) => [
                styles.featuredReaderCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && styles.actionPressed,
              ]}
            >
              {readerPortrait !== null ? (
                <Image source={readerPortrait} style={styles.featuredReaderPortrait} resizeMode="cover" accessible={false} />
              ) : null}
              <View style={styles.featuredReaderCopy}>
                <Text style={[styles.featuredReaderName, { color: colors.ink }]}>{t(reader.name)}</Text>
                <Text style={[styles.featuredReaderRole, { color: colors.gold }]}>{t(reader.title)}</Text>
                <Text style={[styles.featuredReaderTone, { color: colors.muted }]}>{t(reader.tone)}</Text>
              </View>
              <Text style={[styles.featuredReaderArrow, { color: colors.navy }]} accessible={false}>›</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.quickActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('내 사주 화면으로 이동')}
          onPress={() => router.push('/reading')}
          style={({ pressed }) => [
            styles.quickAction,
            { backgroundColor: colors.surface, borderColor: colors.border },
            pressed && styles.actionPressed,
          ]}
        >
          <Text style={[styles.quickSymbol, { color: colors.gold }]}>命</Text>
          <View style={styles.quickCopy}>
            <MobileUiText style={[styles.quickTitle, { color: colors.ink }]}>내 사주</MobileUiText>
            <MobileUiText style={[styles.quickSubtitle, { color: colors.muted }]}>명식과 풀이 살펴보기</MobileUiText>
          </View>
          <Text style={[styles.quickArrow, { color: colors.navy }]}>›</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('지난 이야기 기록 화면으로 이동')}
          onPress={() => router.push('/records')}
          style={({ pressed }) => [
            styles.quickAction,
            { backgroundColor: colors.surface, borderColor: colors.border },
            pressed && styles.actionPressed,
          ]}
        >
          <Text style={[styles.quickSymbol, { color: colors.gold }]}>錄</Text>
          <View style={styles.quickCopy}>
            <MobileUiText style={[styles.quickTitle, { color: colors.ink }]}>지난 이야기</MobileUiText>
            <MobileUiText style={[styles.quickSubtitle, { color: colors.muted }]}>저장된 기록 확인하기</MobileUiText>
          </View>
          <Text style={[styles.quickArrow, { color: colors.navy }]}>›</Text>
        </Pressable>
      </View>
      <MobileUiText style={[styles.accessNote, { color: colors.muted }]}>
        해설 제공 여부와 기록 접근은 로그인 및 현재 서비스 상태에 따라 달라집니다.
      </MobileUiText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 13 },
  sectionHeading: { gap: 4 },
  kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 1.7 },
  sectionTitle: { fontSize: 23, fontWeight: '800', letterSpacing: -0.5 },
  hero: {
    height: 350,
    borderRadius: 22,
    backgroundColor: '#0E2032',
    borderWidth: 1,
    borderColor: '#B89260',
    overflow: 'hidden',
    position: 'relative',
  },
  imageCrop: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    overflow: 'hidden',
  },
  portrait: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: '100%',
    height: '100%',
    opacity: 0.88,
  },
  imageShade: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    backgroundColor: 'rgba(9, 22, 36, 0.43)',
  },
  innerBorder: {
    position: 'absolute',
    top: 9,
    right: 9,
    bottom: 9,
    left: 9,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(230,194,137,0.38)',
  },
  heroContent: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'flex-start',
    gap: 13,
    paddingHorizontal: 24,
    paddingBottom: 26,
    paddingTop: 22,
  },
  heroEyebrow: { fontSize: 10, color: '#F0CE91', fontWeight: '900', letterSpacing: 1.7 },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 29,
    fontWeight: '800',
    lineHeight: 39,
    letterSpacing: -0.8,
    maxWidth: 260,
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  heroDescription: { color: '#FBF0DF', fontSize: 13, fontWeight: '600' },
  heroAction: {
    marginTop: 3,
    minHeight: 48,
    minWidth: 192,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#E8C48D',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 18,
  },
  heroActionText: { color: '#102337', fontSize: 14, fontWeight: '900' },
  heroActionArrow: { color: '#102337', fontSize: 18, fontWeight: '800' },
  actionPressed: { opacity: 0.78 },
  featuredReaderList: { gap: 10 },
  featuredReaderCard: {
    minHeight: 104, borderWidth: 1, borderRadius: 17,
    padding: 12, flexDirection: 'row', alignItems: 'center', gap: 13,
  },
  featuredReaderPortrait: { width: 76, height: 78, borderRadius: 11 },
  featuredReaderCopy: { flex: 1, gap: 3 },
  featuredReaderName: { fontSize: 17, fontWeight: '900' },
  featuredReaderRole: { fontSize: 12, fontWeight: '800' },
  featuredReaderTone: { fontSize: 12, lineHeight: 17 },
  featuredReaderArrow: { fontSize: 23, fontWeight: '800' },
  quickActions: { flexDirection: 'row', gap: 10 },
  quickAction: {
    flex: 1,
    minHeight: 124,
    borderWidth: 1,
    borderRadius: 17,
    paddingHorizontal: 14,
    paddingVertical: 14,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  quickSymbol: { fontSize: 20, fontWeight: '800' },
  quickCopy: { gap: 4, maxWidth: '100%' },
  quickTitle: { fontSize: 15, fontWeight: '800' },
  quickSubtitle: { fontSize: 11, lineHeight: 17 },
  quickArrow: { position: 'absolute', top: 13, right: 14, fontSize: 20, fontWeight: '700' },
  accessNote: { fontSize: 11, lineHeight: 17 },
});
