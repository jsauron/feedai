import type { FeedPhoto, FeedVariant } from '@/stores/feedStore';
import type { ImportedPhoto } from '@/stores/photoStore';

export const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:8000';
const BATCH_SIZE = 5;
const REQUEST_TIMEOUT_MS = 90_000;

export type AnalyzeResponse = {
  photos: FeedPhoto[];
};

export type GenerateFeedResponse = {
  variants: { id: string; photo_ids: string[] }[];
};

export type PipelineProgress = {
  step: number;
  label: string;
};

const STEPS: PipelineProgress[] = [
  { step: 0, label: 'Analyse de tes photos…' },
  { step: 1, label: 'Détection des meilleures…' },
  { step: 2, label: 'Application du style…' },
  { step: 3, label: 'Génération du feed…' },
];

export function getPipelineSteps(): PipelineProgress[] {
  return STEPS;
}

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
    const res = await fetch(url, { ...init, signal: controller.signal });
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

export async function checkApiHealth(): Promise<void> {
  const res = await fetchWithTimeout(`${API_BASE}/health`, { method: 'GET' }, 'health');
  if (!res.ok) {
    throw new Error(`Backend injoignable (${res.status}). ${networkHint()}`);
  }
}

async function uploadBatch(
  photos: ImportedPhoto[],
  styleId: string,
  artisticDirection: string,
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
  if (artisticDirection) form.append('artistic_direction', artisticDirection);

  const res = await fetchWithTimeout(
    `${API_BASE}/api/analyze`,
    { method: 'POST', body: form },
    'analyze',
  );

  if (!res.ok) {
    throw new Error(await readApiError(res, `Analyse échouée (${res.status})`));
  }

  const data = (await res.json()) as AnalyzeResponse;
  const byId = new Map(photos.map((p) => [p.id, p]));
  return data.photos.map((p) => {
    const local = byId.get(p.id);
    return {
      ...p,
      uri: local?.uri ?? p.uri,
      width: local?.width ?? p.width,
      height: local?.height ?? p.height,
    };
  });
}

export async function analyzePhotos(
  photos: ImportedPhoto[],
  styleId: string,
  artisticDirection: string,
  onStep?: (step: number) => void,
): Promise<FeedPhoto[]> {
  onStep?.(0);
  const results: FeedPhoto[] = [];

  for (let i = 0; i < photos.length; i += BATCH_SIZE) {
    const batch = photos.slice(i, i + BATCH_SIZE);
    const analyzed = await uploadBatch(batch, styleId, artisticDirection);
    results.push(...analyzed);
    if (i + BATCH_SIZE < photos.length) onStep?.(0);
  }

  onStep?.(1);
  return results.filter((p) => !p.scores.reject);
}

export async function generateFeedVariants(
  photos: FeedPhoto[],
  styleId: string,
  artisticDirection: string,
  onStep?: (step: number) => void,
): Promise<FeedVariant[]> {
  onStep?.(2);

  const res = await fetchWithTimeout(
    `${API_BASE}/api/generate-feed`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        style_id: styleId,
        artistic_direction: artisticDirection,
        photos: photos.map((p) => ({ id: p.id, scores: p.scores })),
      }),
    },
    'generate-feed',
  );

  if (!res.ok) {
    throw new Error(await readApiError(res, `Génération échouée (${res.status})`));
  }

  onStep?.(3);
  const data = (await res.json()) as GenerateFeedResponse;
  return data.variants.map((v) => ({ id: v.id, photoIds: v.photo_ids }));
}

export async function runFullPipeline(
  photos: ImportedPhoto[],
  styleId: string,
  artisticDirection: string,
  onStep?: (step: number) => void,
): Promise<{ analyzed: FeedPhoto[]; variants: FeedVariant[] }> {
  await checkApiHealth();
  const analyzed = await analyzePhotos(photos, styleId, artisticDirection, onStep);
  if (analyzed.length === 0) {
    throw new Error('Aucune photo retenue après analyse. Essaie avec d’autres images.');
  }
  const variants = await generateFeedVariants(analyzed, styleId, artisticDirection, onStep);
  return { analyzed, variants };
}
