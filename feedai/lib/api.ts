import type { FeedPhoto, FeedSlot, FeedVariant } from '@/stores/feedStore';
import type { ImportedPhoto } from '@/stores/photoStore';

import * as ImageManipulator from 'expo-image-manipulator';

import type { CaptionCategory, CaptionTone } from '@/constants/captions';
import type { HashtagMode } from '@/constants/hashtags';
import { getApiAuthHeaders } from '@/lib/api-auth';
import { dedupeIds } from '@/lib/feed-utils';
import { getActiveFeedPhotos } from '@/lib/feed-excluded';
import { selectPhotosForFeed } from '@/lib/photo-selection';
import { saveGradedImageBase64, saveGradedImageUrl } from '@/lib/graded-storage';
import { persistOriginalPhotoUri } from '@/lib/original-storage';

const DEFAULT_PROD_API_BASE = 'https://feedai-backend-hztk.onrender.com';
export const API_BASE =
  process.env.EXPO_PUBLIC_API_BASE_URL ?? (__DEV__ ? 'http://localhost:8000' : DEFAULT_PROD_API_BASE);
const BATCH_SIZE = 5;
const REQUEST_TIMEOUT_MS = 90_000;
const PREVIEW_TIMEOUT_MS = 35_000;
const ANALYZE_TIMEOUT_MS = 150_000;
const ANALYZE_TIMEOUT_RETRY_COUNT = 2;
const ANALYZE_RETRY_BASE_DELAY_MS = 1_200;
const GENERATE_FEED_TIMEOUT_MS = 180_000;
const SECONDS_PER_BATCH_ESTIMATE = 15;

type AnalyzePhotoResponse = {
  id: string;
  scores: FeedPhoto['scores'];
  graded_image_base64?: string | null;
  graded_image_url?: string | null;
  width?: number;
  height?: number;
};

export type PipelineProgressUpdate = {
  step: number;
  label: string;
  batchIndex?: number;
  batchTotal?: number;
  photosProcessed?: number;
  photoTotal?: number;
};

const STEP_LABELS = [
  'Analyse IA et classement visuel…',
  'Sélection des meilleures…',
  'Retouche lumière & couleurs…',
  'Structure du feed (carrousels & rythme)…',
  'Finalisation…',
];

export function getPipelineSteps(): { step: number; label: string }[] {
  return STEP_LABELS.map((label, step) => ({ step, label }));
}

export function estimatePipelineSeconds(photoCount: number): number {
  const batches = Math.max(1, Math.ceil(photoCount / BATCH_SIZE));
  return batches * SECONDS_PER_BATCH_ESTIMATE + 8;
}

export type PipelineProgressCallback = (update: PipelineProgressUpdate) => void;

async function readApiError(res: Response, fallback: string): Promise<string> {
  const { text, data } = await readApiBody<{ detail?: string | { msg?: string }[] }>(res);
  return formatApiErrorBody(text, data, fallback);
}

async function readApiBody<T>(res: Response): Promise<{ text: string; data: T | null }> {
  const text = await res.text();
  if (!text) return { text, data: null };
  try {
    return { text, data: JSON.parse(text) as T };
  } catch {
    return { text, data: null };
  }
}

function formatApiErrorBody(
  text: string,
  data: { detail?: string | { msg?: string }[] } | null,
  fallback: string,
): string {
  if (!text) return fallback;
  if (typeof data?.detail === 'string') return data.detail;
  if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
    return data.detail.map((d) => d.msg).join(', ');
  }
  if (text.trimStart().startsWith('<')) return fallback;
  return text.length > 200 ? fallback : text;
}

async function readApiJson<T>(res: Response, fallback: string): Promise<T> {
  const { text, data } = await readApiBody<T & { detail?: string | { msg?: string }[] }>(res);
  if (!res.ok) {
    throw new Error(formatApiErrorBody(text, data, fallback));
  }
  if (!data) {
    throw new Error(`${fallback}. Le serveur a renvoyé une réponse invalide.`);
  }
  return data as T;
}

