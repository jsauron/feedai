import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';

import {
  INSTAGRAM_FEED_COLS,
  INSTAGRAM_FEED_GAP,
  feedGridCellHeight,
  feedGridColumnWidth,
} from '@/constants/instagram';
import { theme } from '@/constants/theme';
import {
  canDragSlotForCarouselMerge,
  INSTAGRAM_CAROUSEL_MAX,
  isDropCenteredOnCell,
  isValidCarouselDropTarget,
} from '@/lib/feed-carousel-merge';
import { getExcludedFeedPhotos } from '@/lib/feed-excluded';
import { getPhotosForSlot, getVariantSlots } from '@/lib/feed-utils';
import { useTranslation } from '@/lib/language';
import type { FeedPhoto, FeedSlot, FeedVariant } from '@/stores/feedStore';

const GAP = INSTAGRAM_FEED_GAP;
const COLS = INSTAGRAM_FEED_COLS;
/** Tolérance autour des cases pour le drop (bords de grille, dernière ligne). */
const DROP_HIT_PADDING = 18;

export type ScoreDisplayMode = 'hidden' | 'compact' | 'full';

type CellLayout = { x: number; y: number; width: number; height: number };
type ReorderHint = {
  axis: 'horizontal' | 'vertical';
  side: 'before' | 'after';
};

type GhostSession = {
  /** Index slot grille, ou -1 si photo exclue (hors grille). */
  sourceIndex: number;
  excludedPhotoId?: string;
  heroUri: string;
  originX: number;
  originY: number;
  width: number;
  height: number;
};

type Props = {
  photos: FeedPhoto[];
  variant: FeedVariant;
  onSlotPress?: (slotIndex: number, heroPhotoId: string) => void;
  selectedPhotoId?: string | null;
  showOrder?: boolean;
  horizontalPadding?: number;
  scoreDisplay?: ScoreDisplayMode;
  onReorderSlots?: (fromSlotIndex: number, toSlotIndex: number) => void;
  onCarouselMerge?: (sourceSlotIndex: number, targetSlotIndex: number) => void;
  onSplitCarouselRequest?: (slotIndex: number) => void;
  onDragActiveChange?: (active: boolean) => void;
  onAuthorizeExcluded?: (photoId: string) => void;
  onExcludedPress?: (photoId: string) => void;
  /** Drop d’une photo exclue sur un slot (autorise + fusion ou réordonnancement). */
  onExcludedDropOnSlot?: (
    photoId: string,
    targetSlotIndex: number,
    merge: boolean,
  ) => void;
  /** Drop d’un slot de la grille vers la zone hors grille (photo simple uniquement). */
  onDropSlotToExcluded?: (slotIndex: number) => void;
  /** Désactive le scroll parent pendant le maintien (avant activation du drag). */
  onGridInteractionChange?: (active: boolean) => void;
};

