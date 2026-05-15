import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FeedGrid } from '@/components/feed/FeedGrid';
import { FeedVariantTab } from '@/components/feed/FeedVariant';
import { PhotoViewerModal } from '@/components/feed/PhotoViewerModal';
import { SwapModal } from '@/components/feed/SwapModal';
import { Button } from '@/components/ui/Button';
import { DEFAULT_CAPTION_TONE, type CaptionTone } from '@/constants/captions';
import { DEFAULT_HASHTAG_MODE, type HashtagMode } from '@/constants/hashtags';
import { getStyleById } from '@/constants/styles';
import {
  countSlotsMissingCaptions,
  generateMissingCaptionsForFeed,
} from '@/lib/caption-batch';
import { getArtisticDirectionForStyle } from '@/lib/style-direction';
import { theme } from '@/constants/theme';
import { FEED_VARIANT_LABELS, getPhotosForSlot, getVariantSlots } from '@/lib/feed-utils';
import { useFeedStore } from '@/stores/feedStore';
import { usePublishStore } from '@/stores/publishStore';

export default function FeedDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const feed = useFeedStore((s) => s.getFeed(id ?? ''));
  const setActiveVariant = useFeedStore((s) => s.setActiveVariant);
  const swapPhotos = useFeedStore((s) => s.swapPhotos);
  const mergeSlotsIntoCarousel = useFeedStore((s) => s.mergeSlotsIntoCarousel);
  const updatePhoto = useFeedStore((s) => s.updatePhoto);
  const removeFeed = useFeedStore((s) => s.removeFeed);
  const removePhotoFromFeed = useFeedStore((s) => s.removePhotoFromFeed);
  const clearPlanForFeed = usePublishStore((s) => s.clearPlanForFeed);
  const removePhotoFromPlan = usePublishStore((s) => s.removePhotoFromPlan);

  const [swapSourceId, setSwapSourceId] = useState<string | null>(null);
  const [carouselDragSourceSlotIndex, setCarouselDragSourceSlotIndex] = useState<number | null>(
    null,
  );
  const [viewer, setViewer] = useState<{ slotIndex: number; photoIndex: number } | null>(null);
  const [captionTone, setCaptionTone] = useState<CaptionTone>(DEFAULT_CAPTION_TONE);
  const [hashtagMode, setHashtagMode] = useState<HashtagMode>(DEFAULT_HASHTAG_MODE);
  const [batchCaptionsLoading, setBatchCaptionsLoading] = useState(false);
  const [batchCaptionProgress, setBatchCaptionProgress] = useState<string | null>(null);

  const variant = feed?.variants[feed.activeVariantIndex];

  const slots = useMemo(
    () => (feed && variant ? getVariantSlots(variant, feed.photos) : []),
    [feed, variant],
  );

  const carouselCount = slots.filter((s) => s.kind === 'carousel').length;
  const missingCaptionSlots = useMemo(
    () => countSlotsMissingCaptions(slots, feed?.photos ?? []),
    [slots, feed?.photos],
  );

  const sourcePhoto = useMemo(
    () => feed?.photos.find((p) => p.id === swapSourceId) ?? null,
    [feed?.photos, swapSourceId],
  );

  const swapCandidates = useMemo(
    () => feed?.photos.filter((p) => p.id !== swapSourceId) ?? [],
    [feed?.photos, swapSourceId],
  );

  if (!feed || !variant) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Feed introuvable</Text>
        <Button title="Retour à l’accueil" onPress={() => router.replace('/(tabs)')} />
      </View>
    );
  }

  const style = getStyleById(feed.styleId);

  const openViewer = (slotIndex: number, heroPhotoId: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const slot = slots[slotIndex];
    const slotPhotos = slot ? getPhotosForSlot(feed.photos, slot) : [];
    const photoIndex = Math.max(0, slotPhotos.findIndex((p) => p.id === heroPhotoId));
    setViewer({ slotIndex, photoIndex });
  };

  const openSwap = () => {
    setCarouselDragSourceSlotIndex(null);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      'Échanger deux photos',
      'Choisis la première photo à déplacer, puis la seconde.',
    );
    setSwapSourceId('__pick__');
  };

  const onSlotPressForSwap = (_slotIndex: number, heroPhotoId: string) => {
    if (carouselDragSourceSlotIndex !== null) return;
    if (swapSourceId === '__pick__') {
      setSwapSourceId(heroPhotoId);
      return;
    }
    if (swapSourceId) {
      handleSwap(heroPhotoId);
      return;
    }
    openViewer(_slotIndex, heroPhotoId);
  };

  const handleCarouselDragStart = (slotIndex: number) => {
    if (swapSourceId) setSwapSourceId(null);
    setCarouselDragSourceSlotIndex(slotIndex);
  };

  const handleCarouselDrop = (targetSlotIndex: number) => {
    if (carouselDragSourceSlotIndex === null) return;
    const err = mergeSlotsIntoCarousel(feed.id, carouselDragSourceSlotIndex, targetSlotIndex);
    if (err) {
      Alert.alert('Carrousel', err);
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCarouselDragSourceSlotIndex(null);
  };

  const handleSwap = (targetPhotoId: string) => {
    if (!swapSourceId || swapSourceId === '__pick__' || swapSourceId === targetPhotoId) return;
    swapPhotos(feed.id, swapSourceId, targetPhotoId);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSwapSourceId(null);
  };

  const handleDeletePhoto = (photoId: string) => {
    const err = removePhotoFromFeed(feed.id, photoId);
    if (err) {
      Alert.alert('Suppression', err);
      return;
    }
    removePhotoFromPlan(feed.id, photoId);
    setViewer(null);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const runBatchCaptions = async () => {
    if (!style || batchCaptionsLoading) return;
    if (missingCaptionSlots === 0) {
      Alert.alert('Légendes', 'Toutes les publications ont déjà des légendes en cache.');
      return;
    }
    setBatchCaptionsLoading(true);
    setBatchCaptionProgress(`0 / ${missingCaptionSlots}`);
    try {
      const result = await generateMissingCaptionsForFeed({
        slots,
        photos: feed.photos,
        styleId: feed.styleId,
        styleName: style.name,
        artisticDirection: getArtisticDirectionForStyle(feed.styleId),
        tone: captionTone,
        hashtagMode,
        onProgress: (p) => setBatchCaptionProgress(`${p.done} / ${p.total}`),
      });
      result.captions.forEach((captions, photoId) => {
        updatePhoto(feed.id, photoId, { captions });
      });
      result.hashtags.forEach((hashtags, photoId) => {
        updatePhoto(feed.id, photoId, { hashtags, hashtagMode: result.hashtagMode });
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const tagNote =
        hashtagMode !== 'none' && result.hashtags.size > 0
          ? ` Hashtags (${hashtagMode}) inclus.`
          : '';
      Alert.alert(
        'Légendes',
        `${result.captions.size} photo${result.captions.size > 1 ? 's' : ''} mises à jour.${tagNote} Ouvre une publication pour copier.`,
      );
    } catch (e) {
      Alert.alert(
        'Légendes',
        e instanceof Error ? e.message : 'Génération batch interrompue.',
      );
    } finally {
      setBatchCaptionsLoading(false);
      setBatchCaptionProgress(null);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      'Supprimer ce feed ?',
      'Tu pourras en créer un nouveau depuis Importer. Cette action est irréversible.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            removeFeed(feed.id);
            clearPlanForFeed(feed.id);
            router.replace('/(tabs)/profile');
          },
        },
      ],
    );
  };

  return (
    <>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
        <Text style={styles.kicker}>
          {style?.emoji} {style?.name ?? feed.styleId}
        </Text>
        <Text style={styles.hint}>
          Grille 4:5 Instagram · carrousels rafale / GPS · disposition éditoriale ·{' '}
          {carouselCount > 0 ? `${carouselCount} carrousel(s)` : 'posts uniques'}
        </Text>
        {style?.description ? (
          <Text style={styles.direction}>{style.description}</Text>
        ) : null}

        <View style={styles.variantRow}>
          {feed.variants.map((v, i) => (
            <FeedVariantTab
              key={v.id}
              label={FEED_VARIANT_LABELS[i] ?? `Variante ${i + 1}`}
              selected={i === feed.activeVariantIndex}
              onPress={() => setActiveVariant(feed.id, i)}
            />
          ))}
        </View>

        <Text style={styles.gridHint}>
          {carouselDragSourceSlotIndex !== null
            ? 'Glisse-déposer : appuie sur une case en surbrillance (↗ carrousel ou + fin). Annuler = réappuie sur la photo source.'
            : swapSourceId === '__pick__'
              ? 'Échange : choisis la 1ʳᵉ photo à déplacer.'
              : swapSourceId
                ? 'Échange : choisis la 2ᵉ photo (emplacement cible).'
                : 'Maintenir une photo seule pour glisser · appui court = légendes & analyse détaillée.'}
        </Text>

        <FeedGrid
          photos={feed.photos}
          variant={variant}
          showOrder
          onSlotPress={onSlotPressForSwap}
          selectedPhotoId={swapSourceId && swapSourceId !== '__pick__' ? swapSourceId : null}
          carouselDragSourceSlotIndex={carouselDragSourceSlotIndex}
          onCarouselDragStart={handleCarouselDragStart}
          onCarouselDrop={handleCarouselDrop}
          onCarouselDragCancel={() => setCarouselDragSourceSlotIndex(null)}
        />

        <Text style={styles.insightsHint}>
          {slots.length} publication{slots.length > 1 ? 's' : ''}
          {carouselCount > 0 ? ` · ${carouselCount} carrousel${carouselCount > 1 ? 's' : ''}` : ''} — analyse détaillée sur chaque photo.
        </Text>

        <View style={styles.captionBatchBlock}>
          <Text style={styles.captionBatchTitle}>Légendes Instagram</Text>
          <Text style={styles.captionBatchSubtitle}>Ton de légende</Text>
          <View style={styles.captionToneRow}>
            {(['short', 'mood', 'story'] as const).map((t) => (
              <Button
                key={t}
                title={t === 'short' ? 'Courte' : t === 'mood' ? 'Mood' : 'Story'}
                variant={captionTone === t ? 'primary' : 'ghost'}
                onPress={() => setCaptionTone(t)}
              />
            ))}
          </View>
          <Text style={styles.captionBatchSubtitle}>Hashtags</Text>
          <View style={styles.captionToneRow}>
            {(['none', 'discreet', 'discovery'] as const).map((m) => (
              <Button
                key={m}
                title={m === 'none' ? 'Aucun' : m === 'discreet' ? 'Discrets' : 'Découverte'}
                variant={hashtagMode === m ? 'primary' : 'ghost'}
                onPress={() => setHashtagMode(m)}
              />
            ))}
          </View>
          <Button
            title={
              batchCaptionsLoading
                ? `Génération… ${batchCaptionProgress ?? ''}`
                : missingCaptionSlots > 0
                  ? `Générer les légendes manquantes (${missingCaptionSlots})`
                  : 'Toutes les légendes sont en cache'
            }
            variant="ghost"
            disabled={batchCaptionsLoading || missingCaptionSlots === 0}
            onPress={() => void runBatchCaptions()}
          />
          {batchCaptionsLoading ? (
            <ActivityIndicator color={theme.accent.primary} style={styles.batchSpinner} />
          ) : null}
        </View>

        <View style={styles.actions}>
          <Button title="Échanger deux photos" variant="ghost" onPress={openSwap} />
          <Button
            title="Publier sur Instagram"
            onPress={() => router.push(`/(tabs)/feed/publish?id=${feed.id}`)}
          />
          <Button
            title="Exporter"
            variant="ghost"
            onPress={() => router.push(`/(tabs)/feed/export?id=${feed.id}`)}
          />
          <Button
            title="Ré-appliquer un style"
            variant="ghost"
            onPress={() => router.push(`/(tabs)/styles?feedId=${feed.id}`)}
          />
          <Button title="Supprimer ce feed" variant="ghost" onPress={confirmDelete} />
        </View>
      </ScrollView>

      <SwapModal
        visible={Boolean(swapSourceId) && swapSourceId !== '__pick__'}
        sourcePhoto={sourcePhoto}
        candidates={swapCandidates}
        onClose={() => setSwapSourceId(null)}
        onSwap={handleSwap}
      />

      {viewer && slots[viewer.slotIndex] ? (
        <PhotoViewerModal
          visible
          photos={getPhotosForSlot(feed.photos, slots[viewer.slotIndex])}
          initialIndex={viewer.photoIndex}
          styleId={feed.styleId}
          styleName={style?.name ?? feed.styleId}
          artisticDirection={getArtisticDirectionForStyle(feed.styleId)}
          slotLabel={
            slots[viewer.slotIndex].kind === 'carousel'
              ? `Carrousel · ${slots[viewer.slotIndex].photoIds.length} photos`
              : `Publication ${viewer.slotIndex + 1}`
          }
          slotReason={slots[viewer.slotIndex].reason}
          slotIndex={viewer.slotIndex}
          slotKind={slots[viewer.slotIndex].kind}
          isCarousel={slots[viewer.slotIndex].kind === 'carousel'}
          initialHashtagMode={hashtagMode}
          onClose={() => setViewer(null)}
          onCaptionsGenerated={(photoIds, caps) => {
            for (const pid of photoIds) {
              updatePhoto(feed.id, pid, { captions: caps });
            }
          }}
          onHashtagsGenerated={(photoIds, tags, mode) => {
            for (const pid of photoIds) {
              updatePhoto(feed.id, pid, { hashtags: tags, hashtagMode: mode });
            }
          }}
          canDeleteFromFeed={feed.photos.length > 1}
          onDeleteFromFeed={handleDeletePhoto}
        />
      ) : null}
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
  gridHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    color: theme.text.muted,
    marginTop: -4,
  },
  insightsHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    color: theme.text.muted,
  },
  captionBatchBlock: {
    gap: 10,
    paddingVertical: 4,
  },
  captionBatchTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.primary,
  },
  captionBatchSubtitle: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: theme.text.muted,
    marginTop: 4,
  },
  captionToneRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  batchSpinner: {
    alignSelf: 'flex-start',
  },
  actions: {
    marginTop: 8,
    gap: 12,
  },
});