function networkHint(): string {
  return 'Vérifie ta connexion puis réessaie.';
}

function isAnalyzeTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.message.includes('Délai dépassé') && error.message.includes('analyze');
}

class RetryableAnalyzeError extends Error {
  constructor(
    message: string,
    readonly retryAfterMs: number = ANALYZE_RETRY_BASE_DELAY_MS,
  ) {
    super(message);
    this.name = 'RetryableAnalyzeError';
  }
}

function isAnalyzeRetryableError(error: unknown): error is RetryableAnalyzeError {
  return error instanceof RetryableAnalyzeError || isAnalyzeTimeoutError(error);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(new Error('Analyse annulée.'));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new Error('Analyse annulée.'));
      },
      { once: true },
    );
  });
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  label: string,
  externalSignal?: AbortSignal,
  timeoutMs: number = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }

  if (__DEV__) {
    console.log(`[FeedAI API] ${label} → ${url}`);
  }

  try {
    const authHeaders = await getApiAuthHeaders();
    const extra =
      init.body instanceof FormData
        ? authHeaders
        : { ...authHeaders, ...(init.headers as Record<string, string> | undefined) };
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: extra,
    });
    if (__DEV__) {
      console.log(`[FeedAI API] ${label} ← ${res.status}`);
    }
    return res;
  } catch (e) {
    if (__DEV__) {
      console.warn(`[FeedAI API] ${label} failed`, e);
    }
    if (e instanceof Error && e.name === 'AbortError') {
      if (externalSignal?.aborted) {
        throw new Error('Analyse annulée.');
      }
      throw new Error(`Le traitement prend plus de temps que prévu. ${networkHint()}`);
    }
    throw new Error(`Connexion impossible. ${networkHint()}`);
  } finally {
    clearTimeout(timer);
  }
}

export type ApiHealth = {
  backendOk: boolean;
  openaiConfigured: boolean;
  openaiOk: boolean;
  openaiReason?: string;
};

export async function checkApiHealth(): Promise<ApiHealth> {
  const res = await fetchWithTimeout(`${API_BASE}/health`, { method: 'GET' }, 'health');
  if (!res.ok) {
    throw new Error(`Service momentanément indisponible. ${networkHint()}`);
  }

  const base = await readApiJson<{ openai?: { configured?: boolean } }>(
    res,
    `Service momentanément indisponible. ${networkHint()}`,
  );
  let openaiConfigured = Boolean(base.openai?.configured);
  let openaiOk = false;
  let openaiReason: string | undefined;

  try {
    const aiRes = await fetchWithTimeout(`${API_BASE}/health/ai`, { method: 'GET' }, 'health-ai');
    const ai = await readApiJson<{ ok?: boolean; configured?: boolean; reason?: string }>(
      aiRes,
      'Test OpenAI indisponible',
    );
    openaiConfigured = Boolean(ai.configured ?? openaiConfigured);
    openaiOk = Boolean(ai.ok);
    openaiReason = ai.reason;
    if (__DEV__) {
      console.log('[FeedAI API] OpenAI', openaiOk ? 'OK' : 'KO', openaiReason ?? '');
    }
  } catch {
    openaiReason = 'Test OpenAI indisponible';
  }

  return {
    backendOk: true,
    openaiConfigured,
    openaiOk,
    openaiReason,
  };
}

export type PreviewGradeParams = {
  uri: string;
  styleId: string;
  gradeIntensity: number;
};