export function FeedGrid({
  photos,
  variant,
  onSlotPress,
  selectedPhotoId,
  showOrder = false,
  horizontalPadding = 24,
  scoreDisplay = 'hidden',
  onReorderSlots,
  onCarouselMerge,
  onSplitCarouselRequest,
  onDragActiveChange,
  onAuthorizeExcluded,
  onExcludedPress,
  onExcludedDropOnSlot,
  onDropSlotToExcluded,
  onGridInteractionChange,
}: Props) {
  const { t } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const columnWidth = feedGridColumnWidth(windowWidth, horizontalPadding, GAP, COLS);
  const cellHeight = feedGridCellHeight(columnWidth);
  const slots = getVariantSlots(variant, photos);
  const excludedPhotos = useMemo(() => getExcludedFeedPhotos(photos), [photos]);
  const slotsLayoutKey = useMemo(
    () => slots.map((s) => s.photoIds.join('-')).join('|'),
    [slots],
  );

  useEffect(() => {
    layoutsRef.current.clear();
  }, [slotsLayoutKey]);

  useEffect(() => {
    layoutsRef.current.clear();
  }, [columnWidth, windowWidth]);

  const layoutsRef = useRef<Map<number, CellLayout>>(new Map());
  const gridWindowRef = useRef({ x: 0, y: 0 });
  const excludedSectionWindowRef = useRef<CellLayout | null>(null);
  const gridRef = useRef<View>(null);
  const excludedSectionRef = useRef<View>(null);
  const dragActiveRef = useRef(false);
  const sessionRef = useRef<GhostSession | null>(null);

  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [ghost, setGhost] = useState<GhostSession | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [mergeHover, setMergeHover] = useState(false);
  const [excludedDropHover, setExcludedDropHover] = useState(false);

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const ghostScale = useSharedValue(1);
  const panActive = useSharedValue(false);

  const measureGridInWindow = useCallback(() => {
    gridRef.current?.measureInWindow((x, y) => {
      gridWindowRef.current = { x, y };
    });
  }, []);

  const measureExcludedSectionInWindow = useCallback(() => {
    excludedSectionRef.current?.measureInWindow((x, y, width, height) => {
      excludedSectionWindowRef.current = { x, y, width, height };
    });
  }, []);

  const isPointInExcludedZone = useCallback((absoluteX: number, absoluteY: number): boolean => {
    const layout = excludedSectionWindowRef.current;
    if (!layout) return false;
    return (
      absoluteX >= layout.x - DROP_HIT_PADDING &&
      absoluteX <= layout.x + layout.width + DROP_HIT_PADDING &&
      absoluteY >= layout.y - DROP_HIT_PADDING &&
      absoluteY <= layout.y + layout.height + DROP_HIT_PADDING
    );
  }, []);

  const findSlotAtPoint = useCallback((localX: number, localY: number): number | null => {
    let best: { index: number; dist: number } | null = null;
    for (const [index, layout] of layoutsRef.current.entries()) {
      const inX =
        localX >= layout.x - DROP_HIT_PADDING &&
        localX <= layout.x + layout.width + DROP_HIT_PADDING;
      const inY =
        localY >= layout.y - DROP_HIT_PADDING &&
        localY <= layout.y + layout.height + DROP_HIT_PADDING;
      if (!inX || !inY) continue;
      const cx = layout.x + layout.width / 2;
      const cy = layout.y + layout.height / 2;
      const dist = Math.hypot(localX - cx, localY - cy);
      if (!best || dist < best.dist) {
        best = { index, dist };
      }
    }
    return best?.index ?? null;
  }, []);

  const updateHoverFromAbsolute = useCallback(
    (absoluteX: number, absoluteY: number) => {
      const session = sessionRef.current;
      if (!session) return;

      const localX = absoluteX - gridWindowRef.current.x;
      const localY = absoluteY - gridWindowRef.current.y;
      const target = findSlotAtPoint(localX, localY);
      setHoverIndex(target);
      setExcludedDropHover(Boolean(session.sourceIndex >= 0 && isPointInExcludedZone(absoluteX, absoluteY)));

      if (target === null || target === session.sourceIndex) {
        setMergeHover(false);
        return;
      }

      const targetLayout = layoutsRef.current.get(target);
      const targetSlot = slots[target];
      if (!targetLayout || !targetSlot) {
        setMergeHover(false);
        return;
      }

      const centered = isDropCenteredOnCell(
        localX - targetLayout.x,
        localY - targetLayout.y,
        targetLayout.width,
        targetLayout.height,
      );

      if (session.excludedPhotoId) {
        setMergeHover(
          centered &&
            targetSlot.photoIds.length < INSTAGRAM_CAROUSEL_MAX &&
            !targetSlot.photoIds.includes(session.excludedPhotoId),
        );
        return;
      }

      const sourceSlot = slots[session.sourceIndex];
      if (!sourceSlot) {
        setMergeHover(false);
        return;
      }

      setMergeHover(
        centered &&
          canDragSlotForCarouselMerge(sourceSlot) &&
          isValidCarouselDropTarget(slots, session.sourceIndex, target),
      );
    },
    [findSlotAtPoint, isPointInExcludedZone, slots],
  );

  const resetDragUi = useCallback(() => {
    sessionRef.current = null;
    dragActiveRef.current = false;
    panActive.value = false;
    setGhost(null);
    setDraggingIndex(null);
    setHoverIndex(null);
    setMergeHover(false);
    setExcludedDropHover(false);
    ghostScale.value = withSpring(1);
    translateX.value = withSpring(0);
    translateY.value = withSpring(0);
    onDragActiveChange?.(false);
  }, [ghostScale, onDragActiveChange, panActive, translateX, translateY]);

  const finishDrag = useCallback(
    (absoluteX: number, absoluteY: number) => {
      const session = sessionRef.current;
      resetDragUi();

      if (!session) return;

      measureGridInWindow();
      measureExcludedSectionInWindow();
      const localX = absoluteX - gridWindowRef.current.x;
      const localY = absoluteY - gridWindowRef.current.y;
      const targetIndex = findSlotAtPoint(localX, localY);
      if (targetIndex === null) {
        if (!session.excludedPhotoId && isPointInExcludedZone(absoluteX, absoluteY)) {
          onDropSlotToExcluded?.(session.sourceIndex);
        }
        return;
      }

      const targetLayout = layoutsRef.current.get(targetIndex);
      const targetSlot = slots[targetIndex];
      if (!targetLayout || !targetSlot) return;

      const centered = isDropCenteredOnCell(
        localX - targetLayout.x,
        localY - targetLayout.y,
        targetLayout.width,
        targetLayout.height,
      );

      if (session.excludedPhotoId) {
        const canMerge =
          centered &&
          targetSlot.photoIds.length < INSTAGRAM_CAROUSEL_MAX &&
          !targetSlot.photoIds.includes(session.excludedPhotoId);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onExcludedDropOnSlot?.(session.excludedPhotoId, targetIndex, canMerge);
        return;
      }

      if (targetIndex === session.sourceIndex) return;

      const sourceSlot = slots[session.sourceIndex];
      if (!sourceSlot) return;

      if (
        centered &&
        canDragSlotForCarouselMerge(sourceSlot) &&
        isValidCarouselDropTarget(slots, session.sourceIndex, targetIndex)
      ) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onCarouselMerge?.(session.sourceIndex, targetIndex);
        return;
      }

      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      onReorderSlots?.(session.sourceIndex, targetIndex);
    },
    [
      findSlotAtPoint,
      measureGridInWindow,
      measureExcludedSectionInWindow,
      onCarouselMerge,
      onExcludedDropOnSlot,
      onDropSlotToExcluded,
      onReorderSlots,
      resetDragUi,
      isPointInExcludedZone,
      slots,
    ],
  );

  const beginDrag = useCallback(
    (slotIndex: number) => {
      measureGridInWindow();
      const layout = layoutsRef.current.get(slotIndex);
      const slot = slots[slotIndex];
      const hero = slot ? getPhotosForSlot(photos, slot)[0] : undefined;
      if (!layout || !hero) return;

      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const session: GhostSession = {
        sourceIndex: slotIndex,
        heroUri: hero.uri,
        originX: layout.x,
        originY: layout.y,
        width: layout.width,
        height: layout.height,
      };
      sessionRef.current = session;
      dragActiveRef.current = true;
      panActive.value = true;
      setGhost(session);
      setDraggingIndex(slotIndex);
      setHoverIndex(slotIndex);
      setMergeHover(false);
      translateX.value = 0;
      translateY.value = 0;
      ghostScale.value = withSpring(1.06, { damping: 14, stiffness: 220 });
      onDragActiveChange?.(true);
    },
    [ghostScale, measureGridInWindow, onDragActiveChange, panActive, photos, slots, translateX, translateY],
  );

  const beginExcludedDrag = useCallback(
    (photoId: string, uri: string, windowX: number, windowY: number, width: number, height: number) => {
      measureGridInWindow();
      const session: GhostSession = {
        sourceIndex: -1,
        excludedPhotoId: photoId,
        heroUri: uri,
        originX: windowX - gridWindowRef.current.x,
        originY: windowY - gridWindowRef.current.y,
        width,
        height,
      };
      sessionRef.current = session;
      dragActiveRef.current = true;
      panActive.value = true;
      setGhost(session);
      setDraggingIndex(null);
      setHoverIndex(null);
      setMergeHover(false);
      translateX.value = 0;
      translateY.value = 0;
      ghostScale.value = withSpring(1.06, { damping: 14, stiffness: 220 });
      onDragActiveChange?.(true);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    },
    [ghostScale, measureGridInWindow, onDragActiveChange, panActive, translateX, translateY],
  );

  const ghostStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: ghostScale.value },
    ],
  }));

  const dragEnabled = Boolean(onReorderSlots || onCarouselMerge);
  const excludedDragEnabled = Boolean(onExcludedDropOnSlot);
  const reorderHint = useMemo<ReorderHint | null>(() => {
    if (draggingIndex === null || hoverIndex === null || mergeHover) return null;
    if (draggingIndex === hoverIndex) return null;
    const sourceRow = Math.floor(draggingIndex / COLS);
    const targetRow = Math.floor(hoverIndex / COLS);
    return {
      axis: sourceRow === targetRow ? 'horizontal' : 'vertical',
      side: draggingIndex < hoverIndex ? 'after' : 'before',
    };
  }, [draggingIndex, hoverIndex, mergeHover]);

  return (
    <View style={styles.root}>
      <View ref={gridRef} style={styles.grid} onLayout={measureGridInWindow}>
        {slots.map((slot, index) => (
          <DraggableFeedSlotCell
            key={`slot-${index}-${slot.photoIds.join('-')}`}
            slot={slot}
            slotIndex={index}
            photos={photos}
            columnWidth={columnWidth}
            cellHeight={cellHeight}
            showOrder={showOrder}
            selectedPhotoId={selectedPhotoId}
            scoreDisplay={scoreDisplay}
            dragEnabled={dragEnabled}
            dragActiveRef={dragActiveRef}
            gridDragging={draggingIndex !== null}
            isDragging={draggingIndex === index}
            isHoverTarget={hoverIndex === index && draggingIndex !== null && draggingIndex !== index}
            mergeHover={mergeHover && hoverIndex === index}
            reorderHover={hoverIndex === index && !mergeHover && draggingIndex !== index}
            reorderHint={hoverIndex === index ? reorderHint : null}
            onLayoutCell={(layout) => {
              layoutsRef.current.set(index, layout);
            }}
            onPress={onSlotPress}
            onSplitCarouselRequest={onSplitCarouselRequest}
            onDragStart={() => beginDrag(index)}
            onDragMove={updateHoverFromAbsolute}
            onDragEnd={finishDrag}
            onDragCancel={resetDragUi}
            onInteractionStart={() => onGridInteractionChange?.(true)}
            onInteractionEnd={() => onGridInteractionChange?.(false)}
            translateX={translateX}
            translateY={translateY}
            panActive={panActive}
          />
        ))}

        {ghost ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.ghost,
              {
                left: ghost.originX,
                top: ghost.originY,
                width: ghost.width,
                height: ghost.height,
              },
              ghostStyle,
            ]}>
            <Image source={{ uri: ghost.heroUri }} style={styles.ghostImage} contentFit="cover" />
          </Animated.View>
        ) : null}
      </View>

      <View
        ref={excludedSectionRef}
        style={[styles.excludedSection, excludedDropHover && styles.excludedSectionDropTarget]}
        onLayout={measureExcludedSectionInWindow}>
          <Text style={styles.excludedTitle}>{t('feed_offGridApplied')}</Text>
          <Text style={styles.excludedHint}>
            {excludedPhotos.length > 0
              ? t('feed_offGridCount', {
                  count: excludedPhotos.length,
                  plural: excludedPhotos.length > 1 ? 's' : '',
                })
              : t('feed_offGridEmpty')}
          </Text>
          {excludedDropHover ? (
            <View style={styles.excludedDropOverlay} pointerEvents="none">
              <Text style={styles.excludedDropOverlayText}>{t('feed_releaseToExclude')}</Text>
            </View>
          ) : null}
          <View style={styles.excludedGrid}>
            {excludedPhotos.map((photo) => (
              <ExcludedFeedCell
                key={photo.id}
                photo={photo}
                columnWidth={columnWidth}
                cellHeight={cellHeight}
                scoreDisplay={scoreDisplay}
                dragEnabled={excludedDragEnabled}
                dragActiveRef={dragActiveRef}
                panActive={panActive}
                translateX={translateX}
                translateY={translateY}
                onPress={() => onExcludedPress?.(photo.id)}
                onAuthorize={() => onAuthorizeExcluded?.(photo.id)}
                excludedLabel={t('feed_excluded')}
                authorizeLabel={t('feed_authorizeInFeed')}
                detailHint={t('feed_photoDetailA11y')}
                authorizeA11y={t('feed_authorizeA11y')}
                onDragStart={(layout) =>
                  beginExcludedDrag(
                    photo.id,
                    photo.uri,
                    layout.windowX,
                    layout.windowY,
                    layout.width,
                    layout.height,
                  )
                }
                onDragMove={updateHoverFromAbsolute}
                onDragEnd={finishDrag}
                onDragCancel={resetDragUi}
                onInteractionStart={() => onGridInteractionChange?.(true)}
                onInteractionEnd={() => onGridInteractionChange?.(false)}
              />
            ))}
          </View>
      </View>
    </View>
  );
}

