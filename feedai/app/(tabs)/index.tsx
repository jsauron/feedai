import { Link, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FeedGrid } from '@/components/feed/FeedGrid';
import { useScreenTopPadding } from '@/hooks/useScreenTopPadding';
import { theme } from '@/constants/theme';
import { useFeedStore } from '@/stores/feedStore';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPadding = useScreenTopPadding();
  const currentFeedId = useFeedStore((s) => s.currentFeedId);
  const feed = useFeedStore((s) => (currentFeedId ? s.getFeed(currentFeedId) : undefined));
  const variant = feed?.variants[feed.activeVariantIndex];

  const steps = useMemo(
    () => [
      { n: 1, label: 'Importer', tab: '/(tabs)/import' as const },
      {
        n: 2,
        label: 'Style',
        tab: feed ? (`/(tabs)/styles?feedId=${feed.id}` as const) : ('/(tabs)/styles' as const),
      },
      {
        n: 3,
        label: 'Feed',
        tab: feed ? (`/(tabs)/feed/${feed.id}` as const) : null,
      },
    ],
    [feed?.id],
  );

  const tabBarClearance = 56 + Math.max(insets.bottom, 8);

  return (
    <View style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: topPadding,
            paddingBottom: tabBarClearance + 16,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <Text style={styles.kicker}>FeedAI</Text>
        <Text style={styles.title}>Ton feed, en harmonie</Text>

        <View style={styles.steps}>
          {steps.map((step) => (
            <Pressable
              key={step.n}
              style={styles.step}
              disabled={!step.tab}
              onPress={step.tab ? () => router.push(step.tab!) : undefined}>
              <Text style={styles.stepNum}>{step.n}</Text>
              <Text style={styles.stepLabel}>{step.label}</Text>
            </Pressable>
          ))}
        </View>

        {feed && variant ? (
          <View style={styles.feedBlock}>
            <Text style={styles.body}>
              Ton dernier feed — appuie sur la grille pour l’ouvrir. Pour changer de style sans réimporter, utilise
              l’étape Style ou le bouton ci-dessous.
            </Text>
            <FeedGrid
              photos={feed.photos}
              variant={variant}
              scoreDisplay="hidden"
              onSlotPress={() => router.push(`/(tabs)/feed/${feed.id}`)}
            />
          </View>
        ) : (
          <Text style={styles.body}>
            Importe des photos, choisis un style, puis lance l’analyse IA. Utilise les onglets Importer et Styles
            en bas de l’écran.
          </Text>
        )}

        {feed ? (
          <View style={styles.ctaRow}>
            <Pressable
              style={styles.ctaSecondary}
              onPress={() => router.push(`/(tabs)/styles?feedId=${feed.id}`)}>
              <Text style={styles.ctaSecondaryText}>Ré-appliquer un style</Text>
            </Pressable>
            <Link href="/(tabs)/import" asChild>
              <Pressable style={styles.cta}>
                <Text style={styles.ctaText}>Nouveau feed</Text>
              </Pressable>
            </Link>
          </View>
        ) : (
          <Link href="/(tabs)/import" asChild>
            <Pressable style={styles.cta}>
              <Text style={styles.ctaText}>Commencer</Text>
            </Pressable>
          </Link>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.bg.primary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    gap: 16,
    flexGrow: 1,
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
  steps: {
    flexDirection: 'row',
    gap: 8,
  },
  step: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
    gap: 4,
  },
  stepNum: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 12,
    color: theme.accent.primary,
  },
  stepLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: theme.text.secondary,
  },
  feedBlock: {
    gap: 12,
  },
  body: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    lineHeight: 24,
    color: theme.text.secondary,
  },
  ctaRow: {
    marginTop: 8,
    gap: 10,
  },
  cta: {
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
  ctaSecondary: {
    alignSelf: 'flex-start',
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: theme.accent.primary,
  },
  ctaSecondaryText: {
    fontFamily: 'DMSans_600SemiBold',
    color: theme.accent.primary,
    fontSize: 15,
  },
});
