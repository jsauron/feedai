import type { FeedPhoto } from '@/stores/feedStore';

/** Conserve légendes et choix utilisateur (exclue / autorisée) lors d’une ré-analyse. */
export function mergePreservedPhotoFlags(
  analyzed: FeedPhoto[],
  previous: FeedPhoto[],
): FeedPhoto[] {
  const byId = new Map(previous.map((p) => [p.id, p]));
  return analyzed.map((photo) => {
    const prev = byId.get(photo.id);
    if (!prev) return photo;
    const authorized = prev.feedAuthorized === true;
    return {
      ...photo,
      feedExcluded: authorized ? false : (photo.feedExcluded ?? prev.feedExcluded),
      feedAuthorized: authorized || photo.feedAuthorized,
      captions: prev.captions ?? photo.captions,
      hashtags: prev.hashtags ?? photo.hashtags,
      hashtagMode: prev.hashtagMode ?? photo.hashtagMode,
    };
  });
}
