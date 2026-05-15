import type { FeedPhoto } from '@/stores/feedStore';

/** Exclure seulement les photos vraiment inutilisables (pas les « moins belles »). */
export function isHardReject(scores: FeedPhoto['scores']): boolean {
  if (scores.overall < 28) return true;
  if (scores.sharpness < 32 && scores.overall < 38) return true;
  if (scores.reject && scores.overall < 34) return true;
  return false;
}

/**
 * Retient l’essentiel de l’import : le flag reject sert au classement du feed,
 * pas à supprimer la moitié des photos.
 */
export function selectPhotosForFeed(all: FeedPhoto[]): {
  photos: FeedPhoto[];
  imported: number;
  kept: number;
  excluded: number;
} {
  const byId = new Map<string, FeedPhoto>();
  for (const photo of all) {
    if (!byId.has(photo.id)) byId.set(photo.id, photo);
  }
  const unique = [...byId.values()];
  const imported = unique.length;

  const catastrophic = unique.filter((p) => isHardReject(p.scores));
  let kept = unique.filter((p) => !isHardReject(p.scores));

  const minKeep = Math.max(3, Math.ceil(imported * 0.9));
  if (kept.length < minKeep) {
    const sorted = [...unique].sort((a, b) => b.scores.overall - a.scores.overall);
    kept = sorted.slice(0, Math.min(imported, minKeep));
  }

  return {
    photos: kept,
    imported,
    kept: kept.length,
    excluded: imported - kept.length,
  };
}
