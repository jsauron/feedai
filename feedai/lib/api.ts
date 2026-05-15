import type { FeedPhoto, FeedSlot, FeedVariant } from '@/stores/feedStore';
import type { ImportedPhoto } from '@/stores/photoStore';

import * as ImageManipulator from 'expo-image-manipulator';

import type { CaptionTone } from '@/constants/captions';
import type { HashtagMode } from '@/constants/hashtags';
import { getApiAuthHeaders } from '@/lib/api-auth';
import { dedupeIds } from '@/lib/feed-utils';
import { selectPhotosForFeed } from '@/lib/photo-selection';
import { saveGradedImageBase64 } from '@/lib/graded-storage';
import { persistOriginalPhotoUri } from '@/lib/original-storage';

export const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:8000';
const BATCH_SIZE = 5;
const REQUEST_TIMEOUT_MS = 120_000;
const SECONDS_PER_BATCH_ESTIMATE = 15;

type AnalyzePhotoResponse = {
  id: string;
  scores: FeedPhoto['scores'];
  graded_image_base64?: string | null;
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
  'Analyse & classement Pinterest…',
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
  const text = await res.text();
  if (!text) return fallback;
  try {
    const json = JSON.parse(text) as { detail?: string | { msg?: string }[] };
    if (typeof json.detail === 'string') return json.detail;
    if (Array.isArray(json.detail) && json.detail[0]?.msg) {
      return json.detail.map((d) => d.msg).join(', ');
    }
  } catch {
    /* plain text body */
  }
  return text.length > 200 ? fallback : text;
}

function networkHint(): string {
  if (API_BASE.includes('localhost') || API_BASE.includes('127.0.0.1')) {
    return (
      'Sur iPhone, localhost pointe vers le téléphone, pas ton Mac. ' +
      'Crée feedai/.env avec EXPO_PUBLIC_API_BASE_URL=http://IP_DE_TON_MAC:8000 puis relance Expo.'
    );
  }
  return 'Vérifie que le backend tourne (uvicorn) et que Mac + iPhone sont sur le même Wi‑Fi.';
}

async function fetchWithTimeout(url: string, init: RequestInit, label: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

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
      throw new Error(`Délai dépassé (${REQUEST_TIMEOUT_MS / 1000}s) pour ${label}. ${networkHint()}`);
    }
    throw new Error(
      `Connexion impossible (${label}). URL : ${API_BASE}. ${networkHint()}`,
    );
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
    throw new Error(`Backend injoignable (${res.status}). ${networkHint()}`);
  }

  const base = (await res.json()) as { openai?: { configured?: boolean } };
  let openaiConfigured = Boolean(base.openai?.configured);
  let openaiOk = false;
  let openaiReason: string | undefined;

  try {
    const aiRes = await fetchWithTimeout(`${API_BASE}/health/ai`, { method: 'GET' }, 'health-ai');
    const ai = (await aiRes.json()) as { ok?: boolean; configured?: boolean; reason?: string };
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
  );

  if (!res.ok) {
    throw new Error(await readApiError(res, `Aperçu retouche (${res.status})`));
  }

  const data = (await res.json()) as { graded_image_base64: string };
  if (!data.graded_image_base64) {
    throw new Error('Aperçu retouche vide');
  }
  return data.graded_image_base64;
}

async function uploadBatch(
  photos: ImportedPhoto[],
  styleId: string,
  artisticDirection: string,
  gradeIntensity: number,
): Promise<FeedPhoto[]> {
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
  );

  if (!res.ok) {
    throw new Error(await readApiError(res, `Analyse échouée (${res.status})`));
  }

  const data = (await res.json()) as { photos: AnalyzePhotoResponse[] };
  const byId = new Map(photos.map((p) => [p.id, p]));
  const out: FeedPhoto[] = [];

  for (const p of data.photos) {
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
    if (p.graded_image_base64) {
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

  return out;
}

export type PhotoSelectionSummary = {
  imported: number;
  kept: number;
  excluded: number;
};

export async function analyzePhotos(
  photos: ImportedPhoto[],
  styleId: string,
  artisticDirection: string,
  gradeIntensity: number,
  onProgress?: PipelineProgressCallback,
): Promise<FeedPhoto[]> {
  const batchTotal = Math.max(1, Math.ceil(photos.length / BATCH_SIZE));
  const results: FeedPhoto[] = [];

  for (let i = 0; i < photos.length; i += BATCH_SIZE) {
    const batchIndex = Math.floor(i / BATCH_SIZE) + 1;
    const batch = photos.slice(i, i + BATCH_SIZE);

    onProgress?.({
      step: 0,
      label: STEP_LABELS[0],
      batchIndex,
      batchTotal,
      photosProcessed: i,
      photoTotal: photos.length,
    });

    const analyzed = await uploadBatch(batch, styleId, artisticDirection, gradeIntensity);
    results.push(...analyzed);
  }

  const selection = selectPhotosForFeed(results);

  onProgress?.({
    step: 1,
    label:
      selection.excluded > 0
        ? `${STEP_LABELS[1]} · ${selection.kept}/${selection.imported} retenues`
        : `${STEP_LABELS[1]} · ${selection.kept} photos`,
    photosProcessed: selection.kept,
    photoTotal: selection.imported,
  });

  return selection.photos;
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
): Promise<FeedVariant[]> {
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
  );

  if (!res.ok) {
    throw new Error(await readApiError(res, `Génération échouée (${res.status})`));
  }

  onProgress?.({ step: 3, label: STEP_LABELS[3] });
  const data = (await res.json()) as { variants: GenerateFeedApiVariant[] };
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

  const data = (await res.json()) as { captions: string[] };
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

  const data = (await res.json()) as { hashtags: string[] };
  return data.hashtags?.length ? data.hashtags : [];
}

export async function runFullPipeline(
  photos: ImportedPhoto[],
  styleId: string,
  artisticDirection: string,
  gradeIntensity: number,
  onProgress?: PipelineProgressCallback,
): Promise<{ analyzed: FeedPhoto[]; variants: FeedVariant[] }> {
  const health = await checkApiHealth();
  if (!health.openaiOk && __DEV__) {
    console.warn('[FeedAI] OpenAI non disponible:', health.openaiReason);
  }
  const analyzed = await analyzePhotos(photos, styleId, artisticDirection, gradeIntensity, onProgress);

  if (analyzed.length === 0) {
    throw new Error('Aucune photo exploitable. Essaie avec d’autres images.');
  }

  const variants = await generateFeedVariants(analyzed, styleId, artisticDirection, onProgress);
  return { analyzed, variants };
}
