import { Directory, File, Paths } from 'expo-file-system';

import { decodeBase64ToBytes } from '@/lib/file-bytes';

const GRADED_DIR = 'feedai-graded';

export async function saveGradedImageBase64(base64: string, id: string): Promise<string> {
  const dir = new Directory(Paths.document, GRADED_DIR);
  if (!dir.exists) {
    dir.create({ idempotent: true });
  }
  const dest = new File(dir, `${id}.jpg`);
  if (dest.exists) {
    dest.delete();
  }
  dest.create({ overwrite: true });
  // API native Expo : un seul argument (Uint8Array), pas d'options encoding.
  dest.write(decodeBase64ToBytes(base64));
  return dest.uri;
}

export async function saveGradedImageUrl(url: string, id: string): Promise<string> {
  const dir = new Directory(Paths.document, GRADED_DIR);
  if (!dir.exists) {
    dir.create({ idempotent: true });
  }
  const dest = new File(dir, `${id}.jpg`);
  if (dest.exists) {
    dest.delete();
  }
  const downloaded = await File.downloadFileAsync(url, dest, { idempotent: true });
  return downloaded.uri;
}
