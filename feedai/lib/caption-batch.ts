import type { CaptionCategory, CaptionTone } from '@/constants/captions';
import type { HashtagMode } from '@/constants/hashtags';
import { fetchPhotoCaptions, fetchPhotoHashtags } from '@/lib/api';
import { ensureCaptionsWithEmoji } from '@/lib/caption-emoji';
import { getPhotosForSlot } from '@/lib/feed-utils';
import { generateLocalCaptions } from '@/lib/local-captions';
import type { AppLanguage } from '@/lib/language';
import type { FeedPhoto, FeedSlot } from '@/stores/feedStore';

const HASHTAG_BATCH_SIZE = 3;

export type CaptionBatchTarget = {
  hero: FeedPhoto;
  applyToPhotoIds: string[];
  slotIndex: number;
  slotKind: FeedSlot['kind'];
};

export function buildCaptionBatchTargets(
  slots: FeedSlot[],
  photos: FeedPhoto[],
): CaptionBatchTarget[] {
  const targets: CaptionBatchTarget[] = [];

  for (let slotIndex = 0; slotIndex < slots.length; slotIndex += 1) {
    const slot = slots[slotIndex];
    const slotPhotos = getPhotosForSlot(photos, slot);
    const hero = slotPhotos[0];
    if (!hero) continue;

    const hasCaptions =
      slot.kind === 'carousel'
        ? Boolean(hero.captions?.length)
        : slotPhotos.every((p) => p.captions?.length);

    if (hasCaptions) continue;

    targets.push({
      hero,
      applyToPhotoIds:
        slot.kind === 'carousel' ? slot.photoIds : [hero.id],
      slotIndex,
      slotKind: slot.kind,
    });
  }

  return targets;
}

export type CaptionBatchProgress = {
  done: number;
  total: number;
  currentLabel?: string;
};

export type CaptionBatchResult = {
  captions: Map<string, string[]>;
  hashtags: Map<string, string[]>;
  hashtagMode: HashtagMode;
};

/** Génère les légendes manquantes (1 appel par publication / carrousel). */
export async function generateMissingCaptionsForFeed(params: {
  slots: FeedSlot[];
  photos: FeedPhoto[];
  styleId: string;
  styleName: string;
  artisticDirection?: string;
  tone: CaptionTone;
  captionCategory: CaptionCategory;
  hashtagMode?: HashtagMode;
  language: AppLanguage;
  /** Réservé aux régénérations explicites : le batch rapide utilise la banque locale embarquée. */
  forceAi?: boolean;
  onProgress?: (p: CaptionBatchProgress) => void;
}): Promise<CaptionBatchResult> {
  const targets = buildCaptionBatchTargets(params.slots, params.photos);
  const captionPatches = new Map<string, string[]>();
  const hashtagPatches = new Map<string, string[]>();
  const hashtagMode = params.hashtagMode ?? 'none';
  const total = targets.length;

  if (total === 0) {
    return { captions: captionPatches, hashtags: hashtagPatches, hashtagMode };
  }

  let done = 0;

  const runOne = async (target: CaptionBatchTarget) => {
    params.onProgress?.({
      done,
      total,
      currentLabel: target.hero.scores.category,
    });
    const rawCaptions = params.forceAi
      ? await fetchPhotoCaptions({
          uri: target.hero.uri,
          styleId: params.styleId,
          styleName: params.styleName,
          artisticDirection: params.artisticDirection,
          category: target.hero.scores.category,
          scoreReason: target.hero.scores.reason,
          tone: params.tone,
          captionCategory: params.captionCategory,
          slotIndex: target.slotIndex,
          slotKind: target.slotKind,
          forceAi: true,
        })
      : generateLocalCaptions({
          language: params.language,
          styleId: params.styleId,
          category: target.hero.scores.category,
          scoreReason: target.hero.scores.reason,
          tone: params.tone,
          captionCategory: params.captionCategory,
          slotIndex: target.slotIndex,
          slotKind: target.slotKind,
        });

    const captions = ensureCaptionsWithEmoji(
      rawCaptions,
      target.hero.scores.category,
      params.captionCategory,
    );
    for (const pid of target.applyToPhotoIds) {
      captionPatches.set(pid, captions);
    }

    if (hashtagMode !== 'none') {
      const tags = await fetchPhotoHashtags({
        styleId: params.styleId,
        category: target.hero.scores.category,
        artisticDirection: params.artisticDirection,
        mode: hashtagMode,
      });
      for (const pid of target.applyToPhotoIds) {
        hashtagPatches.set(pid, tags);
      }
    }

    done += 1;
    params.onProgress?.({ done, total });
  };

  for (let i = 0; i < targets.length; i += HASHTAG_BATCH_SIZE) {
    const chunk = targets.slice(i, i + HASHTAG_BATCH_SIZE);
    await Promise.all(chunk.map((t) => runOne(t)));
  }

  return { captions: captionPatches, hashtags: hashtagPatches, hashtagMode };
}

export function countSlotsMissingCaptions(slots: FeedSlot[], photos: FeedPhoto[]): number {
  return buildCaptionBatchTargets(slots, photos).length;
}