export async function previewGrade(params: PreviewGradeParams): Promise<string> {
  const form = new FormData();
  form.append('photo', {
    uri: params.uri,
    name: 'preview.jpg',
    type: 'image/jpeg',
  } as unknown as Blob);
  form.append('style_id', params.styleId);
  form.append('grade_intensity', String(Math.max(0.35, Math.min(1, params.gradeIntensity))));

  const res = await fetchWithTimeout(
    `${API_BASE}/api/preview-grade`,
    { method: 'POST', body: form },
    'preview-grade',
    undefined,
    PREVIEW_TIMEOUT_MS,
  );

  if (!res.ok) {
    throw new Error(await readApiError(res, `Aperçu retouche (${res.status})`));
  }

  const data = await readApiJson<{ graded_image_base64: string }>(
    res,
    `Aperçu retouche (${res.status})`,
  );
  if (!data.graded_image_base64) {
    throw new Error('Aperçu retouche vide');
  }
  return data.graded_image_base64;
}

type AnalyzeBatchError = { photo_id: string; detail: string };

async function uploadBatch(
  photos: ImportedPhoto[],
  styleId: string,
  artisticDirection: string,
  gradeIntensity: number,
  signal?: AbortSignal,
): Promise<{ photos: FeedPhoto[]; errors: AnalyzeBatchError[] }> {
  const form = new FormData();
  form.append('photo_ids', JSON.stringify(photos.map((p) => p.id)));
  photos.forEach((p, i) => {
    form.append('photos', {
      uri: p.uri,
      name: `photo-${i}.jpg`,
      type: 'image/jpeg',
    } as unknown as Blob);
  });
  form.append('style_id', styleId);
  form.append('artistic_direction', artisticDirection);
  form.append('grade_intensity', String(Math.max(0.35, Math.min(1, gradeIntensity))));

  const res = await fetchWithTimeout(
    `${API_BASE}/api/analyze`,
    { method: 'POST', body: form },
    'analyze',
    signal,
    ANALYZE_TIMEOUT_MS,
  );

  const { text, data } = await readApiBody<{
    photos?: AnalyzePhotoResponse[];
    errors?: { photo_id: string; detail: string }[];
    detail?: string | { msg?: string }[];
  }>(res);

  const batchErrors = data?.errors ?? [];

  if (!res.ok) {
    if (batchErrors.length > 0) {
      return { photos: [], errors: batchErrors };
    }
    const message = formatApiErrorBody(
      text,
      data,
      `Analyse échouée (${res.status}). Réessaie dans un instant.`,
    );
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      const retryAfter = Number(res.headers.get('Retry-After') ?? '0');
      throw new RetryableAnalyzeError(
        message,
        Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : ANALYZE_RETRY_BASE_DELAY_MS,
      );
    }
    throw new Error(message);
  }

  if (!data) {
    throw new Error('Analyse indisponible. Le serveur redémarre peut-être, réessaie dans un instant.');
  }

  const analyzedPayload = data.photos ?? [];
  const byId = new Map(photos.map((p) => [p.id, p]));
  const out: FeedPhoto[] = [];

  for (const p of analyzedPayload) {
    const local = byId.get(p.id);
    const uploadUri = local?.uri ?? '';
    let originalUri = local?.originalUri;
    if (uploadUri && !uploadUri.includes('feedai-graded')) {
      originalUri = await persistOriginalPhotoUri(uploadUri, p.id);
    } else if (
      originalUri &&
      !originalUri.includes('feedai-originals') &&
      !originalUri.includes('feedai-graded')
    ) {
      originalUri = await persistOriginalPhotoUri(originalUri, p.id);
    }
    let uri = uploadUri;
    if (p.graded_image_url) {
      try {
        uri = await saveGradedImageUrl(p.graded_image_url, p.id);
      } catch (error) {
        if (__DEV__) {
          console.warn('[FeedAI analyze] graded image download failed, using base64 fallback', error);
        }
        if (p.graded_image_base64) {
          uri = await saveGradedImageBase64(p.graded_image_base64, p.id);
        } else {
          throw error;
        }
      }
    } else if (p.graded_image_base64) {
      uri = await saveGradedImageBase64(p.graded_image_base64, p.id);
    }
    out.push({
      id: p.id,
      uri,
      originalUri: originalUri && originalUri !== uri ? originalUri : undefined,
      width: local?.width ?? p.width ?? 0,
      height: local?.height ?? p.height ?? 0,
      scores: p.scores,
      takenAt: local?.takenAt,
      latitude: local?.latitude,
      longitude: local?.longitude,
      importIndex: local?.importIndex,
    });
  }

  return { photos: out, errors: batchErrors };
}

