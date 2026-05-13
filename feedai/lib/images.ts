import * as ImageManipulator from 'expo-image-manipulator';

const MAX_EDGE = 1200;
const QUALITY = 0.7;

export async function compressImage(uri: string): Promise<{ uri: string; width: number; height: number }> {
  const manipulated = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: MAX_EDGE } }],
    { compress: QUALITY, format: ImageManipulator.SaveFormat.JPEG },
  );

  return {
    uri: manipulated.uri,
    width: manipulated.width,
    height: manipulated.height,
  };
}

export function makePhotoId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
