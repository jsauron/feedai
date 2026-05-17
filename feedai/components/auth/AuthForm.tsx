import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { Button } from '@/components/ui/Button';
import { theme } from '@/constants/theme';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

type Props = {
  mode: 'login' | 'register';
  onSuccess: () => void;
  onSwitch: () => void;
};

export function AuthForm({ mode, onSuccess, onSwitch }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const title = mode === 'login' ? 'Connexion' : 'Créer un compte';
  const submitLabel = mode === 'login' ? 'Se connecter' : "S'inscrire";
  const switchLabel =
    mode === 'login' ? 'Pas encore de compte ? S’inscrire' : 'Déjà un compte ? Connexion';

  const submit = async () => {
    if (!email.trim() || password.length < 6) {
      Alert.alert('Champs invalides', 'Email requis et mot de passe d’au moins 6 caractères.');
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      Alert.alert(
        'Mode développement',
        'Supabase non configuré (.env). Entrée sans compte pour continuer.',
        [{ text: 'Continuer', onPress: onSuccess }],
      );
      return;
    }

    setLoading(true);
    try {
      const { error } =
        mode === 'login'
          ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
          : await supabase.auth.signUp({ email: email.trim(), password });

      if (error) throw error;

      if (mode === 'register') {
        Alert.alert('Compte créé', 'Vérifie ta boîte mail si la confirmation est activée.', [
          { text: 'OK', onPress: onSuccess },
        ]);
      } else {
        onSuccess();
      }
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Authentification impossible.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.sub}>
            {isSupabaseConfigured
              ? 'Connexion sécurisée via Supabase (Google, Apple, Meta ou email).'
              : 'Ajoute EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY dans feedai/.env'}
          </Text>
        </View>

        <View style={styles.form}>
          {isSupabaseConfigured ? (
            <View style={styles.socialSection}>
              <SocialAuthButtons onSuccess={onSuccess} />
              <Text style={styles.divider}>ou</Text>
            </View>
          ) : null}
          <Text style={styles.label}>Email</Text>
          <TextInput
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="toi@exemple.com"
            placeholderTextColor={theme.text.muted}
            style={styles.input}
            value={email}
            onChangeText={setEmail}
          />
          <Text style={styles.label}>Mot de passe</Text>
          <TextInput
            secureTextEntry
            placeholder="••••••••"
            placeholderTextColor={theme.text.muted}
            style={styles.input}
            value={password}
            onChangeText={setPassword}
          />
        </View>

        <View style={styles.actions}>
          {loading ? (
            <ActivityIndicator color={theme.accent.primary} />
          ) : (
            <Button title={submitLabel} onPress={() => void submit()} />
          )}
          {!isSupabaseConfigured && (
            <Button title="Continuer sans compte (dev)" variant="ghost" onPress={onSuccess} />
          )}
          <Pressable onPress={onSwitch}>
            <Text style={styles.link}>{switchLabel}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.bg.primary,
    paddingHorizontal: 24,
  },
  flex: { flex: 1 },
  header: {
    marginTop: 24,
    gap: 12,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: theme.text.primary,
  },
  sub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    lineHeight: 22,
    color: theme.text.secondary,
  },
  form: {
    marginTop: 32,
    gap: 8,
  },
  socialSection: {
    gap: 10,
    marginBottom: 8,
  },
  divider: {
    textAlign: 'center',
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: theme.text.muted,
  },
  label: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: theme.text.secondary,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.bg.card,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: theme.text.primary,
  },
  actions: {
    marginTop: 'auto',
    marginBottom: 24,
    gap: 16,
  },
  link: {
    textAlign: 'center',
    fontFamily: 'DMSans_500Medium',
    color: theme.accent.primary,
    fontSize: 15,
  },
});
