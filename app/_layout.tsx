// ============================================================================
// WashUp - Root Layout & Route Protection Guard (Expo Router)
// (Modul 4: Global AuthProvider, OrdersProvider, & Navigation Guards useSegments)
// (Modul 6: Notification Handler & Deep-Link Listeners Foreground/Tap/Cold-Start)
// ============================================================================

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { Stack, useRouter, useSegments, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { OrdersProvider } from '../src/context/OrdersContext';
import { COLORS } from '../src/constants/theme';
import { WashUpLogo } from '../src/components/WashUpLogo';
import { AnimatedSplash } from '../src/components/AnimatedSplash';
import {
  configureNotificationHandler,
  resolveNotificationRoute,
  type ResolvedNotificationRoute,
} from '../src/lib/notificationService';

// Konfigurasi tampilan notifikasi saat aplikasi sedang terbuka (foreground)
configureNotificationHandler();

function RootNavigationGuard() {
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const [hasFinishedSplash, setHasFinishedSplash] = useState<boolean>(false);
  const [pendingNotificationRoute, setPendingNotificationRoute] =
    useState<ResolvedNotificationRoute | null>(null);
  const handledResponseIdRef = useRef<string | null>(null);

  const handleSplashFinish = useCallback(() => {
    setHasFinishedSplash(true);
  }, []);

  const isBootstrapping = isLoading || !hasFinishedSplash;
  const isNavigationReady = Boolean(rootNavigationState?.key);

  // Modul 4: Route Protection Guard berbasis useSegments() & kesiapan Root Navigator
  useEffect(() => {
    // RULE 1: Tahan redirect selama sesi dipulihkan, splash berjalan, atau Root Stack belum mount
    if (isBootstrapping || !isNavigationReady) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!user && !inAuthGroup) {
      // RULE 2 & 4: Belum login (atau baru saja logout) dan mencoba akses area aplikasi
      router.replace('/(auth)/login' as any);
    } else if (user && inAuthGroup) {
      // RULE 3: Sudah terautentikasi tetapi masih berada di halaman login
      router.replace('/(tabs)' as any);
    }
  }, [user, isBootstrapping, isNavigationReady, segments, router]);

  // Bersihkan antrean deep-link notifikasi jika pengguna logout agar tidak terbawa ke akun lain
  useEffect(() => {
    if (!isBootstrapping && !user) {
      setPendingNotificationRoute(null);
    }
  }, [isBootstrapping, user]);

  // Modul 6: Listener Notifikasi (Foreground, Background/Active Tap, & Cold-Start)
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let isMounted = true;

    const queueNavigationFromResponse = (
      response: Notifications.NotificationResponse | null
    ) => {
      if (!response) return;
      const responseId = response.notification.request.identifier;
      if (handledResponseIdRef.current === responseId) return;

      const rawData = response.notification.request.content.data;
      const targetRoute = resolveNotificationRoute(rawData);
      if (targetRoute) {
        handledResponseIdRef.current = responseId;
        if (isMounted) {
          setPendingNotificationRoute(targetRoute);
        }
      }
    };

    // 1. Foreground listener: notifikasi diterima saat aplikasi terbuka
    const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
      console.log(
        '[WashUp Notification Foreground]',
        notification.request.content.title,
        notification.request.content.data
      );
    });

    // 2. Tap listener: notifikasi diketuk dari background / foreground
    const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
      queueNavigationFromResponse(response);
    });

    // 3. Cold-start: cek apakah aplikasi baru dibuka melalui ketukan notifikasi
    try {
      const lastResponse = Notifications.getLastNotificationResponse();
      queueNavigationFromResponse(lastResponse);
    } catch (err) {
      console.log('getLastNotificationResponse notice:', err);
    }

    return () => {
      isMounted = false;
      receivedSub.remove();
      responseSub.remove();
    };
  }, []);

  // Eksekusi deep-link notifikasi hanya setelah AnimatedSplash selesai, user login, & berada di (tabs)
  useEffect(() => {
    if (!pendingNotificationRoute || isBootstrapping || !isNavigationReady || !user) return;
    if (segments[0] !== '(tabs)') return;

    const target = pendingNotificationRoute;
    setPendingNotificationRoute(null);

    if (target.params) {
      router.push({
        pathname: target.pathname as any,
        params: target.params,
      });
    } else {
      router.push(target.pathname as any);
    }

    // Bersihkan last notification response agar Dev Client reload tidak memicu navigasi ulang
    try {
      Notifications.clearLastNotificationResponse();
    } catch {
      // Abaikan jika tidak didukung
    }
  }, [pendingNotificationRoute, isBootstrapping, isNavigationReady, user, segments, router]);

  // Animasi splash pembuka saat pertama kali diluncurkan (selaras dengan isLoading, bebas flicker)
  if (!hasFinishedSplash) {
    return (
      <AnimatedSplash
        isAuthLoading={isLoading}
        onFinish={handleSplashFinish}
      />
    );
  }

  // Perisai pemuatan bebas kedipan jika sesi sedang dipulihkan kembali
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar style="dark" />
        <WashUpLogo size="large" showTagline />
        <ActivityIndicator size="large" color={COLORS.primary} style={styles.spinner} />
        <Text style={styles.loadingText}>Memulihkan sesi terenkripsi...</Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
        }}
      >
        <Stack.Screen
          name="index"
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="(auth)"
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="(tabs)"
          options={{
            headerShown: false,
            title: 'WashUp',
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <OrdersProvider>
        <RootNavigationGuard />
      </OrdersProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  spinner: {
    marginTop: 24,
    marginBottom: 10,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
