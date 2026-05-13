import { Link, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FeedGrid } from '@/components/feed/FeedGrid';
import { theme } from '@/constants/theme';
import { useFeedStore } from '@/stores/feedStore';

export default function HomeScreen() {
  const router = useRouter();
  const currentFeedId = useFeedStore((s) => s.currentFeedId);
  const feed = useFeedStore((s) => (currentFeedId ? s.getFeed(currentFeedId) : undefined));

  const variant = feed?.variants[feed.activeVariantIndex];
  const photoIds = variant?.photoIds ?? [];

  return (
    <View style={styles.container}>
      <Text style={styles.kicker}>FeedAI</Text>
      <Text style={styles.title}>Ton feed, en harmonie</Text>

      {feed && photoIds.length > 0 ? (
        <>
          <Text style={styles.body}>Dernier feed généré — appuie pour voir le détail.</Text>
          <Pressable onPress={() => router.push(`/feed/${feed.id}`)}>
            <FeedGrid photos={feed.photos} photoIds={photoIds.slice(0, 9)} />
          </Pressable>
        </>
      ) : (
        <Text style={styles.body}>
          Importe des photos, choisis un style et lance l’analyse IA pour voir ta grille ici.
        </Text>
      )}

      <Link href="/import" asChild>
        <Pressable style={styles.cta}>
          <Text style={styles.ctaText}>{feed ? 'Créer un nouveau feed' : 'Créer mon feed'}</Text>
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
