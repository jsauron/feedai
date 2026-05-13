import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FeedGrid } from '@/components/feed/FeedGrid';
import { FeedVariantTab } from '@/components/feed/FeedVariant';
import { SwapModal } from '@/components/feed/SwapModal';
import { Button } from '@/components/ui/Button';
import { getStyleById } from '@/constants/styles';
import { theme } from '@/constants/theme';
import { useFeedStore } from '@/stores/feedStore';

export default function FeedDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const feed = useFeedStore((s) => s.getFeed(id ?? ''));
  const setActiveVariant = useFeedStore((s) => s.setActiveVariant);
  const swapPhotos = useFeedStore((s) => s.swapPhotos);

  const [swapSourceId, setSwapSourceId] = useState<string | null>(null);

  const variant = feed?.variants[feed.activeVariantIndex];
  const photoIds = variant?.photoIds ?? [];

  const sourcePhoto = useMemo(
    () => feed?.photos.find((p) => p.id === swapSourceId) ?? null,
    [feed?.photos, swapSourceId],
  );

  const swapCandidates = useMemo(
    () => feed?.photos.filter((p) => p.id !== swapSourceId) ?? [],
    [feed?.photos, swapSourceId],
  );

  if (!feed) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Feed introuvable</Text>
        <Button title="Retour à l’accueil" onPress={() => router.replace('/')} />
      </View>
    );
  }

  const style = getStyleById(feed.styleId);

  const openSwap = (photoId: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSwapSourceId(photoId);
  };

  const handleSwap = (targetPhotoId: string) => {
    if (!swapSourceId) return;
    swapPhotos(feed.id, swapSourceId, targetPhotoId);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSwapSourceId(null);
  };

  return (
    <>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
        <Text style={styles.kicker}>
          {style?.emoji} {style?.name ?? feed.styleId}
        </Text>
        <Text style={styles.title}>Ton feed</Text>
        <Text style={styles.hint}>Appuie sur une photo pour échanger sa position.</Text>
        {feed.artisticDirection ? (
          <Text style={styles.direction}>« {feed.artisticDirection} »</Text>
        ) : null}

        <View style={styles.variantRow}>
          {feed.variants.map((v, i) => (
            <FeedVariantTab
              key={v.id}
              index={i}
              selected={i === feed.activeVariantIndex}
              onPress={() => setActiveVariant(feed.id, i)}
            />
          ))}
        </View>

        <FeedGrid
          photos={feed.photos}
          photoIds={photoIds}
          showOrder
          onPhotoPress={openSwap}
          selectedPhotoId={swapSourceId}
        />

        <View style={styles.actions}>
          <Button title="Publier sur Instagram" onPress={() => router.push(`/feed/publish?id=${feed.id}`)} />
          <Button title="Exporter" variant="ghost" onPress={() => router.push(`/feed/export?id=${feed.id}`)} />
          <Button title="Régénérer une variante" variant="ghost" onPress={() => router.push('/styles')} />
        </View>
      </ScrollView>

      <SwapModal
        visible={Boolean(swapSourceId)}
        sourcePhoto={sourcePhoto}
        candidates={swapCandidates}
        onClose={() => setSwapSourceId(null)}
        onSwap={handleSwap}
      />
    </>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: theme.bg.primary,
  },
  container: {
    padding: 24,
    gap: 16,
    paddingBottom: 40,
  },
  kicker: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.accent.primary,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: theme.text.primary,
  },
  hint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: theme.text.muted,
    marginTop: -8,
  },
  direction: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    fontStyle: 'italic',
    color: theme.text.secondary,
  },
  variantRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actions: {
    marginTop: 8,
    gap: 12,
  },
});
