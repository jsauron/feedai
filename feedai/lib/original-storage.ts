import { Directory, File, Paths } from 'expo-file-system';

const ORIGINAL_DIR = 'feedai-originals';

/** Conserve l'image avant color grading pour le comparatif press & hold. */
export async function persistOriginalPhotoUri(uri: string, id: string): Promise<string> {
  if (uri.includes(ORIGINAL_DIR)) {
    return uri;
  }
  const dir = new Directory(Paths.document, ORIGINAL_DIR);
  if (!dir.exists) {
    dir.create({ idempotent: true });
  }
  const dest = new File(dir, `${id}.jpg`);
  if (dest.exists) {
    return dest.uri;
  }
  const src = new File(uri);
  if (!src.exists) {
    return uri;
  }
  src.copy(dest);
  return dest.uri;
}

export function hasOriginalVersion(photo: { uri: string; originalUri?: string }): boolean {
  return Boolean(photo.originalUri && photo.originalUri !== photo.uri);
}
