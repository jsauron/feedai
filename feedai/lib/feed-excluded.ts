import type { FeedPhoto } from '@/stores/feedStore';

/** Photo hors grille (auto-exclue) tant que l’utilisateur ne l’a pas autorisée. */
export function isFeedExcluded(photo: FeedPhoto): boolean {
  return photo.feedExcluded === true && photo.feedAuthorized !== true;
}

export function isActiveInFeed(photo: FeedPhoto): boolean {
  return !isFeedExcluded(photo);
}

export function getActiveFeedPhotos(photos: FeedPhoto[]): FeedPhoto[] {
  return photos.filter(isActiveInFeed);
}

export function getExcludedFeedPhotos(photos: FeedPhoto[]): FeedPhoto[] {
  return photos.filter(isFeedExcluded);
}

export function markPhotoFeedExcluded(photo: FeedPhoto): FeedPhoto {
  return { ...photo, feedExcluded: true, feedAuthorized: false };
}

export function markPhotoFeedActive(photo: FeedPhoto): FeedPhoto {
  return { ...photo, feedExcluded: false, feedAuthorized: true };
}
