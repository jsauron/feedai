import * as Clipboard from 'expo-clipboard';
import { Directory, File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';
import { Alert } from 'react-native';

import { formatPublicationOrder, getOrderedPhotos } from '@/lib/feed-utils';
import type { FeedPhoto } from '@/stores/feedStore';

async function readPhotoBytes(uri: string): Promise<Uint8Array> {
  const file = new File(uri);
  const buffer = await file.arrayBuffer();
  return new Uint8Array(buffer);
}

export async function copyPublicationOrder(photos: FeedPhoto[], photoIds: string[]): Promise<void> {
  const text = formatPublicationOrder(photos, photoIds);
  await Clipboard.setStringAsync(text);
}

export async function shareSinglePhoto(photo: FeedPhoto, index: number): Promise<void> {
  await shareForInstagram(photo, index);
}

export async function shareForInstagram(photo: FeedPhoto, index: number): Promise<void> {
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    Alert.alert('Partage indisponible', 'Le partage n’est pas supporté sur cet appareil.');
    return;
  }
  await Sharing.shareAsync(photo.uri, {
    mimeType: 'image/jpeg',
    dialogTitle: `Publier sur Instagram — photo ${index + 1}`,
    UTI: 'public.jpeg',
  });
}

export async function savePhotoToLibrary(photo: FeedPhoto): Promise<void> {
  const permission = await MediaLibrary.requestPermissionsAsync();
  if (!permission.granted) {
    Alert.alert('Accès refusé', 'Autorise l’accès à la photothèque pour enregistrer les images.');
    return;
  }
  await MediaLibrary.saveToLibraryAsync(photo.uri);
}

export async function exportFeedZip(
  photos: FeedPhoto[],
  photoIds: string[],
  feedId: string,
): Promise<void> {
  const ordered = getOrderedPhotos(photos, photoIds);
  if (ordered.length === 0) {
    Alert.alert('Rien à exporter', 'Ce feed ne contient aucune photo.');
    return;
  }

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    Alert.alert('Partage indisponible', 'Le partage n’est pas supporté sur cet appareil.');
    return;
  }

  const zip = new JSZip();
  for (let i = 0; i < ordered.length; i++) {
    const bytes = await readPhotoBytes(ordered[i].uri);
    zip.file(`feedai-${String(i + 1).padStart(2, '0')}.jpg`, bytes);
  }

  zip.file('ordre-publication.txt', formatPublicationOrder(photos, photoIds));

  const base64 = await zip.generateAsync({ type: 'base64' });
  const exportDir = new Directory(Paths.cache, 'feedai-exports');
  if (!exportDir.exists) {
    exportDir.create({ idempotent: true });
  }
  const zipFile = new File(exportDir, `feed-${feedId}.zip`);
  if (zipFile.exists) {
    zipFile.delete();
  }
  zipFile.write(base64, { encoding: 'base64' });

  await Sharing.shareAsync(zipFile.uri, {
    mimeType: 'application/zip',
    dialogTitle: 'Exporter le feed FeedAI',
  });
}

export async function saveAllToLibrary(photos: FeedPhoto[], photoIds: string[]): Promise<void> {
  const permission = await MediaLibrary.requestPermissionsAsync();
  if (!permission.granted) {
    Alert.alert('Accès refusé', 'Autorise l’accès à la photothèque pour enregistrer les images.');
    return;
  }
  const ordered = getOrderedPhotos(photos, photoIds);
  for (const photo of ordered) {
    await MediaLibrary.saveToLibraryAsync(photo.uri);
  }
}