function formatAnalyzeWarnings(errors: AnalyzeBatchError[]): string[] {
  return errors.map((e) => {
    const shortId = e.photo_id.length > 8 ? `${e.photo_id.slice(0, 8)}…` : e.photo_id;
    return `${shortId} : ${e.detail}`;
  });
}

export type PhotoSelectionSummary = {
  imported: number;
  kept: number;
  excluded: number;
};

function formatSelectionProgressLabel(selection: {
  kept: number;
  imported: number;
  excludedCount: number;
}): string {
  if (selection.excludedCount > 0) {
    return `${STEP_LABELS[1]} · ${selection.kept}/${selection.imported} dans la grille · ${selection.excludedCount} en réserve`;
  }
  return `${STEP_LABELS[1]} · ${selection.kept} photos`;
}

export type PipelineOptions = {
  signal?: AbortSignal;
};

export type AnalyzePhotosResult = {
  photos: FeedPhoto[];
  warnings: string[];
};

export async function analyzePhotos(
  photos: ImportedPhoto[],
  styleId: string,
  artisticDirection: string,
  gradeIntensity: number,
  onProgress?: PipelineProgressCallback,
  options?: PipelineOptions,
): Promise<AnalyzePhotosResult> {
  const signal = options?.signal;
  const batchTotal = Math.max(1, Math.ceil(photos.length / BATCH_SIZE));
  const results: FeedPhoto[] = [];
  const warnings: string[] = [];

  for (let i = 0; i < photos.length; i += BATCH_SIZE) {
    if (signal?.aborted) {
      throw new Error('Analyse annulée.');
    }

    const batchIndex = Math.floor(i / BATCH_SIZE) + 1;
    const batch = photos.slice(i, i + BATCH_SIZE);

    onProgress?.({
      step: 0,
      label: `Analyse IA en cours…`,
      batchIndex,
      batchTotal,
      photosProcessed: i,
      photoTotal: photos.length,
    });

    let uploadResult: { photos: FeedPhoto[]; errors: AnalyzeBatchError[] } | null = null;
    for (let attempt = 0; attempt <= ANALYZE_TIMEOUT_RETRY_COUNT; attempt += 1) {
      try {
        uploadResult = await uploadBatch(
          batch,
          styleId,
          artisticDirection,
          gradeIntensity,
          signal,
        );
        break;
      } catch (error) {
        const canRetry =
          isAnalyzeRetryableError(error) &&
          attempt < ANALYZE_TIMEOUT_RETRY_COUNT &&
          !signal?.aborted;
        if (!canRetry) throw error;
        const retryDelay =
          error instanceof RetryableAnalyzeError
            ? error.retryAfterMs
            : ANALYZE_RETRY_BASE_DELAY_MS * (attempt + 1);
        if (__DEV__) {
          console.warn(
            `[FeedAI analyze] lot ${batchIndex}/${batchTotal} retry ${attempt + 1}/${ANALYZE_TIMEOUT_RETRY_COUNT}`,
          );
        }
        onProgress?.({
          step: 0,
          label: `Lot ${batchIndex}/${batchTotal} plus long que prévu… nouvelle tentative`,
          batchIndex,
          batchTotal,
          photosProcessed: i,
          photoTotal: photos.length,
        });
        await sleep(retryDelay, signal);
      }
    }
    if (!uploadResult) {
      throw new Error(`Analyse interrompue au lot ${batchIndex}/${batchTotal}.`);
    }
    const { photos: analyzed, errors } = uploadResult;
    results.push(...analyzed);
    warnings.push(...formatAnalyzeWarnings(errors));

    // Mise à jour après lot terminé pour garder une progression lot/photo cohérente.
    onProgress?.({
      step: 0,
      label: `Lot ${batchIndex}/${batchTotal} traité`,
      batchIndex,
      batchTotal,
      photosProcessed: Math.min(photos.length, i + batch.length),
      photoTotal: photos.length,
    });
  }

  if (results.length === 0 && warnings.length > 0) {
    throw new Error(
      warnings.length === 1
        ? `Analyse impossible : ${warnings[0]}`
        : `Aucune photo analysée (${warnings.length} erreurs).`,
    );
  }

  const selection = selectPhotosForFeed(results);

  onProgress?.({
    step: 1,
    label: `Sélection IA terminée · ${selection.kept}/${selection.imported} photos retenues`,
    photosProcessed: selection.kept,
    photoTotal: selection.imported,
  });

  return { photos: [...selection.active, ...selection.excluded], warnings };
}

