import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';

import { FeedGrid } from '@/components/feed/FeedGrid';
import { RenameFeedModal } from '@/components/feed/RenameFeedModal';
import { FeedVariantTab } from '@/components/feed/FeedVariant';
import { PhotoViewerModal } from '@/components/feed/PhotoViewerModal';
import { SwapModal } from '@/components/feed/SwapModal';
import { Button } from '@/components/ui/Button';
import {
  CAPTION_CATEGORIES,
  CAPTION_TONES,
  DEFAULT_CAPTION_CATEGORY,
  DEFAULT_CAPTION_TONE,
  type CaptionCategory,
  type CaptionTone,
} from '@/constants/captions';
import { DEFAULT_HASHTAG_MODE, type HashtagMode } from '@/constants/hashtags';
import { getStyleById } from '@/constants/styles';
import {
  countSlotsMissingCaptions,
  generateMissingCaptionsForFeed,
} from '@/lib/caption-batch';
import { getArtisticDirectionForStyle } from '@/lib/style-direction';
import { theme } from '@/constants/theme';
import { getExcludedFeedPhotos } from '@/lib/feed-excluded';
import { getFeedDisplayName } from '@/lib/feed-display-name';
import { cleanupPublishPlanHero, clearPublishPlanForFeed } from '@/lib/publish-plan-cleanup';
import { FEED_VARIANT_LABELS, getPhotosForSlot, getVariantSlots } from '@/lib/feed-utils';
import { useFeedStore } from '@/stores/feedStore';
import { PHOTO_LIMIT } from '@/stores/photoStore';
import { usePublishStore } from '@/stores/publishStore';

