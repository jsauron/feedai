import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhotoAnalysisPanel } from '@/components/feed/PhotoAnalysisPanel';
import {
  CAPTION_CATEGORIES,
  CAPTION_TONES,
  DEFAULT_CAPTION_CATEGORY,
  DEFAULT_CAPTION_TONE,
  type CaptionCategory,
  type CaptionTone,
} from '@/constants/captions';
import {
  DEFAULT_HASHTAG_MODE,
  HASHTAG_MODES,
  type HashtagMode,
} from '@/constants/hashtags';
import { theme } from '@/constants/theme';
import { fetchPhotoCaptions, fetchPhotoHashtags } from '@/lib/api';
import { ensureCaptionsWithEmoji } from '@/lib/caption-emoji';
import { formatHashtagBlock, joinCaptionAndHashtags } from '@/lib/hashtag-format';
import { translate, useTranslation, type TranslationKey } from '@/lib/language';
import { generateLocalCaptions } from '@/lib/local-captions';
import { hasOriginalVersion } from '@/lib/original-storage';
import type { FeedPhoto } from '@/stores/feedStore';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const IMAGE_HEIGHT = Math.min(SCREEN_H * 0.42, 360);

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

type Props = {
  visible: boolean;
  photos: FeedPhoto[];
  initialIndex?: number;
  styleId: string;
  styleName: string;
  artisticDirection?: string;
  slotLabel?: string;
  slotReason?: string;
  slotIndex?: number;
  slotKind?: 'single' | 'carousel';
  isCarousel?: boolean;
  onClose: () => void;
  initialHashtagMode?: HashtagMode;
  onCaptionsGenerated?: (photoIds: string[], captions: string[]) => void;
  onHashtagsGenerated?: (
    photoIds: string[],
    hashtags: string[],
    mode: HashtagMode,
  ) => void;
  canDeleteFromFeed?: boolean;
  onDeleteFromFeed?: (photoId: string) => void;
};

