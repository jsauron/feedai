import type { FeedPhoto } from '@/stores/feedStore';

import { markPhotoFeedExcluded } from '@/lib/feed-excluded';

/** Exclure seulement les photos vraiment inutilisables (pas les « moins belles »). */
export function isHardReject(scores: FeedPhoto['scores']): boolean {
  if (scores.overall < 28) return true;
  if (scores.sharpness < 32 && scores.overall < 38) return true;
  if (scores.reject && scores.overall < 34) return true;
  return false;
}

/**
 * Sépare photos actives (grille) et exclues (fin de feed, style appliqué).
 * Le flag reject sert au classement, pas à supprimer la moitié des photos.
 */
export function selectPhotosForFeed(all: FeedPhoto[]): {
  active: FeedPhoto[];
  excluded: FeedPhoto[];
  imported: number;
  kept: number;
  excludedCount: number;
} {
  const byId = new Map<string, FeedPhoto>();
  for (const photo of all) {
    if (!byId.has(photo.id)) byId.set(photo.id, photo);
  }
  const unique = [...byId.values()];
  const imported = unique.length;

  let kept = unique.filter((p) => !isHardReject(p.scores));

  const minKeep = Math.max(3, Math.ceil(imported * 0.9));
  if (kept.length < minKeep) {
    const sorted = [...unique].sort((a, b) => b.scores.overall - a.scores.overall);
    kept = sorted.slice(0, Math.min(imported, minKeep));
  }

  const keptIds = new Set(kept.map((p) => p.id));
  const excludedRaw = unique.filter((p) => !keptIds.has(p.id));

  const active = kept.map((p) => ({ ...p, feedExcluded: false, feedAuthorized: true }));
  const excluded = excludedRaw.map((p) => markPhotoFeedExcluded(p));

  return {
    active,
    excluded,
    imported,
    kept: active.length,
    excludedCount: excluded.length,
  };
}
