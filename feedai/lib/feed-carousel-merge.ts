import type { FeedSlot } from '@/stores/feedStore';

export const INSTAGRAM_CAROUSEL_MAX = 10;

export function slotsToPhotoIds(slots: FeedSlot[]): string[] {
  return slots.flatMap((slot) => slot.photoIds);
}

/** Une publication = un seul post (pas un carrousel existant). */
export function canDragSlotForCarouselMerge(slot: FeedSlot): boolean {
  return slot.photoIds.length === 1;
}

export function reorderSlotsArray(
  slots: FeedSlot[],
  fromIndex: number,
  toIndex: number,
): FeedSlot[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return slots;
  if (fromIndex >= slots.length || toIndex >= slots.length) return slots;
  const next = [...slots];
  const [moved] = next.splice(fromIndex, 1);
  if (!moved) return slots;
  next.splice(toIndex, 0, moved);
  return next;
}

/** Zone centrale d’une case : fusion carrousel ; bords : réordonnancement. */
export function isDropCenteredOnCell(
  localX: number,
  localY: number,
  cellWidth: number,
  cellHeight: number,
): boolean {
  if (cellWidth <= 0 || cellHeight <= 0) return true;
  const relX = localX / cellWidth;
  const relY = localY / cellHeight;
  return relX >= 0.28 && relX <= 0.72 && relY >= 0.28 && relY <= 0.72;
}

export function isValidCarouselDropTarget(
  slots: FeedSlot[],
  sourceSlotIndex: number,
  targetSlotIndex: number,
): boolean {
  if (sourceSlotIndex === targetSlotIndex) return false;
  const source = slots[sourceSlotIndex];
  const target = slots[targetSlotIndex];
  if (!source || !target) return false;
  if (!canDragSlotForCarouselMerge(source)) return false;
  const draggedId = source.photoIds[0];
  if (target.photoIds.includes(draggedId)) return false;
  if (target.photoIds.length >= INSTAGRAM_CAROUSEL_MAX) return false;
  return true;
}

export type CarouselMergeResult =
  | { ok: true; slots: FeedSlot[] }
  | { ok: false; message: string };

/**
 * - Source : post unique uniquement (pas un carrousel).
 * - Cible single : fusion en nouveau carrousel (cible puis source).
 * - Cible carrousel : ajout en fin du carrousel.
 */
export function mergeSlotsIntoCarousel(
  slots: FeedSlot[],
  sourceSlotIndex: number,
  targetSlotIndex: number,
): CarouselMergeResult {
  if (sourceSlotIndex === targetSlotIndex) {
    return { ok: false, message: 'Choisis une autre publication.' };
  }

  const source = slots[sourceSlotIndex];
  const target = slots[targetSlotIndex];
  if (!source || !target) {
    return { ok: false, message: 'Publication introuvable.' };
  }

  if (!canDragSlotForCarouselMerge(source)) {
    return {
      ok: false,
      message: 'Un carrousel ne peut pas être déplacé. Glisse une photo seule.',
    };
  }

  const draggedId = source.photoIds[0];
  if (target.photoIds.includes(draggedId)) {
    return { ok: false, message: 'Cette photo est déjà dans ce carrousel.' };
  }

  if (target.photoIds.length >= INSTAGRAM_CAROUSEL_MAX) {
    return {
      ok: false,
      message: `Maximum ${INSTAGRAM_CAROUSEL_MAX} photos par carrousel (Instagram).`,
    };
  }

  const isTargetCarousel = target.kind === 'carousel' || target.photoIds.length > 1;

  if (isTargetCarousel) {
    const next = slots
      .map((slot, index) => {
        if (index === targetSlotIndex) {
          return {
            ...slot,
            kind: 'carousel' as const,
            photoIds: [...slot.photoIds, draggedId],
            reason: slot.reason ?? 'Carrousel — ajout manuel',
          };
        }
        return slot;
      })
      .filter((_, index) => index !== sourceSlotIndex);
    return { ok: true, slots: next };
  }

  const targetId = target.photoIds[0];
  const carouselSlot: FeedSlot = {
    kind: 'carousel',
    photoIds: [targetId, draggedId],
    reason: 'Carrousel — fusion manuelle',
  };

  const withoutSource = slots.filter((_, index) => index !== sourceSlotIndex);
  const targetIndexAfterRemoval =
    sourceSlotIndex < targetSlotIndex ? targetSlotIndex - 1 : targetSlotIndex;

  const next = withoutSource.map((slot, index) =>
    index === targetIndexAfterRemoval ? carouselSlot : slot,
  );

  return { ok: true, slots: next };
}
