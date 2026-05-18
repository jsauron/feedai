import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { theme } from '@/constants/theme';

export default function PrivacyScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Politique de confidentialité</Text>
        <Text style={styles.updated}>Mise à jour : mai 2026</Text>

        <Section
          title="Données collectées"
          body="FeedAI Studio peut traiter : email, nom éventuel, avatar, photos importées, analyses IA, feeds générés, préférences de style/publication, consentement marketing et métadonnées techniques minimales (version app, dernière activité)."
        />
        <Section
          title="Finalités"
          body="Ces données servent à fournir l’analyse IA, sauvegarder tes projets, améliorer la stabilité du service et envoyer des emails uniquement si tu as donné un consentement explicite."
        />
        <Section
          title="Stockage"
          body="Les données sont stockées sur Supabase. Certaines analyses peuvent utiliser des services IA sous-traitants strictement pour exécuter les fonctionnalités demandées."
        />
        <Section
          title="Durée de conservation"
          body="Les données sont conservées tant que le compte est actif, puis supprimées ou anonymisées selon les obligations légales applicables."
        />
        <Section
          title="Tes droits (RGPD)"
          body="Tu peux demander l’accès, la rectification, la suppression, l’opposition, et retirer ton consentement marketing à tout moment depuis l’app."
        />
        <Section
          title="Contact"
          body="Pour toute demande RGPD ou support : support@feedai.app"
        />

        <View style={styles.actions}>
          <Button title="Ouvrir les Conditions d’utilisation" variant="ghost" onPress={() => router.push('/terms' as never)} />
          <Button title="Retour" onPress={() => router.back()} />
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
