import { Directory, File, Paths } from 'expo-file-system';

const PHOTO_DIR_NAME = 'feedai-photos';
const PERSISTED_MARKERS = [PHOTO_DIR_NAME, 'feedai-graded', 'feedai-originals'] as const;

export function isPersistedPhotoUri(uri: string): boolean {
  return PERSISTED_MARKERS.some((marker) => uri.includes(marker));
}

/** Copie une image vers le stockage persistant de l'app (survit aux redémarrages). */
export async function persistPhotoUri(uri: string, id: string): Promise<string> {
  const dir = new Directory(Paths.document, PHOTO_DIR_NAME);
  if (!dir.exists) {
    dir.create({ idempotent: true });
  }
  const dest = new File(dir, `${id}.jpg`);
  if (dest.exists) {
    return dest.uri;
  }
  const src = new File(uri);
  src.copy(dest);
  return dest.uri;
}

export async function persistFeedPhotos<T extends { id: string; uri: string }>(
  photos: T[],
  onProgress?: (current: number, total: number) => void,
): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < photos.length; i++) {
    const photo = photos[i];
    onProgress?.(i + 1, photos.length);
    if (isPersistedPhotoUri(photo.uri)) {
      out.push(photo);
      continue;
    }
    out.push({
      ...photo,
      uri: await persistPhotoUri(photo.uri, photo.id),
    });
  }
  return out;
}
