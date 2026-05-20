import * as ImageManipulator from 'expo-image-manipulator';

import { NO_STYLE_ID } from '@/constants/styles';
import { previewGrade } from '@/lib/api';
import { saveGradedImageBase64 } from '@/lib/graded-storage';

const MAX_MEMORY_PREVIEWS = 24;
const MAX_MEMORY_THUMBS = 8;
const memoryCache = new Map<string, string>();
const inFlight = new Map<string, Promise<string>>();
const thumbCache = new Map<string, Promise<string>>();

export type StylePreviewRequest = {
  sourceUri: string;
  styleId: string;
  gradeIntensity: number;
};

function roundedIntensity(value: number): number {
  return Math.round(Math.max(0.35, Math.min(1, value)) * 100);
}

function hashPreviewSource(value: string): string {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

function previewKey({ sourceUri, styleId, gradeIntensity }: StylePreviewRequest): string {
  return `${hashPreviewSource(sourceUri)}|${styleId}|${roundedIntensity(gradeIntensity)}`;
}

function remember(key: string, uri: string): string {
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  }
  memoryCache.set(key, uri);
  while (memoryCache.size > MAX_MEMORY_PREVIEWS) {
    const oldest = memoryCache.keys().next().value;
    if (!oldest) break;
    memoryCache.delete(oldest);
  }
  return uri;
}

function rememberThumb(sourceUri: string, promise: Promise<string>): Promise<string> {
  if (thumbCache.has(sourceUri)) {
    thumbCache.delete(sourceUri);
  }
  thumbCache.set(sourceUri, promise);
  while (thumbCache.size > MAX_MEMORY_THUMBS) {
    const oldest = thumbCache.keys().next().value;
    if (!oldest) break;
    thumbCache.delete(oldest);
  }
  return promise;
}

async function previewThumbUri(sourceUri: string): Promise<string> {
  const existing = thumbCache.get(sourceUri);
  if (existing) return existing;

  const promise = ImageManipulator.manipulateAsync(
    sourceUri,
    [{ resize: { width: 520 } }],
    { compress: 0.74, format: ImageManipulator.SaveFormat.JPEG },
  ).then((thumb) => thumb.uri);
  return rememberThumb(sourceUri, promise);
}

export function getCachedStylePreview(request: StylePreviewRequest): string | null {
  if (request.styleId === NO_STYLE_ID) return request.sourceUri;
  return memoryCache.get(previewKey(request)) ?? null;
}

export async function getStylePreview(request: StylePreviewRequest): Promise<string> {
  if (request.styleId === NO_STYLE_ID) return request.sourceUri;
  const key = previewKey(request);
  const cached = memoryCache.get(key);
  if (cached) return cached;

  const running = inFlight.get(key);
  if (running) return running;

  const promise = (async () => {
    const thumbUri = await previewThumbUri(request.sourceUri);
    const base64 = await previewGrade({
      uri: thumbUri,
      styleId: request.styleId,
      gradeIntensity: request.gradeIntensity,
    });
    const uri = await saveGradedImageBase64(
      base64,
      `preview-${key.replace(/\|/g, '-')}`,
    );
    return remember(key, uri);
  })().finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, promise);
  return promise;
}

export function preloadStylePreviews(
  sourceUri: string | null,
  styleIds: string[],
  gradeIntensity: number,
): void {
  if (!sourceUri) return;
  const unique = Array.from(new Set(styleIds.filter((id) => id && id !== NO_STYLE_ID))).slice(0, 4);
  void unique.reduce<Promise<void>>(async (previous, styleId) => {
    await previous;
    try {
      await getStylePreview({ sourceUri, styleId, gradeIntensity });
    } catch (error) {
      if (__DEV__) {
        console.warn('[FeedAI preview] preload failed', styleId, error);
      }
    }
  }, Promise.resolve());
}
