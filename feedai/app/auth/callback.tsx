import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import * as Linking from 'expo-linking';

import { completeAuthSessionFromUrl } from '@/lib/auth-oauth';
import { theme } from '@/constants/theme';

/** Deep link OAuth Supabase → session puis profil. */
export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<Record<string, string>>();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const initial = await Linking.getInitialURL();
        const hasCode = typeof params.code === 'string';
        const hasToken = typeof params.access_token === 'string';

        if (initial && (initial.includes('access_token') || initial.includes('code='))) {
          await completeAuthSessionFromUrl(initial, {
            allowTokenSession: initial.includes('access_token'),
          });
        } else if (hasCode || hasToken) {
          const query = new URLSearchParams();
          Object.entries(params).forEach(([k, v]) => {
            if (typeof v === 'string') query.set(k, v);
          });
          const path = Linking.createURL('/auth/callback');
          await completeAuthSessionFromUrl(`${path}?${query.toString()}`);
        }
        setDone(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Session invalide.');
        setDone(true);
      }
    })();
  }, [params]);

  if (!done) {
    return (
      <View style={styles.wrap}>
        <ActivityIndicator color={theme.accent.primary} />
        <Text style={styles.text}>Connexion…</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.wrap}>
        <Text style={styles.error}>{error}</Text>
        <Redirect href="/(tabs)/profile" />
      </View>
    );
  }

  return <Redirect href="/(tabs)/profile" />;
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.bg.primary,
    padding: 24,
    gap: 12,
  },
  text: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: theme.text.secondary,
  },
  error: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: theme.error,
    textAlign: 'center',
  },
});
