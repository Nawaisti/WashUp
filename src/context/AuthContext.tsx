// ============================================================================
// WashUp - Global Authentication Context (Modul 4: AuthContext & Session Sync)
// Mengelola:
// 1. Rehidrasi sesi otomatis dari expo-secure-store saat aplikasi dibuka
// 2. Langganan real-time supabase.auth.onAuthStateChange()
// 3. Fungsi signOut() terpusat yang menghapus sesi cloud & brankas lokal
// ============================================================================

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  supabase,
  isSupabaseConfigured,
  saveAuthToken,
  deleteAuthToken,
  getUserAvatarUri,
  saveUserAvatarUri,
} from '../lib/supabase';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isConfigured: boolean;
  userDisplayName: string;
  userCallsign: string;
  userEmail: string;
  userMembership: string;
  userAvatarUri: string | null;
  updateUserAvatar: (uri: string | null) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  isLoading: true,
  isConfigured: isSupabaseConfigured,
  userDisplayName: '',
  userCallsign: '',
  userEmail: '',
  userMembership: '',
  userAvatarUri: null,
  updateUserAvatar: async () => {},
  signOut: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [userAvatarUri, setUserAvatarUri] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    // 1. Rehidrasi Otomatis saat Startup: periksa sesi JWT di expo-secure-store
    async function restoreInitialSession() {
      if (!isSupabaseConfigured) {
        if (isMounted) {
          setSession(null);
          setUser(null);
          setIsLoading(false);
        }
        return;
      }

      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) {
          console.log('Session restore notice:', error.message);
        }
        if (isMounted) {
          const activeSession = data?.session ?? null;
          setSession(activeSession);
          setUser(activeSession?.user ?? null);
          if (activeSession?.access_token) {
            await saveAuthToken(activeSession.access_token);
          }
        }
      } catch (err) {
        console.log('Unexpected session restore error:', err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    restoreInitialSession();

    // 2. Penyiar Peristiwa Langsung (Real-time Session Subscription)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
      console.log('Auth Event Fired:', event);
      if (!isMounted) return;

      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      setIsLoading(false);

      try {
        if (currentSession?.access_token) {
          await saveAuthToken(currentSession.access_token);
        } else if (event === 'SIGNED_OUT') {
          await deleteAuthToken();
        }
      } catch (err) {
        console.log('SecureStore sync notice:', err);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Muat foto profil lokal milik user aktif setiap kali user berubah (Modul 5)
  useEffect(() => {
    let active = true;
    if (!user?.id) {
      setUserAvatarUri(null);
      return;
    }

    getUserAvatarUri(user.id).then((savedUri) => {
      if (active) {
        setUserAvatarUri(savedUri);
      }
    });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const updateUserAvatar = useCallback(
    async (uri: string | null) => {
      setUserAvatarUri(uri);
      if (!user?.id) return;
      try {
        await saveUserAvatarUri(user.id, uri);
      } catch (err) {
        console.log('Gagal menyimpan URI avatar lokal:', err);
      }
    },
    [user?.id]
  );

  // 3. Pengakhiran Sesi (Keluar) - menghapus sesi cloud & token di expo-secure-store dengan aman
  const handleSignOut = useCallback(async () => {
    try {
      await deleteAuthToken();
    } catch (err) {
      console.log('Gagal menghapus token lokal saat signOut:', err);
    }

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.log('Supabase signOut notice:', error.message);
      }
    } catch (err) {
      console.log('Unexpected signOut error:', err);
    } finally {
      setSession(null);
      setUser(null);
      setUserAvatarUri(null);
    }
  }, []);

  const metadata = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const rawCallsign =
    (typeof metadata.callsign === 'string' && metadata.callsign.trim()) ||
    (typeof metadata.full_name === 'string' && metadata.full_name.trim()) ||
    '';

  const emailFallback = user?.email ? user.email.split('@')[0] : '';
  const userDisplayName = user ? rawCallsign || emailFallback : '';
  const userCallsign = user ? rawCallsign || emailFallback : '';
  const userEmail = user?.email ?? '';
  const userMembership = user
    ? (typeof metadata.membership === 'string' && metadata.membership) || 'Gold Member'
    : '';

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        isConfigured: isSupabaseConfigured,
        userDisplayName,
        userCallsign,
        userEmail,
        userMembership,
        userAvatarUri,
        updateUserAvatar,
        signOut: handleSignOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
