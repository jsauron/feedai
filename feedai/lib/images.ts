import * as ImageManipulator from 'expo-image-manipulator';

const MAX_EDGE = 1024;
const QUALITY = 0.68;

let idCounter = 0;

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

/** Identifiant unique — évite les collisions Date.now() en import rafale. */
export function makePhotoId(): string {
  idCounter += 1;
  const rand = Math.random().toString(36).slice(2, 11);
  return `${Date.now()}-${idCounter}-${rand}`;
}