export function PhotoViewerModal({
  visible,
  photos,
  initialIndex = 0,
  styleId,
  styleName,
  artisticDirection = '',
  slotLabel,
  slotReason,
  slotIndex,
  slotKind = 'single',
  isCarousel = false,
  onClose,
  initialHashtagMode = DEFAULT_HASHTAG_MODE,
  onCaptionsGenerated,
  onHashtagsGenerated,
  canDeleteFromFeed = false,
  onDeleteFromFeed,
}: Props) {
  const { language, t } = useTranslation();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<FeedPhoto>>(null);
  const skipToneReload = useRef(true);
  const skipCategoryReload = useRef(true);
  const skipHashtagReload = useRef(true);
  const lastOpenKey = useRef('');
  const captionRequestId = useRef(0);
  const [index, setIndex] = useState(initialIndex);
  const [showOriginal, setShowOriginal] = useState(false);
  const [captions, setCaptions] = useState<string[]>([]);
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [loadingCaptions, setLoadingCaptions] = useState(false);
  const [loadingHashtags, setLoadingHashtags] = useState(false);
  const [selectedCaption, setSelectedCaption] = useState(0);
  const [tone, setTone] = useState<CaptionTone>(DEFAULT_CAPTION_TONE);
  const [captionCategory, setCaptionCategory] = useState<CaptionCategory>(DEFAULT_CAPTION_CATEGORY);
  const [hashtagMode, setHashtagMode] = useState<HashtagMode>(initialHashtagMode);
  const [hasPendingChanges, setHasPendingChanges] = useState(false);

  const photoIdsKey = useMemo(() => photos.map((p) => p.id).join('|'), [photos]);

  const current = photos[index];
  const captionAnchor = photos[0];

  const cachedCaptions = (photo: FeedPhoto) =>
    isCarousel ? captionAnchor?.captions : photo.captions;

  const cachedHashtags = (photo: FeedPhoto) => {
    const anchor = isCarousel ? captionAnchor : photo;
    if (!anchor?.hashtags?.length) return undefined;
    if (anchor.hashtagMode && anchor.hashtagMode !== hashtagMode) return undefined;
    return anchor.hashtags;
  };
  const canCompare = current ? hasOriginalVersion(current) : false;

  const slotPhotoIds = useCallback(
    () => (isCarousel ? photos.map((p) => p.id) : [current?.id].filter(Boolean) as string[]),
    [current?.id, isCarousel, photos],
  );

  const applyCaptionsToSlot = useCallback(
    (caps: string[]) => {
      onCaptionsGenerated?.(slotPhotoIds(), caps);
    },
    [onCaptionsGenerated, slotPhotoIds],
  );

  const applyHashtagsToSlot = useCallback(
    (tags: string[], mode: HashtagMode) => {
      onHashtagsGenerated?.(slotPhotoIds(), tags, mode);
    },
    [onHashtagsGenerated, slotPhotoIds],
  );

  const loadHashtags = useCallback(
    async (photo: FeedPhoto, force = false) => {
      const source = isCarousel ? captionAnchor : photo;
      if (!source || hashtagMode === 'none') {
        setHashtags([]);
        return;
      }

      if (!force && cachedHashtags(photo)?.length) {
        setHashtags(cachedHashtags(photo)!);
        return;
      }

      setLoadingHashtags(true);
      try {
        const tags = await fetchPhotoHashtags({
          styleId,
          category: source.scores.category,
          artisticDirection,
          mode: hashtagMode,
        });
        setHashtags(tags);
        applyHashtagsToSlot(tags, hashtagMode);
      } catch (e) {
        Alert.alert(
          t('feed_captionHashtags'),
          e instanceof Error ? e.message : t('viewer_hashtagError'),
        );
      } finally {
        setLoadingHashtags(false);
      }
    },
    [
      applyHashtagsToSlot,
      artisticDirection,
      captionAnchor,
      hashtagMode,
      isCarousel,
      styleId,
      t,
    ],
  );

  const loadCaptions = useCallback(
    async (photo: FeedPhoto, force = false, ignoreCache = false) => {
      const source = isCarousel ? captionAnchor : photo;
      if (!source) return;

      if (!force && !ignoreCache && cachedCaptions(photo)?.length) {
        setCaptions(
          ensureCaptionsWithEmoji(
            cachedCaptions(photo)!,
            source.scores.category,
            captionCategory,
          ),
        );
        setSelectedCaption(0);
        return;
      }
      const requestId = ++captionRequestId.current;
      setLoadingCaptions(force);
      try {
        const effectiveSlotKind = isCarousel ? 'carousel' : slotKind;
        const raw = force
          ? await fetchPhotoCaptions({
              uri: source.uri,
              styleId,
              styleName,
              artisticDirection,
              category: source.scores.category,
              scoreReason: source.scores.reason,
              tone,
              captionCategory,
              slotIndex,
              slotKind: effectiveSlotKind,
              forceAi: true,
            })
          : generateLocalCaptions({
              language,
              styleId,
              category: source.scores.category,
              scoreReason: source.scores.reason,
              tone,
              captionCategory,
              slotIndex,
              slotKind: effectiveSlotKind,
            });
        if (requestId !== captionRequestId.current) return;

        const next = ensureCaptionsWithEmoji(raw, source.scores.category, captionCategory);
        setCaptions(next);
        setSelectedCaption(0);
        const existing = cachedCaptions(photo);
        if (
          !existing?.length ||
          existing.length !== next.length ||
          existing.some((line, i) => line !== next[i])
        ) {
          applyCaptionsToSlot(next);
        }
      } catch (e) {
        if (requestId !== captionRequestId.current) return;
        Alert.alert(
          t('feed_captionsTitle'),
          e instanceof Error ? e.message : t('viewer_captionError'),
        );
      } finally {
        if (requestId === captionRequestId.current) {
          setLoadingCaptions(false);
        }
      }
    },
    [
      applyCaptionsToSlot,
      artisticDirection,
      captionAnchor,
      isCarousel,
      slotIndex,
      slotKind,
      styleId,
      styleName,
      tone,
      captionCategory,
      language,
      t,
    ],
  );

  useEffect(() => {
    if (!visible) {
      lastOpenKey.current = '';
      return;
    }
    if (!photos.length) return;

    const openKey = `${initialIndex}:${photoIdsKey}`;
    if (lastOpenKey.current === openKey) return;
    lastOpenKey.current = openKey;

    const photo = photos[initialIndex] ?? photos[0];
    setIndex(initialIndex);
    setShowOriginal(false);
    skipToneReload.current = true;
    skipCategoryReload.current = true;
    skipHashtagReload.current = true;
    setHasPendingChanges(false);
    void loadCaptions(photo);
    void loadHashtags(photo);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open slot / photo set only
  }, [visible, initialIndex, photoIdsKey]);

  useEffect(() => {
    if (!visible) return;
    requestAnimationFrame(() => {
      listRef.current?.scrollToIndex({ index: initialIndex, animated: false });
    });
  }, [visible, initialIndex]);

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
    if (i !== index && photos[i]) {
      setIndex(i);
      setShowOriginal(false);
      if (isCarousel) {
        const cached = captionAnchor?.captions;
        if (cached?.length) {
          setCaptions(
            ensureCaptionsWithEmoji(
              cached,
              captionAnchor?.scores.category ?? 'lifestyle',
              captionCategory,
            ),
          );
        }
        const cachedTags = captionAnchor ? cachedHashtags(captionAnchor) : undefined;
        if (cachedTags?.length) setHashtags(cachedTags);
      } else {
        void loadCaptions(photos[i]);
        void loadHashtags(photos[i]);
      }
    }
  };

  const onHashtagModeChange = (next: HashtagMode) => {
    if (next === hashtagMode) return;
    setHashtagMode(next);
    setHasPendingChanges(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const onToneChange = (next: CaptionTone) => {
    if (next === tone) return;
    setTone(next);
    setHasPendingChanges(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const onCategoryChange = (next: CaptionCategory) => {
    if (next === captionCategory) return;
    setCaptionCategory(next);
    setHasPendingChanges(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleTopAction = () => {
    if (hasPendingChanges) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    onClose();
  };

  useEffect(() => {
    if (!visible) {
      skipToneReload.current = true;
      return;
    }
    if (!current || skipToneReload.current) {
      skipToneReload.current = false;
      return;
    }
    void loadCaptions(current, false, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- regen when tone changes
  }, [tone]);

  useEffect(() => {
    if (!visible) {
      skipCategoryReload.current = true;
      return;
    }
    if (!current || skipCategoryReload.current) {
      skipCategoryReload.current = false;
      return;
    }
    void loadCaptions(current, false, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- regen when category changes
  }, [captionCategory]);

  useEffect(() => {
    if (!visible) {
      skipHashtagReload.current = true;
      return;
    }
    if (!current || skipHashtagReload.current) {
      skipHashtagReload.current = false;
      return;
    }
    void loadHashtags(current, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- regen when hashtag mode changes
  }, [hashtagMode]);

  const confirmDeleteFromFeed = () => {
    if (!current || !onDeleteFromFeed) return;
    Alert.alert(
      t('viewer_deleteTitle'),
      t('viewer_deleteMessage'),
      [
        { text: t('common_cancel'), style: 'cancel' },
        {
          text: t('common_delete'),
          style: 'destructive',
          onPress: () => {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            onDeleteFromFeed(current.id);
          },
        },
      ],
    );
  };

  const copyCaption = async (withHashtags = false) => {
    const text = captions[selectedCaption];
    if (!text) return;
    const payload =
      withHashtags && hashtags.length
        ? joinCaptionAndHashtags(text, hashtags)
        : text;
    await Clipboard.setStringAsync(payload);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert(
      t('common_copied'),
      withHashtags && hashtags.length
        ? t('viewer_copiedCaptionHashtags')
        : t('viewer_copiedCaption'),
    );
  };

  const hashtagBlock = useMemo(() => formatHashtagBlock(hashtags), [hashtags]);

  const headerTitle = useMemo(() => {
    if (slotLabel) return slotLabel;
    return photos.length > 1
      ? t('viewer_headerPhotoCount', { index: index + 1, total: photos.length })
      : t('viewer_headerPhoto');
  }, [index, photos.length, slotLabel, t]);

  if (!current) return null;

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.topBar}>
          <Pressable onPress={handleTopAction} hitSlop={12}>
            <Text style={styles.close}>
              {hasPendingChanges ? t('viewer_save') : t('common_close')}
            </Text>
          </Pressable>
          <Text style={styles.title}>{headerTitle}</Text>
          <View style={styles.topBarSpacer} />
        </View>

        <View style={styles.imageBlock}>
          <FlatList
            ref={listRef}
            data={photos}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.id}
            initialScrollIndex={Math.min(initialIndex, Math.max(0, photos.length - 1))}
            getItemLayout={(_, i) => ({ length: SCREEN_W, offset: SCREEN_W * i, index: i })}
            onScrollToIndexFailed={({ index }) => {
              requestAnimationFrame(() => {
                listRef.current?.scrollToIndex({ index, animated: false });
              });
            }}
            onMomentumScrollEnd={onScrollEnd}
            style={styles.carousel}
            renderItem={({ item, index: slideIndex }) => {
              const itemCanCompare = hasOriginalVersion(item);
              const itemShowBefore =
                slideIndex === index && itemCanCompare && showOriginal;
              const itemUri =
                itemShowBefore && item.originalUri ? item.originalUri : item.uri;
              return (
                <View style={styles.slide}>
                  <Pressable
                    style={styles.imagePress}
                    onPressIn={() => {
                      if (slideIndex === index && itemCanCompare) {
                        setShowOriginal(true);
                      }
                    }}
                    onPressOut={() => setShowOriginal(false)}>
                    <Image source={{ uri: itemUri }} style={styles.image} contentFit="contain" />
                    {itemCanCompare && slideIndex === index ? (
                      <View style={styles.holdHint}>
                        <Text style={styles.holdHintText}>
                          {itemShowBefore
                            ? t('viewer_originalGallery')
                            : t('viewer_holdOriginal')}
                        </Text>
                      </View>
                    ) : null}
                  </Pressable>
                </View>
              );
            }}
          />

          {photos.length > 1 ? (
            <View style={styles.dots}>
              {photos.map((p, i) => (
                <View key={p.id} style={[styles.dot, i === index && styles.dotActive]} />
              ))}
            </View>
          ) : null}
        </View>

        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={[
            styles.sheetContent,
            { paddingBottom: Math.max(insets.bottom, 16) },
          ]}
          showsVerticalScrollIndicator
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{t('feed_captionInstagram')}</Text>
            <Pressable
              onPress={() => {
                setHasPendingChanges(true);
                void loadCaptions(current, true);
              }}
              disabled={loadingCaptions}
              hitSlop={8}>
              <Text style={[styles.reload, loadingCaptions && styles.reloadDisabled]}>
                {loadingCaptions ? '…' : t('viewer_reload')}
              </Text>
            </Pressable>
          </View>

          <Text style={styles.chipSectionLabel}>{t('feed_captionVoice')}</Text>
          <View style={styles.toneRow}>
            {CAPTION_CATEGORIES.map((c) => (
              <Pressable
                key={c.id}
                style={[styles.toneChip, captionCategory === c.id && styles.toneChipActive]}
                onPress={() => onCategoryChange(c.id)}>
                <Text
                  style={[
                    styles.toneLabel,
                    captionCategory === c.id && styles.toneLabelActive,
                  ]}>
                  {getCaptionCategoryLabel(c.id, language)}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.chipSectionLabel}>{t('feed_captionFormat')}</Text>
          <View style={styles.toneRow}>
            {CAPTION_TONES.map((toneOption) => (
              <Pressable
                key={toneOption.id}
                style={[styles.toneChip, tone === toneOption.id && styles.toneChipActive]}
                onPress={() => onToneChange(toneOption.id)}>
                <Text style={[styles.toneLabel, tone === toneOption.id && styles.toneLabelActive]}>
                  {getCaptionToneLabel(toneOption.id, language)}
                </Text>
              </Pressable>
            ))}
          </View>

          {isCarousel ? (
            <Text style={styles.carouselCaptionHint}>
              {t('viewer_carouselCaptionHint')}
            </Text>
          ) : null}

          {!canCompare ? (
            <Text style={styles.noCompareHint}>
              {t('viewer_noCompareHint')}
            </Text>
          ) : null}

          {loadingCaptions ? (
            <ActivityIndicator color={theme.accent.primary} style={styles.loader} />
          ) : (
            <View style={styles.captionList}>
              {captions.map((caption, i) => (
                <Pressable
                  key={`${current.id}-cap-${i}`}
                  style={[styles.captionCard, selectedCaption === i && styles.captionCardSelected]}
                  onPress={() => {
                    setSelectedCaption(i);
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}>
                  <Text style={styles.captionText}>{caption}</Text>
                </Pressable>
              ))}
            </View>
          )}

          <Text style={styles.hashtagSectionTitle}>{t('viewer_hashtagTitle')}</Text>
          <Text style={styles.hashtagHint}>{t('viewer_hashtagHint')}</Text>

          <View style={styles.toneRow}>
            {HASHTAG_MODES.map((m) => (
              <Pressable
                key={m.id}
                style={[styles.toneChip, hashtagMode === m.id && styles.toneChipActive]}
                onPress={() => onHashtagModeChange(m.id)}>
                <Text
                  style={[styles.toneLabel, hashtagMode === m.id && styles.toneLabelActive]}>
                  {getHashtagModeLabel(m.id, language)}
                </Text>
              </Pressable>
            ))}
          </View>

          {hashtagMode !== 'none' ? (
            loadingHashtags ? (
              <ActivityIndicator color={theme.accent.primary} style={styles.loader} />
            ) : hashtagBlock ? (
              <View style={styles.hashtagBlock}>
                <Text style={styles.hashtagText}>{hashtagBlock}</Text>
              </View>
            ) : null
          ) : null}

          <Pressable
            style={[styles.copyBtn, !captions.length && styles.copyBtnDisabled]}
            disabled={!captions.length}
            onPress={() => void copyCaption(false)}>
            <Text style={styles.copyBtnText}>{t('viewer_copyCaption')}</Text>
          </Pressable>

          {hashtagMode !== 'none' && hashtags.length > 0 ? (
            <Pressable
              style={[styles.copyBtnSecondary, !captions.length && styles.copyBtnDisabled]}
              disabled={!captions.length}
              onPress={() => void copyCaption(true)}>
              <Text style={styles.copyBtnSecondaryText}>{t('viewer_copyCaptionHashtags')}</Text>
            </Pressable>
          ) : null}

          <PhotoAnalysisPanel
            photo={current}
            styleName={styleName}
            slotLabel={slotLabel}
            slotReason={slotReason}
          />

          {canDeleteFromFeed && onDeleteFromFeed ? (
            <Pressable style={styles.deleteBtn} onPress={confirmDeleteFromFeed}>
              <Text style={styles.deleteBtnText}>{t('viewer_deleteFromFeed')}</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.bg.primary,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  close: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: theme.accent.primary,
    minWidth: 56,
  },
  title: {
    flex: 1,
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.primary,
    textAlign: 'center',
  },
  topBarSpacer: {
    minWidth: 56,
  },
  imageBlock: {
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  carousel: {
    height: IMAGE_HEIGHT,
  },
  slide: {
    width: SCREEN_W,
    height: IMAGE_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imagePress: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  holdHint: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    backgroundColor: 'rgba(10,10,10,0.72)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
  },
  holdHintText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: theme.text.primary,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.border,
  },
  dotActive: {
    backgroundColor: theme.accent.primary,
    width: 18,
  },
  sheetScroll: {
    flex: 1,
  },
  sheetContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 8,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: theme.text.primary,
  },
  reload: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: theme.accent.primary,
  },
  reloadDisabled: {
    opacity: 0.45,
  },
  chipSectionLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: theme.text.muted,
    marginTop: 8,
  },
  toneRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  toneChip: {
    minWidth: '30%',
    flexGrow: 1,
    paddingVertical: 8,
    borderRadius: 100,
    alignItems: 'center',
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
  },
  toneChipActive: {
    borderColor: theme.accent.primary,
    backgroundColor: 'rgba(201, 169, 98, 0.12)',
  },
  toneLabel: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 12,
    color: theme.text.muted,
  },
  toneLabelActive: {
    color: theme.accent.primary,
  },
  carouselCaptionHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.muted,
    marginTop: -2,
  },
  noCompareHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 17,
    color: theme.text.muted,
  },
  loader: {
    marginVertical: 12,
  },
  captionList: {
    gap: 8,
  },
  captionCard: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
  },
  captionCardSelected: {
    borderColor: theme.accent.primary,
  },
  captionText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: theme.text.primary,
  },
  copyBtn: {
    backgroundColor: theme.accent.primary,
    borderRadius: 100,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  copyBtnDisabled: {
    opacity: 0.4,
  },
  copyBtnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.bg.primary,
  },
  copyBtnSecondary: {
    borderRadius: 100,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.accent.primary,
  },
  copyBtnSecondaryText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.accent.primary,
  },
  hashtagSectionTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.primary,
    marginTop: 8,
  },
  hashtagHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 17,
    color: theme.text.muted,
    marginTop: -4,
  },
  hashtagBlock: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
  },
  hashtagText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: theme.text.secondary,
  },
  deleteBtn: {
    marginTop: 16,
    marginBottom: 24,
    paddingVertical: 12,
    alignItems: 'center',
  },
  deleteBtnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.error,
  },
});
