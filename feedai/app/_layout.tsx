import FontAwesome from '@expo/vector-icons/FontAwesome';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
} from '@expo-google-fonts/dm-sans';
import { PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display';
import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import 'react-native-gesture-handler';
import 'react-native-reanimated';

import '@/lib/notifications';

import { BrandedSplash } from '@/components/brand/BrandedSplash';
import { theme } from '@/constants/theme';
import { clearLocalUserData } from '@/lib/local-user-data';
import { getSupabase } from '@/lib/supabase';
import { touchLastSeen, upsertProfileCompliance } from '@/lib/user-compliance';
import { useUserStore } from '@/stores/userStore';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

export default function RootLayout() {
  const lastUserIdRef = useRef<string | null>(null);

  const [loaded, error] = useFonts({
    PlayfairDisplay_700Bold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    ...FontAwesome.font,
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      useUserStore.getState().setLoading(false);
      return;
    }

    void supabase.auth.getSession().then(({ data: { session } }) => {
      const userId = session?.user?.id ?? null;
      lastUserIdRef.current = userId;
      useUserStore.getState().setSession(session);
      if (userId) {
        void touchLastSeen();
        if (session?.user) {
          void upsertProfileCompliance({ user: session.user, onboardingCompleted: true }).catch(() => {
            /* best effort */
          });
        }
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUserId = session?.user?.id ?? null;
      const previousUserId = lastUserIdRef.current;
      if (previousUserId && previousUserId !== nextUserId) {
        clearLocalUserData();
      }
      if (previousUserId && !nextUserId) {
        clearLocalUserData();
      }
      lastUserIdRef.current = nextUserId;
      useUserStore.getState().setSession(session);
      if (nextUserId) {
        void touchLastSeen();
        if (session?.user) {
          void upsertProfileCompliance({ user: session.user, onboardingCompleted: true }).catch(() => {
            /* best effort */
          });
        }
      }
    });

    const appStateSubscription =
      Platform.OS === 'web'
        ? null
        : AppState.addEventListener('change', (state) => {
            if (state === 'active') {
              supabase.auth.startAutoRefresh();
            } else {
              supabase.auth.stopAutoRefresh();
            }
          });

    return () => {
      subscription.subscription.unsubscribe();
      appStateSubscription?.remove();
    };
  }, []);

  useEffect(() => {
    if (loaded) {
      void SplashScreen.hideAsync();
    }
  }, [loaded]);

  const navigationTheme = useMemo(
    () => ({
      ...DarkTheme,
      colors: {
        ...DarkTheme.colors,
        primary: theme.accent.primary,
        background: theme.bg.primary,
        card: theme.bg.card,
        text: theme.text.primary,
        border: theme.border,
        notification: theme.accent.primary,
      },
    }),
    [],
  );

  if (!loaded) {
    return <BrandedSplash />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={navigationTheme}>
          {/* Routes auto-découvertes : index, (auth), (tabs), auth — pas de Stack.Screen manuel */}
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg.primary } }} />
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
