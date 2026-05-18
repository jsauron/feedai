import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { theme } from '@/constants/theme';
import { useTranslation } from '@/lib/language';

export default function TermsScreen() {
  const router = useRouter();
  const { t } = useTranslation();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>{t('legal_termsTitle')}</Text>
        <Text style={styles.updated}>{t('legal_updated')}</Text>

        <Section title={t('legal_termsServiceTitle')} body={t('legal_termsServiceBody')} />
        <Section title={t('legal_termsAccountTitle')} body={t('legal_termsAccountBody')} />
        <Section title={t('legal_termsUsageTitle')} body={t('legal_termsUsageBody')} />
        <Section title={t('legal_termsAvailabilityTitle')} body={t('legal_termsAvailabilityBody')} />
        <Section title={t('legal_termsDeleteTitle')} body={t('legal_termsDeleteBody')} />
        <Section title={t('legal_privacyContactTitle')} body={t('legal_termsContactBody')} />

        <View style={styles.actions}>
          <Button title={t('legal_openPrivacy')} variant="ghost" onPress={() => router.push('/privacy' as never)} />
          <Button title={t('common_back')} onPress={() => router.back()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionBody}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg.primary },
  container: { padding: 24, gap: 14, paddingBottom: 48 },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: theme.text.primary,
  },
  updated: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.muted,
  },
  section: { gap: 6 },
  sectionTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: theme.text.primary,
  },
  sectionBody: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 21,
    color: theme.text.secondary,
  },
  actions: {
    marginTop: 8,
    gap: 10,
  },
});
