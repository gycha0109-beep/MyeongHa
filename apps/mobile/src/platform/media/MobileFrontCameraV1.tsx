import {MobileFadeModal} from '@/ui/MobileFadeModal';
import { MobileUiText } from '@/ui/MobileUiText';
import { useMobileUiLocale } from '@/ui/mobile-ui-locale';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  normalizeMobileFaceMediaAssetV1,
  type MobileFaceMediaAssetV1,
} from './mobile-face-media.js';

interface MobileFrontCameraPropsV1 {
  readonly onClose: () => void;
  readonly onCaptured: (photo: MobileFaceMediaAssetV1) => void;
}

export function MobileFrontCameraV1({
  onClose,
  onCaptured,
}: MobileFrontCameraPropsV1) {
  const { t } = useMobileUiLocale();
  const camera = useRef<CameraView | null>(null);
  const askedAutomatically = useRef(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Explicit "사진 촬영" opens this modal; no camera or OS prompt on app start.
  useEffect(() => {
    if (permission === null || permission.granted || askedAutomatically.current) return;
    if (!permission.canAskAgain) return;
    askedAutomatically.current = true;
    void requestPermission().catch(() => setError('카메라 권한을 확인하지 못했습니다.'));
  }, [permission, requestPermission]);

  async function capture() {
    if (!ready || capturing || camera.current === null) return;
    setCapturing(true);
    setError(null);
    try {
      const result = await camera.current.takePictureAsync({
        quality: 0.85,
        base64: false,
        exif: false,
        skipProcessing: false,
      });
      if (!result) throw new Error('camera_photo_missing');
      const photo = normalizeMobileFaceMediaAssetV1({
        uri: result.uri,
        width: result.width,
        height: result.height,
        type: 'image',
        mimeType: 'image/jpeg',
      }, 'camera');
      onCaptured(photo);
    } catch {
      setError('사진을 촬영하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setCapturing(false);
    }
  }

  return (
    <MobileFadeModal nativeFadeOnly
      visible
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="fullScreen"
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.close}>
            <MobileUiText style={styles.text}>닫기</MobileUiText>
          </Pressable>
          <View style={styles.titleGroup}>
            <Text style={styles.kicker}>MYEONGHA · CAMERA</Text>
            <MobileUiText style={styles.title}>정면 사진 촬영</MobileUiText>
          </View>
          <View style={styles.close} />
        </View>

        {permission?.granted ? (
          <View style={styles.preview}>
            <CameraView
              ref={camera}
              style={StyleSheet.absoluteFill}
              facing="front"
              mode="picture"
              mirror
              onCameraReady={() => setReady(true)}
              onMountError={() => setError('전면 카메라를 열지 못했습니다.')}
            />
            <View pointerEvents="none" style={styles.oval} />
            <View pointerEvents="none" style={styles.cameraGuide}>
              <MobileUiText style={styles.cameraGuideText}>얼굴 전체가 타원 안에 들어오도록 맞춰주세요</MobileUiText>
            </View>
          </View>
        ) : (
          <View style={styles.permission}>
            <MobileUiText style={styles.text}>
              정면 사진을 촬영하려면 카메라 권한이 필요합니다.
            </MobileUiText>
            {permission === null ? (
              <ActivityIndicator color="#ffffff" />
            ) : permission.canAskAgain ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void requestPermission()}
                style={styles.action}
              >
                <MobileUiText style={styles.actionText}>카메라 권한 허용</MobileUiText>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => void Linking.openSettings()}
                style={styles.action}
              >
                <MobileUiText style={styles.actionText}>기기 설정에서 카메라 허용</MobileUiText>
              </Pressable>
            )}
          </View>
        )}

        {error !== null ? <Text style={styles.error}>{t(error)}</Text> : null}
        <MobileUiText style={styles.hint}>밝은 곳에서 정면을 바라보고, 흔들리지 않게 촬영해 주세요.</MobileUiText>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !permission?.granted || !ready || capturing }}
          disabled={!permission?.granted || !ready || capturing}
          onPress={() => void capture()}
          style={[styles.shutter, (!permission?.granted || !ready || capturing) && styles.disabled]}
        >
          <Text style={styles.shutterText}>{t(capturing ? '촬영 중…' : '사진 촬영')}</Text>
        </Pressable>
      </SafeAreaView>
    </MobileFadeModal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1D2C' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 18, paddingTop: 21, paddingBottom: 18,
    borderBottomWidth: 1, borderBottomColor: 'rgba(214,184,142,0.22)',
  },
  titleGroup: { alignItems: 'center', gap: 5 },
  kicker: { color: '#E4C18B', fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  title: { color: '#FFF8ED', fontSize: 18, fontWeight: '900' },
  close: { width: 48, minHeight: 48, justifyContent: 'center' },
  text: { color: '#FFF8ED', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  preview: {
    flex: 1, marginHorizontal: 15, marginTop: 16,
    overflow: 'hidden', borderRadius: 20,
    borderWidth: 1, borderColor: '#947650', backgroundColor: '#14202A',
  },
  oval: {
    position: 'absolute', top: '12%', left: '15%', width: '70%', height: '71%',
    borderWidth: 2, borderColor: '#E9D1A9', borderRadius: 999,
  },
  cameraGuide: {
    position: 'absolute', bottom: 18, left: 18, right: 18,
    backgroundColor: 'rgba(12, 25, 39, 0.76)',
    borderWidth: 1, borderColor: 'rgba(227, 189, 131, 0.45)',
    borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
  },
  cameraGuideText: { color: '#FFF5E6', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  permission: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20, padding: 20 },
  action: {
    minHeight: 48, justifyContent: 'center',
    paddingHorizontal: 24, paddingVertical: 12, borderRadius: 13,
    backgroundColor: '#E7C18A',
  },
  actionText: { color: '#0D1D2C', fontSize: 14, fontWeight: '900' },
  error: { color: '#FFB7A9', fontSize: 13, textAlign: 'center', marginTop: 10 },
  hint: { color: '#EDE3D5', fontSize: 13, lineHeight: 20, textAlign: 'center', padding: 17 },
  shutter: {
    alignSelf: 'center', width: 186, minHeight: 56, alignItems: 'center',
    justifyContent: 'center', borderRadius: 28,
    backgroundColor: '#E7C18A', marginBottom: 24,
    borderWidth: 1, borderColor: '#F6E4C6',
  },
  shutterText: { color: '#142537', fontSize: 16, fontWeight: '900' },
  disabled: { opacity: 0.45 },
});
