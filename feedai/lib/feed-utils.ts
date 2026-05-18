import { isActiveInFeed } from '@/lib/feed-excluded';
import type { FeedPhoto, FeedSlot, FeedVariant } from '@/stores/feedStore';

/** Libellés des 3 variantes renvoyées par l’API (ordre fixe). */
export const FEED_VARIANT_LABELS = ['Éditorial', 'Variété', 'Chrono'] as const;

const BURST_MS = 15_000;
const SAME_MOMENT_MS = 3 * 60_000;

export function dedupeIds(ids: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function effectiveTakenAt(photo: FeedPhoto): number | undefined {
  if (photo.takenAt != null) return photo.takenAt;
  if (photo.importIndex != null) return photo.importIndex * BURST_MS;
  return undefined;
}

function shouldClusterPair(a: FeedPhoto, b: FeedPhoto): boolean {
  const adjImport =
    a.importIndex != null &&
    b.importIndex != null &&
    Math.abs(a.importIndex - b.importIndex) === 1;
  const ta = effectiveTakenAt(a);
  const tb = effectiveTakenAt(b);
  if (ta == null || tb == null) {
    return adjImport;
  }
  const dt = Math.abs(ta - tb);
  if (dt <= BURST_MS) return true;
  if (dt <= SAME_MOMENT_MS && adjImport) return true;
  return false;
}

/** Reconstruit les slots si l’API n’en a pas renvoyé (feeds legacy). */
export function inferSlotsFromPhotos(photos: FeedPhoto[]): FeedSlot[] {
  const active = photos.filter(isActiveInFeed);
  if (active.length === 0) return [];

  const sorted = [...active].sort((a, b) => {
    const ia = a.importIndex ?? 10_000;
    const ib = b.importIndex ?? 10_000;
    if (ia !== ib) return ia - ib;
    return (effectiveTakenAt(a) ?? 0) - (effectiveTakenAt(b) ?? 0);
  });

  const groups: FeedPhoto[][] = [];
  let current: FeedPhoto[] = [];

  for (const photo of sorted) {
    if (current.length === 0) {
      current = [photo];
      continue;
    }
    const prev = current[current.length - 1];
    if (shouldClusterPair(prev, photo)) {
      current.push(photo);
    } else {
      groups.push(current);
      current = [photo];
    }
  }
  if (current.length > 0) groups.push(current);

  return groups.map((group) => ({
    photoIds: group.map((p) => p.id),
    kind: group.length > 1 ? ('carousel' as const) : ('single' as const),
    reason: group.length > 1 ? 'Série galerie' : group[0].scores.reason,
  }));
}

export function normalizeVariantSlots(variant: FeedVariant, photos: FeedPhoto[]): FeedSlot[] {
  const knownIds = new Set(photos.filter(isActiveInFeed).map((p) => p.id));

  if (variant.slots?.length) {
    return variant.slots
      .map((slot) => {
        const photoIds = dedupeIds(slot.photoIds).filter((id) => knownIds.has(id));
        if (photoIds.length === 0) return null;
        return {
          ...slot,
          photoIds,
          kind: photoIds.length > 1 ? ('carousel' as const) : ('single' as const),
        };
      })
      .filter((slot): slot is FeedSlot => slot !== null);
  }
  const activePhotos = photos.filter(isActiveInFeed);
  const ordered =
    variant.photoIds.length > 0
      ? getOrderedPhotos(activePhotos, variant.photoIds)
      : activePhotos;
  return inferSlotsFromPhotos(ordered);
}

export function getVariantSlots(variant: FeedVariant, photos: FeedPhoto[]): FeedSlot[] {
  return normalizeVariantSlots(variant, photos);
}

export function getOrderedPhotos(photos: FeedPhoto[], photoIds: string[]): FeedPhoto[] {
  const byId = new Map(photos.map((p) => [p.id, p]));
  return dedupeIds(photoIds)
    .map((id) => byId.get(id))
    .filter(Boolean) as FeedPhoto[];
}

export function getPhotosForSlot(photos: FeedPhoto[], slot: FeedSlot): FeedPhoto[] {
  return getOrderedPhotos(photos, slot.photoIds);
}

export function formatPublicationOrder(photos: FeedPhoto[], variant: FeedVariant): string {
  const slots = getVariantSlots(variant, photos);
  const lines: string[] = [];

  slots.forEach((slot, index) => {
    const slotPhotos = getPhotosForSlot(photos, slot);
    if (slotPhotos.length === 0) return;

    if (slot.kind === 'carousel' && slotPhotos.length > 1) {
      const hero = slotPhotos[0];
      lines.push(
        `${index + 1}. Carrousel (${slotPhotos.length} photos) — score ${hero.scores.overall} — ${slot.reason ?? 'groupe IA'}`,
      );
      slotPhotos.forEach((photo, i) => {
        lines.push(`   ${index + 1}.${i + 1} ${photo.scores.category} — ${photo.scores.reason}`);
      });
    } else {
      const photo = slotPhotos[0];
      lines.push(
        `${index + 1}. Post unique — score ${photo.scores.overall} (${photo.scores.category}) — ${photo.scores.reason}`,
      );
    }
  });

  return [
    'Ordre de publication FeedAI Studio',
    '─────────────────────────',
    ...lines,
    '',
    `Total : ${slots.length} publication(s)`,
  ].join('\n');
}

export function swapPhotoIds(photoIds: string[], photoIdA: string, photoIdB: string): string[] {
  const indexA = photoIds.indexOf(photoIdA);
  const indexB = photoIds.indexOf(photoIdB);
  if (indexA < 0 || indexB < 0 || indexA === indexB) return photoIds;
  const next = [...photoIds];
  next[indexA] = photoIdB;
  next[indexB] = photoIdA;
  return next;
}