type ExcludedCellLayout = {
  windowX: number;
  windowY: number;
  width: number;
  height: number;
};

type ExcludedCellProps = {
  photo: FeedPhoto;
  columnWidth: number;
  cellHeight: number;
  scoreDisplay: ScoreDisplayMode;
  dragEnabled: boolean;
  dragActiveRef: MutableRefObject<boolean>;
  panActive: SharedValue<boolean>;
  translateX: SharedValue<number>;
  translateY: SharedValue<number>;
  onPress?: () => void;
  onAuthorize?: () => void;
  excludedLabel: string;
  authorizeLabel: string;
  detailHint: string;
  authorizeA11y: string;
  onDragStart: (layout: ExcludedCellLayout) => void;
  onDragMove: (absoluteX: number, absoluteY: number) => void;
  onDragEnd: (absoluteX: number, absoluteY: number) => void;
  onDragCancel: () => void;
  onInteractionStart: () => void;
  onInteractionEnd: () => void;
};

function ExcludedFeedCell({
  photo,
  columnWidth,
  cellHeight,
  scoreDisplay,
  dragEnabled,
  dragActiveRef,
  panActive,
  translateX,
  translateY,
  onPress,
  onAuthorize,
  excludedLabel,
  authorizeLabel,
  detailHint,
  authorizeA11y,
  onDragStart,
  onDragMove,
  onDragEnd,
  onDragCancel,
  onInteractionStart,
  onInteractionEnd,
}: ExcludedCellProps) {
  const cellRef = useRef<View>(null);

  const handleAuthorize = () => {
    if (dragActiveRef.current) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onAuthorize?.();
  };

  const handleTap = () => {
    if (dragActiveRef.current) return;
    onPress?.();
  };

  const onInteractionEndIfIdle = () => {
    if (!dragActiveRef.current) {
      onInteractionEnd();
    }
  };

  const startExcludedDrag = () => {
    cellRef.current?.measureInWindow((windowX, windowY, width, height) => {
      onDragStart({ windowX, windowY, width, height });
    });
  };

  const longPress = Gesture.LongPress()
    .enabled(dragEnabled)
    .minDuration(280)
    .maxDistance(24)
    .onStart(() => {
      runOnJS(onInteractionStart)();
      runOnJS(startExcludedDrag)();
    })
    .onFinalize(() => {
      runOnJS(onInteractionEndIfIdle)();
    });

  const pan = Gesture.Pan()
    .enabled(dragEnabled)
    .manualActivation(true)
    .shouldCancelWhenOutside(false)
    .onTouchesMove((_event, state) => {
      if (panActive.value) {
        state.activate();
      } else {
        state.fail();
      }
    })
    .onUpdate((e) => {
      translateX.value = e.translationX;
      translateY.value = e.translationY;
      runOnJS(onDragMove)(e.absoluteX, e.absoluteY);
    })
    .onEnd((e) => {
      runOnJS(onDragEnd)(e.absoluteX, e.absoluteY);
    })
    .onFinalize((_e, success) => {
      runOnJS(onInteractionEnd)();
      if (!success && panActive.value) {
        runOnJS(onDragCancel)();
      }
    });

  const tap = Gesture.Tap().maxDuration(250).onEnd(() => {
    runOnJS(handleTap)();
  });

  const gesture = Gesture.Exclusive(Gesture.Simultaneous(longPress, pan), tap);

  return (
    <View style={[styles.excludedCell, { width: columnWidth }]}>
      <GestureDetector gesture={gesture}>
      <View ref={cellRef} collapsable={false}>
      <Pressable
        style={[styles.excludedImageWrap, { height: cellHeight }]}
        onPress={handleTap}
        accessibilityRole="button"
        accessibilityLabel={`${excludedLabel}, score ${photo.scores.overall}`}
        accessibilityHint={detailHint}>
        <Image source={{ uri: photo.uri }} style={styles.image} contentFit="cover" />
        <View style={styles.excludedOverlay} pointerEvents="none">
          <View style={styles.excludedStripe} />
          <Text style={styles.excludedLabel}>{excludedLabel}</Text>
          {photo.scores.reason ? (
            <Text style={styles.excludedReason} numberOfLines={2}>
              {photo.scores.reason}
            </Text>
          ) : null}
        </View>
        {scoreDisplay !== 'hidden' ? (
          <View style={styles.scoreBadge} pointerEvents="none">
            <Text style={styles.scoreText}>{photo.scores.overall}/100</Text>
          </View>
        ) : null}
      </Pressable>
      <Pressable
        style={styles.authorizeBtn}
        onPress={handleAuthorize}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={authorizeA11y}>
        <Text style={styles.authorizeBtnText}>{authorizeLabel}</Text>
      </Pressable>
      </View>
      </GestureDetector>
    </View>
  );
}

