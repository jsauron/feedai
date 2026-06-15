import * as Clipboard from 'expo-clipboard';
import { Alert, Linking } from 'react-native';

import { saveSlotPhotosToLibrary, shareForInstagram } from '@/lib/export';
import { getPhotosForSlot } from '@/lib/feed-utils';
import { joinCaptionAndHashtags } from '@/lib/hashtag-format';
import { translate, useLanguageStore, type TranslationKey } from '@/lib/language';
import type { FeedPhoto, FeedSlot } from '@/stores/feedStore';

export type OpenInInstagramResult = {
  captionCopied: boolean;
  savedCount: number;
  isCarousel: boolean;
};

function t(key: TranslationKey, params?: Record<string, string | number | boolean>): string {
  return translate(useLanguageStore.getState().language, key, params);
}

function carouselPrepMessage(savedCount: number, captionCopied: boolean): string {
  const lines = [
    captionCopied
      ? t('instagram_carouselCaptionCopied')
      : t('instagram_carouselNoCaption'),
    '',
    t('instagram_carouselSaved', {
      count: savedCount,
      plural: savedCount > 1 ? 's' : '',
    }),
    t('instagram_carouselInstructions'),
    '',
    t('instagram_carouselShareHint'),
  ];
  return lines.join('\n');
}

function singlePostHint(captionCopied: boolean): string {
  if (captionCopied) {
    return t('instagram_singleCopiedHint');
  }
  return t('instagram_singleNoCaptionHint');
}

async function confirmCarouselPrep(savedCount: number, captionCopied: boolean): Promise<void> {
  return new Promise((resolve) => {
    Alert.alert(t('instagram_carouselTitle'), carouselPrepMessage(savedCount, captionCopied), [
      { text: t('common_continue'), onPress: () => resolve() },
    ]);
  });
}

async function confirmSingleShare(captionCopied: boolean): Promise<void> {
  return new Promise((resolve) => {
    Alert.alert(t('instagram_openTitle'), singlePostHint(captionCopied), [
      { text: t('common_continue'), onPress: () => resolve() },
    ]);
  });
}

async function openInstagramApp(): Promise<void> {
  try {
    await Linking.openURL('instagram://app');
  } catch {
    await Linking.openURL('https://www.instagram.com/');
  }
}

/** Copie la 1ʳᵉ légende (+ hashtags) de la publication. */
export async function copyPublicationCaption(
  photos: FeedPhoto[],
  slot: FeedSlot,
  captionIndex = 0,
): Promise<boolean> {
  const slotPhotos = getPhotosForSlot(photos, slot);
  const hero = slotPhotos[0];
  if (!hero?.captions?.length) return false;

  const text = hero.captions[Math.min(captionIndex, hero.captions.length - 1)];
  const payload = joinCaptionAndHashtags(text, hero.hashtags ?? []);
  await Clipboard.setStringAsync(payload);
  return true;
}

/** Copie la légende d’une photo seule (export). */
export async function copyPhotoCaption(photo: FeedPhoto, captionIndex = 0): Promise<boolean> {
  if (!photo.captions?.length) return false;
  const text = photo.captions[Math.min(captionIndex, photo.captions.length - 1)];
  const payload = joinCaptionAndHashtags(text, photo.hashtags ?? []);
  await Clipboard.setStringAsync(payload);
  return true;
}

/**
 * Option A : légende → galerie (carrousel) → feuille de partage Instagram.
 * La publication finale reste manuelle dans l’app Instagram.
 */
export async function openPublicationInInstagram(
  photos: FeedPhoto[],
  slot: FeedSlot,
  slotIndex: number,
): Promise<OpenInInstagramResult> {
  const isCarousel = slot.kind === 'carousel' && slot.photoIds.length > 1;
  const captionCopied = await copyPublicationCaption(photos, slot);

  let savedCount = 0;
  if (isCarousel) {
    savedCount = await saveSlotPhotosToLibrary(photos, slot);
    if (savedCount > 0) {
      await confirmCarouselPrep(savedCount, captionCopied);
      await openInstagramApp();
    }
  }

  if (!isCarousel) {
    const photo = getPhotosForSlot(photos, slot)[0];
    if (!photo) throw new Error('Photo introuvable.');
    await confirmSingleShare(captionCopied);
    await shareForInstagram(photo, slotIndex);
  }

  return { captionCopied, savedCount, isCarousel };
}

export async function openPhotoInInstagram(photo: FeedPhoto, index: number): Promise<boolean> {
  const captionCopied = await copyPhotoCaption(photo);
  await confirmSingleShare(captionCopied);
  await shareForInstagram(photo, index);
  return captionCopied;
}
