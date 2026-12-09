// ============================================================================
// WashUp - CameraCaptureModal Component (Modul 5: Device Access - expo-camera)
// Modal kamera native berbasis CameraView & useCameraPermissions() dengan
// tata letak 3 bagian vertikal rapi (Top Bar, Viewfinder 3:4, Bottom Controls).
// ============================================================================

import React, { useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Image,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions, type CameraType, type FlashMode } from 'expo-camera';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { IconSymbol } from './IconSymbol';
import {
  openDeviceSettings,
  triggerLightHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '../utils/deviceAccess';

interface CameraCaptureModalProps {
  visible: boolean;
  onClose: () => void;
  onPhotoCaptured: (uri: string) => void;
}

const FLASH_SEQUENCE: FlashMode[] = ['off', 'on', 'auto'];

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  visible,
  onClose,
  onPhotoCaptured,
}) => {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);

  const [facing, setFacing] = useState<CameraType>('back');
  const [flashIndex, setFlashIndex] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);

  const currentFlash: FlashMode = FLASH_SEQUENCE[flashIndex] ?? 'off';

  // Padding aman dari status bar atas & navigation/gesture bar bawah (termasuk Android Modal)
  const topSafePadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 24 : 14
  );
  const bottomSafePadding = Math.max(insets.bottom, 20);

  const handleClose = () => {
    setCapturedUri(null);
    setCaptureError(null);
    setIsCapturing(false);
    onClose();
  };

  const handleToggleFacing = () => {
    triggerLightHaptic();
    setFacing((prev) => (prev === 'back' ? 'front' : 'back'));
  };

  const handleCycleFlash = () => {
    triggerLightHaptic();
    setFlashIndex((prev) => (prev + 1) % FLASH_SEQUENCE.length);
  };

  const handleToggleMute = () => {
    triggerLightHaptic();
    setIsMuted((prev) => !prev);
  };

  const handleRequestCameraPermission = async () => {
    const result = await requestPermission();
    if (!result.granted) {
      triggerWarningHaptic();
    } else {
      triggerSuccessHaptic();
    }
  };

  const handleTakePhoto = async () => {
    if (isCapturing || !cameraRef.current) return;
    setIsCapturing(true);
    setCaptureError(null);

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.75,
        shutterSound: !isMuted,
      });

      if (photo?.uri) {
        await triggerSuccessHaptic();
        setCapturedUri(photo.uri);
      } else {
        setCaptureError('Gagal mengambil gambar. Silakan coba lagi.');
      }
    } catch (err) {
      await triggerWarningHaptic();
      setCaptureError(
        err instanceof Error
          ? err.message
          : 'Terjadi kendala saat mengambil foto dari kamera.'
      );
    } finally {
      setIsCapturing(false);
    }
  };

  const handleConfirmPhoto = async () => {
    if (!capturedUri) return;
    await triggerSuccessHaptic();
    const uriToUse = capturedUri;
    setCapturedUri(null);
    setCaptureError(null);
    onPhotoCaptured(uriToUse);
    onClose();
  };

  const handleRetake = () => {
    triggerLightHaptic();
    setCapturedUri(null);
    setCaptureError(null);
  };

  const flashLabel =
    currentFlash === 'on' ? 'On' : currentFlash === 'auto' ? 'Auto' : 'Off';
  const flashIcon =
    currentFlash === 'on'
      ? 'flash'
      : currentFlash === 'auto'
      ? 'flash-outline'
      : 'flash-off-outline';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={styles.modalRoot}>
        {/* Fallback khusus Web jika kamera native tidak tersedia */}
        {Platform.OS === 'web' ? (
          <SafeAreaView style={styles.permissionContainer} edges={['top', 'bottom']}>
            <View style={[styles.permissionCard, SHADOWS.card]}>
              <View style={styles.permissionIconCircle}>
                <IconSymbol name="camera-outline" size={32} color={COLORS.primary} />
              </View>
              <Text style={styles.permissionTitle}>Kamera Native Perangkat</Text>
              <Text style={styles.permissionDesc}>
                Fitur kamera langsung (expo-camera) optimal dijalankan pada perangkat Android atau
                iOS melalui Expo Go.
              </Text>
              <Pressable onPress={handleClose} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Kembali</Text>
              </Pressable>
            </View>
          </SafeAreaView>
        ) : !permission ? (
          /* Status izin kamera masih dimuat */
          <SafeAreaView style={styles.permissionContainer} edges={['top', 'bottom']}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Memeriksa izin kamera...</Text>
          </SafeAreaView>
        ) : !permission.granted ? (
          /* Izin kamera belum diberikan / ditolak */
          <SafeAreaView style={styles.permissionContainer} edges={['top', 'bottom']}>
            <View style={[styles.permissionCard, SHADOWS.card]}>
              <View style={styles.permissionIconCircle}>
                <IconSymbol name="camera-outline" size={32} color={COLORS.primary} />
              </View>
              <Text style={styles.permissionTitle}>Izin Kamera Diperlukan</Text>
              <Text style={styles.permissionDesc}>
                {permission.canAskAgain
                  ? 'WashUp membutuhkan akses kamera agar Anda dapat memotret kondisi pakaian atau nota serah terima sebelum penjemputan.'
                  : 'Izin kamera ditolak permanen. Buka Pengaturan Perangkat untuk mengaktifkan akses kamera bagi WashUp.'}
              </Text>

              {permission.canAskAgain ? (
                <Pressable
                  onPress={handleRequestCameraPermission}
                  style={({ pressed }) => [styles.primaryBtn, { opacity: pressed ? 0.88 : 1 }]}
                >
                  <IconSymbol name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Izinkan Akses Kamera</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={openDeviceSettings}
                  style={({ pressed }) => [styles.primaryBtn, { opacity: pressed ? 0.88 : 1 }]}
                >
                  <IconSymbol name="settings-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Buka Pengaturan Perangkat</Text>
                </Pressable>
              )}

              <Pressable
                onPress={handleClose}
                style={({ pressed }) => [styles.secondaryBtn, { opacity: pressed ? 0.75 : 1 }]}
              >
                <Text style={styles.secondaryBtnText}>Batal</Text>
              </Pressable>
            </View>
          </SafeAreaView>
        ) : capturedUri ? (
          /* Mode Preview Hasil Foto (3 bagian vertikal aman dari status/nav bar) */
          <View style={styles.cameraShell}>
            <Image
              source={{ uri: capturedUri }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />

            <View
              style={[
                styles.overlayContainer,
                {
                  paddingTop: topSafePadding + 10,
                  paddingBottom: bottomSafePadding + 10,
                },
              ]}
              pointerEvents="box-none"
            >
              {/* Top Bar Preview */}
              <View style={styles.topBar}>
                <View style={styles.topBarSideLeft}>
                  <Pressable
                    onPress={handleClose}
                    style={({ pressed }) => [styles.iconPillBtn, { opacity: pressed ? 0.75 : 1 }]}
                    accessibilityLabel="Tutup pratinjau kamera"
                  >
                    <IconSymbol name="close" size={20} color="#FFFFFF" />
                  </Pressable>
                </View>

                <View style={styles.headerBadge}>
                  <IconSymbol name="checkmark-circle" size={14} color={COLORS.statusSuccess} />
                  <Text style={styles.headerBadgeText}>Pratinjau Foto Cucian</Text>
                </View>

                <View style={styles.topBarSideRight} />
              </View>

              {/* Spacer Tengah */}
              <View style={styles.previewSpacer} pointerEvents="none" />

              {/* Bottom Bar Preview */}
              <View style={styles.previewBottomBar}>
                <Pressable
                  onPress={handleRetake}
                  style={({ pressed }) => [styles.retakeBtn, { opacity: pressed ? 0.8 : 1 }]}
                >
                  <IconSymbol name="refresh-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.retakeBtnText}>Foto Ulang</Text>
                </Pressable>

                <Pressable
                  onPress={handleConfirmPhoto}
                  style={({ pressed }) => [styles.confirmBtn, { opacity: pressed ? 0.88 : 1 }]}
                >
                  <IconSymbol name="checkmark" size={18} color="#FFFFFF" />
                  <Text style={styles.confirmBtnText}>Gunakan Foto</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : (
          /* Mode Kamera Live: CameraView full screen + 3 bagian overlay vertikal rapi */
          <View style={styles.cameraShell}>
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing={facing}
              flash={currentFlash}
              mute={isMuted}
            />

            <View
              style={[
                styles.overlayContainer,
                {
                  paddingTop: topSafePadding + 10,
                  paddingBottom: bottomSafePadding + 12,
                },
              ]}
              pointerEvents="box-none"
            >
              {/* (a) TOP BAR: Tombol Tutup (X), Judul Badge, & Tombol Flash */}
              <View style={styles.topBar}>
                <View style={styles.topBarSideLeft}>
                  <Pressable
                    onPress={handleClose}
                    style={({ pressed }) => [styles.iconPillBtn, { opacity: pressed ? 0.75 : 1 }]}
                    accessibilityLabel="Tutup kamera"
                  >
                    <IconSymbol name="close" size={20} color="#FFFFFF" />
                  </Pressable>
                </View>

                <View style={styles.headerBadge}>
                  <IconSymbol name="camera" size={14} color={COLORS.accent} />
                  <Text style={styles.headerBadgeText}>Foto Bukti Cucian</Text>
                </View>

                <View style={styles.topBarSideRight}>
                  <Pressable
                    onPress={handleCycleFlash}
                    style={({ pressed }) => [styles.flashPillBtn, { opacity: pressed ? 0.75 : 1 }]}
                    accessibilityLabel="Ubah mode flash kamera"
                  >
                    <IconSymbol name={flashIcon} size={15} color="#FFFFFF" />
                    <Text style={styles.flashPillText}>{flashLabel}</Text>
                  </Pressable>
                </View>
              </View>

              {/* (b) CENTER VIEWFINDER: Kotak Bingkai Putus-Putus 3:4 + Teks Panduan */}
              <View style={styles.centerViewfinder} pointerEvents="none">
                <View style={styles.viewfinderFrame} />
                <Text style={styles.guideHintText}>
                  Arahkan kamera ke tumpukan pakaian atau nota serah terima
                </Text>
                {captureError && (
                  <View style={styles.captureErrorPill}>
                    <Text style={styles.captureErrorText}>{captureError}</Text>
                  </View>
                )}
              </View>

              {/* (c) BOTTOM CONTROL AREA: Toggle Suara Shutter + Flip, Shutter Besar, Indikator */}
              <View style={styles.bottomSection}>
                <View style={styles.soundToggleRow}>
                  <Pressable
                    onPress={handleToggleMute}
                    style={({ pressed }) => [
                      styles.mutePillBtn,
                      {
                        borderColor: isMuted
                          ? 'rgba(224, 242, 254, 0.35)'
                          : 'rgba(56, 189, 248, 0.75)',
                        backgroundColor: isMuted
                          ? 'rgba(0, 0, 0, 0.62)'
                          : 'rgba(2, 132, 199, 0.38)',
                        opacity: pressed ? 0.78 : 1,
                      },
                    ]}
                    accessibilityLabel={
                      isMuted ? 'Mode shutter senyap, ketuk untuk menyalakan bunyi' : 'Mode shutter berbunyi, ketuk untuk senyap'
                    }
                  >
                    <IconSymbol
                      name={isMuted ? 'volume-mute-outline' : 'volume-high-outline'}
                      size={15}
                      color={isMuted ? '#E0F2FE' : '#FFFFFF'}
                    />
                    <Text style={styles.mutePillText}>
                      {isMuted ? '🔇 Senyap' : '🔊 Bunyi'}
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.bottomControlBar}>
                  <View style={styles.bottomSideSlotLeft}>
                    <Pressable
                      onPress={handleToggleFacing}
                      style={({ pressed }) => [
                        styles.controlCircleBtn,
                        { opacity: pressed ? 0.75 : 1 },
                      ]}
                      accessibilityLabel="Ganti kamera depan atau belakang"
                    >
                      <IconSymbol name="camera-reverse-outline" size={22} color="#FFFFFF" />
                    </Pressable>
                  </View>

                  <Pressable
                    onPress={handleTakePhoto}
                    disabled={isCapturing}
                    style={({ pressed }) => [
                      styles.shutterOuter,
                      { opacity: isCapturing ? 0.6 : pressed ? 0.85 : 1 },
                    ]}
                    accessibilityLabel="Ambil foto cucian"
                  >
                    <View style={styles.shutterInner}>
                      {isCapturing && <ActivityIndicator size="small" color={COLORS.primary} />}
                    </View>
                  </Pressable>

                  <View style={styles.bottomSideSlotRight}>
                    <View style={styles.facingIndicatorPill}>
                      <Text style={styles.facingIndicatorText}>
                        {facing === 'back' ? 'Belakang' : 'Depan'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    backgroundColor: '#000000',
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  permissionCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  permissionIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  permissionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  permissionDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  primaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: RADIUS.md,
    marginBottom: 10,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceSubtle,
  },
  secondaryBtnText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  cameraShell: {
    flex: 1,
    backgroundColor: '#000000',
  },
  overlayContainer: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topBarSideLeft: {
    width: 76,
    alignItems: 'flex-start',
  },
  topBarSideRight: {
    width: 76,
    alignItems: 'flex-end',
  },
  iconPillBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: RADIUS.full,
  },
  headerBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  flashPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minWidth: 68,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    paddingVertical: 9,
    paddingHorizontal: 11,
    borderRadius: RADIUS.full,
  },
  flashPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  centerViewfinder: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 18,
  },
  viewfinderFrame: {
    width: '84%',
    aspectRatio: 3 / 4,
    maxHeight: '82%',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'rgba(224, 242, 254, 0.88)',
    borderStyle: 'dashed',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  guideHintText: {
    marginTop: 14,
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
  captureErrorPill: {
    marginTop: 10,
    backgroundColor: COLORS.statusDanger,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
  },
  captureErrorText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  bottomSection: {
    width: '100%',
    paddingTop: 4,
  },
  soundToggleRow: {
    alignItems: 'center',
    marginBottom: 12,
  },
  mutePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: RADIUS.full,
  },
  mutePillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  bottomControlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  bottomSideSlotLeft: {
    width: 82,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  bottomSideSlotRight: {
    width: 82,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  controlCircleBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shutterOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  shutterInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  facingIndicatorPill: {
    minWidth: 74,
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: RADIUS.full,
  },
  facingIndicatorText: {
    color: '#E0F2FE',
    fontSize: 11,
    fontWeight: '700',
  },
  previewSpacer: {
    flex: 1,
  },
  previewBottomBar: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 8,
  },
  retakeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    paddingVertical: 14,
    borderRadius: RADIUS.md,
  },
  retakeBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  confirmBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