type GenerateFeedApiVariant = {
  id: string;
  photo_ids: string[];
  slots?: { photo_ids: string[]; kind: string; reason: string }[];
};

export async function generateFeedVariants(
  photos: FeedPhoto[],
  styleId: string,
  artisticDirection: string,
  onProgress?: PipelineProgressCallback,
  options?: PipelineOptions,
): Promise<FeedVariant[]> {
  if (options?.signal?.aborted) {
    throw new Error('Analyse annulée.');
  }

  onProgress?.({ step: 2, label: STEP_LABELS[2], photoTotal: photos.length });

  const res = await fetchWithTimeout(
    `${API_BASE}/api/generate-feed`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        style_id: styleId,
        artistic_direction: artisticDirection,
        photos: photos.map((p, index) => ({
          id: p.id,
          scores: p.scores,
          taken_at: p.takenAt ?? null,
          latitude: p.latitude ?? null,
          longitude: p.longitude ?? null,
          import_index: p.importIndex ?? index,
        })),
      }),
    },
    'generate-feed',
    options?.signal,
    GENERATE_FEED_TIMEOUT_MS,
  );

  if (!res.ok) {
    throw new Error(await readApiError(res, `Génération échouée (${res.status})`));
  }

  onProgress?.({ step: 3, label: 'Assemblage final du feed…' });
  const data = await readApiJson<{ variants: GenerateFeedApiVariant[] }>(
    res,
    `Génération échouée (${res.status})`,
  );
  return data.variants.map((v) => ({
    id: v.id,
    photoIds: dedupeIds(v.photo_ids),
    slots: (v.slots ?? []).map(
      (slot): FeedSlot => ({
        photoIds: dedupeIds(slot.photo_ids),
        kind: slot.kind === 'carousel' || slot.photo_ids.length > 1 ? 'carousel' : 'single',
        reason: slot.reason,
      }),
    ),
  }));
}

export type CaptionRequest = {
  uri: string;
  styleId: string;
  styleName: string;
  artisticDirection?: string;
  category: string;
  scoreReason: string;
  tone?: CaptionTone;
  captionCategory?: CaptionCategory;
  slotIndex?: number;
  slotKind?: 'single' | 'carousel';
  /** Régénération : tente OpenAI si quota (sinon banque locale premium). */
  forceAi?: boolean;
};

export async function fetchPhotoCaptions(params: CaptionRequest): Promise<string[]> {
  const thumb = await ImageManipulator.manipulateAsync(
    params.uri,
    [{ resize: { width: 512 } }],
    { compress: 0.65, format: ImageManipulator.SaveFormat.JPEG },
  );

  const form = new FormData();
  form.append('photo', {
    uri: thumb.uri,
    name: 'caption.jpg',
    type: 'image/jpeg',
  } as unknown as Blob);
  form.append('style_id', params.styleId);
  form.append('style_name', params.styleName);
  form.append('artistic_direction', params.artisticDirection ?? '');
  form.append('category', params.category);
  form.append('score_reason', params.scoreReason);
  form.append('tone', params.tone ?? 'mood');
  form.append('caption_category', params.captionCategory ?? 'ambiance');
  if (params.slotIndex !== undefined) {
    form.append('slot_index', String(params.slotIndex));
  }
  if (params.slotKind) {
    form.append('slot_kind', params.slotKind);
  }
  if (params.forceAi) {
    form.append('force_ai', 'true');
  }

  const res = await fetchWithTimeout(
    `${API_BASE}/api/captions`,
    { method: 'POST', body: form },
    'captions',
  );

  if (!res.ok) {
    throw new Error(await readApiError(res, `Légendes indisponibles (${res.status})`));
  }

  const data = await readApiJson<{ captions: string[] }>(
    res,
    `Légendes indisponibles (${res.status})`,
  );
  return data.captions?.length ? data.captions : [];
}