type CellProps = {
  slot: FeedSlot;
  slotIndex: number;
  photos: FeedPhoto[];
  columnWidth: number;
  cellHeight: number;
  showOrder: boolean;
  selectedPhotoId?: string | null;
  scoreDisplay: ScoreDisplayMode;
  dragEnabled: boolean;
  dragActiveRef: MutableRefObject<boolean>;
  gridDragging: boolean;
  isDragging: boolean;
  isHoverTarget: boolean;
  mergeHover: boolean;
  reorderHover: boolean;
  reorderHint: ReorderHint | null;
  onLayoutCell: (layout: CellLayout) => void;
  onPress?: (slotIndex: number, heroPhotoId: string) => void;
  onSplitCarouselRequest?: (slotIndex: number) => void;
  onDragStart: () => void;
  onDragMove: (absoluteX: number, absoluteY: number) => void;
  onDragEnd: (absoluteX: number, absoluteY: number) => void;
  onDragCancel: () => void;
  onInteractionStart: () => void;
  onInteractionEnd: () => void;
  translateX: SharedValue<number>;
  translateY: SharedValue<number>;
  panActive: SharedValue<boolean>;
};

function DraggableFeedSlotCell({
  slot,
  slotIndex,
  photos,
  columnWidth,
  cellHeight,
  showOrder,
  selectedPhotoId,
  scoreDisplay,
  dragEnabled,
  dragActiveRef,
  gridDragging,
  isDragging,
  isHoverTarget,
  mergeHover,
  reorderHover,
  reorderHint,
  onLayoutCell,
  onPress,
  onSplitCarouselRequest,
  onDragStart,
  onDragMove,
  onDragEnd,
  onDragCancel,
  onInteractionStart,
  onInteractionEnd,
  translateX,
  translateY,
  panActive,
}: CellProps) {
  const { t } = useTranslation();
  const slotPhotos = getPhotosForSlot(photos, slot);
  const hero = slotPhotos[0];
  if (!hero) return null;

  const isCarousel = slot.kind === 'carousel' && slotPhotos.length > 1;
  const selected = selectedPhotoId === hero.id;

  const handleTap = () => {
    if (dragActiveRef.current) return;
    onPress?.(slotIndex, hero.id);
  };
  const handleSplitPress = () => {
    if (dragActiveRef.current || !isCarousel) return;
    onSplitCarouselRequest?.(slotIndex);
  };

  const onInteractionEndIfIdle = () => {
    if (!dragActiveRef.current) {
      onInteractionEnd();
    }
  };

  const longPress = Gesture.LongPress()
    .enabled(dragEnabled)
    .minDuration(280)
    .maxDistance(24)
    .onStart(() => {
      runOnJS(onInteractionStart)();
      runOnJS(onDragStart)();
    })
    .onFinalize(() => {
      runOnJS(onInteractionEndIfIdle)();
    });

  const pan = Gesture.Pan()
    .enabled(dragEnabled)
    .manualActivation(true)
    .shouldCancelWhenOutside(false)
    .onTouchesMove((_event, state) => {
      if (panActive.value) {
        state.activate();
      } else {
        state.fail();
      }
    })
    .onUpdate((e) => {
      translateX.value = e.translationX;
      translateY.value = e.translationY;
      runOnJS(onDragMove)(e.absoluteX, e.absoluteY);
    })
    .onEnd((e) => {
      runOnJS(onDragEnd)(e.absoluteX, e.absoluteY);
    })
    .onFinalize((_e, success) => {
      runOnJS(onInteractionEnd)();
      if (!success && panActive.value) {
        runOnJS(onDragCancel)();
      }
    });

  const tap = Gesture.Tap().maxDuration(250).onEnd(() => {
    runOnJS(handleTap)();
  });

  const gesture = Gesture.Exclusive(Gesture.Simultaneous(longPress, pan), tap);

  const a11yLabel = isCarousel
    ? t('feed_slotCarousel', { count: slotPhotos.length })
    : t('feed_slotPublication', { index: slotIndex + 1 });
  const reorderGapStyle = getReorderGapStyle(reorderHover, reorderHint);
  const reorderInsertionStyle = getReorderInsertionStyle(reorderHint);

  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={a11yLabel}
        accessibilityHint={
          dragEnabled
            ? t('feed_shortTapDetailHint')
            : t('feed_tapDetailHint')
        }
        onLayout={(e) => {
          const { x, y, width, height } = e.nativeEvent.layout;
          onLayoutCell({ x, y, width, height });
        }}
        style={[
          styles.cell,
          { width: columnWidth, height: cellHeight },
          reorderGapStyle,
          selected && styles.cellSelected,
          isDragging && styles.cellDragging,
          gridDragging && !isDragging && !isHoverTarget && styles.cellDimmed,
          isHoverTarget && styles.cellHover,
          reorderHover && styles.cellReorderTarget,
          mergeHover && styles.cellMergeTarget,
        ]}>
        <Image
          source={{ uri: hero.uri }}
          style={[styles.image, isDragging && styles.imageHidden]}
          contentFit="cover"
        />
        {isCarousel ? (
          <>
            <View style={styles.carouselBadge} pointerEvents="none">
              <Text style={styles.carouselText}>⧉ {slotPhotos.length}</Text>
            </View>
            {onSplitCarouselRequest ? (
              <Pressable
                style={styles.splitBadgeButton}
                onPress={handleSplitPress}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={t('feed_splitCarouselA11y', { index: slotIndex + 1 })}>
                <Text style={styles.splitBadgeText}>{t('feed_splitButton')}</Text>
              </Pressable>
            ) : null}
          </>
        ) : null}
        {mergeHover ? (
          <View style={styles.dropOverlay} pointerEvents="none">
            <View style={styles.mergePlusBadge}>
              <Text style={styles.mergePlusText}>+</Text>
            </View>
            <Text style={styles.dropOverlayText}>
              {isCarousel ? t('feed_addToCarousel') : t('feed_createCarouselHere')}
            </Text>
          </View>
        ) : null}
        {reorderHover ? (
          <View style={styles.reorderOverlay} pointerEvents="none">
            <Text style={styles.reorderOverlayText}>{t('feed_dropHere')}</Text>
            <View style={[styles.reorderInsertionRail, reorderInsertionStyle]}>
              <Text style={styles.reorderInsertionLabel}>{t('feed_insertion')}</Text>
            </View>
          </View>
        ) : null}
        {showOrder ? (
          <View style={styles.badge} pointerEvents="none">
            <Text style={styles.badgeText}>{slotIndex + 1}</Text>
          </View>
        ) : null}
        {scoreDisplay !== 'hidden' ? (
          <View style={styles.scoreBadge} pointerEvents="none">
            <Text style={styles.scoreText}>{hero.scores.overall}/100</Text>
          </View>
        ) : null}
        {selected ? <View style={styles.selectedOverlay} pointerEvents="none" /> : null}
      </View>
    </GestureDetector>
  );
}

