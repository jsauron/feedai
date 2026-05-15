import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  canDragSlotForCarouselMerge,
  isValidCarouselDropTarget,
} from '@/lib/feed-carousel-merge';
import {
  INSTAGRAM_FEED_COLS,
  INSTAGRAM_FEED_GAP,
  feedGridCellHeight,
  feedGridColumnWidth,
} from '@/constants/instagram';
import { getPhotosForSlot, getVariantSlots } from '@/lib/feed-utils';
import { theme } from '@/constants/theme';
import type { FeedPhoto, FeedSlot, FeedVariant } from '@/stores/feedStore';

const GAP = INSTAGRAM_FEED_GAP;
const COLS = INSTAGRAM_FEED_COLS;

export type ScoreDisplayMode = 'hidden' | 'compact' | 'full';

type Props = {
  photos: FeedPhoto[];
  variant: FeedVariant;
  onSlotPress?: (slotIndex: number, heroPhotoId: string) => void;
  selectedPhotoId?: string | null;
  showOrder?: boolean;
  horizontalPadding?: number;
  scoreDisplay?: ScoreDisplayMode;
  /** Index du slot source (post unique) en cours de glisser-déposer carrousel. */
  carouselDragSourceSlotIndex?: number | null;
  onCarouselDragStart?: (slotIndex: number) => void;
  onCarouselDrop?: (targetSlotIndex: number) => void;
  onCarouselDragCancel?: () => void;
};

export function FeedGrid({
  photos,
  variant,
  onSlotPress,
  selectedPhotoId,
  showOrder = false,
  horizontalPadding = 24,
  scoreDisplay = 'hidden',
  carouselDragSourceSlotIndex = null,
  onCarouselDragStart,
  onCarouselDrop,
  onCarouselDragCancel,
}: Props) {
  const columnWidth = feedGridColumnWidth(
    Dimensions.get('window').width,
    horizontalPadding,
    GAP,
    COLS,
  );
  const cellHeight = feedGridCellHeight(columnWidth);
  const slots = getVariantSlots(variant, photos);
  const dragActive = carouselDragSourceSlotIndex !== null && carouselDragSourceSlotIndex !== undefined;

  return (
    <View style={styles.grid}>
      {slots.map((slot, index) => (
        <FeedSlotCell
          key={`slot-${index}-${slot.photoIds.join('-')}`}
          slot={slot}
          slotIndex={index}
          slots={slots}
          photos={photos}
          columnWidth={columnWidth}
          cellHeight={cellHeight}
          showOrder={showOrder}
          selectedPhotoId={selectedPhotoId}
          scoreDisplay={scoreDisplay}
          dragActive={dragActive}
          isDragSource={dragActive && carouselDragSourceSlotIndex === index}
          isDropTarget={
            dragActive &&
            carouselDragSourceSlotIndex !== null &&
            isValidCarouselDropTarget(slots, carouselDragSourceSlotIndex, index)
          }
          canDrag={canDragSlotForCarouselMerge(slot) && !dragActive}
          onPress={onSlotPress}
          onLongPress={
            onCarouselDragStart && canDragSlotForCarouselMerge(slot)
              ? () => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  onCarouselDragStart(index);
                }
              : undefined
          }
          onDrop={
            dragActive && onCarouselDrop
              ? () => onCarouselDrop(index)
              : undefined
          }
          onCancelDrag={
            dragActive && carouselDragSourceSlotIndex === index
              ? onCarouselDragCancel
              : undefined
          }
        />
      ))}
    </View>
  );
}

type CellProps = {
  slot: FeedSlot;
  slotIndex: number;
  slots: FeedSlot[];
  photos: FeedPhoto[];
  columnWidth: number;
  cellHeight: number;
  showOrder: boolean;
  selectedPhotoId?: string | null;
  scoreDisplay: ScoreDisplayMode;
  dragActive: boolean;
  isDragSource: boolean;
  isDropTarget: boolean;
  canDrag: boolean;
  onPress?: (slotIndex: number, heroPhotoId: string) => void;
  onLongPress?: () => void;
  onDrop?: () => void;
  onCancelDrag?: () => void;
};

function FeedSlotCell({
  slot,
  slotIndex,
  photos,
  columnWidth,
  cellHeight,
  showOrder,
  selectedPhotoId,
  scoreDisplay,
  dragActive,
  isDragSource,
  isDropTarget,
  canDrag,
  onPress,
  onLongPress,
  onDrop,
  onCancelDrag,
}: CellProps) {
  const slotPhotos = getPhotosForSlot(photos, slot);
  const hero = slotPhotos[0];
  if (!hero) return null;

  const isCarousel = slot.kind === 'carousel' && slotPhotos.length > 1;
  const selected = selectedPhotoId === hero.id;

  const handlePress = () => {
    if (dragActive) {
      if (isDragSource) {
        onCancelDrag?.();
        return;
      }
      if (isDropTarget && onDrop) {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onDrop();
        return;
      }
      return;
    }
    onPress?.(slotIndex, hero.id);
  };

  return (
    <Pressable
      onPress={handlePress}
      onLongPress={onLongPress}
      delayLongPress={420}
      accessibilityRole="button"
      accessibilityLabel={
        dragActive && isDropTarget
          ? `Déposer sur publication ${slotIndex + 1}`
          : isCarousel
            ? `Publication ${slotIndex + 1}, carrousel ${slotPhotos.length} photos`
            : `Publication ${slotIndex + 1}`
      }
      style={[
        styles.cell,
        { width: columnWidth, height: cellHeight },
        selected && styles.cellSelected,
        isDragSource && styles.cellDragSource,
        isDropTarget && styles.cellDropTarget,
        dragActive && !isDropTarget && !isDragSource && styles.cellDimmed,
      ]}>
      <Image source={{ uri: hero.uri }} style={styles.image} contentFit="cover" />
      {isCarousel ? (
        <View style={styles.carouselBadge}>
          <Text style={styles.carouselText}>⧉ {slotPhotos.length}</Text>
        </View>
      ) : null}
      {canDrag && !dragActive ? (
        <View style={styles.dragHint} pointerEvents="none">
          <Text style={styles.dragHintText}>Maintenir</Text>
        </View>
      ) : null}
      {isDropTarget ? (
        <View style={styles.dropOverlay} pointerEvents="none">
          <Text style={styles.dropOverlayText}>
            {isCarousel ? '+ Fin carrousel' : '↗ Carrousel'}
          </Text>
        </View>
      ) : null}
      {showOrder ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{slotIndex + 1}</Text>
        </View>
      ) : null}
      {scoreDisplay !== 'hidden' ? (
        <View style={styles.scoreBadge}>
          <Text style={styles.scoreText}>{hero.scores.overall}/100</Text>
        </View>
      ) : null}
      {selected ? <View style={styles.selectedOverlay} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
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
  cellDragSource: {
    borderWidth: 2,
    borderColor: theme.accent.secondary,
    opacity: 0.92,
  },
  cellDropTarget: {
    borderWidth: 2,
    borderColor: theme.accent.primary,
    borderStyle: 'dashed',
  },
  cellDimmed: {
    opacity: 0.55,
  },
  image: {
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
  dragHint: {
    position: 'absolute',
    bottom: 28,
    left: 6,
    backgroundColor: 'rgba(10,10,10,0.65)',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  dragHintText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 9,
    color: theme.text.muted,
  },
  dropOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(201, 169, 110, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropOverlayText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: theme.text.primary,
    textAlign: 'center',
    paddingHorizontal: 4,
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
});