export default function FeedDetailScreen() {
  const { id, added } = useLocalSearchParams<{ id: string; added?: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const feed = useFeedStore((s) => s.getFeed(id ?? ''));
  const feeds = useFeedStore((s) => s.feeds);
  const renameFeed = useFeedStore((s) => s.renameFeed);
  const setActiveVariant = useFeedStore((s) => s.setActiveVariant);
  const swapPhotos = useFeedStore((s) => s.swapPhotos);
  const mergeSlotsIntoCarousel = useFeedStore((s) => s.mergeSlotsIntoCarousel);
  const splitCarouselSlot = useFeedStore((s) => s.splitCarouselSlot);
  const reorderSlots = useFeedStore((s) => s.reorderSlots);
  const updatePhoto = useFeedStore((s) => s.updatePhoto);
  const removeFeed = useFeedStore((s) => s.removeFeed);
  const removePhotoFromFeed = useFeedStore((s) => s.removePhotoFromFeed);
  const authorizePhotoInFeed = useFeedStore((s) => s.authorizePhotoInFeed);
  const excludePhotoFromFeed = useFeedStore((s) => s.excludePhotoFromFeed);
  const removePhotoFromPlan = usePublishStore((s) => s.removePhotoFromPlan);

  const [swapSourceId, setSwapSourceId] = useState<string | null>(null);
  const [gridDragActive, setGridDragActive] = useState(false);
  const [gridInteracting, setGridInteracting] = useState(false);
  const hasHydrated = useFeedStore((s) => s._hasHydrated);
  const [viewer, setViewer] = useState<{ slotIndex: number; photoIndex: number } | null>(null);
  const [excludedViewerId, setExcludedViewerId] = useState<string | null>(null);
  const [captionTone, setCaptionTone] = useState<CaptionTone>(DEFAULT_CAPTION_TONE);
  const [captionCategory, setCaptionCategory] = useState<CaptionCategory>(DEFAULT_CAPTION_CATEGORY);
  const [hashtagMode, setHashtagMode] = useState<HashtagMode>(DEFAULT_HASHTAG_MODE);
  const [batchCaptionsLoading, setBatchCaptionsLoading] = useState(false);
  const [batchCaptionProgress, setBatchCaptionProgress] = useState<string | null>(null);
  const [renameVisible, setRenameVisible] = useState(false);
  const [splitCarouselTargetIndex, setSplitCarouselTargetIndex] = useState<number | null>(null);
  const addedToastShown = useRef(false);
  const { width: screenWidth } = useWindowDimensions();
  const isSmallScreen = screenWidth <= 380;

  const feedListIndex = feed ? feeds.findIndex((f) => f.id === feed.id) : -1;
  const feedDisplayName = feed
    ? getFeedDisplayName(feed, feedListIndex >= 0 ? feeds.length - feedListIndex : undefined)
    : 'Mon feed';

  useLayoutEffect(() => {
    navigation.setOptions({ title: feedDisplayName });
  }, [navigation, feedDisplayName]);

  const variant = feed?.variants[feed.activeVariantIndex];
  const canAddPhotos = (feed?.photos.length ?? 0) < PHOTO_LIMIT;

  useEffect(() => {
    if (!added || addedToastShown.current) return;
    const n = Number.parseInt(String(added), 10);
    if (!Number.isFinite(n) || n < 1) return;
    addedToastShown.current = true;
    Alert.alert(
      'Photos ajoutées',
      `${n} photo${n > 1 ? 's' : ''} intégrée${n > 1 ? 's' : ''} au feed. La grille a été recalculée.`,
    );
  }, [added]);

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

  const swapCandidates = useMemo(() => {
    if (!feed) return [];
    const activeIds = new Set(
      slots.flatMap((s) => s.photoIds),
    );
    return feed.photos.filter((p) => p.id !== swapSourceId && activeIds.has(p.id));
  }, [feed?.photos, swapSourceId, slots]);

  const excludedCount = useMemo(
    () => (feed ? getExcludedFeedPhotos(feed.photos).length : 0),
    [feed?.photos],
  );

  const excludedViewerPhoto = useMemo(
    () => feed?.photos.find((p) => p.id === excludedViewerId) ?? null,
    [feed?.photos, excludedViewerId],
  );

  const viewerSlot = viewer !== null ? slots[viewer.slotIndex] : undefined;
  const viewerPhotos = useMemo(
    () => (feed && viewerSlot ? getPhotosForSlot(feed.photos, viewerSlot) : []),
    [feed, viewerSlot],
  );

  const handleCaptionsGenerated = useCallback(
    (photoIds: string[], caps: string[]) => {
      if (!feed) return;
      for (const pid of photoIds) {
        updatePhoto(feed.id, pid, { captions: caps });
      }
    },
    [feed, updatePhoto],
  );

  const handleHashtagsGenerated = useCallback(
    (photoIds: string[], tags: string[], mode: HashtagMode) => {
      if (!feed) return;
      for (const pid of photoIds) {
        updatePhoto(feed.id, pid, { hashtags: tags, hashtagMode: mode });
      }
    },
    [feed, updatePhoto],
  );

  if (!hasHydrated) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={theme.accent.primary} size="large" />
      </View>
    );
  }

  if (!feed || !variant) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Feed introuvable</Text>
        <Button title="Retour à l’accueil" onPress={() => router.replace('/(tabs)')} />
      </View>
    );
  }

  const style = getStyleById(feed.styleId);
  const gradePercent = Math.round((feed.gradeIntensity ?? 0.85) * 100);

  const openViewer = (slotIndex: number, heroPhotoId: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const slot = slots[slotIndex];
    const slotPhotos = slot ? getPhotosForSlot(feed.photos, slot) : [];
    const photoIndex = Math.max(0, slotPhotos.findIndex((p) => p.id === heroPhotoId));
    setViewer({ slotIndex, photoIndex });
  };

  const cancelSwap = () => {
    setSwapSourceId(null);
  };

  const openSwap = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      'Échanger deux photos',
      'Choisis la première photo à déplacer, puis la seconde.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Continuer', onPress: () => setSwapSourceId('__pick__') },
      ],
    );
  };

  const onSlotPress = (slotIndex: number, heroPhotoId: string) => {
    if (swapSourceId === '__pick__') {
      setSwapSourceId(heroPhotoId);
      return;
    }
    if (swapSourceId) {
      handleSwap(heroPhotoId);
      return;
    }
    openViewer(slotIndex, heroPhotoId);
  };

  const handleCarouselMerge = (sourceSlotIndex: number, targetSlotIndex: number) => {
    const absorbedHeroId = slots[sourceSlotIndex]?.photoIds[0];
    const err = mergeSlotsIntoCarousel(feed.id, sourceSlotIndex, targetSlotIndex);
    if (err) {
      Alert.alert('Carrousel', err);
      return;
    }
    if (absorbedHeroId) {
      void cleanupPublishPlanHero(
        feed.id,
        absorbedHeroId,
        usePublishStore.getState().getPlan,
        usePublishStore.getState().removePhotoFromPlan,
      );
    }
  };

  const handleReorderSlots = (fromSlotIndex: number, toSlotIndex: number) => {
    reorderSlots(feed.id, fromSlotIndex, toSlotIndex);
  };

  const handleSplitCarouselRequest = (slotIndex: number) => {
    const slot = slots[slotIndex];
    if (!slot || slot.photoIds.length < 2) return;
    setSplitCarouselTargetIndex(slotIndex);
  };

  const confirmSplitCarousel = () => {
    if (splitCarouselTargetIndex == null) return;
    const err = splitCarouselSlot(feed.id, splitCarouselTargetIndex);
    setSplitCarouselTargetIndex(null);
    if (err) {
      Alert.alert('Carrousel', err);
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleAuthorizeExcluded = (photoId: string) => {
    const err = authorizePhotoInFeed(feed.id, photoId);
    if (err) {
      Alert.alert('Autorisation', err);
      return;
    }
    setExcludedViewerId(null);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('Photo autorisée', 'Elle a été ajoutée en fin de grille.');
  };

  const handleExcludedDropOnSlot = (
    photoId: string,
    targetSlotIndex: number,
    merge: boolean,
  ) => {
    const err = authorizePhotoInFeed(feed.id, photoId);
    if (err) {
      Alert.alert('Autorisation', err);
      return;
    }
    const fresh = useFeedStore.getState().getFeed(feed.id);
    const freshVariant = fresh?.variants[fresh.activeVariantIndex];
    if (!fresh || !freshVariant) return;
    const freshSlots = getVariantSlots(freshVariant, fresh.photos);
    const sourceIndex = freshSlots.findIndex((s) => s.photoIds.includes(photoId));
    if (sourceIndex < 0) return;
    if (sourceIndex === targetSlotIndex) return;
    if (merge) {
      handleCarouselMerge(sourceIndex, targetSlotIndex);
    } else {
      handleReorderSlots(sourceIndex, targetSlotIndex);
    }
  };

  const handleDropSlotToExcluded = (slotIndex: number) => {
    const slot = slots[slotIndex];
    if (!slot) return;
    if (slot.photoIds.length > 1) {
      Alert.alert(
        'Hors grille',
        'Scinde d’abord ce carrousel, puis glisse chaque photo vers la zone hors grille.',
      );
      return;
    }
    const photoId = slot.photoIds[0];
    if (!photoId) return;
    const err = excludePhotoFromFeed(feed.id, photoId);
    if (err) {
      Alert.alert('Hors grille', err);
      return;
    }
    const publishStore = usePublishStore.getState();
    if (publishStore.getPlan(feed.id).schedules[photoId]) {
      void cleanupPublishPlanHero(
        feed.id,
        photoId,
        publishStore.getPlan,
        publishStore.removePhotoFromPlan,
      );
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const openExcludedViewer = (photoId: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setExcludedViewerId(photoId);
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
    const publishStore = usePublishStore.getState();
    if (publishStore.getPlan(feed.id).schedules[photoId]) {
      void cleanupPublishPlanHero(
        feed.id,
        photoId,
        publishStore.getPlan,
        publishStore.removePhotoFromPlan,
      );
    }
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
        captionCategory,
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
            const publishStore = usePublishStore.getState();
            void clearPublishPlanForFeed(
              feed.id,
              publishStore.getPlan,
              publishStore.clearPlanForFeed,
            );
            removeFeed(feed.id);
            router.replace('/(tabs)/profile');
          },
        },
      ],
    );
  };

  return (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        scrollEnabled={!gridDragActive && !gridInteracting}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled>
        <View style={styles.titleRow}>
          <Text style={styles.kicker}>{feedDisplayName}</Text>
          <Pressable onPress={() => setRenameVisible(true)} hitSlop={8}>
            <Text style={styles.renameLink}>Renommer</Text>
          </Pressable>
        </View>

        <View style={styles.stylePanel}>
          <View style={styles.styleHeader}>
            <View style={styles.styleCopy}>
              <Text style={styles.styleEyebrow}>Style appliqué</Text>
              <Text style={styles.styleName}>
                {style?.emoji ? `${style.emoji} ` : ''}
                {style?.name ?? feed.styleId}
              </Text>
            </View>
            <View style={styles.intensityBadge}>
              <Text style={styles.intensityText}>{gradePercent}%</Text>
            </View>
          </View>
          {style?.description ? (
            <Text style={styles.styleDescription}>{style.description}</Text>
          ) : null}
          <Button
            title="Ré-appliquer ou ajuster"
            variant="ghost"
            onPress={() => router.push(`/(tabs)/styles?feedId=${feed.id}`)}
          />
        </View>

        <Text style={styles.hint}>
          Grille 4:5 Instagram · carrousels rafale / GPS · disposition éditoriale ·{' '}
          {carouselCount > 0 ? `${carouselCount} carrousel(s)` : 'posts uniques'}
        </Text>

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
          {swapSourceId === '__pick__'
            ? 'Échange : choisis la 1ʳᵉ photo à déplacer.'
            : swapSourceId
              ? 'Échange : choisis la 2ᵉ photo (emplacement cible).'
              : 'Maintiens puis glisse pour déplacer. Un espace surligné indique l\'insertion, + indique l\'ajout en carrousel, et la zone "Hors grille" retire une photo du feed.'}
        </Text>

        <FeedGrid
          photos={feed.photos}
          variant={variant}
          showOrder
          onSlotPress={onSlotPress}
          selectedPhotoId={swapSourceId && swapSourceId !== '__pick__' ? swapSourceId : null}
          onReorderSlots={handleReorderSlots}
          onCarouselMerge={handleCarouselMerge}
          onSplitCarouselRequest={handleSplitCarouselRequest}
          onDragActiveChange={setGridDragActive}
          onGridInteractionChange={setGridInteracting}
          onAuthorizeExcluded={handleAuthorizeExcluded}
          onExcludedDropOnSlot={handleExcludedDropOnSlot}
          onDropSlotToExcluded={handleDropSlotToExcluded}
          onExcludedPress={(photoId) => {
            setViewer(null);
            openExcludedViewer(photoId);
          }}
        />

        {swapSourceId ? (
          <Button title="Annuler l’échange" variant="ghost" onPress={cancelSwap} />
        ) : null}

        <Text style={styles.insightsHint}>
          {slots.length} publication{slots.length > 1 ? 's' : ''}
          {carouselCount > 0 ? ` · ${carouselCount} carrousel${carouselCount > 1 ? 's' : ''}` : ''}
          {excludedCount > 0
            ? ` · ${excludedCount} exclue${excludedCount > 1 ? 's' : ''} en fin de grille`
            : ''}{' '}
          — analyse détaillée sur chaque photo.
        </Text>

        <View style={styles.captionBatchBlock}>
          <Text style={styles.captionBatchTitle}>Légendes Instagram</Text>
          <Text style={styles.captionBatchSubtitle}>Ton</Text>
          <View style={styles.captionToneRow}>
            {CAPTION_CATEGORIES.map((c) => (
              <Button
                key={c.id}
                title={c.label}
                variant={captionCategory === c.id ? 'primary' : 'ghost'}
                style={[
                  styles.captionOptionButton,
                  isSmallScreen ? styles.captionOptionButtonSmall : styles.captionOptionButtonLarge,
                ]}
                textStyle={styles.captionOptionButtonText}
                onPress={() => setCaptionCategory(c.id)}
              />
            ))}
          </View>
          <Text style={styles.captionBatchSubtitle}>Format</Text>
          <View style={styles.captionToneRow}>
            {CAPTION_TONES.map((t) => (
              <Button
                key={t.id}
                title={t.label}
                variant={captionTone === t.id ? 'primary' : 'ghost'}
                style={[
                  styles.captionOptionButton,
                  isSmallScreen ? styles.captionOptionButtonSmall : styles.captionOptionButtonLarge,
                ]}
                textStyle={styles.captionOptionButtonText}
                onPress={() => setCaptionTone(t.id)}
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
                style={[
                  styles.captionOptionButton,
                  isSmallScreen ? styles.captionOptionButtonSmall : styles.captionOptionButtonLarge,
                ]}
                textStyle={styles.captionOptionButtonText}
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
          <Button
            title={
              canAddPhotos
                ? 'Ajouter des photos'
                : `Limite atteinte (${PHOTO_LIMIT} photos)`
            }
            onPress={() => router.push(`/(tabs)/feed/add-photos?id=${feed.id}`)}
            disabled={!canAddPhotos}
          />
          <Button
            title="Planifier mes publications Instagram"
            onPress={() => router.push(`/(tabs)/feed/publish?id=${feed.id}`)}
          />
          <Button
            title="Exporter"
            variant="ghost"
            onPress={() => router.push(`/(tabs)/feed/export?id=${feed.id}`)}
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

      <Modal
        visible={splitCarouselTargetIndex != null}
        transparent
        animationType="fade"
        onRequestClose={() => setSplitCarouselTargetIndex(null)}>
        <Pressable style={styles.splitOverlay} onPress={() => setSplitCarouselTargetIndex(null)}>
          <Pressable style={styles.splitCard} onPress={() => {}}>
            <Text style={styles.splitTitle}>Scinder ce carrousel ?</Text>
            <Text style={styles.splitBody}>Le carrousel sera séparé en publications A | B | C.</Text>
            <Button title="Scinder le carrousel" onPress={confirmSplitCarousel} />
          </Pressable>
        </Pressable>
      </Modal>

      {viewer && viewerSlot ? (
        <PhotoViewerModal
          visible
          photos={viewerPhotos}
          initialIndex={viewer.photoIndex}
          styleId={feed.styleId}
          styleName={style?.name ?? feed.styleId}
          artisticDirection={getArtisticDirectionForStyle(feed.styleId)}
          slotLabel={
            viewerSlot.kind === 'carousel'
              ? `Carrousel · ${viewerSlot.photoIds.length} photos`
              : `Publication ${viewer.slotIndex + 1}`
          }
          slotReason={viewerSlot.reason}
          slotIndex={viewer.slotIndex}
          slotKind={viewerSlot.kind}
          isCarousel={viewerSlot.kind === 'carousel'}
          initialHashtagMode={hashtagMode}
          onClose={() => setViewer(null)}
          onCaptionsGenerated={handleCaptionsGenerated}
          onHashtagsGenerated={handleHashtagsGenerated}
          canDeleteFromFeed={feed.photos.length > 1}
          onDeleteFromFeed={handleDeletePhoto}
        />
      ) : null}

      {excludedViewerPhoto ? (
        <PhotoViewerModal
          visible
          photos={[excludedViewerPhoto]}
          initialIndex={0}
          styleId={feed.styleId}
          styleName={style?.name ?? feed.styleId}
          artisticDirection={getArtisticDirectionForStyle(feed.styleId)}
          slotLabel="Photo exclue · style appliqué"
          slotReason={excludedViewerPhoto.scores.reason}
          slotIndex={slots.length}
          slotKind="single"
          isCarousel={false}
          initialHashtagMode={hashtagMode}
          onClose={() => setExcludedViewerId(null)}
          onCaptionsGenerated={handleCaptionsGenerated}
          onHashtagsGenerated={handleHashtagsGenerated}
          canDeleteFromFeed={feed.photos.length > 1}
          onDeleteFromFeed={handleDeletePhoto}
        />
      ) : null}

      <RenameFeedModal
        visible={renameVisible}
        initialName={feed.name ?? ''}
        onSave={(name) => renameFeed(feed.id, name)}
        onClose={() => setRenameVisible(false)}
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  kicker: {
    flex: 1,
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.accent.primary,
  },
  renameLink: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: theme.accent.secondary,
  },
  stylePanel: {
    gap: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
  },
  styleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  styleCopy: {
    flex: 1,
    gap: 3,
  },
  styleEyebrow: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 11,
    color: theme.text.muted,
    textTransform: 'uppercase',
  },
  styleName: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: theme.text.primary,
  },
  intensityBadge: {
    minWidth: 54,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 100,
    backgroundColor: theme.bg.elevated,
    borderWidth: 1,
    borderColor: theme.accent.muted,
    paddingHorizontal: 12,
  },
  intensityText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: theme.accent.secondary,
  },
  styleDescription: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: theme.text.secondary,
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
    justifyContent: 'space-between',
    gap: 8,
  },
  captionOptionButton: {
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  captionOptionButtonLarge: {
    width: '31%',
  },
  captionOptionButtonSmall: {
    width: '48%',
  },
  captionOptionButtonText: {
    fontSize: 13,
  },
  batchSpinner: {
    alignSelf: 'flex-start',
  },
  actions: {
    marginTop: 8,
    gap: 12,
  },
  splitOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10,10,10,0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  splitCard: {
    width: '100%',
    borderRadius: 14,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 16,
    gap: 12,
  },
  splitTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: theme.text.primary,
  },
  splitBody: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: theme.text.secondary,
  },
});