function getReorderGapStyle(
  reorderHover: boolean,
  reorderHint: ReorderHint | null,
): { marginLeft?: number; marginRight?: number; marginTop?: number; marginBottom?: number } | null {
  if (!reorderHover || !reorderHint) return null;
  const gap = Math.max(GAP, 10);
  if (reorderHint.axis === 'horizontal') {
    return reorderHint.side === 'before' ? { marginLeft: gap } : { marginRight: gap };
  }
  return reorderHint.side === 'before' ? { marginTop: gap } : { marginBottom: gap };
}

function getReorderInsertionStyle(
  reorderHint: ReorderHint | null,
): { left?: number; right?: number; top?: number; bottom?: number; width?: number; height?: number } {
  const edgeOffset = 4;
  if (!reorderHint) {
    return { top: edgeOffset, bottom: edgeOffset, right: edgeOffset, width: 4 };
  }
  if (reorderHint.axis === 'horizontal') {
    return reorderHint.side === 'before'
      ? { top: edgeOffset, bottom: edgeOffset, left: edgeOffset, width: 4 }
      : { top: edgeOffset, bottom: edgeOffset, right: edgeOffset, width: 4 };
  }
  return reorderHint.side === 'before'
    ? { left: edgeOffset, right: edgeOffset, top: edgeOffset, height: 4 }
    : { left: edgeOffset, right: edgeOffset, bottom: edgeOffset, height: 4 };
}

