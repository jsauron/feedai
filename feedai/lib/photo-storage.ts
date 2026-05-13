import { Directory, File, Paths } from 'expo-file-system';

const PHOTO_DIR_NAME = 'feedai-photos';

export async function makePhotoId(): Promise<string> {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function makePhotoIdSync(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Copie une image vers le stockage persistant de l'app (survit aux redémarrages). */
export async function persistPhotoUri(uri: string, id: string): Promise<string> {
  const dir = new Directory(Paths.document, PHOTO_DIR_NAME);
  if (!dir.exists) {
    dir.create({ idempotent: true });
  }
  const dest = new File(dir, `${id}.jpg`);
  if (dest.exists) {
    dest.delete();
  }
  const src = new File(uri);
  src.copy(dest);
  return dest.uri;
}

export async function persistFeedPhotos<T extends { id: string; uri: string }>(
  photos: T[],
): Promise<T[]> {
  return Promise.all(
    photos.map(async (photo) => ({
      ...photo,
      uri: await persistPhotoUri(photo.uri, photo.id),
    })),
  );
}
