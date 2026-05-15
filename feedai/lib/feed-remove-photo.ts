import type { FeedSlot, FeedVariant } from '@/stores/feedStore';

import { slotsToPhotoIds } from '@/lib/feed-carousel-merge';
import { dedupeIds } from '@/lib/feed-utils';

/** Retire une photo des slots et recalcule kind / photoIds. */
export function removePhotoFromSlots(slots: FeedSlot[], photoId: string): FeedSlot[] {
  const next: FeedSlot[] = [];
  for (const slot of slots) {
    const photoIds = slot.photoIds.filter((id) => id !== photoId);
    if (photoIds.length === 0) continue;
    next.push({
      photoIds,
      kind: photoIds.length > 1 ? 'carousel' : 'single',
      reason: slot.reason,
    });
  }
  return next;
}

export function applyPhotoRemovalToVariant(
  variant: FeedVariant,
  photoId: string,
): FeedVariant {
  const slots = removePhotoFromSlots(variant.slots, photoId);
  return {
    ...variant,
    slots,
    photoIds: slotsToPhotoIds(slots),
  };
}

export function countPhotosInSlots(slots: FeedSlot[]): number {
  return dedupeIds(slots.flatMap((s) => s.photoIds)).length;
}