const styles = StyleSheet.create({
  root: { width: '100%' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
    position: 'relative',
  },
  cell: {
    backgroundColor: theme.bg.elevated,
    overflow: 'hidden',
    position: 'relative',
  },
  cellSelected: {
    borderWidth: 2,
    borderColor: theme.accent.primary,
  },
  cellDragging: {
    opacity: 0.28,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: theme.accent.secondary,
  },
  cellDimmed: {
    opacity: 0.5,
  },
  cellHover: {
    opacity: 0.95,
  },
  cellReorderTarget: {
    borderWidth: 2,
    borderColor: theme.accent.primary,
    shadowColor: theme.accent.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 4,
  },
  cellMergeTarget: {
    borderWidth: 2,
    borderColor: theme.accent.secondary,
    borderStyle: 'dashed',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageHidden: {
    opacity: 0,
  },
  ghost: {
    position: 'absolute',
    zIndex: 100,
    elevation: 12,
    shadowColor: theme.bg.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    borderRadius: 4,
    overflow: 'hidden',
  },
  ghostImage: {
    width: '100%',
    height: '100%',
  },
  badge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(10,10,10,0.72)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  badgeText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: theme.accent.primary,
  },
  carouselBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(10,10,10,0.78)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  carouselText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: theme.text.primary,
  },
  splitBadgeButton: {
    position: 'absolute',
    right: 6,
    top: 28,
    minHeight: 24,
    minWidth: 52,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.accent.muted,
    backgroundColor: 'rgba(10,10,10,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  splitBadgeText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 10,
    color: theme.text.primary,
  },
  dropOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(201, 169, 110, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  mergePlusBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'rgba(10,10,10,0.45)',
    backgroundColor: 'rgba(201, 169, 110, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mergePlusText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 22,
    lineHeight: 24,
    color: theme.bg.primary,
  },
  dropOverlayText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: theme.text.primary,
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  reorderOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(201, 169, 110, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reorderOverlayText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: theme.accent.primary,
    textAlign: 'center',
  },
  reorderInsertionRail: {
    position: 'absolute',
    borderRadius: 12,
    backgroundColor: theme.accent.primary,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 4,
    minHeight: 4,
    shadowColor: theme.accent.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 8,
    elevation: 5,
  },
  reorderInsertionLabel: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 9,
    color: theme.bg.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  scoreBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(10,10,10,0.78)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.45)',
  },
  scoreText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 10,
    color: theme.accent.secondary,
  },
  selectedOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(201, 169, 110, 0.22)',
  },
  excludedSection: {
    marginTop: 20,
    gap: 8,
    position: 'relative',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(224, 82, 82, 0.42)',
    padding: 10,
    backgroundColor: 'rgba(224, 82, 82, 0.08)',
  },
  excludedSectionDropTarget: {
    borderColor: theme.accent.primary,
    backgroundColor: 'rgba(201, 169, 110, 0.14)',
  },
  excludedTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: theme.error,
  },
  excludedHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 17,
    color: theme.text.muted,
  },
  excludedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
  },
  excludedDropOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: theme.accent.primary,
    backgroundColor: 'rgba(201, 169, 110, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  excludedDropOverlayText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 12,
    color: theme.accent.primary,
  },
  excludedCell: {
    gap: 6,
  },
  excludedImageWrap: {
    width: '100%',
    backgroundColor: theme.bg.elevated,
    overflow: 'hidden',
    position: 'relative',
  },
  excludedOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(92, 18, 18, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    gap: 4,
  },
  excludedStripe: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.28,
    borderWidth: 1,
    borderColor: theme.error,
    borderStyle: 'dashed',
  },
  excludedLabel: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 12,
    color: theme.text.primary,
    textTransform: 'uppercase',
  },
  excludedReason: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    lineHeight: 14,
    color: theme.text.secondary,
    textAlign: 'center',
  },
  authorizeBtn: {
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.accent.primary,
    backgroundColor: 'rgba(201, 169, 110, 0.12)',
  },
  authorizeBtnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: theme.accent.primary,
  },
});
