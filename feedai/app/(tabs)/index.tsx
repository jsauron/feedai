import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.kicker}>FeedAI</Text>
      <Text style={styles.title}>Ton feed, en harmonie</Text>
      <Text style={styles.body}>
        Aperçu vide pour l’instant. Importe des photos puis lance l’analyse IA pour voir ta grille 3×3 ici.
      </Text>
      <Link href="/import" asChild>
        <Pressable style={styles.cta}>
          <Text style={styles.ctaText}>Créer mon feed</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.bg.primary,
    paddingHorizontal: 24,
    paddingTop: 32,
    gap: 16,
  },
  kicker: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    letterSpacing: 2,
    color: theme.accent.primary,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 30,
    lineHeight: 38,
    color: theme.text.primary,
  },
  body: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    lineHeight: 24,
    color: theme.text.secondary,
    marginTop: 4,
  },
  cta: {
    marginTop: 24,
    alignSelf: 'flex-start',
    backgroundColor: theme.accent.primary,
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 100,
  },
  ctaText: {
    fontFamily: 'DMSans_600SemiBold',
    color: theme.bg.primary,
    fontSize: 15,
  },
});
