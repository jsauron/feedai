import * as Clipboard from 'expo-clipboard';
import { Alert } from 'react-native';

import { saveSlotPhotosToLibrary, shareForInstagram, shareSlotPhotos } from '@/lib/export';
import { getPhotosForSlot } from '@/lib/feed-utils';
import { joinCaptionAndHashtags } from '@/lib/hashtag-format';
import type { FeedPhoto, FeedSlot } from '@/stores/feedStore';

export type OpenInInstagramResult = {
  captionCopied: boolean;
  savedCount: number;
  isCarousel: boolean;
};

function carouselPrepMessage(savedCount: number, captionCopied: boolean): string {
  const lines = [
    captionCopied
      ? 'Légende copiée dans le presse-papiers — colle-la dans Instagram.'
      : 'Génère une légende depuis la publication dans ton feed pour la copier automatiquement.',
    '',
    `${savedCount} photo${savedCount > 1 ? 's' : ''} enregistrée${savedCount > 1 ? 's' : ''} dans la galerie.`,
    'Dans Instagram : Nouvelle publication → Carrousel → sélectionne les images dans l’ordre (du plus ancien au plus récent dans ta série).',
    '',
    'Tu peux aussi utiliser la feuille de partage ci-dessous, une image à la fois, dans le même brouillon.',
  ];
  return lines.join('\n');
}

function singlePostHint(captionCopied: boolean): string {
  if (captionCopied) {
    return 'Légende copiée — colle-la dans Instagram après avoir choisi la photo, puis appuie sur Publier.';
  }
  return 'Choisis Instagram dans la feuille de partage, ajoute ta légende, puis publie.';
}

async function confirmCarouselPrep(savedCount: number, captionCopied: boolean): Promise<void> {
  return new Promise((resolve) => {
    Alert.alert('Préparer le carrousel', carouselPrepMessage(savedCount, captionCopied), [
      { text: 'Continuer', onPress: () => resolve() },
    ]);
  });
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
    }
  }

  if (isCarousel) {
    await shareSlotPhotos(photos, slot, slotIndex);
  } else {
    const photo = getPhotosForSlot(photos, slot)[0];
    if (!photo) throw new Error('Photo introuvable.');
    await shareForInstagram(photo, slotIndex);
    Alert.alert('Ouvrir dans Instagram', singlePostHint(captionCopied));
  }

  return { captionCopied, savedCount, isCarousel };
}

export async function openPhotoInInstagram(photo: FeedPhoto, index: number): Promise<boolean> {
  const captionCopied = await copyPhotoCaption(photo);
  await shareForInstagram(photo, index);
  if (!captionCopied) {
    Alert.alert('Ouvrir dans Instagram', singlePostHint(false));
  }
  return captionCopied;
}
