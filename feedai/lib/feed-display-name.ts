import type { GeneratedFeed } from '@/stores/feedStore';

const MAX_FEED_NAME_LENGTH = 48;

export function normalizeFeedName(raw: string): string {
  return raw.trim().slice(0, MAX_FEED_NAME_LENGTH);
}

/** Nom affiché : personnalisé, ou « Feed N » si index fourni. */
export function getFeedDisplayName(
  feed: Pick<GeneratedFeed, 'name'>,
  fallbackIndex?: number,
): string {
  const name = normalizeFeedName(feed.name ?? '');
  if (name) return name;
  if (fallbackIndex != null) return `Feed ${fallbackIndex}`;
  return 'Mon feed';
}
