import * as ImageManipulator from 'expo-image-manipulator';

import {
  INSTAGRAM_EXPORT_HEIGHT,
  INSTAGRAM_EXPORT_WIDTH,
  INSTAGRAM_FEED_ASPECT_WIDTH_OVER_HEIGHT,
} from '@/constants/instagram';

type Size = { width: number; height: number };

async function readImageSize(uri: string): Promise<Size> {
  const probe = await ImageManipulator.manipulateAsync(uri, [], {
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return { width: probe.width, height: probe.height };
}

/** Recadre au centre en 4:5 puis redimensionne en 1080×1350 (export / partage Instagram). */
export async function prepareUriForInstagramFeed(uri: string): Promise<string> {
  const { width: w, height: h } = await readImageSize(uri);
  if (w < 2 || h < 2) {
    return uri;
  }

  const targetAspect = INSTAGRAM_FEED_ASPECT_WIDTH_OVER_HEIGHT;
  const currentAspect = w / h;

  let cropW: number;
  let cropH: number;
  let originX: number;
  let originY: number;

  if (currentAspect > targetAspect) {
    cropH = h;
    cropW = Math.round(h * targetAspect);
    originX = Math.round((w - cropW) / 2);
    originY = 0;
  } else {
    cropW = w;
    cropH = Math.round(w / targetAspect);
    originX = 0;
    originY = Math.round((h - cropH) / 2);
  }

  const cropped = await ImageManipulator.manipulateAsync(
    uri,
    [
      {
        crop: {
          originX: Math.max(0, originX),
          originY: Math.max(0, originY),
          width: Math.min(cropW, w),
          height: Math.min(cropH, h),
        },
      },
      { resize: { width: INSTAGRAM_EXPORT_WIDTH, height: INSTAGRAM_EXPORT_HEIGHT } },
    ],
    { compress: 0.92, format: ImageManipulator.SaveFormat.JPEG },
  );

  return cropped.uri;
}
