// ============================================================================
// WashUp - Halaman Profile (Screen 5 - Focus Detail Tinggi)
// (Modul 1: JSX, View, Text, Image/Avatar, Pressable, ScrollView,
//  Array of Objects, .map(), Reusable ProfileMenuItem, Inline Styling)
// (Modul 4: Identitas Sesi Supabase Aktif, Brankas Token expo-secure-store, & Sign Out)
// ============================================================================

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { COLORS, SHADOWS, RADIUS } from '../../src/constants/theme';
import { PROFILE_MENU_DATA, CURRENT_USER } from '../../src/constants/dummyData';
import { ProfileMenuItem } from '../../src/components/ProfileMenuItem';
import { IconSymbol } from '../../src/components/IconSymbol';
import { formatRupiah } from '../../src/utils/helpers';
import { ProfileMenuItemType } from '../../src/types/laundry';
import { useAuth } from '../../src/context/AuthContext';
import {
  getAuthToken,
  saveAuthToken,
  deleteAuthToken,
  WASHUP_TOKEN_KEY,
} from '../../src/lib/supabase';
import {
  copyTextToClipboard,
  openDeviceSettings,
  triggerLightHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '../../src/utils/deviceAccess';
import {
  registerForPushNotificationsAsync,
  scheduleLaundryReminderAsync,
  cancelScheduledNotificationAsync,
} from '../../src/lib/notificationService';

const DEFAULT_AVATAR_URI =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80';

export default function ProfileScreen() {
  const router = useRouter();
  const {
    user,
    session,
    userDisplayName,
    userEmail,
    userMembership,
    userAvatarUri,
    updateUserAvatar,
    signOut,
  } = useAuth();

  // State untuk feedback interaksi menu
  const [activeMenuNotice, setActiveMenuNotice] = useState<string | null>(null);
  const [isPickingAvatar, setIsPickingAvatar] = useState<boolean>(false);

  // Modul 4 (5%): State Brankas Token Terenkripsi (expo-secure-store)
  const [vaultTokenPreview, setVaultTokenPreview] = useState<string | null>(null);
  const [vaultStatusText, setVaultStatusText] = useState<string>(
    'Memeriksa brankas expo-secure-store...'
  );
  const [vaultLastActionTime, setVaultLastActionTime] = useState<string | null>(null);
  const [vaultActionCount, setVaultActionCount] = useState<number>(0);
  const [vaultHasToken, setVaultHasToken] = useState<boolean>(false);
  const [signingOut, setSigningOut] = useState<boolean>(false);

  // Accordion buka/tutup agar halaman Profil tetap ringkas & rapi
  const [isSecurityExpanded, setIsSecurityExpanded] = useState<boolean>(false);
  const [isNotifExpanded, setIsNotifExpanded] = useState<boolean>(false);

  // Modul 6: State Push Notification Token & Pengingat Lokal 5 Detik
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [pushStatusText, setPushStatusText] = useState<string>(
    'Memeriksa izin & ExponentPushToken...'
  );
  const [pushPermissionGranted, setPushPermissionGranted] = useState<boolean>(false);
  const [isLoadingPushToken, setIsLoadingPushToken] = useState<boolean>(false);
  const [tokenCopied, setTokenCopied] = useState<boolean>(false);
  const [scheduledReminderId, setScheduledReminderId] = useState<string | null>(null);
  const [isSchedulingReminder, setIsSchedulingReminder] = useState<boolean>(false);
  const reminderAutoClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyFeedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const formatNowTime = () => {
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} WIB`;
  };

  const inspectSecureVault = async (isManualClick: boolean = false) => {
    const stored = await getAuthToken();
    const timestamp = formatNowTime();
    setVaultLastActionTime(timestamp);
    setVaultActionCount((prev) => prev + 1);

    if (stored) {
      const preview =
        stored.length > 32
          ? `${stored.slice(0, 18)}...${stored.slice(-12)}`
          : stored;
      setVaultTokenPreview(preview);
      setVaultHasToken(true);
      setVaultStatusText(
        `Token berhasil dimuat dari expo-secure-store (${WASHUP_TOKEN_KEY})`
      );
      if (isManualClick) {
        setActiveMenuNotice(
          `Token berhasil dimuat dari expo-secure-store (${timestamp})`
        );
      }
    } else {
      setVaultTokenPreview(null);
      setVaultHasToken(false);
      setVaultStatusText('Tidak ada token tersimpan di brankas expo-secure-store.');
      if (isManualClick) {
        setActiveMenuNotice(
          `Tidak ada token tersimpan di brankas (${timestamp})`
        );
      }
    }
  };

  useEffect(() => {
    inspectSecureVault(false);
  }, [session]);

  // Modul 6: Registrasi & muat ExponentPushToken saat layar Profil dibuka
  const loadPushToken = async (showNotice: boolean = false) => {
    if (isLoadingPushToken) return;
    setIsLoadingPushToken(true);
    try {
      const result = await registerForPushNotificationsAsync();
      setExpoPushToken(result.token);
      setPushPermissionGranted(result.permissionGranted);
      setPushStatusText(result.statusMessage);
      if (showNotice) {
        if (result.token) {
          await triggerSuccessHaptic();
          setActiveMenuNotice('ExponentPushToken berhasil dimuat!');
        } else {
          await triggerWarningHaptic();
          setActiveMenuNotice(result.statusMessage);
        }
      }
    } finally {
      setIsLoadingPushToken(false);
    }
  };

  useEffect(() => {
    loadPushToken(false);
    return () => {
      if (reminderAutoClearRef.current) {
        clearTimeout(reminderAutoClearRef.current);
      }
      if (copyFeedbackTimerRef.current) {
        clearTimeout(copyFeedbackTimerRef.current);
      }
    };
  }, []);

  const handleCopyPushToken = async () => {
    if (!expoPushToken) return;
    const copied = await copyTextToClipboard(expoPushToken);
    if (copied) {
      await triggerSuccessHaptic();
      setTokenCopied(true);
      setActiveMenuNotice('ExponentPushToken disalin! Tempel di expo.dev/notifications untuk tes.');
      if (copyFeedbackTimerRef.current) {
        clearTimeout(copyFeedbackTimerRef.current);
      }
      copyFeedbackTimerRef.current = setTimeout(() => {
        setTokenCopied(false);
      }, 2200);
    }
  };

  const handleScheduleTestReminder = async () => {
    if (isSchedulingReminder) return;
    await triggerLightHaptic();
    setIsSchedulingReminder(true);
    try {
      const result = await scheduleLaundryReminderAsync({
        orderId: '#WU0067',
        service: 'Cuci + Setrika',
        delaySeconds: 5,
      });

      if (result.notificationId) {
        await triggerSuccessHaptic();
        setScheduledReminderId(result.notificationId);
        setPushPermissionGranted(true);
        setActiveMenuNotice(
          'Pengingat cucian dijadwalkan! Notifikasi akan muncul dalam 5 detik.'
        );
        if (reminderAutoClearRef.current) {
          clearTimeout(reminderAutoClearRef.current);
        }
        reminderAutoClearRef.current = setTimeout(() => {
          setScheduledReminderId(null);
        }, 5500);
      } else {
        await triggerWarningHaptic();
        setActiveMenuNotice(result.error ?? 'Gagal menjadwalkan pengingat notifikasi.');
      }
    } finally {
      setIsSchedulingReminder(false);
    }
  };

  const handleCancelTestReminder = async () => {
    if (!scheduledReminderId) return;
    const cancelled = await cancelScheduledNotificationAsync(scheduledReminderId);
    if (reminderAutoClearRef.current) {
      clearTimeout(reminderAutoClearRef.current);
      reminderAutoClearRef.current = null;
    }
    setScheduledReminderId(null);
    if (cancelled) {
      await triggerWarningHaptic();
      setActiveMenuNotice('Pengingat notifikasi 5 detik berhasil dibatalkan.');
    }
  };

  const handleSaveCurrentSessionToVault = async () => {
    const tokenToStore =
      session?.access_token ?? `WashUpEncryptedToken-${Date.now()}`;
    await saveAuthToken(tokenToStore);
    await triggerSuccessHaptic();
    const timestamp = formatNowTime();
    await inspectSecureVault(false);
    setVaultStatusText(
      `Token berhasil disimpan & dienkripsi ke expo-secure-store (${WASHUP_TOKEN_KEY})`
    );
    setActiveMenuNotice(`Token berhasil disimpan ke expo-secure-store (${timestamp})`);
  };

  const handleLoadVaultToken = async () => {
    await triggerLightHaptic();
    await inspectSecureVault(true);
  };

  const handleWipeVaultToken = async () => {
    await deleteAuthToken();
    await triggerWarningHaptic();
    const timestamp = formatNowTime();
    await inspectSecureVault(false);
    setVaultStatusText('Token telah dihapus. Tidak ada token tersimpan di brankas.');
    setActiveMenuNotice(`Token di brankas expo-secure-store berhasil dihapus (${timestamp})`);
  };

  // Modul 5 (expo-image-picker): Pilih foto profil 1:1 dari galeri & sinkronkan ke Beranda
  const handlePickProfilePhoto = async () => {
    if (isPickingAvatar) return;
    await triggerLightHaptic();
    setIsPickingAvatar(true);

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        await triggerWarningHaptic();
        const deniedMsg = permission.canAskAgain
          ? 'Izin akses galeri foto ditolak. Izinkan akses galeri untuk mengganti foto profil.'
          : 'Izin galeri ditolak permanen. Buka Pengaturan Perangkat untuk mengaktifkannya.';
        setActiveMenuNotice(deniedMsg);

        if (Platform.OS !== 'web') {
          Alert.alert(
            'Izin Galeri Diperlukan',
            deniedMsg,
            permission.canAskAgain
              ? [{ text: 'Tutup', style: 'cancel' }]
              : [
                  { text: 'Batal', style: 'cancel' },
                  { text: 'Buka Pengaturan', onPress: () => openDeviceSettings() },
                ]
          );
        }
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.75,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const pickedUri = result.assets[0].uri;
        await updateUserAvatar(pickedUri);
        await triggerSuccessHaptic();
        setActiveMenuNotice('Foto profil berhasil diperbarui dan disinkronkan ke Beranda!');
      }
    } catch (err) {
      await triggerWarningHaptic();
      const msg =
        err instanceof Error ? err.message : 'Gagal memilih foto profil dari galeri.';
      setActiveMenuNotice(msg);
    } finally {
      setIsPickingAvatar(false);
    }
  };

  const handleResetProfilePhoto = async () => {
    await triggerLightHaptic();
    await updateUserAvatar(null);
    setActiveMenuNotice('Foto profil dikembalikan ke avatar bawaan.');
  };

  const executeSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  const handleSignOutPress = async () => {
    if (signingOut) return;
    await triggerWarningHaptic();

    if (Platform.OS === 'web') {
      const confirmed =
        typeof window !== 'undefined' && typeof window.confirm === 'function'
          ? window.confirm('Keluar dan kunci sesi aplikasi WashUp?')
          : true;
      if (confirmed) {
        await executeSignOut();
      }
      return;
    }

    Alert.alert(
      'Konfirmasi Keluar',
      'Apakah Anda yakin ingin keluar dan menghapus sesi terenkripsi dari perangkat ini?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Keluar',
          style: 'destructive',
          onPress: () => {
            executeSignOut();
          },
        },
      ]
    );
  };

  // Handler saat item menu ditekan (Modul 1: Function + Pressable)
  const handleMenuPress = (item: ProfileMenuItemType) => {
    triggerLightHaptic();
    if (item.title === 'Riwayat Pesanan') {
      router.push('/(tabs)/history' as any);
      return;
    }
    if (item.title === 'Notifikasi') {
      setIsNotifExpanded(true);
      setActiveMenuNotice('Panel Notifikasi & Push Token dibuka di atas.');
      return;
    }
    setActiveMenuNotice(`Membuka pengaturan: ${item.title}`);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ================================================================ */}
        {/* HEADER SECTION: Judul & Settings Icon                            */}
        {/* ================================================================ */}
        <View style={styles.screenHeader}>
          <Text style={styles.headerTitle}>Profil Saya</Text>
          <Pressable
            onPress={() => setActiveMenuNotice('Membuka Pengaturan Akun')}
            style={({ pressed }) => [
              styles.settingsButton,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <IconSymbol name="settings-outline" size={22} color={COLORS.textPrimary} />
          </Pressable>
        </View>

        {/* ================================================================ */}
        {/* USER PROFILE CARD: Avatar, Nama/Callsign, Email, Membership      */}
        {/* ================================================================ */}
        <View style={[styles.profileCard, SHADOWS.card]}>
          <View style={styles.avatarSection}>
            {/* Avatar menggunakan Komponen Image (Modul 1 & Modul 5: expo-image-picker 1:1) */}
            <Pressable
              onPress={handlePickProfilePhoto}
              disabled={isPickingAvatar}
              style={styles.avatarWrapper}
              accessibilityLabel="Ubah foto profil dari galeri"
            >
              <Image
                source={{
                  uri: userAvatarUri || DEFAULT_AVATAR_URI,
                }}
                style={styles.avatarImage}
              />
              <View style={styles.editAvatarBadge}>
                {isPickingAvatar ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <IconSymbol name="camera" size={12} color="#FFFFFF" />
                )}
              </View>
            </Pressable>

            {/* Nama & Email */}
            <View style={styles.userInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.userName} numberOfLines={1}>
                  {userDisplayName || 'Pelanggan WashUp'}
                </Text>
                <View style={styles.memberBadge}>
                  <IconSymbol name="ribbon-outline" size={12} color="#D97706" />
                  <Text style={styles.memberBadgeText}>{userMembership || 'Member'}</Text>
                </View>
              </View>
              <Text style={styles.userEmail} numberOfLines={1}>
                {userEmail}
              </Text>
              <View style={styles.userSubMetaRow}>
                <Text style={styles.userPhone} numberOfLines={1}>
                  {user?.id ? `UID: ${user.id.slice(0, 16)}...` : CURRENT_USER.phone}
                </Text>
                {userAvatarUri && (
                  <Pressable onPress={handleResetProfilePhoto} style={styles.resetPhotoChip}>
                    <Text style={styles.resetPhotoChipText}>Reset Foto</Text>
                  </Pressable>
                )}
              </View>
            </View>
          </View>

          {/* Divider */}
          <View style={styles.divider} />

          {/* Dompet Laundry & Poin Reward */}
          <View style={styles.walletRow}>
            <View style={styles.walletBox}>
              <View style={styles.walletIconCircle}>
                <IconSymbol name="wallet-outline" size={16} color={COLORS.primary} />
              </View>
              <View style={styles.walletTextCol}>
                <Text style={styles.walletLabel}>Saldo WashPay</Text>
                <Text style={styles.walletValue} numberOfLines={1}>
                  {formatRupiah(CURRENT_USER.washPayBalance)}
                </Text>
              </View>
            </View>

            <View style={styles.walletDivider} />

            <View style={styles.walletBox}>
              <View style={[styles.walletIconCircle, { backgroundColor: '#FEF3C7' }]}>
                <IconSymbol name="gift-outline" size={16} color="#D97706" />
              </View>
              <View style={styles.walletTextCol}>
                <Text style={styles.walletLabel}>Poin Reward</Text>
                <Text style={styles.walletValue} numberOfLines={1}>
                  {CURRENT_USER.rewardPoints} Pts
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Notifikasi feedback interaktif sementara jika diklik */}
        {activeMenuNotice && (
          <View style={styles.noticeToast}>
            <IconSymbol name="checkmark-circle" size={16} color={COLORS.primary} />
            <Text style={styles.noticeToastText} numberOfLines={2}>
              {activeMenuNotice}
            </Text>
            <Pressable onPress={() => setActiveMenuNotice(null)} hitSlop={8}>
              <IconSymbol name="close" size={14} color={COLORS.textSecondary} />
            </Pressable>
          </View>
        )}

        {/* ================================================================ */}
        {/* MODUL 4: BRANKAS SESI TERENKRIPSI (expo-secure-store) & SIGN OUT */}
        {/* Accordion Card (buka/tutup saat header di-tap)                   */}
        {/* ================================================================ */}
        <View style={[styles.vaultCard, SHADOWS.card]}>
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              setIsSecurityExpanded((prev) => !prev);
            }}
            style={({ pressed }) => [
              styles.vaultHeaderRow,
              { opacity: pressed ? 0.8 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Buka atau tutup panel Keamanan Sesi dan Brankas Token"
          >
            <View style={styles.vaultIconCircle}>
              <IconSymbol name="shield-checkmark-outline" size={18} color={COLORS.primary} />
            </View>
            <View style={styles.vaultTitleBox}>
              <Text style={styles.vaultTitle}>Keamanan Sesi & Brankas Token</Text>
              <Text style={styles.vaultSubtitle}>
                Enkripsi perangkat keras • expo-secure-store
              </Text>
            </View>
            <View style={styles.accordionRightGroup}>
              <View
                style={[
                  styles.vaultStateBadge,
                  {
                    backgroundColor: vaultHasToken
                      ? COLORS.statusSuccess
                      : COLORS.textMuted,
                  },
                ]}
              >
                <Text style={styles.vaultStateBadgeText}>
                  {vaultHasToken ? 'TERSIMPAN' : 'KOSONG'}
                </Text>
              </View>
              <View style={styles.chevronCircle}>
                <IconSymbol
                  name={isSecurityExpanded ? 'chevron-up' : 'chevron-down'}
                  size={15}
                  color={COLORS.primaryDark}
                />
              </View>
            </View>
          </Pressable>

          {isSecurityExpanded && (
            <View style={styles.accordionBody}>
              <View
                style={[
                  styles.vaultStatusBox,
                  {
                    backgroundColor: vaultHasToken
                      ? COLORS.primarySoft
                      : COLORS.surfaceSubtle,
                  },
                ]}
              >
                <Text style={styles.vaultStatusLabel}>{vaultStatusText}</Text>
                <Text
                  style={styles.vaultTokenCode}
                  numberOfLines={1}
                  ellipsizeMode="middle"
                >
                  Token: {vaultTokenPreview ?? '— (tidak ada token) —'}
                </Text>
                {vaultLastActionTime && (
                  <Text style={styles.vaultTimestampText}>
                    Diperiksa #{vaultActionCount} • {vaultLastActionTime}
                  </Text>
                )}
              </View>

              <View style={styles.vaultActionsRow}>
                <Pressable
                  onPress={handleSaveCurrentSessionToVault}
                  style={({ pressed }) => [
                    styles.vaultSmallBtn,
                    { backgroundColor: COLORS.primaryLight, opacity: pressed ? 0.8 : 1 },
                  ]}
                >
                  <IconSymbol name="lock-closed-outline" size={14} color={COLORS.primaryDark} />
                  <Text style={styles.vaultSmallBtnText} numberOfLines={1}>
                    Simpan
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleLoadVaultToken}
                  style={({ pressed }) => [
                    styles.vaultSmallBtn,
                    { backgroundColor: COLORS.surfaceSubtle, opacity: pressed ? 0.8 : 1 },
                  ]}
                >
                  <IconSymbol name="key-outline" size={14} color={COLORS.textPrimary} />
                  <Text
                    style={[styles.vaultSmallBtnText, { color: COLORS.textPrimary }]}
                    numberOfLines={1}
                  >
                    Muat
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleWipeVaultToken}
                  style={({ pressed }) => [
                    styles.vaultSmallBtn,
                    { backgroundColor: COLORS.statusDangerBg, opacity: pressed ? 0.8 : 1 },
                  ]}
                >
                  <IconSymbol name="trash-outline" size={14} color={COLORS.statusDanger} />
                  <Text
                    style={[styles.vaultSmallBtnText, { color: COLORS.statusDanger }]}
                    numberOfLines={1}
                  >
                    Hapus
                  </Text>
                </Pressable>
              </View>

              <Pressable
                onPress={handleSignOutPress}
                disabled={signingOut}
                style={({ pressed }) => [
                  styles.signOutButton,
                  { opacity: signingOut ? 0.7 : pressed ? 0.88 : 1 },
                ]}
              >
                {signingOut ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <IconSymbol name="log-out-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.signOutButtonText}>
                      Keluar & Kunci Aplikasi (Sign Out)
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
          )}
        </View>

        {/* ================================================================ */}
        {/* MODUL 6: NOTIFIKASI LOKAL 5 DETIK & EXPONENT PUSH TOKEN          */}
        {/* Accordion Card (buka/tutup saat header di-tap)                   */}
        {/* ================================================================ */}
        <View style={[styles.vaultCard, SHADOWS.card]}>
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              setIsNotifExpanded((prev) => !prev);
            }}
            style={({ pressed }) => [
              styles.vaultHeaderRow,
              { opacity: pressed ? 0.8 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Buka atau tutup panel Notifikasi dan Push Token"
          >
            <View style={styles.vaultIconCircle}>
              <IconSymbol name="notifications-outline" size={18} color={COLORS.primary} />
            </View>
            <View style={styles.vaultTitleBox}>
              <Text style={styles.vaultTitle}>Notifikasi & Push Token</Text>
              <Text style={styles.vaultSubtitle}>
                Modul 6 • Expo Notifications & Pengingat Lokal
              </Text>
            </View>
            <View style={styles.accordionRightGroup}>
              <View
                style={[
                  styles.vaultStateBadge,
                  {
                    backgroundColor: pushPermissionGranted
                      ? COLORS.statusSuccess
                      : COLORS.textMuted,
                  },
                ]}
              >
                <Text style={styles.vaultStateBadgeText}>
                  {pushPermissionGranted ? 'AKTIF' : 'IZIN'}
                </Text>
              </View>
              <View style={styles.chevronCircle}>
                <IconSymbol
                  name={isNotifExpanded ? 'chevron-up' : 'chevron-down'}
                  size={15}
                  color={COLORS.primaryDark}
                />
              </View>
            </View>
          </Pressable>

          {isNotifExpanded && (
            <View style={styles.accordionBody}>
              <View
                style={[
                  styles.vaultStatusBox,
                  {
                    backgroundColor: expoPushToken
                      ? COLORS.primarySoft
                      : COLORS.surfaceSubtle,
                  },
                ]}
              >
                <Text style={styles.vaultStatusLabel}>{pushStatusText}</Text>
                <Text
                  style={styles.vaultTokenCode}
                  selectable
                  numberOfLines={2}
                  ellipsizeMode="middle"
                >
                  {expoPushToken ?? '— ExponentPushToken belum tersedia —'}
                </Text>
              </View>

              <View style={styles.vaultActionsRow}>
                <Pressable
                  onPress={() => loadPushToken(true)}
                  disabled={isLoadingPushToken}
                  style={({ pressed }) => [
                    styles.vaultSmallBtn,
                    {
                      backgroundColor: COLORS.surfaceSubtle,
                      opacity: isLoadingPushToken ? 0.65 : pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  {isLoadingPushToken ? (
                    <ActivityIndicator size="small" color={COLORS.primary} />
                  ) : (
                    <IconSymbol name="refresh-outline" size={14} color={COLORS.textPrimary} />
                  )}
                  <Text
                    style={[styles.vaultSmallBtnText, { color: COLORS.textPrimary }]}
                    numberOfLines={1}
                  >
                    {isLoadingPushToken ? 'Memuat...' : 'Muat Token'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleCopyPushToken}
                  disabled={!expoPushToken}
                  style={({ pressed }) => [
                    styles.vaultSmallBtn,
                    {
                      backgroundColor: tokenCopied
                        ? COLORS.statusSuccessBg
                        : expoPushToken
                        ? COLORS.primaryLight
                        : COLORS.surfaceSubtle,
                      opacity: !expoPushToken ? 0.55 : pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <IconSymbol
                    name={tokenCopied ? 'checkmark-circle' : 'copy-outline'}
                    size={14}
                    color={
                      tokenCopied
                        ? COLORS.statusSuccess
                        : expoPushToken
                        ? COLORS.primaryDark
                        : COLORS.textMuted
                    }
                  />
                  <Text
                    style={[
                      styles.vaultSmallBtnText,
                      {
                        color: tokenCopied
                          ? COLORS.statusSuccess
                          : expoPushToken
                          ? COLORS.primaryDark
                          : COLORS.textMuted,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {tokenCopied ? 'Tersalin!' : 'Salin Token'}
                  </Text>
                </Pressable>
              </View>

              <Pressable
                onPress={handleScheduleTestReminder}
                disabled={isSchedulingReminder}
                style={({ pressed }) => [
                  styles.reminderPrimaryBtn,
                  { opacity: isSchedulingReminder ? 0.7 : pressed ? 0.88 : 1 },
                ]}
              >
                {isSchedulingReminder ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <IconSymbol name="alarm-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.reminderPrimaryBtnText}>
                      Tes Pengingat Cucian (5 Detik)
                    </Text>
                  </>
                )}
              </Pressable>

              {scheduledReminderId && (
                <Pressable
                  onPress={handleCancelTestReminder}
                  style={({ pressed }) => [
                    styles.reminderCancelBtn,
                    { opacity: pressed ? 0.82 : 1 },
                  ]}
                >
                  <IconSymbol name="close-circle-outline" size={16} color={COLORS.statusDanger} />
                  <Text style={styles.reminderCancelBtnText}>
                    Batalkan Pengingat Terjadwal
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </View>

        {/* ================================================================ */}
        {/* DAFTAR MENU PENGATURAN (Array of Objects + .map + ProfileMenuItem) */}
        {/* 7 Menu: Data Diri, Alamat, Notifikasi, Riwayat, Metode Pembayaran, */}
        {/* Bantuan, Tentang Aplikasi                                        */}
        {/* ================================================================ */}
        <View style={styles.menuSectionHeader}>
          <Text style={styles.menuSectionTitle}>Pengaturan & Bantuan</Text>
        </View>

        <View style={styles.menuList}>
          {PROFILE_MENU_DATA.map((menuItem) => (
            <ProfileMenuItem
              key={menuItem.id}
              item={menuItem}
              onPress={handleMenuPress}
            />
          ))}
        </View>

        {/* ================================================================ */}
        {/* ELEMEN ILUSTRASI LAUNDRY DI BAGIAN BAWAH                         */}
        {/* (Sesuai spesifikasi Section 12)                                  */}
        {/* ================================================================ */}
        <View style={styles.laundryIllustrationCard}>
          <View style={styles.bubbleIllustrationRow}>
            <View style={styles.washerIconIllustration}>
              <IconSymbol name="water" size={32} color={COLORS.primary} />
            </View>
            <View style={styles.illustrationTextContainer}>
              <Text style={styles.illustrationTitle}>Tips Perawatan Pakaian</Text>
              <Text style={styles.illustrationDesc}>
                Pisahkan pakaian putih dan berwarna serta gunakan suhu air yang tepat untuk menjaga
                serat kain tetap awet.
              </Text>
            </View>
          </View>

          {/* Garis ornamen gelembung sabun */}
          <View style={styles.bubbleOrnaments}>
            <View style={[styles.bubble, { width: 10, height: 10, borderRadius: 5 }]} />
            <View style={[styles.bubble, { width: 16, height: 16, borderRadius: 8 }]} />
            <View style={[styles.bubble, { width: 8, height: 8, borderRadius: 4 }]} />
            <View style={[styles.bubble, { width: 12, height: 12, borderRadius: 6 }]} />
          </View>
        </View>

        {/* ================================================================ */}
        {/* APP FOOTER INFO                                                  */}
        {/* ================================================================ */}
        <View style={styles.footerContainer}>
          <Text style={styles.footerAppName}>WashUp Mobile</Text>
          <Text style={styles.footerVersion}>
            Versi 1.0.0 • Modul 1–6: UI, Navigasi, Async API, Auth Cloud, Device Access & Notifications
          </Text>
          <Text style={styles.footerCopyright}>
            Praktikum Pemrograman Mobile © 2026
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  screenHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.4,
  },
  settingsButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  profileCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  avatarSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: 14,
  },
  avatarImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2.5,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  editAvatarBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInfo: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  userName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  memberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: RADIUS.full,
    gap: 4,
  },
  memberBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#D97706',
  },
  userEmail: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  userPhone: {
    fontSize: 12,
    color: COLORS.textMuted,
    flexShrink: 1,
  },
  userSubMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resetPhotoChip: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: RADIUS.full,
  },
  resetPhotoChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
    marginVertical: 14,
  },
  walletRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  walletBox: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  walletTextCol: {
    flex: 1,
    minWidth: 0,
  },
  walletIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  walletLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  walletValue: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  walletDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.borderLight,
    marginHorizontal: 10,
  },
  noticeToast: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    borderRadius: RADIUS.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  noticeToastText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primaryDark,
    flex: 1,
    marginHorizontal: 8,
    lineHeight: 17,
  },
  vaultCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  vaultHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  vaultIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  vaultTitleBox: {
    flex: 1,
    minWidth: 0,
  },
  vaultTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    lineHeight: 19,
  },
  vaultSubtitle: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
    lineHeight: 15,
  },
  accordionRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  chevronCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  accordionBody: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  vaultStateBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: RADIUS.full,
    flexShrink: 0,
  },
  vaultStateBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  vaultStatusBox: {
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  vaultStatusLabel: {
    fontSize: 12,
    color: COLORS.textPrimary,
    fontWeight: '700',
    marginBottom: 4,
    lineHeight: 17,
  },
  vaultTokenCode: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  vaultTimestampText: {
    fontSize: 10,
    fontWeight: '500',
    color: COLORS.textMuted,
    marginTop: 6,
  },
  vaultActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  vaultSmallBtn: {
    flex: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: RADIUS.md,
    gap: 5,
  },
  vaultSmallBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  signOutButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.statusDanger,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    gap: 8,
  },
  signOutButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  reminderPrimaryBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    gap: 8,
  },
  reminderPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  reminderCancelBtn: {
    marginTop: 8,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.statusDangerBg,
    borderWidth: 1,
    borderColor: COLORS.statusDangerBorder,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    gap: 6,
  },
  reminderCancelBtnText: {
    color: COLORS.statusDanger,
    fontSize: 12,
    fontWeight: '700',
  },
  menuSectionHeader: {
    marginBottom: 10,
  },
  menuSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
  },
  menuList: {
    marginBottom: 20,
  },
  laundryIllustrationCard: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADIUS.lg,
    padding: 18,
    borderWidth: 1.5,
    borderColor: COLORS.primaryLight,
    position: 'relative',
    overflow: 'hidden',
    marginBottom: 24,
  },
  bubbleIllustrationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  washerIconIllustration: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
  },
  illustrationTextContainer: {
    flex: 1,
  },
  illustrationTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginBottom: 4,
  },
  illustrationDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  bubbleOrnaments: {
    flexDirection: 'row',
    position: 'absolute',
    right: 14,
    bottom: 8,
    gap: 8,
    opacity: 0.35,
  },
  bubble: {
    backgroundColor: COLORS.primary,
  },
  footerContainer: {
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 20,
  },
  footerAppName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  footerVersion: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  footerCopyright: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
});
