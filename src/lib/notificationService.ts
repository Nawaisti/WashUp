// ============================================================================
// WashUp - Notification Service (Modul 6: Local & Push Notifications - Expo Go)
// Mengelola:
// 1. Foreground Notification Handler (setNotificationHandler)
// 2. Android Notification Channel 'default' & Permission Request
// 3. Registrasi ExponentPushToken (Device.isDevice + Constants projectId)
// 4. Penjadwalan & Pembatalan Notifikasi Lokal 5 Detik (Pengingat Cucian Selesai)
// 5. Pemetaan payload data.screen -> rute Expo Router untuk Deep Linking
// ============================================================================

import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';

export const DEFAULT_NOTIFICATION_CHANNEL_ID = 'default';

export interface NotificationPayloadData {
  screen?: string;
  orderId?: string;
  [key: string]: unknown;
}

export interface PushRegistrationResult {
  token: string | null;
  permissionGranted: boolean;
  isPhysicalDevice: boolean;
  statusMessage: string;
}

export interface ScheduleReminderOptions {
  orderId?: string;
  service?: string;
  delaySeconds?: number;
}

export interface ScheduleReminderResult {
  notificationId: string | null;
  error?: string;
}

export interface ResolvedNotificationRoute {
  pathname: string;
  params?: Record<string, string>;
}

let isHandlerConfigured = false;

/**
 * 1. Konfigurasi handler agar notifikasi yang diterima saat aplikasi aktif (foreground)
 * tetap tampil sebagai banner, masuk daftar notifikasi, dan berbunyi.
 */
