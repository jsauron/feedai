import type { FeedPhoto } from '@/stores/feedStore';

export function getOrderedPhotos(photos: FeedPhoto[], photoIds: string[]): FeedPhoto[] {
  const byId = new Map(photos.map((p) => [p.id, p]));
  return photoIds.map((id) => byId.get(id)).filter(Boolean) as FeedPhoto[];
}

export function formatPublicationOrder(photos: FeedPhoto[], photoIds: string[]): string {
  const ordered = getOrderedPhotos(photos, photoIds);
  const lines = ordered.map((photo, index) => {
    const score = photo.scores.overall;
    return `${index + 1}. Photo ${index + 1} — score ${score} (${photo.scores.category})`;
  });
  return [
    'Ordre de publication FeedAI',
    '─────────────────────────',
    ...lines,
    '',
    `Total : ${ordered.length} photo(s)`,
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
