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
import { useTranslation } from '@/lib/language';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { touchLastSeen, upsertProfileCompliance } from '@/lib/user-compliance';
import { useRouter } from 'expo-router';

type Props = {
  mode: 'login' | 'register';
  onSuccess: () => void;
  onSwitch: () => void;
};

export function AuthForm({ mode, onSuccess, onSwitch }: Props) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const { t } = useTranslation();

  const title = mode === 'login' ? t('auth_login') : t('auth_register');
  const submitLabel = mode === 'login' ? t('auth_submitLogin') : t('auth_submitRegister');
  const switchLabel =
    mode === 'login' ? t('auth_switchToRegister') : t('auth_switchToLogin');

  const requiresLegalConsent = mode === 'register';
  const legalReady = !requiresLegalConsent || (termsAccepted && privacyAccepted);

  const ensureLegalReady = () => {
    if (!legalReady) {
      Alert.alert(
        t('auth_consentTitle'),
        t('auth_consentMessage'),
      );
      return false;
    }
    return true;
  };

  const submit = async () => {
    if (!email.trim() || password.length < 6) {
      Alert.alert(t('auth_invalidFieldsTitle'), t('auth_invalidFields'));
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      Alert.alert(
        t('auth_unavailableTitle'),
        t('auth_unavailableMessage'),
      );
      return;
    }

    if (requiresLegalConsent && !ensureLegalReady()) return;

    setLoading(true);
    try {
      const { data, error } =
        mode === 'login'
          ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
          : await supabase.auth.signUp({
              email: email.trim(),
              password,
              options: {
                data: {
                  marketing_consent: marketingConsent,
                  terms_accepted: true,
                  privacy_accepted: true,
                  onboarding_completed: true,
                  acquisition_source: 'mobile_app',
                },
              },
            });

      if (error) throw error;

      if (mode === 'register' && data.user) {
        try {
          await upsertProfileCompliance({
            user: data.user,
            provider: 'email',
            marketingConsent,
            termsAcceptedAt: new Date().toISOString(),
            privacyAcceptedAt: new Date().toISOString(),
            onboardingCompleted: true,
          });
        } catch {
          /* le profil peut être synchronisé plus tard si la session n'est pas encore active */
        }
      }

      if (mode === 'register') {
        Alert.alert(t('auth_accountCreated'), t('auth_checkEmail'), [
          { text: t('common_ok'), onPress: onSuccess },
        ]);
      } else {
        onSuccess();
      }
    } catch (e) {
      Alert.alert(t('common_error'), e instanceof Error ? e.message : t('auth_unavailableMessage'));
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
              ? t('auth_secureReady')
              : t('auth_securePreparing')}
          </Text>
        </View>

        <View style={styles.form}>
          {isSupabaseConfigured ? (
            <View style={styles.socialSection}>
              <SocialAuthButtons
                disabled={requiresLegalConsent && !legalReady}
                onSuccess={(provider) => {
                  if (requiresLegalConsent && !ensureLegalReady()) return;
                  const user = getSupabase()?.auth.getUser();
                  void user?.then(async ({ data: auth }) => {
                    if (!auth.user) return;
                    if (mode !== 'register') {
                      try {
                        await touchLastSeen();
                      } catch {
                        /* best effort */
                      }
                      return;
                    }
                    try {
                      await upsertProfileCompliance({
                        user: auth.user,
                        provider,
                        marketingConsent,
                        termsAcceptedAt: requiresLegalConsent ? new Date().toISOString() : null,
                        privacyAcceptedAt: requiresLegalConsent ? new Date().toISOString() : null,
                        onboardingCompleted: true,
                      });
                    } catch {
                      /* best effort */
                    }
                  });
                  onSuccess();
                }}
              />
              <Text style={styles.divider}>/</Text>
            </View>
          ) : null}
          <Text style={styles.label}>{t('auth_email')}</Text>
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
          <Text style={styles.label}>{t('auth_password')}</Text>
          <TextInput
            secureTextEntry
            placeholder="••••••••"
            placeholderTextColor={theme.text.muted}
            style={styles.input}
            value={password}
            onChangeText={setPassword}
          />
        </View>

        {requiresLegalConsent ? (
          <View style={styles.legalBox}>
            <ConsentRow
              checked={termsAccepted}
              onPress={() => setTermsAccepted((v) => !v)}
              label={t('auth_termsConsent')}
            />
            <ConsentRow
              checked={privacyAccepted}
              onPress={() => setPrivacyAccepted((v) => !v)}
              label={t('auth_privacyConsent')}
            />
            <ConsentRow
              checked={marketingConsent}
              onPress={() => setMarketingConsent((v) => !v)}
              label={t('auth_marketingConsent')}
            />
            <View style={styles.legalLinks}>
              <Pressable onPress={() => router.push('/terms' as never)}>
                <Text style={styles.legalLink}>{t('auth_readTerms')}</Text>
              </Pressable>
              <Pressable onPress={() => router.push('/privacy' as never)}>
              <Text style={styles.legalLink}>{t('auth_readPrivacy')}</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.legalLinks}>
            <Pressable onPress={() => router.push('/terms' as never)}>
              <Text style={styles.legalLink}>{t('auth_termsShort')}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/privacy' as never)}>
              <Text style={styles.legalLink}>{t('auth_privacyShort')}</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.actions}>
          {loading ? (
            <ActivityIndicator color={theme.accent.primary} />
          ) : (
            <Button title={submitLabel} onPress={() => void submit()} />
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
  legalBox: {
    marginTop: 14,
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.bg.card,
  },
  consentRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  consentCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.accent.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  consentCheckboxActive: {
    backgroundColor: theme.accent.primary,
  },
  consentTick: {
    color: theme.bg.primary,
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 12,
    lineHeight: 14,
  },
  consentLabel: {
    flex: 1,
    color: theme.text.secondary,
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
  },
  legalLinks: {
    marginTop: 8,
    flexDirection: 'row',
    gap: 14,
    flexWrap: 'wrap',
  },
  legalLink: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: theme.accent.primary,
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

function ConsentRow({
  checked,
  onPress,
  label,
}: {
  checked: boolean;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable onPress={onPress} style={styles.consentRow}>
      <View style={[styles.consentCheckbox, checked && styles.consentCheckboxActive]}>
        {checked ? <Text style={styles.consentTick}>✓</Text> : null}
      </View>
      <Text style={styles.consentLabel}>{label}</Text>
    </Pressable>
  );
}
