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
import { getStyleById, NO_STYLE_ID } from '@/constants/styles';
import {
  countSlotsMissingCaptions,
  generateMissingCaptionsForFeed,
} from '@/lib/caption-batch';
import { getArtisticDirectionForStyle } from '@/lib/style-direction';
import { theme } from '@/constants/theme';
import { getExcludedFeedPhotos } from '@/lib/feed-excluded';
import { getFeedDisplayName } from '@/lib/feed-display-name';
import { translate, useTranslation, type TranslationKey } from '@/lib/language';
import { cleanupPublishPlanHero, clearPublishPlanForFeed } from '@/lib/publish-plan-cleanup';
import { getLocalizedStyleCopy } from '@/lib/style-copy';
import { getPhotosForSlot, getVariantSlots } from '@/lib/feed-utils';
import { useFeedStore } from '@/stores/feedStore';
import { PHOTO_LIMIT } from '@/stores/photoStore';
import { usePublishStore } from '@/stores/publishStore';

function getCaptionCategoryLabel(id: CaptionCategory, language: 'fr' | 'en'): string {
  return translate(language, `caption_category_${id}` as TranslationKey);
}

function getCaptionToneLabel(id: CaptionTone, language: 'fr' | 'en'): string {
  return translate(language, `caption_tone_${id}` as TranslationKey);
}

function getHashtagModeLabel(id: HashtagMode, language: 'fr' | 'en'): string {
  if (id === 'none') return translate(language, 'feed_hashtagNone');
  if (id === 'discreet') return translate(language, 'feed_hashtagDiscreet');
  return translate(language, 'feed_hashtagDiscovery');
}

function getVariantLabel(index: number, language: 'fr' | 'en'): string | null {
  const keys: TranslationKey[] = [
    'feed_variantEditorial',
    'feed_variantVariety',
    'feed_variantChrono',
  ];
  const key = keys[index];
  return key ? translate(language, key) : null;
}

