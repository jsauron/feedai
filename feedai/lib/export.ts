import * as Clipboard from 'expo-clipboard';
import { Directory, File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';
import { Alert } from 'react-native';

import { decodeBase64ToBytes } from '@/lib/file-bytes';
import { prepareUriForInstagramFeed } from '@/lib/instagram-format';
import {
  formatPublicationOrder,
  getPhotosForSlot,
  getVariantSlots,
} from '@/lib/feed-utils';
import type { FeedPhoto, FeedSlot, FeedVariant } from '@/stores/feedStore';

export type ExportOptions = {
  /** Préfixe / marque FeedAI sur les noms de fichiers exportés (ZIP, etc.). */
  includeWatermark?: boolean;
};

const FEEDAI_EXPORT_ALBUM = 'FeedAI Studio';

async function readPhotoBytes(uri: string): Promise<Uint8Array> {
  const file = new File(uri);
  if (!file.exists) {
    throw new Error('Fichier image introuvable sur l’appareil.');
  }
  const buffer = await file.arrayBuffer();
  return new Uint8Array(buffer);
}

async function assertShareableUri(uri: string): Promise<string> {
  const file = new File(uri);
  if (!file.exists) {
    throw new Error('Image introuvable. Réexporte le feed ou relance l’analyse.');
  }
  return uri;
}

async function instagramReadyUri(uri: string): Promise<string> {
  const ok = await assertShareableUri(uri);
  return prepareUriForInstagramFeed(ok);
}

export async function copyPublicationOrder(photos: FeedPhoto[], variant: FeedVariant): Promise<void> {
  const text = formatPublicationOrder(photos, variant);
  await Clipboard.setStringAsync(text);
}

export async function shareSinglePhoto(photo: FeedPhoto, index: number): Promise<void> {
  const { openPhotoInInstagram } = await import('@/lib/instagram-publish');
  await openPhotoInInstagram(photo, index);
}

export async function shareForInstagram(photo: FeedPhoto, index: number): Promise<void> {
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Le partage n’est pas disponible sur cet appareil.');
  }
  const uri = await instagramReadyUri(photo.uri);
  await Sharing.shareAsync(uri, {
    mimeType: 'image/jpeg',
    dialogTitle: `Ouvrir dans Instagram — publication ${index + 1}`,
    UTI: 'public.jpeg',
  });
}

/** Enregistre toutes les images d’une publication (carrousel) dans la photothèque. */
export async function saveSlotPhotosToLibrary(
  photos: FeedPhoto[],
  slot: FeedSlot,
): Promise<number> {
  const permission = await MediaLibrary.requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Autorise l’accès à la photothèque pour enregistrer les images.');
  }
  const slotPhotos = getPhotosForSlot(photos, slot);
  const assets: MediaLibrary.Asset[] = [];
  for (const photo of slotPhotos) {
    const asset = await MediaLibrary.createAssetAsync(await instagramReadyUri(photo.uri));
    assets.push(asset);
  }
  if (assets.length > 0) {
    const existingAlbum = await MediaLibrary.getAlbumAsync(FEEDAI_EXPORT_ALBUM);
    if (existingAlbum) {
      await MediaLibrary.addAssetsToAlbumAsync(assets, existingAlbum, false);
    } else {
      const [first, ...rest] = assets;
      await MediaLibrary.createAlbumAsync(FEEDAI_EXPORT_ALBUM, first, false);
      if (rest.length > 0) {
        const album = await MediaLibrary.getAlbumAsync(FEEDAI_EXPORT_ALBUM);
        if (album) {
          await MediaLibrary.addAssetsToAlbumAsync(rest, album, false);
        }
      }
    }
  }
  return slotPhotos.length;
}

/** Partage toutes les images d’un carrousel (une par une via la feuille de partage). */
export async function shareSlotPhotos(
  photos: FeedPhoto[],
  slot: FeedSlot,
  slotIndex: number,
): Promise<void> {
  const slotPhotos = getPhotosForSlot(photos, slot);
  if (slotPhotos.length === 0) {
    throw new Error('Aucune photo dans cette publication.');
  }
  for (let i = 0; i < slotPhotos.length; i++) {
    await shareForInstagram(slotPhotos[i], slotIndex);
  }
}

export async function savePhotoToLibrary(photo: FeedPhoto): Promise<void> {
  const permission = await MediaLibrary.requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Autorise l’accès à la photothèque pour enregistrer les images.');
  }
  await MediaLibrary.saveToLibraryAsync(await instagramReadyUri(photo.uri));
}

function exportFileName(slotIndex: number, photoIndex: number, multi: boolean, includeWatermark: boolean): string {
  const prefix = String(slotIndex + 1).padStart(2, '0');
  const suffix = multi ? `-${photoIndex + 1}` : '';
  const base = `${prefix}${suffix}.jpg`;
  return includeWatermark ? `feedai-${base}` : base;
}

export async function exportFeedZip(
  photos: FeedPhoto[],
  variant: FeedVariant,
  feedId: string,
  options: ExportOptions = {},
): Promise<void> {
  const includeWatermark = options.includeWatermark !== false;
  const slots = getVariantSlots(variant, photos);
  const fileEntries: { name: string; uri: string }[] = [];

  slots.forEach((slot, slotIndex) => {
    const slotPhotos = getPhotosForSlot(photos, slot);
    slotPhotos.forEach((photo, photoIndex) => {
      fileEntries.push({
        name: exportFileName(slotIndex, photoIndex, slotPhotos.length > 1, includeWatermark),
        uri: photo.uri,
      });
    });
  });

  if (fileEntries.length === 0) {
    throw new Error('Ce feed ne contient aucune photo.');
  }

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Le partage n’est pas disponible sur cet appareil.');
  }

  const zip = new JSZip();
  for (const entry of fileEntries) {
    const exportUri = await instagramReadyUri(entry.uri);
    const bytes = await readPhotoBytes(exportUri);
    zip.file(entry.name, bytes);
  }

  zip.file('ordre-publication.txt', formatPublicationOrder(photos, variant));

  const base64 = await zip.generateAsync({ type: 'base64' });
  const exportDir = new Directory(Paths.cache, 'feedai-exports');
  if (!exportDir.exists) {
    exportDir.create({ idempotent: true });
  }
  const zipFile = new File(exportDir, `feed-${feedId}.zip`);
  if (zipFile.exists) {
    zipFile.delete();
  }
  zipFile.create({ overwrite: true });
  zipFile.write(decodeBase64ToBytes(base64));

  await Sharing.shareAsync(zipFile.uri, {
    mimeType: 'application/zip',
    dialogTitle: 'Exporter le feed FeedAI Studio',
  });
}

export async function saveAllToLibrary(photos: FeedPhoto[], variant: FeedVariant): Promise<void> {
  const permission = await MediaLibrary.requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Autorise l’accès à la photothèque pour enregistrer les images.');
  }
  const slots = getVariantSlots(variant, photos);
  for (const slot of slots) {
    for (const photo of getPhotosForSlot(photos, slot)) {
      await MediaLibrary.saveToLibraryAsync(await instagramReadyUri(photo.uri));
    }
  }
}