export function configureNotificationHandler(): void {
  if (isHandlerConfigured || Platform.OS === 'web') return;
  isHandlerConfigured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * 2. Pastikan Android Notification Channel 'default' tersedia (wajib Android 8+).
 * Dibungkus try/catch terpisah & hanya memakai opsi non-null standar agar tidak
 * menghentikan getExpoPushTokenAsync() maupun scheduleLaundryReminderAsync().
 */
export async function ensureAndroidNotificationChannelAsync(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  try {
    await Notifications.setNotificationChannelAsync(DEFAULT_NOTIFICATION_CHANNEL_ID, {
      name: 'WashUp Notifications',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0284C7',
    });
    return true;
  } catch (err) {
    console.log('setNotificationChannelAsync notice:', err);
    return false;
  }
}

/**
 * 3. Periksa dan minta izin notifikasi dari pengguna (termasuk POST_NOTIFICATIONS Android 13+).
 */
export async function ensureNotificationPermissionAsync(): Promise<{
  granted: boolean;
  status: string;
}> {
  if (Platform.OS === 'web') {
    return { granted: false, status: 'unsupported' };
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  return {
    granted: finalStatus === 'granted',
    status: finalStatus,
  };
}

/**
 * 4. Registrasi perangkat & ambil ExponentPushToken untuk pengujian via expo.dev/notifications.
 * Aman di emulator/simulator maupun Expo Go (tidak melempar unhandled error).
 */
export async function registerForPushNotificationsAsync(): Promise<PushRegistrationResult> {
  if (Platform.OS === 'web') {
    return {
      token: null,
      permissionGranted: false,
      isPhysicalDevice: false,
      statusMessage: 'Notifikasi push native hanya didukung pada perangkat Android / iOS.',
    };
  }

  try {
    await ensureAndroidNotificationChannelAsync();

    const permission = await ensureNotificationPermissionAsync();
    if (!permission.granted) {
      return {
        token: null,
        permissionGranted: false,
        isPhysicalDevice: Device.isDevice,
        statusMessage:
          'Izin notifikasi ditolak. Aktifkan izin notifikasi di Pengaturan Perangkat untuk menerima pengingat.',
      };
    }

    if (!Device.isDevice) {
      return {
        token: null,
        permissionGranted: true,
        isPhysicalDevice: false,
        statusMessage:
          'Emulator/Simulator terdeteksi: ExponentPushToken memerlukan perangkat fisik, namun Notifikasi Lokal 5 detik tetap dapat diuji.',
      };
    }

    const projectId =
      (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId ??
      Constants.easConfig?.projectId;

    const tokenResponse = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );

    return {
      token: tokenResponse.data,
      permissionGranted: true,
      isPhysicalDevice: true,
      statusMessage: 'ExponentPushToken siap digunakan untuk pengujian di expo.dev/notifications.',
    };
  } catch (err) {
    const rawMsg =
      err instanceof Error
        ? err.message
        : 'Gagal mengambil ExponentPushToken pada perangkat ini.';

    return {
      token: null,
      permissionGranted: true,
      isPhysicalDevice: Device.isDevice,
      statusMessage: `Push token belum tersedia (${rawMsg}). Notifikasi Lokal 5 detik tetap dapat digunakan.`,
    };
  }
}

/**
 * 5. Jadwalkan Notifikasi Lokal pengingat cucian selesai (default 5 detik).
 * Membawa payload { screen: 'status', orderId } untuk navigasi saat diketuk.
 */
export async function scheduleLaundryReminderAsync(
  options: ScheduleReminderOptions = {}
): Promise<ScheduleReminderResult> {
  if (Platform.OS === 'web') {
    return {
      notificationId: null,
      error: 'Notifikasi lokal terjadwal hanya didukung pada perangkat Android / iOS (Expo Go).',
    };
  }

  try {
    const channelReady = await ensureAndroidNotificationChannelAsync();

    const permission = await ensureNotificationPermissionAsync();
    if (!permission.granted) {
      return {
        notificationId: null,
        error: 'Izin notifikasi belum diberikan. Izinkan notifikasi terlebih dahulu.',
      };
    }

    const delaySeconds = Math.max(1, Math.round(options.delaySeconds ?? 5));
    const orderTag = options.orderId ? ` ${options.orderId}` : '';
    const serviceInfo = options.service ? ` (${options.service})` : '';

    const dataPayload: NotificationPayloadData = {
      screen: 'status',
      ...(options.orderId ? { orderId: options.orderId } : {}),
    };

    const content: Notifications.NotificationContentInput = {
      title: '🧺 Cucian WashUp Siap Diambil!',
      body: `Pesanan${orderTag}${serviceInfo} telah selesai diproses. Ketuk untuk melihat status cucian Anda.`,
      sound: 'default',
      data: dataPayload,
    };

    const baseTrigger: Notifications.TimeIntervalTriggerInput = {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: delaySeconds,
      repeats: false,
    };

    let notificationId: string;
    if (Platform.OS === 'android' && channelReady) {
      try {
        notificationId = await Notifications.scheduleNotificationAsync({
          content,
          trigger: {
            ...baseTrigger,
            channelId: DEFAULT_NOTIFICATION_CHANNEL_ID,
          },
        });
      } catch {
        // Fallback tanpa channelId jika perangkat Android menolak channel kustom
        notificationId = await Notifications.scheduleNotificationAsync({
          content,
          trigger: baseTrigger,
        });
      }
    } else {
      notificationId = await Notifications.scheduleNotificationAsync({
        content,
        trigger: baseTrigger,
      });
    }

    return { notificationId };
  } catch (err) {
    return {
      notificationId: null,
      error:
        err instanceof Error
          ? err.message
          : 'Gagal menjadwalkan notifikasi lokal.',
    };
  }
}

/**
 * 6. Batalkan notifikasi lokal terjadwal berdasarkan identifier-nya.
 */
export async function cancelScheduledNotificationAsync(
  notificationId: string
): Promise<boolean> {
  if (Platform.OS === 'web' || !notificationId) return false;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
    return true;
  } catch {
    return false;
  }
}

/**
 * Batalkan seluruh notifikasi lokal yang masih terjadwal.
 */
export async function cancelAllScheduledNotificationsAsync(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Abaikan jika gagal
  }
}

/**
 * 7. Terjemahkan payload `data.screen` (+ opsional `data.orderId`) menjadi rute Expo Router WashUp.
 */
export function resolveNotificationRoute(
  rawData: unknown
): ResolvedNotificationRoute | null {
  if (!rawData || typeof rawData !== 'object') return null;

  const data = rawData as NotificationPayloadData;
  const rawScreen = typeof data.screen === 'string' ? data.screen.trim().toLowerCase() : '';
  const orderId =
    typeof data.orderId === 'string' && data.orderId.trim()
      ? data.orderId.trim()
      : undefined;

  if (!rawScreen) return null;

  const normalized = rawScreen
    .replace(/^\/?\(tabs\)\//, '')
    .replace(/^\//, '');

  switch (normalized) {
    case 'status':
      return {
        pathname: '/(tabs)/status',
        ...(orderId ? { params: { orderId } } : {}),
      };
    case 'orders':
    case 'order':
    case 'pesanan':
      return { pathname: '/(tabs)/orders' };
    case 'history':
    case 'riwayat':
      return { pathname: '/(tabs)/history' };
    case 'profile':
    case 'profil':
      return { pathname: '/(tabs)/profile' };
    case 'home':
    case 'index':
    case 'beranda':
      return { pathname: '/(tabs)' };
    default:
      return null;
  }
}