export default function FeedDetailScreen() {
  const { id, added } = useLocalSearchParams<{ id: string; added?: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const { language, t } = useTranslation();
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
  const publishPlan = usePublishStore((s) => (feed?.id ? s.plans[feed.id] : undefined));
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
    : t('feed_defaultName');

  useLayoutEffect(() => {
    navigation.setOptions({ title: feedDisplayName });
  }, [navigation, feedDisplayName]);

  const variant = feed?.variants[feed.activeVariantIndex];
  const canAddPhotos = (feed?.photos.length ?? 0) < PHOTO_LIMIT;
  const scheduledPublicationCount = useMemo(
    () =>
      Object.values(publishPlan?.schedules ?? {}).filter((schedule) => schedule.scheduledAt)
        .length,
    [publishPlan?.schedules],
  );

  useEffect(() => {
    if (!added || addedToastShown.current) return;
    const n = Number.parseInt(String(added), 10);
    if (!Number.isFinite(n) || n < 1) return;
    addedToastShown.current = true;
    Alert.alert(
      t('feed_addedTitle'),
      t('feed_addedMessage', { count: n, plural: n > 1 ? 's' : '' }),
    );
  }, [added, t]);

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
        <Text style={styles.title}>{t('feed_missingTitle')}</Text>
        <Button title={t('feed_backHome')} onPress={() => router.replace('/(tabs)')} />
      </View>
    );
  }

  const style = getStyleById(feed.styleId);
  const styleCopy = style ? getLocalizedStyleCopy(style, language) : null;
  const noStyleFeed = feed.styleId === NO_STYLE_ID;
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
      t('feed_swapTitle'),
      t('feed_swapMessage'),
      [
        { text: t('common_cancel'), style: 'cancel' },
        { text: t('common_continue'), onPress: () => setSwapSourceId('__pick__') },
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
      Alert.alert(t('feed_carouselTitle'), err);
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
      Alert.alert(t('feed_carouselTitle'), err);
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleAuthorizeExcluded = (photoId: string) => {
    const err = authorizePhotoInFeed(feed.id, photoId);
    if (err) {
      Alert.alert(t('feed_authorizationTitle'), err);
      return;
    }
    setExcludedViewerId(null);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert(t('feed_authorizedTitle'), t('feed_authorizedMessage'));
  };

  const handleExcludedDropOnSlot = (
    photoId: string,
    targetSlotIndex: number,
    merge: boolean,
  ) => {
    const err = authorizePhotoInFeed(feed.id, photoId);
    if (err) {
      Alert.alert(t('feed_authorizationTitle'), err);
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
        t('feed_offGridTitle'),
        t('feed_offGridSplitFirst'),
      );
      return;
    }
    const photoId = slot.photoIds[0];
    if (!photoId) return;
    const err = excludePhotoFromFeed(feed.id, photoId);
    if (err) {
      Alert.alert(t('feed_offGridTitle'), err);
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
      Alert.alert(t('feed_deletePhotoTitle'), err);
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
      Alert.alert(t('feed_captionsTitle'), t('feed_allCaptionsCachedMessage'));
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
        language,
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
          ? t('feed_hashtagsIncluded', { mode: getHashtagModeLabel(hashtagMode, language) })
          : '';
      Alert.alert(
        t('feed_captionsTitle'),
        t('feed_batchCaptionSuccess', {
          count: result.captions.size,
          plural: result.captions.size > 1 ? 's' : '',
          tagNote,
        }),
      );
    } catch (e) {
      Alert.alert(
        t('feed_captionsTitle'),
        e instanceof Error ? e.message : t('feed_batchCaptionInterrupted'),
      );
    } finally {
      setBatchCaptionsLoading(false);
      setBatchCaptionProgress(null);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      t('feed_deleteFeedTitle'),
      t('feed_deleteFeedMessage'),
      [
        { text: t('common_cancel'), style: 'cancel' },
        {
          text: t('common_delete'),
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
            <Text style={styles.renameLink}>{t('feed_rename')}</Text>
          </Pressable>
        </View>

        <View style={styles.stylePanel}>
          <View style={styles.styleHeader}>
            <View style={styles.styleCopy}>
              <Text style={styles.styleEyebrow}>{t('feed_styleApplied')}</Text>
              <Text style={styles.styleName}>
                {style?.emoji ? `${style.emoji} ` : ''}
                {styleCopy?.name ?? feed.styleId}
              </Text>
            </View>
            {!noStyleFeed ? (
              <View style={styles.intensityBadge}>
                <Text style={styles.intensityText}>{gradePercent}%</Text>
              </View>
            ) : null}
          </View>
          {styleCopy?.description ? (
            <Text style={styles.styleDescription}>{styleCopy.description}</Text>
          ) : null}
          <Button
            title={t('feed_reapplyAdjust')}
            variant="ghost"
            onPress={() => router.push(`/(tabs)/styles?feedId=${feed.id}`)}
          />
        </View>

        <Text style={styles.hint}>
          {t('feed_hint', {
            summary:
              carouselCount > 0
                ? `${carouselCount} ${t('feed_carouselTitle').toLowerCase()}(s)`
                : t('feed_uniquePosts'),
          })}
        </Text>

        <View style={styles.variantRow}>
          {feed.variants.map((v, i) => (
            <FeedVariantTab
              key={v.id}
              label={getVariantLabel(i, language) ?? t('feed_variant', { index: i + 1 })}
              selected={i === feed.activeVariantIndex}
              onPress={() => setActiveVariant(feed.id, i)}
            />
          ))}
        </View>

        <Text style={styles.gridHint}>
          {swapSourceId === '__pick__'
            ? t('feed_gridHintPickFirst')
            : swapSourceId
              ? t('feed_gridHintPickSecond')
              : t('feed_gridHintDefault')}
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
          <Button title={t('feed_cancelSwap')} variant="ghost" onPress={cancelSwap} />
        ) : null}

        <Text style={styles.insightsHint}>
          {slots.length}{' '}
          {t('feed_publicationWord', { plural: slots.length > 1 ? 's' : '' })}
          {carouselCount > 0
            ? ` · ${carouselCount} ${t('feed_carouselWord', {
                plural: carouselCount > 1 ? 's' : '',
              })}`
            : ''}
          {excludedCount > 0
            ? ` · ${t('feed_excludedTail', {
                count: excludedCount,
                plural: excludedCount > 1 ? 's' : '',
              })}`
            : ''}{' '}
          {t('feed_insightsSuffix')}
        </Text>

        <View style={styles.captionBatchBlock}>
          <Text style={styles.captionBatchTitle}>{t('feed_captionInstagram')}</Text>
          <Text style={styles.captionBatchSubtitle}>{t('feed_captionVoice')}</Text>
          <View style={styles.captionToneRow}>
            {CAPTION_CATEGORIES.map((c) => (
              <Button
                key={c.id}
                title={getCaptionCategoryLabel(c.id, language)}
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
          <Text style={styles.captionBatchSubtitle}>{t('feed_captionFormat')}</Text>
          <View style={styles.captionToneRow}>
            {CAPTION_TONES.map((toneOption) => (
              <Button
                key={toneOption.id}
                title={getCaptionToneLabel(toneOption.id, language)}
                variant={captionTone === toneOption.id ? 'primary' : 'ghost'}
                style={[
                  styles.captionOptionButton,
                  isSmallScreen ? styles.captionOptionButtonSmall : styles.captionOptionButtonLarge,
                ]}
                textStyle={styles.captionOptionButtonText}
                onPress={() => setCaptionTone(toneOption.id)}
              />
            ))}
          </View>
          <Text style={styles.captionBatchSubtitle}>{t('feed_captionHashtags')}</Text>
          <View style={styles.captionToneRow}>
            {(['none', 'discreet', 'discovery'] as const).map((m) => (
              <Button
                key={m}
                title={getHashtagModeLabel(m, language)}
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
          {missingCaptionSlots > 0 || batchCaptionsLoading ? (
            <Button
              title={
                batchCaptionsLoading
                  ? t('feed_generating', { progress: batchCaptionProgress ?? '' })
                  : t('feed_generateMissingCaptions', { count: missingCaptionSlots })
              }
              variant="ghost"
              disabled={batchCaptionsLoading}
              onPress={() => void runBatchCaptions()}
            />
          ) : (
            <Text style={styles.captionReadyHint}>{t('feed_captionsReadyHint')}</Text>
          )}
          {batchCaptionsLoading ? (
            <ActivityIndicator color={theme.accent.primary} style={styles.batchSpinner} />
          ) : null}
        </View>

        <View style={styles.actions}>
          <Button
            title={
              canAddPhotos
                ? t('feed_addPhotos')
                : t('feed_limitReached', { count: PHOTO_LIMIT })
            }
            onPress={() => router.push(`/(tabs)/feed/add-photos?id=${feed.id}`)}
            disabled={!canAddPhotos}
          />
          <Button
            title={t('feed_publishPlan')}
            onPress={() => router.push(`/(tabs)/feed/publish?id=${feed.id}`)}
          />
          {scheduledPublicationCount > 0 ? (
            <Button
              title={t('feed_openPlanning')}
              variant="ghost"
              onPress={() => router.push(`/(tabs)/feed/publish?id=${feed.id}`)}
            />
          ) : null}
          <Button
            title={t('feed_export')}
            variant="ghost"
            onPress={() => router.push(`/(tabs)/feed/export?id=${feed.id}`)}
          />
          <Button title={t('feed_deleteFeedButton')} variant="ghost" onPress={confirmDelete} />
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
            <Text style={styles.splitTitle}>{t('feed_splitTitle')}</Text>
            <Text style={styles.splitBody}>{t('feed_splitBody')}</Text>
            <Button title={t('feed_splitButton')} onPress={confirmSplitCarousel} />
          </Pressable>
        </Pressable>
      </Modal>

      {viewer && viewerSlot ? (
        <PhotoViewerModal
          visible
          photos={viewerPhotos}
          initialIndex={viewer.photoIndex}
          styleId={feed.styleId}
          styleName={styleCopy?.name ?? feed.styleId}
          artisticDirection={getArtisticDirectionForStyle(feed.styleId)}
          slotLabel={
            viewerSlot.kind === 'carousel'
              ? t('feed_slotCarousel', { count: viewerSlot.photoIds.length })
              : t('feed_slotPublication', { index: viewer.slotIndex + 1 })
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
          styleName={styleCopy?.name ?? feed.styleId}
          artisticDirection={getArtisticDirectionForStyle(feed.styleId)}
          slotLabel={t('feed_excludedSlot')}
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
  captionReadyHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    color: theme.text.muted,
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
