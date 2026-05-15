import { Directory, File, Paths } from 'expo-file-system';

import type { FeedPhoto } from '@/stores/feedStore';
import type { ImportedPhoto } from '@/stores/photoStore';

const PHOTOS_DIR = 'feedai-photos';
const ORIGINALS_DIR = 'feedai-originals';
const GRADED_DIR = 'feedai-graded';

function fileExists(uri: string): boolean {
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}

function documentPhotoUri(dirName: string, id: string): string {
  const dir = new Directory(Paths.document, dirName);
  return new File(dir, `${id}.jpg`).uri;
}

/**
 * Source avant retouche pour une ré-analyse — jamais la version déjà gradée si une originale existe.
 */
export async function resolveRegradeSourceUri(photo: FeedPhoto): Promise<string> {
  if (photo.originalUri && fileExists(photo.originalUri)) {
    return photo.originalUri;
  }

  const fromPhotos = documentPhotoUri(PHOTOS_DIR, photo.id);
  if (fileExists(fromPhotos)) {
    return fromPhotos;
  }

  if (photo.uri && !photo.uri.includes(GRADED_DIR) && fileExists(photo.uri)) {
    return photo.uri;
  }

  return photo.uri;
}

export async function feedPhotosToImported(photos: FeedPhoto[]): Promise<ImportedPhoto[]> {
  const out: ImportedPhoto[] = [];
  for (let index = 0; index < photos.length; index++) {
    const p = photos[index];
    const sourceUri = await resolveRegradeSourceUri(p);
    out.push({
      id: p.id,
      uri: sourceUri,
      width: p.width,
      height: p.height,
      takenAt: p.takenAt,
      latitude: p.latitude,
      longitude: p.longitude,
      importIndex: p.importIndex ?? index,
      originalUri: p.originalUri ?? (sourceUri.includes(GRADED_DIR) ? undefined : sourceUri),
    });
  }
  return out;
}
