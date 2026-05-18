import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { theme } from '@/constants/theme';

export default function TermsScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Conditions d’utilisation</Text>
        <Text style={styles.updated}>Mise à jour : mai 2026</Text>

        <Section
          title="Objet du service"
          body="FeedAI Studio aide à organiser un feed Instagram harmonieux (import, analyse, suggestions, légendes, planning). FeedAI Studio ne publie pas automatiquement sur Instagram."
        />
        <Section
          title="Compte utilisateur"
          body="La connexion est requise pour utiliser et sauvegarder les fonctionnalités. Tu es responsable de la confidentialité de ton accès."
        />
        <Section
          title="Usage autorisé"
          body="Tu garantis disposer des droits nécessaires sur les photos importées. Tu t’engages à ne pas utiliser le service pour du contenu illégal."
        />
        <Section
          title="Disponibilité"
          body="Le service peut évoluer, être interrompu ou limité temporairement pour maintenance, sécurité ou amélioration."
        />
        <Section
          title="Suppression de compte"
          body="Tu peux supprimer ton compte directement dans l’app (Profil > Paramètres > Supprimer mon compte)."
        />
        <Section
          title="Contact"
          body="Questions légales ou support : support@feedai.app"
        />

        <View style={styles.actions}>
          <Button title="Voir la politique de confidentialité" variant="ghost" onPress={() => router.push('/privacy' as never)} />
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
