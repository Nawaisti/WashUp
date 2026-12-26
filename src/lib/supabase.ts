// ============================================================================
// WashUp - Centralized Supabase Client & Hardware-Encrypted SecureStore Adapter
// (Modul 4: Penyimpanan Kredensial Aman dengan expo-secure-store & Cloud Bridge)
// ============================================================================

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createClient } from '@supabase/supabase-js';

// Kunci khusus untuk demonstrasi penyimpanan token terenkripsi (Modul 4 Bab 1.2)
export const WASHUP_TOKEN_KEY = 'washup_user_token';

/**
 * 1. Simpan token terenkripsi ke Keychain iOS / Keystore Android
 * (Modul 4 Bab 1.2 & Codelab 1: Penyimpanan Kredensial yang Aman)
 */
export async function saveAuthToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WASHUP_TOKEN_KEY, token);
    }
    return;
  }
  await SecureStore.setItemAsync(WASHUP_TOKEN_KEY, token);
}

/**
 * 2. Ambil token terenkripsi saat aplikasi dijalankan
 */
export async function getAuthToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(WASHUP_TOKEN_KEY);
    }
    return null;
  }
  return await SecureStore.getItemAsync(WASHUP_TOKEN_KEY);
}

/**
 * 3. Hapus token terenkripsi saat pengguna keluar (logout)
 */
export async function deleteAuthToken(): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(WASHUP_TOKEN_KEY);
    }
    return;
  }
  await SecureStore.deleteItemAsync(WASHUP_TOKEN_KEY);
}

const getAvatarStorageKey = (userId: string) =>
  `washup_avatar_${userId.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

/**
 * 4. Simpan & muat URI foto profil lokal per pengguna (Modul 5: Image Picker)
 */
export async function saveUserAvatarUri(userId: string, uri: string | null): Promise<void> {
  const key = getAvatarStorageKey(userId);
  if (!uri) {
    await ExpoSecureStoreAdapter.removeItem(key);
    return;
  }
  await ExpoSecureStoreAdapter.setItem(key, uri);
}

export async function getUserAvatarUri(userId: string): Promise<string | null> {
  try {
    return await ExpoSecureStoreAdapter.getItem(getAvatarStorageKey(userId));
  } catch {
    return null;
  }
}

const SECURE_STORE_CHUNK_SIZE = 1800;

/**
 * Storage Adapter yang menghubungkan sesi JWT Supabase langsung ke expo-secure-store
 * dengan mekanisme chunking (<= 1800 byte per chunk) agar aman dari batas 2048 byte
 * Keychain/Keystore pada Android & iOS.
 * (Modul 4 Bab 2.2: Membangun Adapter Penyimpanan)
 */
export const ExpoSecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        return Promise.resolve(window.localStorage.getItem(key));
      }
      return Promise.resolve(null);
    }

    const chunkCountRaw = await SecureStore.getItemAsync(`${key}__chunks`);
    if (chunkCountRaw) {
      const chunkCount = parseInt(chunkCountRaw, 10);
      if (Number.isFinite(chunkCount) && chunkCount > 0) {
        const parts: string[] = [];
        for (let i = 0; i < chunkCount; i++) {
          const part = await SecureStore.getItemAsync(`${key}__chunk_${i}`);
          if (part === null) return null;
          parts.push(part);
        }
        return parts.join('');
      }
    }

    return SecureStore.getItemAsync(key);
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
      return Promise.resolve();
    }

    // Bersihkan sisa chunk lama sebelum menulis nilai baru
    const prevCountRaw = await SecureStore.getItemAsync(`${key}__chunks`);
    if (prevCountRaw) {
      const prevCount = parseInt(prevCountRaw, 10);
      if (Number.isFinite(prevCount) && prevCount > 0) {
        for (let i = 0; i < prevCount; i++) {
          await SecureStore.deleteItemAsync(`${key}__chunk_${i}`);
        }
      }
      await SecureStore.deleteItemAsync(`${key}__chunks`);
    }

    if (value.length <= SECURE_STORE_CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      return;
    }

    // Hapus key tunggal lama jika sebelumnya tidak di-chunk
    await SecureStore.deleteItemAsync(key);

    const chunkCount = Math.ceil(value.length / SECURE_STORE_CHUNK_SIZE);
    for (let i = 0; i < chunkCount; i++) {
      const slice = value.slice(
        i * SECURE_STORE_CHUNK_SIZE,
        (i + 1) * SECURE_STORE_CHUNK_SIZE
      );
      await SecureStore.setItemAsync(`${key}__chunk_${i}`, slice);
    }
    await SecureStore.setItemAsync(`${key}__chunks`, String(chunkCount));
  },
  removeItem: async (key: string): Promise<void> => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
      return Promise.resolve();
    }

    const chunkCountRaw = await SecureStore.getItemAsync(`${key}__chunks`);
    if (chunkCountRaw) {
      const chunkCount = parseInt(chunkCountRaw, 10);
      if (Number.isFinite(chunkCount) && chunkCount > 0) {
        for (let i = 0; i < chunkCount; i++) {
          await SecureStore.deleteItemAsync(`${key}__chunk_${i}`);
        }
      }
      await SecureStore.deleteItemAsync(`${key}__chunks`);
    }
    await SecureStore.deleteItemAsync(key);
  },
};

// Membaca kredensial dari environment variable (.env) tanpa hardcode secret key
const rawSupabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const rawSupabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';

/**
 * Flag apakah variabel .env EXPO_PUBLIC_SUPABASE_URL & EXPO_PUBLIC_SUPABASE_ANON_KEY
 * sudah diisi dengan kredensial proyek Supabase yang valid.
 */
export const isSupabaseConfigured: boolean =
  rawSupabaseUrl.startsWith('https://') &&
  !rawSupabaseUrl.includes('xxxxxxxxxxxxxx') &&
  rawSupabaseAnonKey.length > 20 &&
  !rawSupabaseAnonKey.endsWith('...');

const effectiveSupabaseUrl = isSupabaseConfigured
  ? rawSupabaseUrl
  : 'https://placeholder-project.supabase.co';

const effectiveSupabaseAnonKey = isSupabaseConfigured
  ? rawSupabaseAnonKey
  : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.placeholder.signature';

/**
 * Singleton klien Supabase pusat untuk seluruh aplikasi WashUp
 * (Modul 4 Codelab 2: Cloud Bridge)
 */
export const supabase = createClient(effectiveSupabaseUrl, effectiveSupabaseAnonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