export type HashtagRequest = {
  styleId: string;
  category: string;
  artisticDirection?: string;
  mode: HashtagMode;
  locationHint?: string;
};

export async function fetchPhotoHashtags(params: HashtagRequest): Promise<string[]> {
  if (params.mode === 'none') return [];

  const authHeaders = await getApiAuthHeaders();
  const res = await fetchWithTimeout(
    `${API_BASE}/api/hashtags`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({
        style_id: params.styleId,
        category: params.category,
        artistic_direction: params.artisticDirection ?? '',
        mode: params.mode,
        location_hint: params.locationHint ?? '',
      }),
    },
    'hashtags',
  );

  if (!res.ok) {
    throw new Error(await readApiError(res, `Hashtags indisponibles (${res.status})`));
  }

  const data = await readApiJson<{ hashtags: string[] }>(
    res,
    `Hashtags indisponibles (${res.status})`,
  );
  return data.hashtags?.length ? data.hashtags : [];
}

/** Analyse les nouvelles photos puis recalcule la grille sur l’ensemble du feed. */
export async function runAddPhotosPipeline(
  existingPhotos: FeedPhoto[],
  newImports: ImportedPhoto[],
  styleId: string,
  artisticDirection: string,
  gradeIntensity: number,
  onProgress?: PipelineProgressCallback,
  options?: PipelineOptions,
): Promise<{
  merged: FeedPhoto[];
  variants: FeedVariant[];
  addedCount: number;
  warnings: string[];
}> {
  const { photos: newAnalyzed, warnings } = await analyzePhotos(
    newImports,
    styleId,
    artisticDirection,
    gradeIntensity,
    onProgress,
    options,
  );

  if (newAnalyzed.length === 0) {
    throw new Error('Aucune des nouvelles photos n’a pu être analysée. Essaie d’autres images.');
  }

  const merged = [...existingPhotos, ...newAnalyzed];
  const activeForGrid = getActiveFeedPhotos(merged);
  const variants = await generateFeedVariants(
    activeForGrid,
    styleId,
    artisticDirection,
    onProgress,
    options,
  );
  return { merged, variants, addedCount: newAnalyzed.length, warnings };
}

export async function runFullPipeline(
  photos: ImportedPhoto[],
  styleId: string,
  artisticDirection: string,
  gradeIntensity: number,
  onProgress?: PipelineProgressCallback,
  options?: PipelineOptions,
): Promise<{ analyzed: FeedPhoto[]; variants: FeedVariant[]; warnings: string[] }> {
  if (__DEV__) {
    const health = await checkApiHealth();
    if (!health.openaiOk) {
      console.warn('[FeedAI] OpenAI non disponible:', health.openaiReason);
    }
  }
  const { photos: analyzed, warnings } = await analyzePhotos(
    photos,
    styleId,
    artisticDirection,
    gradeIntensity,
    onProgress,
    options,
  );

  const activeForGrid = getActiveFeedPhotos(analyzed);
  if (activeForGrid.length === 0) {
    throw new Error('Aucune photo exploitable. Essaie avec d’autres images.');
  }

  const variants = await generateFeedVariants(
    activeForGrid,
    styleId,
    artisticDirection,
    onProgress,
    options,
  );
  return { analyzed, variants, warnings };
}
