import FontAwesome from '@expo/vector-icons/FontAwesome';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';
import {
  getOAuthProviderLabel,
  getOAuthRedirectSetupHint,
  getOAuthRedirectUri,
  signInWithApple,
  signInWithOAuth,
  type OAuthProvider,
} from '@/lib/auth-oauth';
import { isSupabaseConfigured } from '@/lib/supabase';

type Props = {
  onSuccess?: () => void;
};

const PROVIDERS: {
  id: OAuthProvider;
  icon: ComponentProps<typeof FontAwesome>['name'];
  label: string;
}[] = [
  { id: 'google', icon: 'google', label: 'Continuer avec Google' },
  { id: 'apple', icon: 'apple', label: 'Continuer avec Apple' },
  { id: 'facebook', icon: 'facebook', label: 'Continuer avec Meta' },
];

export function SocialAuthButtons({ onSuccess }: Props) {
  const [loading, setLoading] = useState<OAuthProvider | null>(null);

  if (!isSupabaseConfigured) {
    return (
      <View style={styles.hintBox}>
        <Text style={styles.hintTitle}>Compte cloud (optionnel)</Text>
        <Text style={styles.hintBody}>
          Configure Supabase dans feedai/.env pour activer Google, Apple et Meta. Tes feeds restent
          enregistrés sur l’appareil même sans compte.
        </Text>
      </View>
    );
  }

  const onPress = async (provider: OAuthProvider) => {
    setLoading(provider);
    try {
      if (provider === 'apple') {
        await signInWithApple();
      } else {
        await signInWithOAuth(provider);
      }
      onSuccess?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Connexion impossible';
      if (!msg.includes('annulée')) {
        const hint =
          msg.includes('redirect') || msg.includes('URL') || msg.includes('localhost')
            ? `\n\n${getOAuthRedirectSetupHint(getOAuthRedirectUri())}`
            : '';
        Alert.alert(getOAuthProviderLabel(provider), `${msg}${hint}`);
      }
    } finally {
      setLoading(null);
    }
  };

  return (
    <View style={styles.wrap}>
      {PROVIDERS.map((p) => (
        <Pressable
          key={p.id}
          style={[styles.btn, loading === p.id && styles.btnDisabled]}
          disabled={loading !== null}
          onPress={() => void onPress(p.id)}>
          {loading === p.id ? (
            <ActivityIndicator color={theme.text.primary} size="small" />
          ) : (
            <FontAwesome name={p.icon} size={18} color={theme.text.primary} style={styles.icon} />
          )}
          <Text style={styles.btnText}>{p.label}</Text>
        </Pressable>
      ))}
      <Text style={styles.footnote}>
        Active Google / Apple / Facebook dans le tableau de bord Supabase → Authentication →
        Providers, avec l’URL de redirection feedai://auth/callback
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.bg.card,
    gap: 10,
  },
  btnDisabled: { opacity: 0.6 },
  icon: { width: 22, textAlign: 'center' },
  btnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: theme.text.primary,
  },
  footnote: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    lineHeight: 16,
    color: theme.text.muted,
    marginTop: 4,
  },
  hintBox: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
    gap: 6,
  },
  hintTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.primary,
  },
  hintBody: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: theme.text.secondary,
  },
});
