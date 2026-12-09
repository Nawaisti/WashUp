// ============================================================================
// WashUp - Device Access Helpers (Modul 5: Haptics, Clipboard, Settings, Haversine)
// Pembungkus aman lintas platform (Android, iOS, & fallback Web)
// ============================================================================

import { Linking, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';

/**
 * Umpan balik getaran ringan (tactile tap) untuk seleksi layanan, tab, atau chip.
 */
export async function triggerLightHaptic(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Abaikan jika perangkat/emulator tidak mendukung motor haptic
  }
}

/**
 * Umpan balik getaran halus saat mengganti pilihan (selection).
 */
export async function triggerSelectionHaptic(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.selectionAsync();
  } catch {
    // Abaikan jika tidak didukung
  }
}

/**
 * Umpan balik getaran notifikasi sukses (pesanan tersimpan, GPS terkunci, foto diambil).
 */
export async function triggerSuccessHaptic(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Abaikan jika tidak didukung
  }
}

/**
 * Umpan balik getaran peringatan (validasi form, izin ditolak, konfirmasi hapus).
 */
export async function triggerWarningHaptic(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // Abaikan jika tidak didukung
  }
}

/**
 * Umpan balik getaran error.
 */
export async function triggerErrorHaptic(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  } catch {
    // Abaikan jika tidak didukung
  }
}

/**
 * Menyalin teks ke clipboard perangkat (expo-clipboard) dengan feedback haptic.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  const clean = text.trim();
  if (!clean) return false;
  try {
    await Clipboard.setStringAsync(clean);
    await triggerLightHaptic();
    return true;
  } catch {
    return false;
  }
}

/**
 * Membuka halaman Pengaturan Aplikasi perangkat (berguna saat izin ditolak permanen).
 */
export async function openDeviceSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    // Abaikan jika platform tidak mendukung buka settings
  }
}

/**
 * Menghitung jarak garis lurus (km) antara dua titik GPS menggunakan rumus Haversine.
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const EARTH_RADIUS_KM = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Format jarak km menjadi teks yang mudah dibaca (meter atau kilometer).
 */
export function formatDistanceLabel(distanceKm: number): string {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return '-';
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}
